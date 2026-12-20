# Code0 development log

These prompts are planned activities. Replace each prompt with the actual exchange summary, files affected, independent checks and outcome after running it in the Code0 VS Code extension. Never paste secrets.

## 1. Workflow review
Review the BorrowBase requirements below. Give me a table of valid loan state transitions, allowed roles, and three edge cases I should test. Members request equipment, admins approve or reject and record returns. Only one active loan per asset is allowed. Explain how to handle two simultaneous approvals in MongoDB. Respond in chat only.

## 2. API debugging
Inspect server/app.js and server/models.js for authorization gaps and invalid loan transitions. Identify one concrete regression test using node:test and fetch for a failure case not covered by server/api.test.js. Show the test in chat and explain the expected HTTP status. Do not edit files.

## 3. Frontend review
Review the React components in src for keyboard navigation and error recovery when a request fails. Propose one focused change and a manual reproduction checklist. Respond in chat only.

## 4. Database testing
Inspect the database indexes and the concurrent approval test. Explain which database invariant prevents two active loans and suggest a query to independently verify it after the race. Respond in chat only.
