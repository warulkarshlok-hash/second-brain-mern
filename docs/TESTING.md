# Resource model tests

Run these commands from the repository root with Node.js 24 and npm.

```sh
npm ci --prefix server
npm test
```

The first integration run downloads a MongoDB binary for the local platform. No Atlas credentials, running API or .env file are required. The tests start a temporary MongoDB 7.0.24 process, wait for the Mongoose indexes to build and stop it after testing.

For the 24 schema checks alone, run `npm run test:unit --prefix server`. These checks work without a MongoDB binary.

| File                                | Checks | Coverage                                                                                                               |
| ----------------------------------- | -----: | ---------------------------------------------------------------------------------------------------------------------- |
| server/tests/resource.test.js       |     24 | All four resource types, defaults, multiline notes, profile tags, length limits, URL fields and conditional validation |
| server/tests/resource-index.test.js |      5 | Listing index order, two notes for one owner, duplicate inserts and edits, same URL under different owners             |

The integration tests supply comparison keys directly. The service will need separate tests for deriving these keys from real URLs. The two-owner case checks index behaviour only.

## Verification record

The test suite was initially prepared and executed in an
isolated Linux environment with ChatGPT assistance.

I subsequently executed the complete test suite independently
on my local Windows development environment using Node.js.

All 29 automated tests passed successfully in both environments.

### Local Test Results

| Metric | Result |
| --- | --- |
| Total tests | 29 |
| Passed | 29 |
| Failed | 0 |
| Skipped | 0 |
| Testing framework | Node.js Test Runner |
| Database | Temporary MongoDB instance |

## Authentication tests

Authentication tests use Node's built-in test runner and are
included in the existing `npm test` command. The runner starts
a local HTTPS issuer that provides OIDC discovery metadata and
a JWKS endpoint. Tests create ephemeral RSA signing keys and
locally signed JWTs, then exercise the real backend JWT
verification middleware, including invalid signatures,
expired tokens, incorrect issuer and audience, user identity,
machine identities and missing or invalid subjects.

The runner creates a temporary test CA and supplies it to the
child Node test process with `NODE_EXTRA_CA_CERTS` before that
process starts. TLS verification remains enabled; the CA is
not installed on the machine or applied to the parent process.
The test runner stops its local issuer and removes its
temporary certificate files. Authentication tests import the
Express app rather than starting the API entry point, so they
do not connect to MongoDB Atlas. They use no live Auth0 sign-in,
real credentials or real access tokens. Resource index tests
continue using their isolated temporary MongoDB instance.

### Confirmed automated results

| Test group | Tests | Passed |
| --- | ---: | ---: |
| Resource validation | 24 | 24 |
| Resource database indexes | 5 | 5 |
| Authentication | 18 | 18 |
| **Total** | **47** | **47** |

**Failed:** 0  
**Skipped:** 0

The developer reports that the complete automated suite passed
with these results. Automated backend tests do not exercise
the Auth0-hosted login page or browser session restoration.

### Manual API and frontend verification

The developer manually observed the following behavior in the
tested browser:

- The public health endpoint returns 200 without a token.
- A missing or invalid access token returns 401.
- An unknown endpoint returns 404.
- Auth0 login and logout complete successfully.
- The authenticated workspace displays the user's identity.
- The profile avatar displays correctly.
- Session restoration works after permitting third-party
  cookies in that browser.

These are manual observations, not automated frontend or full
end-to-end tests. Auth0 session restoration can be restricted
by browser third-party cookie settings; behavior may differ
between browsers and configurations. These results do not
establish browser-independent persistence or complete
production readiness.
