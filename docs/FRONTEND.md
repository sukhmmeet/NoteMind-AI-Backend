# NoteMind web frontend

**Status — API client implemented.** The web app sends sign-in and signup requests to Spring Boot. The guest workspace remains separate. Automated tests use simulated responses. A live server and browser check are still pending.

## Access modes

- **Signed in** uses the existing server account. Signup creates a real account. Both forms send the username and password only to the configured NoteMind API. The confirmation field stays in the browser. The frontend keeps access and refresh tokens in memory. Reloading requires signing in again. Sign out to revoke the refresh token on the server.
- **Continue as guest** uses this browser’s shared local workspace under `notemind.demo.v1`. Guest notes never upload automatically. Account notes are not written to guest storage.
- **Standalone file** supports guest access only. Use the Vite URL for sign-in.

## Import a PDF while signed in

Choose **Import PDF** from Dashboard or All notes. The server extracts selectable text from PDFs up to 10 MB, 100 pages and 100,000 characters. Encrypted files and image-only scans are unsupported. For mixed scans, only the selectable text is extracted. Review the draft, fix any layout errors and choose **Save note**. Closing without saving discards the draft.

PostgreSQL stores the edited text in the existing note content column. The app does not retain the PDF. Saving queues the text for AI summary and tag generation. The dashboard and editor poll for completion. A failed generation leaves the text available for manual summary refresh. An older backend must be upgraded before using the import or status endpoints.

For deployments with automatic schema updates disabled, apply [note-enrichment.sql](../scripts/note-enrichment.sql) before starting the updated backend. See the [API guide](API.md) for the request fields and worker behavior.

## Try the guest workspace

1. Open All notes to filter by folder, sort by edit time or title, and switch between cards and rows.
2. Open Database normalization. Edit the text, move the note to a folder or attach one JPEG, PNG or WebP up to 1 MB. Save with Ctrl S or Cmd S. Browser storage has a limited capacity. Check for a storage warning after saving.
3. Toggle Study to review text. The panel starts closed on narrow screens. Short, detailed and bullet summaries select up to one, four or six original sentences using repeated terms.
4. Reveal missing words with Flashcards or try Quiz. Review the score and source sentences, then use Try again. Editing the text resets practice progress.

Guest practice uses local text rules and up to ten cards per note. Images are for display only. No AI provider receives note content.

## Responsive layout and keyboard checks

The navigation drawer replaces the sidebar at 930 px and below. At 800 px and below, Study opens over the editor. Choose Back to note to return without losing edits. At 600 px and below, the note grid switches to one column.

- [ ] At 320, 390 and 768 px, check long titles, the folder filter, the software keyboard and study controls for clipping. Rotate with navigation open.
- [ ] At 1024 and 1366 px, collapse and expand navigation, then search with the toolbar button and Ctrl K or Cmd K.
- [ ] Tab from the start of the dashboard and activate Skip to content. Check focus on cards, dialogs and quiz answers. Escape should dismiss a dialog and prompt before discarding changes.
- [ ] Save with Ctrl S or Cmd S. Verify the update survives a reload and that search finds it.
- [ ] Check forced colors and 200% zoom. With a screen reader, verify search counts, quiz progression, save feedback and form errors.

The markup tests in `tests/accessibility.test.mjs` check control names, ID references and initial study panel state. They do not exercise browser layout, focus movement or assistive technology.

## Run locally

For live mode, configure the backend using [SETUP.md](SETUP.md) and the environment variables in `src/main/resources/application.properties`. Use a development database. Start the configured backend in its own terminal from the repository root with `.\gradlew.bat bootRun` on Windows. Guest mode works without it.

In another terminal, from the repository root with Node.js 24 and npm installed, run

```sh
cd frontend
npm install
npm test
npm run dev
```

Open the URL printed by Vite. Run `npm run build` to type-check and build the app. Open `dist/NoteMind.html` directly for a standalone preview. Browser storage may differ between a file preview and the development server. Build output and dependencies are ignored by Git.

## Design and scope

- Start with grayscale, readable typography, thin borders and clear keyboard focus. Use text or icons alongside visual state changes.
- On desktop, place navigation on the left, the note editor in the center and a collapsible study panel on the right. On mobile, give the editor the full width and open study tools on demand.
- Keep web dependencies and configuration in `frontend/`. PDF extraction and queued AI generation run in Java.
- The prototype uses React, TypeScript, Vite, Lucide React and plain CSS. Tailwind and shadcn/ui are deferred.

## Implementation checklist

Mark an item complete after verifying the behavior. Record whether verification used mock data or the live backend.

- [ ] Build the workspace shell and dashboard. Verify navigation on desktop and mobile.
- [ ] Add notes and folders. Verify search, selection, editing and empty states.
- [ ] Add summary, flashcard and quiz tabs. Verify loading, results and recovery from failed requests.
- [x] Render the login and signup forms, validate inputs and display a guest dashboard with a sign-out control using local data.
- [x] Test sign-in, signup, concurrent refresh, failed refresh, retry limits and logout with simulated responses.
- [ ] Verify the full server session lifecycle in a browser.
- [x] Test grouped workspace loading, search, folder creation, note saves, images and study routes with simulated responses.
- [ ] Create and edit notes with and without an image, then try each study tool on a live development server.
- [ ] Check keyboard navigation, responsive layouts and the production build.

## API integration

Use the [frontend API guide](NoteMind-Frontend-API.md) for endpoint paths, authentication, request formats and response examples. Check the current controllers and DTOs if the guide and live behavior differ.

Vite proxies `/api/v1` to `http://127.0.0.1:8080` during development and preview. To use another trusted backend, set `NOTEMIND_BACKEND` to its origin before starting Vite. For production, route the same prefix to Spring Boot on the web app's origin. Keep database, JWT and provider secrets on the backend.

The client reads the API envelope and sends bearer tokens on protected calls. Concurrent 401 responses share one refresh. The client retries once with the rotated tokens. If refresh fails or the retry returns 401, the app returns to sign-in.

| Feature | Signed-in behavior |
| --- | --- |
| Dashboard | Loads totals from `/dashboard` and sorts notes from `/folder?includeNotes=true` by update time. The null-ID group supplies unfiled notes. |
| Search | Combines server full-text matches with local matches from the loaded account notes. |
| Notes | Sends multipart POST or PUT with the JSON string part `note` and optional file part `image`. Existing image URLs are preserved unless replaced or removed. Server saves may send content and images to external AI and storage services. |
| Folders | Listing and creation work through the folder API. The backend ignores folderId on note writes and exposes no move route. Assignment is read-only. |
| Study | Save and reopen a note to refresh its summary, review existing flashcards, generate or replace 1–50 cards, or generate 1–20 quiz questions. Replacing cards requires confirmation. |
| PDF import | Uploads a multipart file for extraction. Review the result before using the normal save flow. |

The app loads all grouped notes at sign-in. Large libraries may need server pagination later. The current UI does not include note deletion, folder renaming or deletion, or manual flashcard management.

## Development log

Update this file in the same change as each frontend milestone. Keep the status, next step and setup instructions current. Add the newest entry first, with the change, checks performed and any outstanding issues. Follow the [contribution guide](CONTRIBUTING.md) when preparing a pull request.

### 2026-12-27

Removed the Starred view and controls without deleting notes. Added PDF draft import, background summary and tag generation, and status polling. All 19 frontend tests and the production build passed. The frontend upload test used simulated responses. With cached JDK dependencies, 47 Java service tests passed, including stale-job and failure handling. The Gradle distribution and PDFBox were unavailable locally. Real PDF extraction and live PostgreSQL behavior still require verification.

Connected the web client to existing Spring Boot endpoints, added the Vite proxy, separated guest storage and introduced request tests. The local API refused connections on port 8080 and required server environment variables were unset. No live accounts or notes were created.

Refined narrow-screen layouts, touch controls, keyboard focus, navigation and study mode. All eleven tests and the production build passed, including editor checks with simulated widths from 320 to 1280 px. The local HTTP preview timed out, so the hands-on checks above remain open.

Added sign-in, signup, field errors, password visibility controls, guest access and local sign-out. All eight tests and the production build passed. Static render checks covered both forms and the guest dashboard. Interactive browser checks are pending.

Added the split editor, local attachments, sorting, folder filters, list view and study tools. Five automated tests passed for local exercises, summaries and storage. TypeScript, production build, standalone script syntax and static editor rendering at simulated widths of 390 and 1366 pixels passed. Browser interaction and visual checks remain pending.

Built the workspace shell, responsive navigation, dashboard, local search, editor and folder creation. TypeScript, the Vite production build, standalone script syntax and static React rendering with populated and empty data passed. Live browser testing remains open because the local preview timed out and the automated browser blocked file URLs. The npm registry was unreachable, so verification used locally available packages. A clean install and lockfile are still pending.
