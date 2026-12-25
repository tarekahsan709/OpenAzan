# Architecture

Two things run. A **website** on Vercel serves listeners and admins. An **azan service** on AWS
wakes up every minute and answers Alexa. They never call each other: both use the same rules
and the same Postgres database, so a website that is down doesn't stop an azan.

```mermaid
flowchart LR
  listener([Listener]) --> web[Website and admin panel]
  admin([Admin]) --> web
  web --> db[(Postgres)]
  web --> storage[(Recordings)]
  clock[Planner and sender] --> db
  clock -- "motion" --> alexa[Alexa]
  alexa -- "routine opens the skill" --> skill[Skill functions]
  skill --> db
  skill -- "link to the recording" --> alexa
  storage --> echo([Echo])
  alexa --> echo
```

## Packages

Each package may import what lies below it. The rules sit at the bottom and use no vendor's
code, so they can be tested in milliseconds and the vendors can be replaced.

```mermaid
flowchart TD
  web[apps/web] --> composition
  azan[services/azan] --> composition
  composition --> adapters
  composition --> config
  adapters --> core
  config --> core
  core --> times
```

A package can only import what its `package.json` lists, which enforces this. Inside
`packages/core`, lint keeps the `domain` layer from importing the `application` layer.

| Where                  | What belongs there                                               |
| ---------------------- | ---------------------------------------------------------------- |
| `core/src/domain`      | What to do next for an azan, and when. Pure functions and types  |
| `core/src/application` | Use cases, and `ports.ts`: what they need from the outside world |
| `adapters`             | One implementation of each port, on top of a vendor's service    |
| `composition`          | Connects use cases to adapters, for the website and the service  |

Two vendors shape the code around them, so they stay where they are used: Payload in
`apps/web/src/admin`, and Alexa's own SDK in `services/azan/src/skill`.

## The life of one azan

`nextStep` in `core/src/domain/play.ts` decides everything below. It is a pure function, so to
understand the timing, read that one function and its tests.

| Time after prayer | What happens                                                            |
| ----------------- | ----------------------------------------------------------------------- |
| 0 s               | The sensor reports motion, which starts the routine                     |
| 30 s              | The sensor reports no motion, the shortest gap Amazon allows            |
| 60 s              | One retry, but only if no speaker has opened the skill                  |
| 3 min             | The azan is closed as `played` or `missed`. Nothing is sent after this  |
| then              | Speakers that have just gone silent are noted, and the listener is told |

A test from the website is the same thing with one trip and one minute of patience.

## Three kinds of account

| Who      | Signs in with                                                         | Where                                 |
| -------- | --------------------------------------------------------------------- | ------------------------------------- |
| Listener | Amazon. We keep a hash of the account ID                              | `apps/web/src/app/auth/sign-in`       |
| Admin    | A password and a code from their phone, by invitation only            | `apps/web/src/admin`                  |
| Alexa    | A token we give it for one listener. Here **we** are the OAuth server | `apps/web/src/server/account-linking` |

Connecting Alexa from the website takes one press, but a lot happens:

```mermaid
sequenceDiagram
  participant L as Listener
  participant W as Website
  participant A as Amazon
  participant S as Skill function
  L->>W: Connect Alexa
  W->>A: May we turn the skill on?
  A->>L: Asks for permission
  L->>A: Allow
  A->>W: Code from Amazon
  W->>A: Turn the skill on, with a code of ours
  A->>W: Swaps our code for our token
  A->>S: Here is a code for sending sensor events
  S->>A: Swaps it for credentials, and stores them encrypted
```

Someone who starts in the Alexa app instead arrives at `/oauth/authorize` and gets the same
result.

## Two sets of tables

The azan service owns the `azan` schema, written with Drizzle. The admin panel owns the `admin`
schema, managed by Payload. When an admin saves the Azan or Timing page, a hook **publishes**:
it copies the result into the `azan` schema. The service never reads the panel's own tables,
so the panel can be replaced or upgraded without touching how azans play.

## Decisions

**The sender looks ahead and waits.** AWS starts an "every minute" job at any second within the
minute. Each run therefore finds what falls due in the next 75 seconds and waits for the exact
moment. Runs overlap by 15 seconds so nothing falls between them.

**Claim, then send.** A run records a trip in the database before it tells Alexa. Only one of
two overlapping runs can do that, so an azan never starts twice. If the message is then lost,
the retry covers it. Clearing the sensor works the other way round: it is sent first and
repeated until it succeeds, because a sensor stuck on "motion" would make the next azan late.

**A speaker's own report is the only proof.** "Sent" and "played" are separate facts. An azan
counts as played only when Alexa sends `PlaybackStarted`. A speaker is only called silent if
Alexa had accepted the trip, because otherwise the fault isn't in anyone's living room.

**One sensor for each listener, one routine for each Echo.** All their Echos start together, and
adding an Echo needs nothing from us.

**A new timing starts at the next Fajr.** Changing the calculation in the middle of a day could
play a prayer twice or skip one.

**Alexa's tokens last 30 days.** Alexa can't play an azan without one, so a short life would let
an outage of the website silence people. Every use is checked against the database, so
deleting an account still takes effect at once.

**Functions open their own database connections.** AWS freezes a function between requests,
which breaks idle connections, so each request opens a new one and closes it.

**State lives in the address.** Setup, the city search and a running test all work through links
and forms. Back, reload and a slow phone behave as people expect, and there is little
JavaScript to go wrong.

**The stand-ins are tested too.** The in-memory stores for listeners, speakers, links and plays
pass the same tests as the Postgres ones, so the fast tests can be trusted. The pretend Amazon
in `tools/dev` drives the real handlers.

**In the far north, the sun may not rise or set.** Prayer times then follow the nearest latitude
where it does, so there are always five. Local mosques may do it differently.

**One listener's trouble stays theirs.** The planner and the sender catch errors listener by
listener. The planner also starts with whoever has waited longest, so it reaches everyone.

**Nothing identifies a listener in the logs.** Our own code never logs tokens, email addresses,
account IDs or device IDs. Database and mail errors can quote them, so `withoutQueryValues`
and `SmtpAlertMailer` keep only the error's codes.
