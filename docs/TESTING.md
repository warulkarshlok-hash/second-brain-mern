# Second Brain — Testing and verification

The recorded backend run passed **163 of 163 tests**, with no failures, skips or cancellations. I ran the suite locally on Windows using Node.js 24. The browser checks below were manual.

## Reproduce the checks

Run the following from the repository root with Node.js 24 and npm.

### Backend suite

```sh
npm ci --prefix server
npm test
```

The first integration run downloads a MongoDB 7.0.24 binary for the local platform. Allow network access for that download. The suite starts its own temporary database and HTTPS issuer. It requires no Atlas credentials, live Auth0 sign-in, running API or application `.env` file.

To run only the 24 resource schema checks without downloading MongoDB, use the server dependencies installed above and run

```sh
npm run test:unit --prefix server
```

### Lint, formatting and production build

After installing the server dependencies, install the root and client dependencies and run

```sh
npm ci
npm ci --prefix client
npm run lint
npm run format:check
npm run build
```

The recorded run completed client and server linting without warnings, passed Prettier and produced a Vite production build. These results and the 163-test run preceded the final frontend session-storage change.

## Automated coverage

I grouped the individual results by behavior. The groups below count each test once.

| Area                                |  Passed | What the checks cover                                                                                                                |
| ----------------------------------- | ------: | ------------------------------------------------------------------------------------------------------------------------------------ |
| Authentication and public endpoints |      18 | Health endpoint, invalid tokens, issuer, audience, signature, expiry, subject validation, machine identities and unknown routes      |
| Resource API                        |      78 | Protected operations, validation, owner isolation, duplicate conflicts, filtering, search, sorting, pagination, updates and deletion |
| Quick Capture                       |       7 | URL-only input, profile links, YouTube detection, explicit types and invalid submissions                                             |
| Dashboard                           |       4 | Authentication, owner-specific counts, recent items and changes after edits or deletion                                              |
| MongoDB indexes                     |       5 | Listing order, multiple notes, duplicate inserts and updates, and the same URL under different owners                                |
| URL handling                        |      27 | HTTP and HTTPS validation, tracking parameters, meaningful query values, canonical YouTube URLs and misleading hostnames             |
| Resource schema                     |      24 | All four resource types, defaults, multiline notes, length limits, tags and conditional fields                                       |
| **Total**                           | **163** | **0 failed, 0 skipped, 0 cancelled**                                                                                                 |

### How the tests stay isolated

- **Database.** The integration runner starts a temporary MongoDB process, waits for Mongoose indexes to build and stops the process after testing. The index tests in `server/tests/resource-index.test.js` supply comparison keys directly. Separate URL and API tests check how real input becomes a comparison key.
- **Authentication.** A local HTTPS issuer serves discovery metadata and a JWKS endpoint. The tests generate temporary signing keys and use locally signed JWTs to exercise the Express verification middleware. The runner passes a temporary certificate authority to the child test process through `NODE_EXTRA_CA_CERTS`. TLS verification stays enabled. The runner removes the temporary certificates and stops the issuer afterward.
- **Ownership.** The API tests check that a second user cannot retrieve, update or delete another user's resource even with its ID. Separate tests check that lists, search totals and dashboard counts remain specific to the signed-in user.

### Earlier milestones

The original 24 schema tests in `server/tests/resource.test.js` and 5 index tests passed in an isolated Linux environment with ChatGPT assistance. I repeated those 29 checks independently on Windows. Adding 18 authentication and public endpoint checks brought the suite to 47. Both figures are milestones included in the 163-test total.

## Manual verification

I checked the API and browser workflows during development and repeated the main user flows on the [deployed application](https://mysecondbrainapp.vercel.app).

| Workflow                         | Observed result                                                                                                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API responses during development | Public health returned 200, missing or invalid credentials returned 401 on protected requests, and an unknown endpoint returned 404.                                                  |
| Account access                   | Signup, login and logout completed. The dashboard displayed my identity, avatar and saved resources.                                                                                  |
| Resource creation                | I saved a note, article, profile link and YouTube video.                                                                                                                              |
| Resource changes                 | I edited a resource, toggled favourites, moved an item between Inbox and Organized, and deleted a test item.                                                                          |
| Search and navigation            | Search, filters, sorting and Back/Forward navigation worked. After the focus fix, I could pause between keystrokes and continue typing.                                               |
| Layout and theme                 | I checked the dashboard, library and creation dialog in Chrome device emulation. The revised mobile layout kept the dashboard controls in view. I also checked light and dark themes. |
| Session restoration              | After the authentication change, I could refresh the protected resources page and stay signed in.                                                                                     |

## Problems found during deployment

### Database connection

The first Render build succeeded, but the API exited while connecting to Atlas. I added the service's outbound network ranges to the Atlas access list. The next deployment connected to MongoDB before starting the HTTP listener and reached Live status.

### Refreshing a protected route

Refreshing `/resources` displayed the landing page while the URL stayed unchanged. Temporarily allowing third-party cookies restored the session. I enabled offline access for the API, confirmed rotation was enabled, and configured the Auth0 React SDK to use refresh tokens and persistent local storage. I then retested page refresh.

### JavaScript bundle size

I compared the production build output as the authenticated workspace and router moved behind a lazy-loading boundary.

| Build stage          |   Main JS | Main JS gzip | Deferred workspace JS |
| -------------------- | --------: | -----------: | --------------------: |
| Before splitting     | 613.80 kB |    179.70 kB |                     — |
| Workspace deferred   | 528.04 kB |    158.83 kB |              93.53 kB |
| Router also deferred | 489.21 kB |    145.29 kB |             132.20 kB |

The main JavaScript bundle shrank by 20.3% before compression and 19.1% after gzip. The final build cleared the 500 kB warning. Signed-in users also download the workspace chunk. These measurements describe build output, not page-load time.

## Known limitations and remaining checks

- The free Render service can take time to wake after inactivity.
- Google may reuse an existing Google session after application logout, so the account chooser may not appear.
- The Auth0 SDK caches tokens in local storage. JavaScript running on the application origin can access that storage. Refresh token rotation does not eliminate the risk from cross-site scripting.
- A successful page reload demonstrates session persistence. Renewal after access-token expiry needs a separate check using a protected request.
- Mobile coverage here comes from Chrome device emulation. Physical-device testing and automated browser coverage are outside the recorded results.

See the [Code0 development log](CODE0_USAGE.md) for the implementation decisions behind these checks.
