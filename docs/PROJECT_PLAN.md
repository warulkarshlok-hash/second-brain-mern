# Second Brain — Project plan

[Live application](https://mysecondbrainapp.vercel.app) · [Architecture](ARCHITECTURE.md) · [Testing](TESTING.md) · [Code0 development log](CODE0_USAGE.md)

## The problem

While preparing for engineering exams and interviews, I saved tutorials, articles and notes in different places. Later, I could remember why a resource mattered but often forgot its title or where I had saved it.

I built Second Brain so I could save a link immediately, add context later and find it again using words from my own notes.

## Core workflows

### 1. Capture now, organize later

1. Sign in and paste a link into Quick Capture on the dashboard.
2. Save it to the Inbox with just the URL. The app uses the hostname as a temporary title and recognizes supported YouTube videos.
3. When there is time, edit the title, add tags and write a short description of why the resource matters.
4. Mark the resource as organized. It leaves the Inbox and remains in All Resources.

### 2. Find a resource before an interview

1. Search for “sliding window” across titles, descriptions, notes and tags.
2. Narrow the results to YouTube videos tagged `dsa` and sort by newest or oldest.
3. Open the relevant video and mark it as a favourite. Find it again in Favourites without repeating the search.

### 3. Manage personal notes

Create a text note without a URL, edit it and refresh the page to check that the changes persist. Cancel the first deletion attempt and confirm that the note remains. Then delete it using the confirmation dialog.

## First release

| Area         | Scope                                                                                                                                                    |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity     | Auth0 signup, sign-in, sign-out and session restoration. The API limits each user to their own resources.                                                |
| Resources    | Create, view, edit and delete notes, bookmarks, articles and YouTube videos. Bookmarks include profile links. Articles can include personal annotations. |
| Organization | Inbox and Organized states, tags, favourites, keyword search, filters, date sorting and pagination.                                                      |
| Dashboard    | Resource counts, recent items and a Quick Capture form.                                                                                                  |
| Feedback     | Separate loading, empty library, no matches and request failure states. Preserve failed input and offer a retry.                                         |

I deferred AI summaries, conversational search, sharing and administration. The first release focuses on retrieving resources using text and tags that users save themselves.

## Implementation decisions

- **One collection for four types.** All resources share ownership, tags, search and sorting. Type-specific validation lets a note require text while a bookmark requires a link.
- **Ownership from the access token.** Express derives the owner from the verified Auth0 subject. The same owner filter applies to individual records, search results and dashboard counts.
- **Duplicate detection per user.** The server derives a comparison key for HTTP and HTTPS links. It preserves meaningful query parameters and recognizes equivalent YouTube video links. A partial unique index allows multiple notes without URLs and lets different users save the same link.
- **Shared library views.** React reuses one library page for Inbox, Favourites and type-specific views. Keeping filters in the URL supports Back and Forward navigation.

The [architecture guide](ARCHITECTURE.md) describes how the React client, Express API and MongoDB database work together.

## Delivery milestones

| Date             | Original target                                                                            | Recorded progress                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 19 December 2026 | Set up the repository, verify Code0 access and test authenticated resource operations.     | Used Code0 to review the plan. Added resource validation and database index checks. Authentication work continued into 20 December.                                  |
| 20 December 2026 | Connect the dashboard to the API and verify the first deployment.                          | Continued authentication and workspace development. Deployment verification moved to 21 December.                                                                    |
| 21 December 2026 | Run checks, fix defects, verify a clean installation and prepare documentation and a demo. | Deployed the client on Vercel and the API on Render with MongoDB Atlas. Resolved the database connection issue and retested session restoration on the deployed app. |

## Acceptance checks

Checked items reflect the recorded backend tests or manual browser checks. The [testing record](TESTING.md) lists the 163 passing backend tests, the manual results and their limitations. An unchecked item still needs verification of the full scenario.

### Verified by automated backend tests

- [x] A new account receives zero dashboard counts. URL-only capture creates a resource without a supplied title.
- [x] Search matches note content and article annotations. Type and tag filters work together.
- [x] Empty notes and invalid URLs are rejected. Duplicate URL inserts and edits are blocked for the same owner.
- [x] Two users can save the same URL independently. Neither can read, edit or delete the other's resource by ID.
- [x] A protected request without a token returns 401. A request for another user's resource returns 404.

### Verified in the browser

- [x] Sign up, sign in, view saved resources and sign out.
- [x] Save a note, profile link, article and YouTube video.
- [x] Edit a resource, toggle its favourite status, move it between Inbox and Organized, and delete a test item.
- [x] Search, filter and sort resources. Navigate with Back and Forward.
- [x] Refresh `/resources` while signed in and return to the workspace.
- [x] Inspect the dashboard, library and creation dialog in Chrome mobile emulation.

### Remaining workflow checks

- [ ] Start with a new account, confirm the empty library, save a URL through Quick Capture, refresh and move that same item out of Inbox.
- [ ] For each resource type, edit the item, refresh, cancel deletion once and then confirm deletion.
- [ ] Search for a phrase that appears only in a personal annotation. Clear all filters and confirm the full list returns.
- [ ] Mark a resource as a favourite, sign out and sign back into the same account. Confirm it remains in Favourites.
- [ ] Submit an empty note, invalid URL and duplicate link. Check the visible messages and confirm the resource count stays unchanged.
- [ ] Interrupt a save, verify the form retains its input and retry successfully without creating a duplicate.
- [ ] On a physical phone, sign in, capture a resource, search for it and delete it.

## Release follow-up

- [ ] Verify setup from a clean clone using the README and both environment examples.
- [ ] Check that the README links open the deployed app, screenshots and demonstration.

The [Code0 development log](CODE0_USAGE.md) records five activities, the suggestions I reviewed, how I checked them and the resulting changes.
