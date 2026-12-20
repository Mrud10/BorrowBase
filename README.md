# BorrowBase

BorrowBase helps a small team lend shared cameras, laptops and other equipment. Members can see availability and request a loan. Administrators can issue equipment, track overdue loans and flag damage when an item comes back.

![BorrowBase dashboard with pending requests, inventory and due dates](docs/dashboard.png)

[Watch the 30-second walkthrough](https://mrud10.github.io/BorrowBase/) · [Download MP4](https://raw.githubusercontent.com/Mrud10/BorrowBase/main/docs/walkthrough.mp4) · [Mobile layout](docs/mobile.png)

## Run a local demo

Use Node.js 24 LTS and npm. From the repository root, run

```sh
git clone https://github.com/Mrud10/BorrowBase.git
cd BorrowBase
npm ci
npm run demo
```

Open [BorrowBase](http://127.0.0.1:3000). The first run downloads MongoDB if it is missing from the cache. Allow roughly 800 MB for the Windows download plus space for extraction. The demo uses a local single-node replica set on port 27087, stores data in `.local/demo` and seeds an empty user collection. Stop with Ctrl+C. Keep this demo on localhost because its logins are public.

1. Choose **Member demo** and open Equipment. Find an available asset without an existing request, select Request and enter a purpose and duration of 1–30 days.
2. Sign out using the icon beside your name and choose **Admin demo**. Open Requests, review the purpose and approve. This starts the loan immediately and rejects competing requests.
3. Open Active loans and record a return with **Needs repair**. Check History and confirm that the equipment cannot be borrowed. Edit its condition to Good once repaired.
4. Try adding an item with a duplicate asset ID. The form should stay open and explain the conflict. Filter the catalogue and choose **Export CSV** to download only the visible equipment.

## Use your own database

Use a MongoDB Atlas cluster or a local replica set with transaction support. A standalone MongoDB instance cannot run the lending transactions.

1. Copy `.env.example` to `.env`. Set MONGODB_URI to your database URI including the database name. Set JWT_SECRET to a private random value, for example the output of `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
2. Set ADMIN_EMAIL and ADMIN_PASSWORD for the first startup. Use a unique password of 12–72 ASCII characters. Remove those variables after the administrator exists. New registrations always create members.
3. Run `npm run build` and `npm start`. Open [the local app](http://localhost:3000). For deployment use HTTPS and NODE_ENV=production for secure cookies. Never commit the environment file.

## Architecture

- React and Vite build the browser client in `src/`. The client uses fetch, native dialogs, Lucide icons and responsive CSS. Express serves the compiled client and JSON API from one origin.
- `server/app.js` validates inputs with Zod, checks bcrypt password hashes, issues an eight-hour HttpOnly JWT cookie and checks roles against MongoDB.
- `server/models.js` defines User, Equipment and Loan with Mongoose. A unique partial index permits one active loan per asset. Another prevents duplicate pending requests by the same member.
- `server/lending.js` changes the equipment and loan together in a MongoDB transaction. If two approvals race, the losing transaction retries against the committed state and returns HTTP 409. A request also writes the asset revision so archival cannot race past an incoming request.
- Overdue is derived from the due timestamp of an active loan. A day is 24 hours from approval. The interface displays dates in the browser's local timezone.

| Endpoint | Access and purpose |
| --- | --- |
| POST /api/register, /api/login, /api/logout | Account and session management |
| GET /api/workspace | Catalogue plus all loans for admins or personal loans for members |
| POST /api/equipment | Admin creates an asset |
| PATCH /api/equipment/:id | Admin edits or archives an idle item |
| POST /api/loans | Member requests an available item |
| PATCH /api/loans/:id | Admin approves, rejects or records a return |

## Verification

- `npm test` starts an isolated MongoDB replica set and HTTP server. It verifies registration, permissions, member privacy, invalid durations, duplicate requests, concurrent approval, repair, archival and logout.
- Run `npm run test:browser` with Microsoft Edge installed. Playwright builds the client and starts an isolated demo. It creates an item, switches roles, requests, approves, returns, exports and archives it, then checks mobile navigation. Set BROWSER_CHANNEL to chrome to use Chrome instead. Set SCREENSHOTS=1 to refresh the images in docs.
- Run `npm run build` after client changes and refresh the browser. Restart the server for API changes.

## Limitations

The app is intended for one small team. It loads the catalogue and accessible history together. Use Refresh to see other users' changes. There is no email notification, password recovery or login throttling. Registration is open. Restrict access and add abuse protection before public hosting.

## AI development experience

Codex assisted with the implementation and operated the Code0 VS Code extension using its Codex CLI provider. Three read-only exchanges helped refine four development tasks. The [activity log](CODE0_USAGE.md) includes the [chat screenshot](docs/code0.png), implementation details and independent checks.

| Task | Code0 suggestion | Verified outcome |
| --- | --- | --- |
| CSV export | Combine quoted names, a formula and an unavailable item | Edge downloaded two correctly escaped rows and excluded the unavailable tool |
| Member privacy | Compare returned IDs for two borrowers | Each account saw only its own request for the same item |
| Approval race | Match the winner to the stored borrower and asset | MongoDB agreed with the successful HTTP response and rejected the competitor |
| Keyboard access | Restore focus on dialog dismissal | Enter opened Review and Escape returned focus to the same button |
