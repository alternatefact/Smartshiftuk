# SmartShiftUK — 2026/27

Independent annual PAYE planning calculator. Open index.html via a local static server (e.g. `python -m http.server`). No build step.

- `node test-tax.mjs` checks the tax, NI, student loan, pension tier and projection fixtures.
- Tax engine and app are separate ES modules. Official sources and calculation assumptions are linked in the website.
- Annualised estimates are not exact PAYE payroll calculations.
