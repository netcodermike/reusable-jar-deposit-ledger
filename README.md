# Reusable Jar Deposit Ledger

Reconcile deposit charges and returns by jar type using integer cents and flag a return with no matching outstanding container.

![Sample run from Reusable Jar Deposit Ledger](docs/demo.webp)

## Run

Install Node.js 22 or newer. Run these commands from the repository root.

```sh
node app.mjs sample.json
```

Replace `sample.json` with a JSON file following the same structure. The app prints a JSON report to standard output.

Define the fixed deposit for each jar type in integer cents, then enter issue and return events in transaction order. Each return clears up to the number of outstanding jars of that type. Excess jars are flagged without creating a negative balance or refund. This is a pooled ledger by jar type. If deposits are handled separately, use one ledger per pool.

## Verify

Run `python check.py` with Python 3.11 or newer after the build step when applicable. The check verifies the bundled scenario and confirms that an invalid input returns an error.

## Report field `outstanding_jars`

Count unreturned jars across types regardless of deposit amount. JSON input supports UTF-8 with or without a byte order mark.
