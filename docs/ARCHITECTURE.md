# Architecture

The azan service is built in layers. Inner layers hold the rules and know nothing about Alexa
or AWS, so the rules can be tested in milliseconds and the vendors can be replaced.

```mermaid
flowchart LR
  entrypoints["entrypoints<br/>Lambda handlers"] --> application
  adapters["adapters<br/>DynamoDB, S3, Alexa"] --> application["application<br/>use cases and ports"]
  application --> domain["domain<br/>rules about one azan"]
  domain --> times["@openazan/times"]
```

| Layer         | Holds                                                  | May import                 |
| ------------- | ------------------------------------------------------ | -------------------------- |
| `domain`      | What to do next for an azan, and when                  | `@openazan/times`          |
| `application` | Use cases, and `ports.ts`: what they need from outside | `domain`                   |
| `adapters`    | One implementation of each port                        | `application`, vendor SDKs |
| `entrypoints` | Translate a Lambda event into a use case call and back | Anything                   |

`composition.ts` is the only file that connects use cases to adapters. ESLint fails the build
if an import points the wrong way.

## The life of one azan

`nextStep` in `domain/play.ts` decides everything below. It is a pure function, so to
understand the timing, read that one function and its tests.

| Time after prayer | What happens                                                           |
| ----------------- | ---------------------------------------------------------------------- |
| 0 s               | The sensor reports motion, which starts the routine                    |
| 30 s              | The sensor reports no motion, the shortest gap Amazon allows           |
| 60 s              | One retry, but only if no speaker in the home has opened the skill     |
| 3 min             | The azan is closed as `played` or `missed`; nothing is sent after this |

## Decisions

**The sender looks ahead and waits.** AWS starts an "every minute" job at any second within the
minute. Each run therefore finds what falls due in the next 75 seconds and waits for the exact
moment. Runs overlap by 15 seconds so nothing falls between them.

**Claim, then send.** A run records a trip in the database before it tells Alexa. Only one of
two overlapping runs can do that, so an azan never starts twice. If the message is then lost,
the retry covers it. Clearing the sensor works the other way round: it is sent first and
repeated until it succeeds, because a sensor stuck on "motion" would make the next azan late.

**A speaker's own report is the only proof.** "Sent" and "played" are separate facts. An azan
counts as played only when Alexa sends `PlaybackStarted`.

**Homes have opaque IDs.** A home's ID is a one-way hash of its Amazon account ID, which we never
store. Logs never contain tokens, account IDs or device IDs.

**Test doubles are tested.** The in-memory play store and the DynamoDB one pass the same tests,
so the fast tests can be trusted.

**DynamoDB and S3 for now.** They deploy with the rest of the stack, which keeps phase 1 to one
command. Phase 2 brings the admin panel, and with it Postgres and Cloudflare R2, as new
adapters behind the same ports.
