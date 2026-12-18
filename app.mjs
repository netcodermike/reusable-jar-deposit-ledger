import { readFileSync } from 'node:fs'

function label(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(field + ' must be nonempty text.');
  return value.trim();
}

function safe(value, field) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(field + ' must be a safe nonnegative integer.');
  return value;
}

function analyze(data) {
  if (!Array.isArray(data?.jar_types) || !data.jar_types.length || !Array.isArray(data.events)) {
    throw new Error('Provide at least one jar type and an events array.');
  }
  const types = new Map();
  for (const item of data.jar_types) {
    const type = label(item?.type, 'Jar type');
    if (types.has(type)) throw new Error('Repeated jar type: ' + type);
    const deposit = safe(item.deposit_cents, 'Deposit for ' + type);
    types.set(type, { deposit, issued: 0, returned: 0, unmatched: 0 });
  }

  const ids = new Set();
  const unmatched = [];
  for (const item of data.events) {
    const event = label(item?.id, 'Event ID');
    if (ids.has(event)) throw new Error('Repeated event ID: ' + event);
    ids.add(event);
    const type = label(item.type, 'Event jar type');
    const jar = types.get(type);
    if (!jar) throw new Error('Unknown jar type: ' + type);
    const requested = safe(item.quantity, 'Quantity for ' + event);
    if (!requested) throw new Error('Quantity must be positive for ' + event + '.');
    if (item.action === 'issue') {
      jar.issued = safe(jar.issued + requested, 'Issued count for ' + type);
    } else if (item.action === 'return') {
      const accepted = Math.min(requested, jar.issued - jar.returned);
      jar.returned += accepted;
      const excess = requested - accepted;
      if (excess) {
        jar.unmatched = safe(jar.unmatched + excess, 'Unmatched return count for ' + type);
        unmatched.push({ event, type, requested, accepted, unmatched: excess });
      }
    } else {
      throw new Error('Event ' + event + ' must use issue or return.');
    }
  }
  const byType = [...types].map(([type, jar]) => {
    const outstanding = jar.issued - jar.returned;
    return {
      type, issued: jar.issued, returned: jar.returned, outstanding, unmatched: jar.unmatched,
      charged_cents: safe(jar.issued * jar.deposit, 'Charges for ' + type),
      refunded_cents: safe(jar.returned * jar.deposit, 'Refunds for ' + type),
      outstanding_cents: safe(outstanding * jar.deposit, 'Outstanding deposits for ' + type),
    };
  });
  const totals = {};
  for (const field of ['charged_cents', 'refunded_cents', 'outstanding_cents']) {
    totals[field] = byType.reduce((total, row) => safe(total + row[field], field), 0);
  }
  const outstanding_jars = byType.reduce((total, row) => safe(total + row.outstanding, 'Outstanding jars'), 0);
  return { outstanding_jars, totals, by_type: byType, unmatched_returns: unmatched };
}

try {
  if (process.argv.length !== 3) throw new Error('Usage: node app.mjs input.json')
  console.log(JSON.stringify(analyze(JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, '')))))
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
