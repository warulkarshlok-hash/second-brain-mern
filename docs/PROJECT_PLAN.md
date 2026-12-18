# Second Brain — Project plan

This repository is a fresh implementation of a personal knowledge management project. This document describes the planned release.

## The problem

While preparing for engineering exams and interviews, I saved tutorials, articles and notes in different places. Later, I could remember why a resource mattered but often forgot its title or where I had saved it.

Second Brain lets me save a resource quickly and find it later using my own words.

## Core workflows

### 1. Capture now, organize later

1. Sign in and paste a link into Quick Capture.
2. Save it to the Inbox without filling out a long form. Use the hostname as a temporary title and recognize supported YouTube links.
3. Later, edit the title, add tags and write a short note about why the resource matters.
4. Mark it organized. It leaves the Inbox and remains in All Resources.

### 2. Find a resource before an interview

1. Search for “sliding window” across titles, descriptions, notes and tags.
2. Narrow the results to videos tagged DSA, then sort by newest or oldest.
3. Open a result, mark it as a favourite and find it again in Favourites.

### 3. Manage personal notes

Create a text note without a URL, edit it, refresh to confirm the changes persisted and delete it after confirmation. Cancelling deletion keeps the note intact.

## Release scope

| Area         | Planned behaviour                                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Identity     | Auth0 sign-in and sign-out. Express verifies access tokens and scopes reads and writes to the authenticated user.      |
| Resources    | Create, read, edit and delete notes, articles, bookmarks and YouTube videos. Articles store a link and personal notes. |
| Organization | Inbox, tags, favourites, type filters, keyword search and date sorting.                                                |
| Dashboard    | Show counts by type, recent resources and a responsive capture form.                                                   |
| Feedback     | Distinguish loading, an empty library, no search matches and a failed request. Offer retry on failure.                 |

## Implementation decisions

- React and Vite provide the interface. Node.js and Express expose the REST API. Mongoose persists resources in MongoDB.
- Use one resource collection because all four types share ownership, search and organization. Validate required fields by type.
- Derive ownership from the verified token. Never accept a user ID from a form as proof of ownership.
- Require nonblank content for notes. Accept only HTTP and HTTPS links. Keep query parameters that identify distinct resources.
- Enforce URL uniqueness per owner for resources with a normalized URL. Allow multiple notes without URLs.
- Defer AI summaries, conversational search, admin tools and sharing until the core workflows are reliable.

## Acceptance checks

- [ ] A new user sees an empty library and can save a first resource.
- [ ] A link saved with only a URL survives refresh and can move out of the Inbox.
- [ ] Each of the four resource types supports creation, editing and confirmed deletion.
- [ ] Searching a phrase found only in personal notes returns the correct resource.
- [ ] Type and tag filters work together. Clearing filters restores the full list.
- [ ] Favourites persist after signing out and signing back in.
- [ ] Empty notes, invalid URLs and duplicate links produce useful errors without creating extra records.
- [ ] Two users can save the same URL independently. Neither can read, edit or delete the other's resources.
- [ ] A private request without a token returns 401. A request for another user's item returns 404.
- [ ] A failed API request shows a retry option. Retrying a failed save preserves form input.
- [ ] The deployed application supports sign-in, capture, search and deletion on desktop and mobile.

## Delivery milestones

| Date        | Target                                                                                                                                   |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 19 December | Set up the repository, verify Code0 access and test authenticated resource APIs against MongoDB.                                         |
| 20 December | Connect the React dashboard to the API and verify the first deployment.                                                                  |
| 21 December | Run automated and manual checks, fix defects, verify fresh installation and publish setup instructions, limitations and a demonstration. |

Record each actual Code0 activity with its suggestion, independent verification and outcome. Keep planned checks unchecked until verified.
