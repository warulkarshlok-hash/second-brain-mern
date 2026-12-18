# Second Brain architecture

Design for the first release. The [project plan](PROJECT_PLAN.md) defines the user workflows and acceptance checks.

## One repository, two applications

| Location | Responsibility |
| --- | --- |
| `client/src/pages` | Dashboard, library and sign-in views. Inbox and Favourites reuse the library with different filters. |
| `client/src/components` | Shared layout, capture form, resource cards and confirmation dialog. |
| `client/src/api` and `hooks` | Send authenticated requests and manage loading, errors and retries. |
| `server/src/app.js` | Configure Express, routes and error handling so tests can import the app. |
| `server/src/server.js` | Check configuration, connect to MongoDB and start the HTTP listener. |
| `server/src/routes` and `middleware` | Match requests, verify access tokens and validate inputs. |
| `server/src/controllers` | Convert validated inputs and service results into HTTP responses. |
| `server/src/services` | Apply ownership filters, derive URL fields, run queries and calculate counts. |
| `server/src/models` | Declare the Mongoose schema, constraints and indexes. |
| `server/tests` | Exercise routes against an isolated test database. |

Use React with Vite and Tailwind CSS. Start with one shared resource service. Add feature directories only when several files evolve together. There is no separate repository layer.

## Example workflow

1. A signed-in user pastes a URL into Quick Capture. React submits the URL with an Auth0 API access token.
2. Express verifies the signature against the configured issuer's keys, the allowed algorithm, issuer, audience and expiration. It requires a subject and derives `ownerId` from `sub`. Configure one trusted issuer per environment.
3. The service validates the URL, identifies supported YouTube links and uses the hostname when the title is omitted. It stores the resource in the Inbox.
4. MongoDB enforces per-owner uniqueness. A successful save returns 201. A duplicate returns 409. React preserves the input on failure.
5. The user adds tags and marks the item organized. It leaves Inbox and remains in All Resources. Favouriting it is independent of organization.

## Resource model

Keep notes, bookmarks, articles and YouTube videos in one collection so the same owner filter, search and sorting rules apply to every type.

| Fields | Rules |
| --- | --- |
| `_id`, `ownerId`, `createdAt`, `updatedAt` | Server-managed. Never editable by clients. |
| `type` | One of `note`, `bookmark`, `article`, `youtube`. Fixed after creation. A URL-only capture infers bookmark or YouTube. |
| `title` | Trimmed, 1–160 characters after applying the quick-capture fallback. Reject explicitly blank titles. |
| `content`, `description` | Content holds the note body or personal annotations. Require nonblank content for notes. Limit content to 20,000 characters and description to 1,000. |
| `url`, `normalizedUrl`, `youtubeVideoId` | Notes omit these fields. Other types require an HTTP(S) URL. Retain the original and derive the comparison key on the server. Only videos have a video ID. |
| `tags` | Trim, lowercase, discard blank values and deduplicate. Up to 10 tags of 32 characters each. |
| `isFavourite`, `status` | Default to false and `inbox`. The other status is `organized`. |

For ordinary URLs, normalize scheme and hostname while preserving path case, query parameters and meaningful fragments. Recognize supported YouTube watch and short links by exact hostname and video ID. Use one comparison key per video, retaining the original URL for playback. Reject malformed video links. Recompute derived fields when a URL changes.

### Two initial indexes

- Use `{ ownerId: 1, createdAt: -1, _id: -1 }` for stable listing. Add filter-specific indexes after measuring real queries.
- Apply a unique index to `{ ownerId: 1, normalizedUrl: 1 }` with `partialFilterExpression: { normalizedUrl: { $type: "string" } }`. Require a nonempty comparison key for links. Omit it entirely for notes.

A sparse compound index can include a note because it has an owner. The partial filter explicitly excludes notes. Map duplicate-key errors from this index to 409 on both create and edit, including concurrent writes.

## REST contract

| Method and path | Result |
| --- | --- |
| GET /api/health | Public health response without configuration details. |
| POST /api/resources | Create a resource and return 201. |
| GET /api/resources | Return 200 with items, page, limit and total after filtering. |
| GET /api/resources/:id | Return one owned resource. |
| PATCH /api/resources/:id | Return the updated resource. Set explicit values for favourites and status so retrying is safe. |
| DELETE /api/resources/:id | Return 204 with no response body. |
| GET /api/dashboard/stats | Return counts by type and the five newest resources for this owner. |

Example request for the interview-preparation workflow

```http
GET /api/resources?q=sliding%20window&type=youtube&tag=dsa&view=all&sort=newest&page=1&limit=20
```

Search for a case-insensitive literal phrase across title, description, content and tags. Escape pattern characters and cap the query at 100 characters. This simple approach suits a small library. Revisit indexed search if measurements show slow queries.

Combine owner, search, type, one normalized tag and view with AND. Support all, inbox and favourites views. Sort by creation time and then ID, newest or oldest first. Default to page 1 and 20 results, with a maximum of 50 per page. Reset to page 1 when filters change.

## Access and failure handling

- Require a valid API access token on every private endpoint. Use the Auth0 SDK for sign-in, renewal and logout. Configure local and deployed callbacks separately.
- Scope individual reads, edits and deletes by both `_id` and verified `ownerId` in the same query. Scope lists, totals and dashboard queries by that same owner.
- Reject unknown fields and update operators. Allow edits only to title, content, description, URL, tags, favourite and status. Validate the resulting resource against its type.
- Return 400 for invalid input, 401 for missing or invalid tokens, 404 for missing or unowned records, 409 for duplicate URLs and 500 for unexpected errors. Use a message and optional field errors. Keep stack traces and credentials private.
- Restrict browser origins, use Helmet, limit request size and keep secrets in server environment variables. Never log tokens.
- Show distinct states for loading, an empty library, no matches and a failed request. Disable duplicate submissions, preserve failed input and allow retry. Confirm deletion before sending it.

## Release checks

1. **19 December** — Establish authenticated create and list operations. Check two accounts and the multiple-note case before UI polish.
2. **20 December** — Complete editing, deletion, filtering, dashboard and the first deployment. Test login and persistence on the deployed URL.
3. **21 December** — Repeat the [acceptance checks](PROJECT_PLAN.md), verify a clean installation, record limitations and publish the demo.

Defer generated summaries, sharing, admin tools, scraping and advanced search. The next milestone is a saved resource that survives refresh and stays private to its owner.

## Design references

- [MongoDB sparse compound indexes](https://www.mongodb.com/docs/manual/core/index-sparse/)
- [MongoDB partial unique indexes](https://www.mongodb.com/docs/manual/core/index-partial/)
- [Auth0 access token validation](https://auth0.com/docs/secure/tokens/access-tokens/validate-access-tokens)
