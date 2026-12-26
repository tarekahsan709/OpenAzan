# Contributing

Thank you for helping. Small, focused pull requests are the easiest to review. By opening one
you agree to share your work under the [MIT licence](LICENSE).

## Set up

```sh
pnpm install
cp .env.example .env
pnpm dev
```

The [README](README.md#try-it) lists what is running where. Everything it stores is in `.dev`,
so delete that folder to start afresh.

## Before you open a pull request

```sh
pnpm format         # tidy up
pnpm check          # formatting, lint, types and tests
pnpm build && pnpm test:browser   # if you changed a page or the setup
```

The browser tests need Chrome once: `pnpm --filter @openazan/web exec playwright install chromium`.

If you changed a database table or something in the admin panel, run `pnpm generate`. It writes
the migration and the types, and you commit both. While an update rolls out, the old version
runs on the new tables for a few minutes, so never remove a column that it still uses.

GitHub runs all of this again, and also starts the Docker image the way a server does. To try that
yourself: `docker build --tag openazan . && OPENAZAN_IMAGE=openazan ./tools/smoke-test.sh`.

## How we write code

- **Keep functions small.** Each does one thing, in at most 40 lines, and a file has at most 250.
  Lint checks both. When a component grows, give its parts names of their own, as the sections in
  `apps/web/src/listener/settings` do.
- **Keep rules in the domain.** If a change is about when or whether an azan plays, it belongs
  in `packages/core/src/domain`, with a test beside the others.
- **Reach the outside world through a port.** Add it to `application/ports`, write the
  adapter in `packages/adapters`, and connect the two in `packages/composition`. The
  [architecture guide](docs/ARCHITECTURE.md) explains why.
- **Name things for what they mean**, such as `claimTrip`, not for how they work.
- **Comment on why, not what.** Link to Amazon's documentation when a rule comes from there.
- **Test what matters.** Write a test if a mistake would cost someone an azan, their data or their
  account. Leave out tests for wording, layout and wiring. A test's name should read as a fact
  about OpenAzan.
- **Check data at the edges.** Parse anything from outside with a schema, then trust its type.
- **Never log tokens, email addresses, account IDs or device IDs.**

## How we write words

- Say what something does for the person reading, not how it is built: "speaker", not
  "endpoint".
- A message about a problem says what to do next.
- Every message is in both `en.json` and `ar.json`. A test fails if one is missing. If you
  don't write Arabic, say so in the pull request and someone will help.

## Good places to start

- **Read the Arabic.** It was not written by a native speaker, so corrections are welcome.
- **Compare prayer times.** Check a city you know against its mosque's timetable, and open an
  issue if they differ by more than a couple of minutes.
- **Add a language.** The website's words are in `apps/web/src/i18n/messages`, and the skill's
  in `services/azan/src/skill/speech.ts` and `skill-package/src`.

## Releases

`main` is always ready to run. For a release, move what is under "Unreleased" in the
[changelog](CHANGELOG.md) to a new version, and push a tag such as `v1.0.0`. GitHub then publishes
an image with that number.

## Recordings

Please don't add azan recordings to the repository. A recitation can belong to its muezzin or
broadcaster, even if it is easy to find online.
