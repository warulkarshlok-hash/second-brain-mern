# Second Brain — Code0 development log

I used the Code0 VS Code extension (CodeZero) with GitHub Copilot as the provider. This log covers five decisions and the checks I ran while building [Second Brain](https://mysecondbrainapp.vercel.app). I also used ChatGPT for review and debugging, and later used GitHub Copilot directly. I describe those contributions separately below.

## Activity 1 — Planning how to capture and retrieve resources

**19 December 2026**

### How Code0 helped

I asked Code0 to read the README and [project plan](PROJECT_PLAN.md) and propose a MERN architecture, data model, authorization strategy and implementation sequence. I requested analysis only. Code0 recommended a single Resource collection, a shared API client and separate HTTP and resource logic. It identified account isolation as an early testing priority.

### What I reviewed and verified

I reviewed the proposal with ChatGPT and compared it with the workflows in the plan. I revisited these decisions once the features were working.

- **Quick Capture.** Requiring a title during capture would add a step. I kept the stored title mandatory and let the application derive it from the hostname for URL-only submissions. I saw saved links with titles such as `github.com` alongside their profile details.
- **Library views.** I chose one list endpoint and a shared page for Inbox and Favourites. I later checked both views by moving an item and toggling its favourite status.
- **Updates.** I chose one validated `PATCH` request with explicit field values. Sending the same favourite value twice leaves the resource in the same state.
- **Indexes.** Code0 initially suggested a sparse unique index on owner and URL. Every note has an owner, so a compound sparse index can still include notes without URLs. I chose a partial unique index and tested that decision in Activity 2.

### Outcome

I kept the React client and Express server separate so I could test the API independently of the production database and HTTP listener. The [architecture document](ARCHITECTURE.md) records the design. Code0 generated no application code during this planning activity.

## Activity 2 — Connecting MongoDB and validating resources

**19 December 2026**

### How Code0 helped

After reviewing the existing server and configuration template, Code0 proposed a startup sequence and implemented a reusable Mongoose connection function. It also helped build a shared Resource schema for notes, bookmarks, articles and YouTube videos, with conditional validation, normalized tags, immutable owner and type fields, timestamps and database indexes.

### What I reviewed and changed

I used ChatGPT to review the generated code. I separated missing configuration, database connection failure and HTTP startup failure so I could diagnose startup problems without logging credentials. I also made note content conditionally required, disabled automatic conversion of non-array tag inputs and replaced loose equality checks flagged by ESLint.

I kept the compound listing index and limited URL uniqueness to the same owner and normalized URL. The [sparse index](https://www.mongodb.com/docs/manual/core/index-sparse/) and [partial index](https://www.mongodb.com/docs/manual/core/index-partial/) rules explain why the distinction matters.

### What I independently verified

I used temporary environment overrides for failure tests so I could keep my local configuration intact.

- With a valid URI, MongoDB connected before Express began accepting requests.
- A missing URI produced a configuration error. An unreachable database produced a connection error. Failed startup exited with code 1.
- The logs I inspected contained no database credentials.

I ran 29 tests prepared with ChatGPT assistance using Node's test runner and `mongodb-memory-server-core`. All 24 schema checks and all 5 database integration checks passed. The tests covered blank notes, URLs, YouTube IDs, tags, defaults and duplicate prevention. I also ran ESLint and Prettier.

### Outcome

The isolated database tests showed that one owner could save multiple notes without URLs. A duplicate URL for that owner was rejected on creation and update, while a different owner could save the same URL. These checks ran independently of the Atlas application database.

**Relevant files** — `server/src/config/db.js`, `server/src/server.js`, `server/src/models/Resource.js` and the manually configured `server/.env.example`.

## Activity 3 — Verifying identity before opening the workspace

**19–20 December 2026 · Deployment follow-up on 21 December**

### How Code0 helped

Code0 integrated Auth0 Universal Login and logout in React, added API token validation for the configured issuer, audience and RS256 algorithm, and implemented `GET /api/auth/me`. It also added tests using locally signed tokens and an isolated HTTPS issuer.

### What I reviewed and changed

After reviewing the implementation with AI assistance, I requested several corrections from Code0.

- Reject malformed or insecure issuer URLs at startup without printing configuration values.
- Check both the verified `gty` claim and the `@clients` subject suffix when rejecting machine identities.
- Preserve HTTP 400, 403 and 413 responses, include a Bearer challenge for 401 and keep unexpected errors generic.
- Fix a test helper that could supply a default subject when a test was intended to omit it.
- Keep identity verification in a separately mounted component keyed by the signed-in subject. Cancel or ignore stale requests and preserve the original error cause in the API helper.

### What I independently verified

At this milestone, all 47 tests in the backend suite passed locally. I also ran the frontend production build and checked login, logout, the workspace and avatar rendering. ESLint identified two issues in React state updates and error handling, which were corrected.

On the deployed site, refreshing `/resources` showed the landing page while the address stayed unchanged. Temporarily allowing third-party cookies restored the session. This helped me narrow the problem to session restoration.

### Outcome

The health endpoint remains public. The workspace opens only after the API returns a verified user ID matching the Auth0 subject.

The initial Code0 implementation used in-memory token storage. During deployment, I used ChatGPT to help diagnose the refresh issue. I enabled API offline access, confirmed refresh token rotation was enabled and configured the Auth0 SDK to use refresh tokens and local storage. I confirmed that refreshing worked after the change. I have not separately verified renewal after access-token expiry. Local storage also makes tokens accessible to scripts running on the application origin.

## Activity 4 — Sharing resource creation and editing across views

### How Code0 helped

I asked Code0 to make resource creation available from every workspace route. It moved the shared dialog into the authenticated layout, added route-specific type selection and reused the same form for edits. It also connected favourite, Inbox and delete actions to the shared resource cards.

### What I independently verified

I checked the dashboard and library in Chrome device emulation. At widths of 404 and 440 pixels, Quick Capture and the statistics extended beyond the right edge. I asked Code0 to correct the layout constraints, then checked that the controls fit, the library cards stacked and the dialog actions remained visible.

I created a note, article, profile link and YouTube resource. I edited an item, toggled favourites, moved an item between Inbox and Organized, and deleted a test resource. I repeated the main workflows on the deployed site.

### Outcome

The dashboard and library share a creation and editing flow. Edits send changed fields while preserving the resource type. Deletion handles an empty HTTP 204 response. The interface distinguishes a successful save from a failure to refresh the view afterward.

## Activity 5 — Searching and filtering the library

### How Code0 helped

Code0 connected the header search, clickable tags, resource types and sort controls to the existing paginated API. It included the active query in request tracking and kept filters in the URL so users could revisit a view.

### What I independently verified

I tested searches, combined filters, sorting and browser Back and Forward navigation. I found a usability problem by pausing in the middle of a word. When the delayed search ran, the input lost focus and I had to click it again.

After I reached the Code0 usage limit, I used GitHub Copilot directly to help correct focus and URL synchronization. My first lint run after the changes caught three assignments to React refs during rendering. I requested corrections, reran the checks and tested typing with pauses again.

### Outcome

I could pause and resume typing without clicking the input. The API handles filtering, ordering and result totals. I also confirmed search and navigation on the deployed application.

## Verification record

The counts above describe successive development milestones. The later backend run recorded 163 passing tests, including earlier coverage. I kept browser checks separate from that count. I also used GitHub Copilot directly for landing page refinements and code splitting, and ChatGPT for deployment guidance and documentation review.

See the [testing report](TESTING.md) for build results, manual checks and known limitations.
