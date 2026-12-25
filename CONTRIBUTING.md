# Contributing

Thank you for helping. Small, focused pull requests are the easiest to review.

## Before you open a pull request

```sh
pnpm format   # tidy up
pnpm check    # formatting, lint, types and tests, exactly as CI runs them
```

## How we write code

- **Keep rules in the domain.** If a change is about when or whether an azan plays, it belongs
  in `services/azan/src/domain`, with a test beside the others. The
  [architecture guide](docs/ARCHITECTURE.md) explains the layers, and lint enforces them.
- **Reach the outside world through a port.** Add it to `application/ports.ts`, write the
  adapter, and connect the two in `composition.ts`.
- **Name things for what they mean**, such as `claimTrip`, not for how they work.
- **Comment on why, not what.** Link to Amazon's documentation when a rule comes from there.
- **Test behaviour, not wiring.** A test's name should read as a fact about OpenAzan.
- **Check data at the edges.** Parse anything from outside with a schema, then trust its type.
- **Never log tokens, account IDs or device IDs.**

## Good places to start

- **Add a language.** The skill speaks only English. Its words are all in
  `entrypoints/skill/speech.ts`, and what people say to it is in `skill-package/src`.
- **Compare prayer times.** Check a city you know against its mosque's timetable, and open an
  issue if they differ by more than a couple of minutes.

## Recordings

Please don't add azan recordings to the repository. A recitation can belong to its muezzin or
broadcaster, even if it is easy to find online.
