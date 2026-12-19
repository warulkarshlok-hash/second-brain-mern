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

The integration tests supply comparison keys directly. The service will need separate tests for deriving these keys from real URLs. The two-owner case checks index behaviour only. API authorization and Auth0 require their own tests.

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
