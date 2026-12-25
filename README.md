# OpenAzan

OpenAzan plays your chosen azan on Alexa speakers at every prayer time. It keeps a record of
whether each azan really played, so a silent speaker doesn't go unnoticed.

> **Status: phase 1 of 5.** The azan service works in tests but hasn't yet been proven on a
> real Echo for a full week. There is no website or public Alexa skill yet. The
> [plan](docs/PLAN.md) covers what comes next.

## How it works

1. A planner calculates the next two days of prayer times.
2. At each prayer time, a virtual motion sensor in your Alexa account detects "motion".
3. That starts an Alexa routine you saved once, which opens the OpenAzan skill.
4. The skill plays your recording, and the Echo reports back that it started.

## Try it

You need an Echo, an Amazon developer account and an AWS account.
[docs/SETUP.md](docs/SETUP.md) takes you from a fresh clone to your first azan.

## Work on it

You need Node.js 22.18 or later and [pnpm](https://pnpm.io). No AWS or Amazon account is
needed to run the tests.

```sh
pnpm install
pnpm check
```

| Folder           | What it holds                                            |
| ---------------- | -------------------------------------------------------- |
| `packages/times` | Prayer times for a place and a calculation rule          |
| `services/azan`  | The planner, the every-minute sender and the Alexa skill |
| `skill-package`  | The skill's manifest and voice model                     |
| `infra`          | The AWS stack                                            |
| `docs`           | The plan, the architecture and the setup guide           |

Start with [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), then
[CONTRIBUTING.md](CONTRIBUTING.md).

## Thanks

Prayer times come from [adhan-js](https://github.com/batoulapps/adhan-js).

## Licence

No licence has been chosen yet, so please ask before reusing this code.
