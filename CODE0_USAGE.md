# Working with Code0 on BorrowBase

The most useful question turned out to be about one line in [lending.js](server/lending.js). Why does requesting a camera change its revision when the camera hasn't even been checked out yet?

These notes cover five tasks. Codex ran the Code0 VS Code extension with its Codex CLI provider, then made the changes and ran the checks separately. The screenshots show the [first four topics](docs/code0.png) and the [follow-up about archiving](docs/code0-archive.png).

## 1. What happens if someone archives the camera just as a request comes in?

Code0 pointed out a gap that would exist if the request only read the camera record. A member could see an available camera while an admin saw no pending requests. If each action wrote to a different collection, both could succeed. The member would be waiting for a camera that had disappeared from the catalogue.

That's why the existing request code increments `revision`. Both transactions write to the same camera document, so a conflict forces a retry against the new state.

When asked how to test it, Code0 initially answered a different question about two approvals. That distinction matters. Neither requesting nor archiving a camera should start a loan. After a follow-up, Code0 identified the two valid outcomes.

The new [API test](server/api.test.js) sends both requests together and reads the camera and its loans from MongoDB afterwards.

- If the request succeeds, the camera stays in the catalogue with one pending request. The archive attempt returns 409.
- If the archive succeeds, the member gets 409 and the camera has no loans.

The test passed. It accepts either order and checks that the camera is never marked as checked out. It doesn't force both database operations to overlap on every run.

## 2. Can two members borrow the same camera?

The original test already counted active loans. Code0 raised a more useful question. Did the person whose approval succeeded actually get the camera?

The [approval test](server/api.test.js) now matches each HTTP response to the request ID, borrower and equipment in MongoDB. One approval returned 200 and the other returned 409. Only the successful request had an issue time.

## 3. Can members see each other's requests?

An empty list was a weak privacy check. It could also mean the endpoint was broken and returned nothing for everyone.

Code0 suggested giving both members their own data. In the [test](server/api.test.js), they request the same item and then load their workspaces separately. Each member got exactly their own request ID and borrower details.

## 4. What ends up in the CSV after filtering?

Code0 suggested a drill named `Drill, "Pro"`, a tool named `=SUM(1,2)` and a hammer that needs repair. Those names exercise quoting, formula handling and filtering in a single download.

[Playwright](scripts/browser.js) searched for Tools, selected Available and opened the downloaded file. The drill's quotes were escaped, the formula had a leading apostrophe and the hammer was missing, as expected.

## 5. Where does keyboard focus go after Escape?

Code0 suggested keeping the browser's normal Escape behaviour and restoring focus to the button that opened the dialog. Its example used Approve. In BorrowBase, **Review** opens the dialog and **Approve** submits the decision.

[Forms.jsx](src/Forms.jsx) now remembers the opener. The [browser test](scripts/browser.js) pressed Enter on Review, pressed Escape and confirmed that Review had focus again without a mouse click.

## Run the checks

From the project root, run `npm test` for the API, database and CSV checks. Run `npm run test:browser` for the full workflow in Edge. Both use temporary databases, so the demo data stays intact.
