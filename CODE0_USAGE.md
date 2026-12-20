# Code0 development log

On 20 December 2026, the Code0 (CodeZero) VS Code extension was used with its Codex CLI provider. Codex operated the extension and implemented the changes. Code0 supplied suggestions in three read-only chat exchanges covering four activities. The checks below ran separately against the project. The first prompt covered both the CSV and member privacy tests.

[View the prompts and responses](docs/code0.png)

## 1. Filtered CSV export

Code0 suggested using one name with a comma and quotes, another beginning with a spreadsheet formula, and an unavailable item. The earlier test covered a single matching ID, which could miss errors when combining two filters.

In [the browser test](scripts/browser.js), Playwright creates three tools, searches for Tools and selects Available. It reads the downloaded CSV from disk. The test passed with two data rows, doubled quotes around Pro, an apostrophe before the formula and no Hammer row. The Hammer was marked Needs repair.

## 2. Member privacy

Code0 suggested verifying the exact loan IDs visible to each signed-in member. The original check only tested a member with no loans.

The [HTTP integration test](server/api.test.js) creates two requests for the same asset under different accounts. Both workspace responses returned HTTP 200. Each contained exactly the expected request ID, and its borrower matched the signed-in member. The check runs in both directions.

## 3. Concurrent approvals

Code0 recommended matching the successful response to the committed borrower and asset. Counting active records alone could miss an approval assigned to the wrong member.

The [race test](server/api.test.js) preserves the order of the HTTP responses and reads both MongoDB records by ID. The winning request returned 200 and had an issue timestamp. Its competitor returned 409, was rejected and had no issue timestamp. Both retained the correct asset and borrower. The asset was busy.

## 4. Keyboard access to the approval dialog

Code0 recommended native Escape handling, React onClose and a keyboard check for restored focus. In this UI, Review opens the dialog and Approve submits it. The test therefore starts on Review.

[Forms.jsx](src/Forms.jsx) stores the opener before showModal and restores focus if it is still connected when the dialog unmounts. [Playwright](scripts/browser.js) opens the dialog using Enter, presses Escape, and checks the active element without clicking. The test passed in Edge.

## Reproduce

Run `npm test` for the HTTP and database checks and `npm run test:browser` for the CSV download and keyboard checks. Both suites use isolated MongoDB instances.
