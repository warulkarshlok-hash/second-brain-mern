# Code0 development log

## Activity 1 — Reviewing the architecture before implementation

**19 December 2026 · CodeZero in VS Code · Copilot provider**

### Task

I asked CodeZero to read the README and [project plan](PROJECT_PLAN.md), then recommend a MERN architecture, data model, API, authorization strategy and three-day implementation sequence. I requested analysis only.

### How CodeZero helped

CodeZero recommended one Resource collection for all four resource types, a shared API client and a clear split between HTTP handling and resource logic. It identified user isolation as an early testing priority and suggested filtering Inbox and Favourites through the same list endpoint.

### Review and decisions

The design review below was assisted by ChatGPT. It compares the recommendations with the planned workflows and MongoDB documentation. Runtime verification is pending.

| Recommendation | Decision and reason |
| --- | --- |
| Keep separate client and server applications | Adopt. The Express app can be tested separately from database startup and the HTTP listener. |
| Use a feature directory for each view | Simplify. Inbox and Favourites reuse the same resource list. |
| Require a title for every resource | Require a stored title but derive it from the hostname for URL-only capture. This keeps saving a link to one step. |
| Add separate favourite and organize routes | Use CodeZero's alternative of one validated PATCH request with explicit values. Repeating a request leaves the same state. |
| Use a unique sparse compound index for owner and URL | Replace with a partial unique index. Every note has an owner, so a sparse index can include notes even when the URL is absent. |
| Deploy on the last day | Move the first deployment to day two to allow time for callback and API configuration fixes. |

### Independent verification checklist

Record actual results here after performing each check. These are planned checks, not completed tests.

- [ ] Compare Quick Capture with the project plan and explain how the stored title is produced when only a URL is submitted.
- [ ] Read the MongoDB [sparse](https://www.mongodb.com/docs/manual/core/index-sparse/) and [partial](https://www.mongodb.com/docs/manual/core/index-partial/) index rules. Explain which documents each index includes.
- [ ] With the index built, save two notes without URLs under one account. Expect both to succeed.
- [ ] Save the same URL twice under one account and once under another. Expect 201, 409 and 201 respectively.
- [ ] Verify that the second account cannot list, read, change or delete the first account's note. Check dashboard counts too.

### Outcome

The [architecture decision document](ARCHITECTURE.md) defines the first release. The first implementation milestone is authenticated capture and retrieval for two independent accounts. No application code was generated during this CodeZero activity.
