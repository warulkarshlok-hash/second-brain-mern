# Second Brain architecture

Second Brain stores notes, bookmarks, articles and YouTube videos in one personal library. The React client handles navigation and editing. The Express API verifies who is making each request and limits database operations to that user's resources.

[Live app](https://mysecondbrainapp.vercel.app) · [API health](https://second-brain-mern.onrender.com/api/health) · [Project plan](PROJECT_PLAN.md) · [Testing](TESTING.md)

## How the applications connect

```mermaid
flowchart TD
    V["Vercel"] -->|Serves the React app| B["Browser"]
    B -->|Sign in| A["Auth0"]
    A -->|Authorization callback| B
    B -->|API request with access token| E["Express API on Render"]
    E -->|Fetch signing keys| A
    E -->|Owner-scoped queries via Mongoose| M["MongoDB Atlas"]
```

Vercel builds the Vite client from `client/` and serves `dist/`. The rewrite in `client/vercel.json` serves `index.html` for a direct visit to a route such as `/resources`. React then checks the session before displaying the workspace.

Render runs `npm start` from `server/`. At startup, `server.js` validates the Auth0 configuration and connects to MongoDB before listening on the assigned port. A configuration or database failure stops startup. The public health endpoint reports that the API is running. It does not run a fresh database check.

## Where the code lives

| Location                                             | Responsibility                                                                                                  |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `client/src/App.jsx`                                 | Shows the landing page, handles sign-in state and loads the authenticated workspace on demand.                  |
| `client/src/auth/`                                   | Configures the Auth0 React SDK and checks required client settings.                                             |
| `client/src/components/`                             | Contains the workspace router, identity check, shared layout, search, forms, cards and dialogs.                 |
| `client/src/pages/`                                  | Renders the dashboard and the shared library page for each filtered view.                                       |
| `client/src/api/` and `client/src/hooks/`            | Send requests and manage loading, cancellation, errors and retries.                                             |
| `server/src/app.js`                                  | Configures Express, routes and error handling. Tests can import the app without starting the production server. |
| `server/src/routes/` and `server/src/middleware/`    | Match requests, enforce authentication and validate inputs.                                                     |
| `server/src/controllers/` and `server/src/services/` | Translate HTTP requests into operations, apply ownership filters, derive URL fields and calculate counts.       |
| `server/src/models/`                                 | Defines the resource schema, validation rules and indexes.                                                      |
| `server/tests/`                                      | Tests authentication, resource handling, dashboard results and database constraints.                            |

## Sign-in and access control

1. The Auth0 React SDK checks for an existing session. Signed-out visitors see the landing page and sample data.
2. After sign-in, React loads `AuthenticatedWorkspace`, including `BrowserRouter`. A loading screen covers the download. If the workspace fails to load, the user can reload the application.
3. The client calls `GET /api/auth/me` with an API access token. It compares the returned `userId` with the Auth0 subject (`sub`) before mounting the workspace. A failed check offers retry and sign-out.
4. For each protected request, the API verifies the RS256 signature, issuer, audience and expiry. It requires a valid user subject and rejects machine identities. The verified subject supplies the owner ID.
5. Reads, edits and deletes match both `_id` and `ownerId`. List queries, totals and dashboard counts use the same owner constraint. An unowned record and a missing record both return `404`.

### Session restoration

The Auth0 SDK uses local storage and rotating refresh tokens. The API allows offline access. This configuration lets the SDK restore a session across reloads when browser storage is available. Scripts running on the same origin can read local storage, so preventing script injection is especially important. Session expiry or cleared browser storage can require another sign-in.

## Following a URL through Quick Capture

1. The user pastes a URL on the dashboard. The client sends `POST /api/resources` with the URL and a bearer token.
2. The service checks the URL and uses its hostname when the title is omitted. It recognizes supported YouTube video URLs. Profile and channel links become bookmarks.
3. The server derives a comparison key. For ordinary links it removes common tracking parameters while preserving path case, meaningful queries and fragments. Supported links to the same YouTube video share a key.
4. MongoDB enforces uniqueness for that owner. A successful insert returns `201` and the item appears in Inbox. A duplicate returns `409`. The form preserves the input on failure.
5. The user can add tags and set the status to `organized`. The item leaves Inbox and remains in All Resources. The favourite flag is independent of status.

For example, two users can save the same video. If one of them later saves a short link to that video, only that user's existing entry matters for duplicate detection.

## Resource model

One collection lets all four types share the same search, sorting and ownership rules.

| Fields                                     | Rules                                                                                                                                                |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `_id`, `ownerId`, `createdAt`, `updatedAt` | Managed by the server.                                                                                                                               |
| `type`                                     | Fixed after creation. One of `note`, `bookmark`, `article` or `youtube`. Links & Profiles uses `bookmark`.                                           |
| `title`                                    | Trimmed to 1–160 characters. An explicitly blank title is invalid.                                                                                   |
| `content`, `description`                   | Notes require nonblank content. Content allows up to 20,000 characters and description up to 1,000.                                                  |
| `url`, `normalizedUrl`, `youtubeVideoId`   | Notes omit URL fields. Other types require an HTTP or HTTPS URL. The server recalculates derived fields on URL changes. Only videos have a video ID. |
| `tags`                                     | Trimmed, lowercased and deduplicated. Blank tags are removed. Up to 10 tags of 32 characters each.                                                   |
| `isFavourite`, `status`                    | Default to `false` and `inbox`. The other status is `organized`.                                                                                     |

### Why there are two compound indexes

- **Stable ordering.** `{ ownerId: 1, createdAt: -1, _id: -1 }` groups an owner's resources by creation time. The ID breaks ties when timestamps match.
- **Duplicate prevention.** The unique index on `{ ownerId: 1, normalizedUrl: 1 }` uses `partialFilterExpression: { normalizedUrl: { $type: "string" } }`. This excludes notes, which have no URL. A sparse compound index could still include them because every note has an owner. The database constraint applies to both inserts and edits, including concurrent writes.

## API contract

All routes below except `GET /api/health` require a user access token.

| Method and path             | Successful result                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------- |
| `GET /api/health`           | `200` with a public health message                                                      |
| `GET /api/auth/me`          | `200` with the verified user ID                                                         |
| `POST /api/resources`       | `201` with the created resource                                                         |
| `GET /api/resources`        | `200` with items, page, limit and filtered total                                        |
| `GET /api/resources/:id`    | `200` with one owned resource                                                           |
| `PATCH /api/resources/:id`  | `200` with the updated resource                                                         |
| `DELETE /api/resources/:id` | `204` with an empty body                                                                |
| `GET /api/dashboard/stats`  | `200` with counts by type, Inbox and Favourites totals, and up to five recent resources |

### Search and navigation

A user looking for a saved DSA video can combine a phrase, resource type and tag in one request.

```http
GET /api/resources?q=sliding%20window&type=youtube&tag=dsa&view=all&sort=newest&page=1&limit=12
```

The API checks for a case-insensitive literal match across title, description, content and tags. It escapes pattern characters and limits the search text to 100 characters. The owner, phrase, type, exact normalized tag and view filters all apply together.

The library supports `all`, `inbox` and `favourites` views, with `newest` or `oldest` ordering and a maximum of 50 results per page. The client keeps filters in the URL, resets pagination when filters change and waits 300 ms after typing before searching. It cancels outdated requests so older results cannot replace newer ones.

## Failure handling and limits

Express applies Helmet headers, configures CORS for `CLIENT_ORIGIN` and limits JSON bodies to 1 MB. Updates reject unknown fields and database operators. The server validates the resulting resource against its type.

| Status | Meaning                                                           |
| ------ | ----------------------------------------------------------------- |
| `400`  | Invalid input or malformed resource ID                            |
| `401`  | Missing or invalid access token or subject                        |
| `403`  | Authenticated identity cannot use a user endpoint                 |
| `404`  | Unknown route, missing resource or resource owned by another user |
| `409`  | Duplicate URL for this owner                                      |
| `413`  | Request body exceeds the size limit                               |
| `500`  | Unexpected server error with a generic response                   |

The interface distinguishes loading, an empty library, no matches and failed requests. It asks for confirmation before deleting a resource.

Literal substring search suits a small personal library. As collections grow, measure query latency and examine query plans before adding search indexes. The free Render instance can also delay the first request after inactivity.

## Design references

- [MongoDB sparse indexes](https://www.mongodb.com/docs/manual/core/index-sparse/)
- [MongoDB partial indexes](https://www.mongodb.com/docs/manual/core/index-partial/)
- [Auth0 access token validation](https://auth0.com/docs/secure/tokens/access-tokens/validate-access-tokens)
