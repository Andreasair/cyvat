[README.md](https://github.com/user-attachments/files/36645225/README.md)
# Cyprus VAT Calculation Worksheet for Manager.io

[![Version](https://img.shields.io/badge/version-1.3-203954)](https://github.com/Andreasair/cyvat)
[![Status](https://img.shields.io/badge/status-pilot-orange)](#status-and-limitations)
[![Platform](https://img.shields.io/badge/platform-Manager.io-blue)](https://www.manager.io/)

A Cyprus VAT reporting extension for Manager.io that prepares a **13-box VAT calculation worksheet** for review and manual transfer to the Cyprus Tax For All (TFA) VAT return.

The extension uses the current business's accounting data through the Manager extension API. It supports the nine tax codes listed below, including intra-community supplies, acquisitions and reverse charge transactions. The output follows a compact Greek-language VAT declaration layout and can be printed or exported.

**Repository:** [Andreasair/cyvat](https://github.com/Andreasair/cyvat)  
**Extension endpoint:** [https://andreasair.github.io/cyvat/](https://andreasair.github.io/cyvat/)  
**Documented release:** v1.3 — pilot, subject to reconciliation and live acceptance testing.

> This is an independent community extension, not an official Manager.io or Cyprus Tax Department product. It is a working paper, not a TFA submission service. Never file a return using its figures without reviewing the underlying transactions and reconciling the results.

---

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Tax code configuration](#tax-code-configuration)
- [VAT box mapping](#vat-box-mapping)
- [Generate a VAT worksheet](#generate-a-vat-worksheet)
- [Review and validation](#review-and-validation)
- [Printing and exports](#printing-and-exports)
- [Technical architecture](#technical-architecture)
- [Acceptance testing](#acceptance-testing)
- [Troubleshooting](#troubleshooting)
- [Update and rollback](#update-and-rollback)
- [Status and limitations](#status-and-limitations)
- [Security and privacy](#security-and-privacy)
- [Roadmap](#roadmap)
- [References and licensing](#references-and-licensing)

## Features

- All 13 Cyprus VAT return boxes (1–11B).
- Supports existing tax codes rather than requiring separate domestic sales and purchase codes.
- Distinguishes EU goods acquisitions from EU services received.
- Uses actual tax amounts recorded by Manager rather than calculating VAT from an aggregate taxable value.
- Uses stable reporting-category UUIDs with a configuration check.
- Recognises harmless stored component fields and case or whitespace variations in tax code names.
- Supports **Quarter**, **Month**, **Year** and **Custom range**.
- Supports calendar quarters and staggered Cyprus VAT quarter endings.
- Accrual and cash accounting options (use cash only where legally applicable and verified).
- Manual review of non-deductible input VAT and eligible outside-scope transactions.
- Greek-language declaration-style report.
- Unrounded VAT box and tax code reconciliation details.
- Print, Save PDF, Download CSV and Download Excel (.xlsx).
- Self-contained HTML: no separate application server, remote JavaScript library or API key is required by the extension.

## Requirements

- A Manager installation that supports external iframe extensions and the Manager API proxy.
- Availability of the API endpoints listed under [Technical architecture](#technical-architecture).
- Permission to view tax codes and reporting figures in the selected business. Creating or linking codes additionally requires permission to create or edit tax codes.
- A business using EUR as its reporting/base currency; the worksheet assumes EUR and does not automatically verify the currency.
- A test business or verified backup for first-time configuration.
- A modern browser supporting JavaScript, the iframe messaging API, Blob downloads and browser printing.

Compatibility is version-dependent. The extension's implementation was checked against the Manager upstream source at the commit referenced below. It is not a guarantee of compatibility with every Desktop, Server or Cloud release.

## Installation

The extension is designed to run **inside Manager**, not as a standalone accounting application.

### 1. Add the extension to Manager

Open a test business and navigate to **Settings → Extensions → New Extension**. The labels or navigation may differ by Manager version.

Configure:

| Field | Value |
|---|---|
| Name | Cyprus VAT Calculation Worksheet |
| Source | External URL (if offered) |
| Endpoint | `https://andreasair.github.io/cyvat/` |
| Placement | Reports |

Save. Open the **Reports** tab and select **Cyprus VAT Calculation Worksheet**.

Opening the endpoint directly in a browser displays installation instructions only; that is expected. It will not connect to accounting data until embedded in a compatible Manager business.

### 2. Configure the nine VAT codes

1. Confirm that the currently open Manager business is your intended **test business**.
2. Export/back up its existing VAT code configuration, including its reporting-category fields.
3. Select **Check nine tax codes**.
4. Review the result for each code (see the next section).
5. Link or create only the required codes, one at a time, confirming each action.
6. Re-run the check. All nine codes must be configured before generating the report.

Do not create a duplicate VAT code simply to bypass a configuration warning. Changing reporting categories can affect other reports, including existing localisation-specific VAT reports.

### 3. Hosting your own copy (optional)

The release is a single, self-contained `index.html`. Host it at an HTTPS static URL.

For GitHub Pages:

1. Create a repository or fork an authorised copy of this project.
2. Put the latest release file at `index.html` in the repository root.
3. In repository Settings → Pages, select **Deploy from a branch**, `main`, and `/ (root)`.
4. Wait for successful deployment and use the published HTTPS URL as the Manager extension endpoint.

The standalone installation instructions in the official project copy refer to this repository's URL. If you host your own copy, update that displayed URL accordingly. Hosting must not include real company backups, transaction data or credentials.

## Tax code configuration

### Supported VAT codes

| Exact reference name | Rate | Configuration |
|---|---:|---|
| EU Goods Purchase | 19% | Reverse charge, goods acquisition |
| EU Goods Sales | 0% | Intra-community goods supply |
| EU Services Purchase | 19% | Reverse charge, services received |
| EU Services Sales | 0% | Intra-community services supply |
| OUT-SCOPE-0% | 0% | Outside-scope transactions requiring review |
| VAT 0% | 0% | Zero-rated transactions |
| VAT 19% | 19% | Standard rate |
| VAT 5% | 5% | Reduced rate |
| VAT 9% | 9% | Reduced rate |

The two purchase-only reverse charge codes assume 19% for this configuration. The extension does not determine the appropriate legal tax treatment or tax rate for an individual supply.

### Configuration statuses

| Status | Meaning | Action |
|---|---|---|
| `ok` | Effective configuration and reporting mappings match | No action |
| `update` | Expected tax settings match, but reporting mapping differs | Review and use **Link categories** |
| `missing` | No matching tax code | Review and optionally select **Create** |
| `blocked` | Duplicate name, category collision, or real rate/type/RC mismatch | Resolve manually; do not bypass |

Matching ignores leading/trailing whitespace and case, but refuses ambiguous multiple matches. Existing unused component fields are preserved for SingleRate codes. ZeroRate codes are recognised according to their effective Manager tax calculation; retained unused rate or reverse charge flags are noted for review.

**Link categories** updates only the four reporting category properties, using the existing record key:

- `reportingCategory`
- `reportingCategoryReversed`
- `taxAmountReportingCategory`
- `taxAmountReversedReportingCategory`

The action preserves the existing name, rate, effective tax type, account, reverse charge flag, components and other fields. It may replace older reporting categories. New codes are created only after an explicit user confirmation.

A tax code's database UUID (key) is different from the reporting category UUIDs. The provided categories are stable identifiers for this extension, not identifiers tied to a particular company.

## VAT box mapping

| Tax code | Output VAT | Input VAT | Net outputs | Net inputs |
|---|---|---|---|---|
| EU Goods Purchase | 2 | 4* | — | 7, 11A |
| EU Goods Sales | — | — | 6, 8A | — |
| EU Services Purchase | 1 | 4* | 6 (net services received) | 7, 11B |
| EU Services Sales | — | — | 6, 8B | — |
| OUT-SCOPE-0% | — | — | 6, 10** | 7** |
| VAT 0% | — | — | 6, 9 | 7 |
| VAT 19% | 1 | 4* | 6 | 7 |
| VAT 5% | 1 | 4* | 6 | 7 |
| VAT 9% | 1 | 4* | 6 | 7 |

\* Only recoverable input VAT belongs in Box 4. Remove any non-deductible portion using the review adjustment.  
\*\* Only qualifying outside-scope outputs with deduction rights and reportable inputs should be included; confirm their nature first.

The mapping distinguishes domestic transactions by sales/purchase direction rather than requiring two codes per tax rate.

### Return boxes

| Box | Description |
|---|---|
| 1 | VAT due on outputs, including applicable services reverse charge |
| 2 | VAT due on EU goods acquisitions |
| 3 | Total VAT due = Box 1 + Box 2 |
| 4 | Deductible input VAT, including eligible reverse charge VAT |
| 5 | VAT payable / refundable = Box 3 − Box 4 |
| 6 | Total outputs excluding VAT, including Box 11B |
| 7 | Total inputs excluding VAT, including Boxes 11A and 11B |
| 8A | Intra-community supplies of goods |
| 8B | Intra-community supplies of services |
| 9 | Zero-rated outputs excluding those reported in 8A |
| 10 | Eligible outside-scope outputs excluding those reported in 8B |
| 11A | Intra-community acquisitions of goods |
| 11B | Intra-community services received |

Amounts in boxes 1–5 are calculated to two decimal places. Net values in boxes 6–11B are rounded to the nearest whole euro; the display and Excel export use accounting-style EUR formatting. Box 4 is a deductible amount to subtract from Box 3, not an automatic negative expense sign.

The reconciliation view preserves the net values before whole-euro rounding. A positive Box 5 is normally payable; a negative figure represents a refundable/credit balance, subject to the applicable rules.

## Generate a VAT worksheet

1. Choose a **Period**:
   - **Quarter** — Q1 (January–March), Q2 (April–June), Q3 (July–September), Q4 (October–December), or another three-month period ending in the selected Cyprus VAT month.
   - **Month** — one calendar month.
   - **Year** — 1 January through 31 December.
   - **Custom range** — explicitly selected start and end dates.
2. Choose the year where applicable. A staggered quarter uses the year of its ending month; for example, choosing Nov–Jan with 2027 returns 1 November 2026–31 January 2027.
3. Select the accounting basis. Accrual is the default.
4. Click **Generate**.
5. Review the draft, confirm the applicable out-of-scope classifications, enter any non-deductible VAT adjustment and reconcile the figures before exporting.

The selected period is not automatically checked against the business's assigned TFA filing period. Choose the period from the business's own VAT obligations. Monthly, annual and custom reports can also be used as internal working papers.

## Review and validation

The review step is necessary because a reporting category alone cannot establish deductibility or place-of-supply treatment.

The extension checks for:

- Missing or improperly linked tax codes.
- Duplicate or colliding reporting categories.
- Actual rate, rate-type and reverse-charge mismatches.
- Unexpected sales or purchases using a directional EU code.
- Imbalanced reverse-charge VAT postings.
- Invalid periods and invalid non-deductible VAT adjustments.
- Negative aggregate net amounts in boxes 6–11B.
- Box 6 being less than the sum of boxes 8A, 8B, 9, 10 and 11B after rounding.
- Box 7 being less than the sum of boxes 11A and 11B after rounding.
- Unconfirmed outside-scope classifications.

Additional unmatched tax codes are listed as **unmapped**; these are not automatically included in the calculation. Check their transactions and any transactions without a VAT code. The reconciliation checkbox confirms the user's review; it does not independently verify the ledger.

If VAT is not fully recoverable, enter the non-deductible amount in the review field. This changes Box 4 of the worksheet only and does not automatically post a journal entry in Manager.

Before exporting, reconcile the report against Manager's native tax reports, relevant ledgers, VAT control accounts, transaction details and the actual TFA obligations. Use the expandable reconciliation sections to investigate discrepancies. Do not ignore a validation error just to obtain a filing-ready figure.

## Printing and exports

After completing the review and resolving blocking errors:

| Action | Result |
|---|---|
| **Print** | Opens the browser print dialog using the declaration-only print layout |
| **Save PDF** | Opens the print dialog; select **Save as PDF** as the destination |
| **Download CSV** | Exports the 13 boxes with English descriptions and numeric EUR amounts |
| **Download Excel** | Creates a genuine, editable `.xlsx` snapshot with Greek descriptions, numeric EUR cells, formatting and period/company metadata |

The exports are generated locally in the browser. The Excel file is a snapshot of the calculated report, not a live connection or formula-driven workbook. CSV and XLSX are working-paper formats, not official TFA upload files.

The print layout is designed for A4; actual page breaks and background printing may depend on the browser settings. If the black title band is missing, turn on **Background graphics** in the print options.

## Technical architecture

### Current entry point

Version 1.3 is a single, self-contained HTML file deployed as `index.html`. It includes CSS, the VAT template definitions, the calculation engine, the API client and the export functions.

Earlier repository files (`tax-codes.js`, `reports.js`, `app.js`, `styles.css`, `vat-calculation-worksheet.html`) may remain from the initial modular implementation. The current self-contained entry point does not load them. Make sure users install the **root Pages URL**, rather than a legacy individual report page.

### Manager API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api4/tax-code-batch` | Retrieve the currently opened business's tax codes |
| POST | `/api4/tax-code` | Create a confirmed missing code |
| PUT | `/api4/tax-code` | Link reporting categories on a confirmed existing code |
| POST | `/api4/report-transformation-figures` | Retrieve figures for the chosen period, basis and category rows |

Requests are sent to the parent Manager iframe host through the Manager extension messaging protocol. The parent applies its authenticated business context and permissions. The extension checks response request IDs and parent-window identity and pins the responding host origin. A page request may also be used to obtain business metadata.

The report engine queries separate net-sales, net-purchases, input-tax and output-tax figures for the supported tax codes. Reverse charge uses separate category figures for the opposing tax entries. It retains signed values so credit and debit notes can offset their associated transactions.

### Deployment layout

```text
cyvat/
├── index.html       # Current self-contained extension (GitHub Pages entry point)
├── README.md
└── older modular files, if retained
```

No compiler, package installation or server build is required to deploy the current HTML variant to GitHub Pages.

## Acceptance testing

The following isolated examples can be used to test a EUR business on an accrual basis. They assume all other entries are zero and the input VAT is fully deductible unless otherwise specified.

| Test transaction | Expected selected boxes |
|---|---|
| Domestic sale: €1,000 + VAT 19% | 1 = 190; 6 = 1,000 |
| Domestic purchase: €500 + VAT 19% | 4 = 95; 7 = 500 |
| EU goods purchase: €10,000, RC 19% | 2 = 1,900; 4 = 1,900; 7 = 10,000; 11A = 10,000 |
| EU services purchase: €10,000, RC 19% | 1 = 1,900; 4 = 1,900; 6 = 10,000; 7 = 10,000; 11B = 10,000 |
| Same EU services purchase, 50% deductible | 4 = 950; 5 = 950; adjustment = 950 |
| EU goods sale: €20,000 | 6 = 20,000; 8A = 20,000 |
| EU services sale: €20,000 | 6 = 20,000; 8B = 20,000 |
| Domestic sales credit note: −€100 net, VAT 19% | Reduces original Box 1 by 19 and Box 6 by 100 |
| Domestic zero-rated sale: €100 | 6 = 100; 9 = 100 |
| Qualifying outside-scope sale: €100 | 6 = 100; 10 = 100 after classification review |

Also test tax-inclusive invoices, foreign currency transactions, journals, partial payments, debit notes and credit notes in the actual Manager business. Compare outputs with an independently prepared return. Check the first and last day of the selected period, a leap-year month and a year-crossing VAT quarter.

Development checks have covered the core calculation engine (13 automated tests), period calculation (14 assertions), configuration matching for the nine reference codes, simulated iframe/API requests, Greek report output and creation/reopening of a synthetic XLSX export. These are local/simulated checks, not a certification of live accounting data, the Manager build or browser printing.

## Troubleshooting

| Problem | Suggested action |
|---|---|
| GitHub Pages shows 404 | Check deployment status in GitHub Actions, Pages source branch and the root `index.html`. |
| The browser displays installation instructions | Open the extension inside Manager's Reports tab rather than directly in a browser. |
| Manager proxy timeout / HTTP error | Check Manager version, extension permissions, iframe support and the availability of the figures API. |
| Tax code marked blocked | Inspect the actual effective rate, type, RC flag, duplicate names and category ownership. Use **Copy tax-code diagnostics** if needed. |
| Report refuses to generate | Ensure all nine supported codes are configured and the period is valid. |
| Figures are unexpectedly zero | Check categorisation, selected business, period, accounting basis, posting tax codes and the native Manager tax reports. |
| Export buttons disabled | Resolve blocking validation errors and complete the reconciliation review checkbox. |
| PDF does not automatically download | Save PDF uses the browser print dialog. Select the PDF destination and confirm Save. |
| Updated version does not appear | Wait for GitHub Pages deployment, then reload the report; use Ctrl+F5 or reopen the iframe. Confirm the displayed version. |

When reporting an issue, include the extension version, Manager version/edition, affected period and a redacted diagnostic example. Do not publish real client identifiers, tax numbers, invoice contents, passwords or business backups in a public GitHub issue.

## Update and rollback

To upgrade the hosted HTML release, replace only the root `index.html`, commit the change, wait for GitHub Pages deployment and reload the Manager extension. Recheck the configuration and run the acceptance tests before relying on the new version.

To roll back the interface, revert the relevant Git commit or restore the previously reviewed `index.html`. To roll back tax-code category changes, restore the saved original reporting categories or the verified test-business backup. Reverting the HTML does **not** undo previous Manager database changes.

Never delete tax codes associated with historical transactions as a shortcut for rolling back this extension.

## Status and limitations

**Pilot release — not production-certified.** Manager iframe connectivity has been observed in a user test; the latest release's complete end-to-end live tax-code linking, report calculation and browser printing still require acceptance testing in the intended environment.

Not separately supported by the nine-code mapping:

- 3% VAT and other special rates.
- Exempt supplies or expenses.
- Import VAT and customs-specific treatment.
- Non-EU services reverse charge and domestic reverse charge.
- Triangular transactions, special schemes and other specific adjustments.
- Mixed eligible/non-eligible outside-scope transactions within the same code.
- Automatic partial exemption or deduction calculations.
- Automatic exchange-rate, base-currency or TFA filing-period verification.
- Automatic TFA/VIES submission or preparation of an official upload file.

Eligible and ineligible transactions sharing a single code may need to be separated or reconciled outside the worksheet. The extension does not automatically determine place of supply, tax point, exemption, VAT registration validity, deduction rights or the appropriate rate. Native Manager transaction classification can also depend on how the transaction was entered.

Do not silently map missing legal categories to `VAT 0%` or an EU code. Extend the mapping with reviewed rules instead.

## Security and privacy

- The public GitHub Pages host serves the extension's source code; the extension communicates with the parent Manager application for business data.
- The current implementation does not require the user to enter or store Manager credentials and does not send report figures to an external analytics service.
- Tax-code diagnostics contain configuration data, including UUIDs, and should be shared privately after redaction.
- This is executable code with accounting-system access under the current user's Manager permissions. Review the source and trust the hosting repository before installation. Restrict tax-code modification rights to authorised users.
- GitHub Pages follows repository updates. Consider using a reviewed, versioned copy of the HTML for controlled production environments rather than trusting unreviewed changes automatically.
- Use backups and never put actual client data, access tokens, passwords or business exports in the public repository.

## Roadmap

The following are proposed improvements, not implemented features:

- [ ] Live compatibility testing across supported Manager editions and releases.
- [ ] Independent reconciliation against completed Cyprus VAT returns.
- [ ] Additional tax-code coverage, including 3%, exempt, imports and non-EU/domestic reverse charge.
- [ ] More detailed deduction and partial-exemption handling.
- [ ] Dedicated VIES worksheet.
- [ ] Further drill-down and VAT anomaly checks.
- [ ] Versioned releases, automated integration tests and a reviewed installation guide.

## References and licensing

- [Manager.io](https://www.manager.io/)
- [Manager upstream GB extension reference](https://github.com/Manager-io/Manager/tree/8556e79d25d2b021d2196d9eb5a00cc4c345b259/ManagerServer/wwwroot/extensions/gb)
- [Manager upstream report transformation figures endpoint](https://github.com/Manager-io/Manager/blob/8556e79d25d2b021d2196d9eb5a00cc4c345b259/ManagerServer/Api/Businesses/Business/Reports/ReportTransformationFigures/PostReportTransformationFigures.cs)
- [Cyprus Tax Department VAT return guide](https://www.mof.gov.cy/mof/tax/taxdep.nsf/65FAD015BFCC1182C22589CF002865E6/%24file/ENG-%20%CE%9F%CE%B4%CE%B7%CE%B3%CF%8C%CF%82%20%CE%A6%CE%A0%CE%91.pdf)
- The project's Cyprus VAT mapping was additionally informed by the maintainer's own VAT working paper (not distributed here).

The Manager upstream reference code is subject to its own licensing terms. The upstream commit used for reference includes the Functional Source License (FSL-1.1-Apache-2.0); review the [upstream license](https://github.com/Manager-io/Manager/blob/8556e79d25d2b021d2196d9eb5a00cc4c345b259/LICENSE.md) and preserve applicable notices if redistributing upstream-derived material. Do not infer a licence for this repository from its public visibility. The maintainer should explicitly choose and document applicable distribution terms; check any commercial-use restrictions before redistribution.

**Maintainer:** [Andreasair](https://github.com/Andreasair)  
**Feedback and issues:** [GitHub Issues](https://github.com/Andreasair/cyvat/issues)
