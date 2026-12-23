# Second Brain

**Capture today. Discover when you want.**

Second Brain is a full-stack personal knowledge management application that brings notes, bookmarks, articles and YouTube videos into a single, searchable workspace. Users can instantly capture resources, organize them with tags and favourites, and retrieve information through keyword search and combined filters. Each user has a private, authenticated library accessible across desktop and mobile devices.

## 🚀 Live Application

**[Open Second Brain](https://mysecondbrainapp.vercel.app)** · [Quick Overview](#quick-overview) · [Project Architecture](#project-architecture) · [Setup](#installation-and-setup) · [API](#api-overview) · [Testing](#testing)

The landing page shows a sample workspace. Sign in to start your own library. The first API request after inactivity can take around a minute while the free Render instance starts up.

## Quick Overview

[![All Resources in light mode with a YouTube video, a note, a LinkedIn profile and an article](docs/screenshots/resource-library.webp)](docs/screenshots/resource-library.webp)

Select a screenshot to open it at full size.

<table>
  <tr>
    <th width="50%">Landing page</th>
    <th width="50%">Search in dark mode</th>
  </tr>
  <tr>
    <td><a href="docs/screenshots/landing.webp"><img src="docs/screenshots/landing.webp" alt="Landing page with the sample workspace and four resource types" width="100%"></a></td>
    <td><a href="docs/screenshots/search-dark.webp"><img src="docs/screenshots/search-dark.webp" alt="Searching for different returns the saved article Different Ways Of Thinking" width="100%"></a></td>
  </tr>
  <tr>
    <th>Add a resource</th>
    <th>Quick Capture on mobile</th>
  </tr>
  <tr>
    <td align="center"><a href="docs/screenshots/add-resource.webp"><img src="docs/screenshots/add-resource.webp" alt="Note editor with resource type selection, title and content fields" width="64%"></a></td>
    <td align="center"><a href="docs/screenshots/mobile-dashboard.webp"><img src="docs/screenshots/mobile-dashboard.webp" alt="Mobile dashboard with search and the Quick Capture form" width="39%"></a></td>
  </tr>
</table>

More mobile views · [Library counts](docs/screenshots/mobile-counts.webp) · [Recent resources](docs/screenshots/mobile-recent.webp)

## ✨ Key Features

- **Quick Capture** saves a URL to the Inbox and recognizes supported YouTube videos. You can add context later.
- **One library** holds standalone notes, profile links, annotated articles and videos. Edit any item or delete it after confirmation.
- **Inbox and Favourites** work independently. Organizing a resource removes it from the Inbox without changing its favourite status.
- **Search and filters** combine a phrase, type and tag. Sort results by date and revisit previous filters with the browser's Back and Forward buttons.
- **Responsive dashboard** shows recent resources and counts by type, with light and dark themes.

### Try it in a minute

1. Sign in and paste a tutorial URL into **Quick Capture**. The link goes to your Inbox. Supported YouTube videos are recognized automatically.
2. Edit the item, add the tag `dsa` and write “sliding window” in the description. Mark it **Organized**. It leaves the Inbox and stays in All Resources.
3. Press **Ctrl + K** or **Cmd + K**, search for `sliding window` and filter by type or tag. Star the result to keep it in **Favourites**.

## Technology Stack

| Layer    | Technology                                 | Responsibility                                                                     |
| -------- | ------------------------------------------ | ---------------------------------------------------------------------------------- |
| Client   | React 19, Vite, React Router, Tailwind CSS | Dashboard, resource forms, search and filtered library views                       |
| Identity | Auth0                                      | Universal Login, logout and session renewal                                        |
| API      | Node.js 24, Express 5                      | Verify access tokens, validate input and restrict operations to the signed-in user |
| Database | MongoDB Atlas, Mongoose                    | Store resources and enforce per-user URL uniqueness                                |
| Hosting  | Vercel, Render                             | Serve the React app and run the API independently                                  |

<a id="project-architecture"></a>

## 📁 Project Architecture

The React client and Express API share one repository. Each has its own dependencies, environment template and deployment configuration. The tree highlights the main files and directories.

```text
second-brain-mern/
├── package.json                    # Run both apps and shared checks
├── .gitignore                      # Exclude secrets and build output
├── README.md                       # Project guide
│
├── client/                         # React + Vite on Vercel
│   ├── .env.example                # Public Auth0 and API settings
│   ├── package.json                # Client scripts and dependencies
│   ├── vite.config.js              # Build configuration
│   ├── vercel.json                 # Support direct visits to client routes
│   └── src/
│       ├── main.jsx                # React entry point and providers
│       ├── App.jsx                 # Landing page and lazy workspace
│       ├── index.css               # Global styles and theme variables
│       ├── auth/AuthProvider.jsx   # Auth0 configuration
│       ├── api/                    # Identity, dashboard and resource requests
│       ├── components/             # Layout, forms, cards and dialogs
│       ├── hooks/                  # Dashboard and library data
│       ├── utils/resourceQuery.js  # Search and filter parameters
│       └── pages/
│           ├── Dashboard.jsx       # Quick Capture, counts and recent items
│           └── LibraryPage.jsx     # All Resources and filtered views
│
├── server/                         # Node.js + Express on Render
│   ├── .env.example                # Database, issuer and origin settings
│   ├── package.json                # API scripts and dependencies
│   ├── src/
│   │   ├── server.js               # Validate settings and start the API
│   │   ├── app.js                  # Express routes and error handling
│   │   ├── config/db.js            # MongoDB connection
│   │   ├── middleware/auth.js      # Verify access tokens and user identity
│   │   ├── routes/                 # Dashboard and resource endpoints
│   │   ├── controllers/            # HTTP requests and responses
│   │   ├── services/               # Ownership checks, filtering and counts
│   │   └── models/Resource.js      # Mongoose schema and indexes
│   └── tests/                      # Backend unit and integration tests
│
└── docs/
    ├── ARCHITECTURE.md             # Data model and API design
    ├── CODE0_USAGE.md              # Five development activities
    ├── PROJECT_PLAN.md             # Workflows and acceptance checks
    ├── TESTING.md                  # Test results and limitations
    └── screenshots/                # Desktop and mobile views
```

**One library, four resource types.** A single collection lets search cover titles, descriptions, note content and tags. A partial unique index prevents duplicate links for one owner while allowing multiple notes without URLs. Two people can save the same link independently.

**Account isolation.** Express derives ownership from the verified token subject. Queries use that identity for individual records, search results and dashboard totals. Requesting another user's resource by ID returns `404`.

See the [architecture guide and API contract](docs/ARCHITECTURE.md) and the [project plan and acceptance checks](docs/PROJECT_PLAN.md).

## 🧹 Code Quality and Maintainability

| Practice | Implementation |
|---|---|
| ESLint | Identifies potential bugs, incorrect React Hooks usage and coding convention violations. |
| Prettier | Maintains consistent formatting across the codebase. |
| Modular Architecture | Separates routes, controllers, services, middleware and database models. |
| Reusable Components | Shares resource forms, cards and library views across multiple workflows. |
| Automated Testing | 163 passing backend tests covering authentication, validation, database operations and resource management. |
| Version Control | 30 incremental commits documenting development, debugging, testing and deployment. |

## Installation and Setup

Use Node.js 24, npm, a MongoDB database and an Auth0 tenant. To run only the backend tests, skip to [Testing](#testing).

### 1. Install dependencies

```sh
git clone https://github.com/warulkarshlok-hash/second-brain-mern.git
cd second-brain-mern
npm ci
npm ci --prefix client
npm ci --prefix server
```

### 2. Configure Auth0 and MongoDB

- Create an Auth0 **Single Page Application**. Add `http://localhost:5173` to Allowed Callback URLs, Allowed Logout URLs and Allowed Web Origins.
- Register an Auth0 API with RS256 signing. Authorize the application for that API. Use its identifier as the audience in both environment files.
- Enable the Authorization Code and Refresh Token grants, refresh token rotation for the application and Allow Offline Access for the API.
- For Atlas, create a database user and allow your development IP address. Use the database connection string in the server configuration.

### 3. Create the environment files

Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`. Replace the example values with your own settings. Keep both `.env` files out of Git. Values prefixed with `VITE_` are available to the browser.

**`server/.env`**

```dotenv
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>/secondbrain?retryWrites=true&w=majority
AUTH0_ISSUER_BASE_URL=https://your-domain.auth0.com/
AUTH0_AUDIENCE=https://api.secondbrain-mern.app
```

**`client/.env`**

```dotenv
VITE_AUTH0_DOMAIN=your-domain.auth0.com
VITE_AUTH0_CLIENT_ID=your-client-id
VITE_AUTH0_AUDIENCE=https://api.secondbrain-mern.app
VITE_API_BASE_URL=http://localhost:5000/api
```

The audience identifies the API in Auth0. The base URL tells the browser where to send requests. Keep the `/api` suffix on the base URL.

### 4. Start both applications

From the repository root, run

```sh
npm run dev
```

Open the [local client](http://localhost:5173) and check [API health](http://localhost:5000/api/health). The API connects to MongoDB before it starts listening.

## API Overview

[Check the live API](https://second-brain-mern.onrender.com/api/health) with a public health request. All other endpoints below require an Auth0 API access token in the `Authorization: Bearer <access_token>` header.

| Request                     | Successful response                                                                     |
| --------------------------- | --------------------------------------------------------------------------------------- |
| `GET /api/health`           | `200` with a public health message                                                      |
| `GET /api/auth/me`          | `200` with the verified user ID                                                         |
| `POST /api/resources`       | `201` with the created resource                                                         |
| `GET /api/resources`        | `200` with items, page, limit and filtered total                                        |
| `GET /api/resources/:id`    | `200` with one owned resource                                                           |
| `PATCH /api/resources/:id`  | `200` with the updated resource                                                         |
| `DELETE /api/resources/:id` | `204` with an empty body                                                                |
| `GET /api/dashboard/stats`  | `200` with counts by type, Inbox and Favourites totals, and up to five recent resources |

For example, this request finds the newest videos tagged `dsa` that match “sliding window” in the signed-in user's library.

```http
GET /api/resources?q=sliding%20window&type=youtube&tag=dsa&sort=newest&page=1&limit=12
```

Invalid input returns `400`, a missing or invalid token returns `401` and a duplicate URL returns `409`. See [error handling and limits](docs/ARCHITECTURE.md#failure-handling-and-limits) for the full list.

## Testing

The recorded Windows run passed **163 backend tests** with zero failures or skips. The suite covers token validation, account isolation, resource operations, dashboard counts, URL handling and database indexes. I checked the deployed sign-in, resource and refresh flows manually.

| Root command           | Purpose                                              |
| ---------------------- | ---------------------------------------------------- |
| `npm test`             | Run the backend suite after `npm ci --prefix server` |
| `npm run lint`         | Lint the client and server                           |
| `npm run format:check` | Check formatting with Prettier                       |
| `npm run build`        | Build the client into `client/dist`                  |

Tests use a temporary MongoDB instance and a local HTTPS issuer. The first integration run downloads a MongoDB binary. No live credentials are required. See [test results and limitations](docs/TESTING.md) for the full breakdown.

## AI-Assisted Development and Code0 Experience

I used Code0 in VS Code for five parts of the project. The most useful review came when a suggested sparse index raised a question about notes without URLs. I switched to a partial index and verified that one account could save multiple notes while duplicate links were still rejected.

| Task           | Code0 contribution                                      | My verification                                                |
| -------------- | ------------------------------------------------------- | -------------------------------------------------------------- |
| Planning       | Proposed the resource model and API structure           | Traced capture and retrieval through the planned views         |
| MongoDB        | Helped implement startup, schema validation and indexes | Tested connection failures, multiple notes and duplicate links |
| Authentication | Integrated Auth0 and the identity endpoint              | Ran tests with valid, expired and incorrectly signed tokens    |
| Resource forms | Shared creation and editing across views                | Checked form behaviour and responsive layouts                  |
| Search         | Connected search, tags, sorting and URL state           | Tested combined filters, typing pauses and browser navigation  |

I also used ChatGPT for review and debugging and GitHub Copilot directly for later refinements. The [development log](docs/CODE0_USAGE.md) records suggestions, corrections and outcomes.

## 🛡️ Security Architecture
- Authentication: Auth0 Universal Login handles user authentication and session management.
- Token Verification: Express validates JWT signatures, issuer, audience and expiration using Auth0's public signing keys.
- User Data Isolation: Database operations are scoped to the authenticated user's verified identity.
- Input Validation: Server-side validation enforces resource-specific constraints and rejects unsupported inputs.
- Secret Management: Sensitive configuration remains in server-side environment variables.
- Session Persistence: Refresh token rotation supports session renewal across page refreshes.
- Error Handling: Consistent API responses prevent internal implementation details from being exposed.

## Known Limitations

- Search matches literal text. A phrase must appear in a saved field or tag.
- The Auth0 SDK uses local storage for session persistence. Scripts running on the application origin can access this storage. Renewal after token expiry remains a separate verification step.
- Browser workflows are checked manually. The automated suite covers the backend.

## 📚 Documentation

Detailed project documentation is available in the `docs/` directory.

| Document | Description |
| --- | --- |
| [Project Plan](docs/PROJECT_PLAN.md) | Problem statement, development milestones, core workflows and acceptance criteria. |
| [System Architecture](docs/ARCHITECTURE.md) | Application structure, database design, API contracts and engineering decisions. |
| [Testing Report](docs/TESTING.md) | Automated test results, manual verification, debugging and known limitations. |
| [Code0 Development Log](docs/CODE0_USAGE.md) | Five development activities, AI-assisted implementation, independent verification and outcomes. |

## Author

Built by [Shlok Warulkar](https://github.com/warulkarshlok-hash) · [Live app](https://mysecondbrainapp.vercel.app) · [API health](https://second-brain-mern.onrender.com/api/health)
