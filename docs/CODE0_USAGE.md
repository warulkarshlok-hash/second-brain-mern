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

---

## # Activity 2 — MongoDB Integration and Resource Data Modelling

**Date:** 19 December 2026

**Tool:** CodeZero VS Code Extension

**AI Provider:** GitHub Copilot

### Objective

Integrate MongoDB Atlas with the existing Express application
while ensuring that the server starts only after a successful
database connection.

### How I used CodeZero

I asked CodeZero to review the existing backend structure,
project architecture and environment configuration template
before implementing database connectivity using Mongoose.

I requested an implementation plan first and reviewed its
recommendations before approving the changes.

### CodeZero's contribution

- Created a reusable database connection function.
- Implemented asynchronous connectivity using Mongoose.
- Added validation for the MongoDB connection string.
- Updated the server startup sequence.
- Implemented database connection failure handling.

### Files involved

- server/src/config/db.js
- server/src/server.js
- server/.env.example (manually configured)

### Review and improvements

During a review assisted by ChatGPT, I identified that the
initial implementation displayed the same generic error
message for missing configuration and connection failures.

I updated the error handling to distinguish these scenarios
while keeping sensitive database information private.

I also separated HTTP server startup errors from database
connection errors.

### Independent verification

I tested the implementation locally using valid and
intentionally invalid environment configurations.

| Test case | Actual outcome | Result |
| --- | --- | --- |
| Valid MongoDB URI | Database connected successfully | Passed |
| Missing MongoDB URI | Configuration error displayed | Passed |
| Unreachable database | Connection failure handled | Passed |
| Failed startup | Process terminated with exit code 1 | Passed |
| Startup sequence | Database connected before Express started | Passed |
| Credential protection | No credentials appeared in tested logs | Passed |

The failure scenarios were tested using temporary environment
variable overrides without modifying the original .env file.

### Final outcome

The backend connects successfully to MongoDB Atlas before
accepting API requests. Missing configuration and connection
failures are handled with clear error messages and a non-zero
exit status.

### Key learning

This activity helped me understand asynchronous server
initialization, database connection management, environment
variables and the importance of independently testing
AI-generated implementations.

### Resource Schema Development

After successfully integrating MongoDB Atlas, I used CodeZero
to assist with designing and implementing a shared Mongoose
Resource model for notes, bookmarks, articles and YouTube videos.

I provided the required fields, validation constraints and
indexing strategy based on the existing project architecture.

### CodeZero's Contribution

- Generated a reusable Mongoose Resource schema.
- Implemented resource-specific conditional validation.
- Added tag normalization and duplicate tag removal.
- Configured immutable ownership and resource type fields.
- Implemented compound and partial unique indexes.
- Added automatic timestamps and default field values.

### Files Involved

- server/src/models/Resource.js

### Review and Improvements

During a code review assisted by ChatGPT, I identified several
areas requiring improvement in the generated implementation.

| Area | Finding | Improvement |
| --- | --- | --- |
| Note validation | Missing content could bypass custom validation | Added conditional required validation |
| Tag validation | Non-array inputs could be automatically converted | Disabled automatic non-array casting |
| Equality comparisons | Loose equality conflicted with ESLint rules | Replaced with strict equality |
| Database indexing | Compound index matched retrieval requirements | Retained implementation |
| Duplicate prevention | Partial unique index supported multiple notes | Retained for database testing |

### Verification

- Successfully executed frontend and backend ESLint checks.
- Verified consistent formatting using Prettier.
- Reviewed the index definitions against the documented architecture.

### Automated Testing and Independent Verification

I executed 29 automated tests locally to verify the Resource
model implementation and its database constraints.

The test suite was prepared with ChatGPT assistance using
Node.js's built-in test runner and mongodb-memory-server-core.

| Test Category | Passed | Failed |
| --- | --- | --- |
| Schema validation | 24 | 0 |
| MongoDB integration | 5 | 0 |
| Total | 29 | 0 |

The tests verified:

- Required fields and resource-specific validation.
- Empty and whitespace-only note rejection.
- URL validation and YouTube video ID validation.
- Tag normalization and duplicate removal.
- Default resource properties.
- Multiple notes belonging to the same user.
- Duplicate URL prevention for individual users.
- Independent URL storage across different users.
- Duplicate prevention during resource updates.

Database integration tests were executed using an isolated
MongoDB instance without affecting the Atlas application database.

### Final Verification Outcome

All 29 automated tests passed successfully in my local
development environment.

This activity demonstrated the importance of reviewing
AI-generated implementations, identifying validation gaps
and independently verifying database behaviour before
integrating the model with backend APIs.

### Outcome

The Resource model now provides a shared structure for four
resource types with conditional validation, tag normalization,
ownership fields and database index definitions.