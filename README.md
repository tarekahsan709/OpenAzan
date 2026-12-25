# OpenAzan

OpenAzan plays your chosen azan on Alexa speakers at every prayer time. Listeners set it up on
a website in four steps, and can see whether each azan really played. If a speaker goes
silent, they get one email about it.

![A listener's home page: the next prayer, the sun's path over their city, their Echos and the last seven days](docs/images/home.png)

> **Status: built, not yet proven on a real Echo.** The website, the admin panel and the azan
> service are complete and tested from end to end against a pretend Amazon. Still to come are
> a full week on real Echos and Amazon's certification of the skill. The
> [plan](docs/PLAN.md) has the details.

## How it works

1. A listener signs in with Amazon, picks a city and connects Alexa.
2. They save one routine per Echo: when the sensor **Prayer time** detects motion, open
   OpenAzan.
3. At each prayer time, OpenAzan tells Alexa that this virtual sensor has detected motion.
4. The routine opens the skill, which plays your recording. The Echo reports back that it
   started, and that is the only thing we count as played.

Whoever runs it uploads the recordings and chooses how prayer times are calculated in an admin
panel.

## Try it

You need Node.js 22.18 or later and [pnpm](https://pnpm.io). You don't need Docker, an Echo, or
an Amazon or AWS account.

```sh
pnpm install
cp .env.example .env
pnpm dev
```

| Address                | What is there                                                        |
| ---------------------- | -------------------------------------------------------------------- |
| `localhost:3000`       | The website. Sign in as anyone                                       |
| `localhost:3000/admin` | The admin panel. Open it once, and your invitation is in the mailbox |
| `localhost:1080`       | The mailbox: every email the app sends                               |
| `localhost:4000`       | Pretend Echos. Unplug one and see what happens                       |

## Run your own

[docs/SETUP.md](docs/SETUP.md) goes from accounts to your first azan on a real Echo.
[docs/OPERATIONS.md](docs/OPERATIONS.md) covers what comes after: watching it, updating it and
fixing it.

## Find your way around

| Folder                 | What it holds                                                         |
| ---------------------- | --------------------------------------------------------------------- |
| `packages/times`       | Prayer times for a place and a calculation rule                       |
| `packages/core`        | The rules and use cases, without any vendor's code                    |
| `packages/adapters`    | Connects them to Amazon, Postgres, storage, email and the city search |
| `packages/config`      | Reads and checks every setting                                        |
| `packages/composition` | The one place where all of the above meet                             |
| `apps/web`             | The website and the admin panel                                       |
| `services/azan`        | The functions on AWS: planner, sender and the two halves of the skill |
| `skill-package`        | The skill's manifest and voice model                                  |
| `infra`                | The AWS stacks                                                        |
| `tools/dev`            | The pretend Amazon and everything else `pnpm dev` starts              |

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how they fit together, and
[CONTRIBUTING.md](CONTRIBUTING.md) how to help.

## Thanks

Prayer times come from [adhan-js](https://github.com/batoulapps/adhan-js), the admin panel is
built on [Payload](https://payloadcms.com), and cities come from
[GeoNames](https://www.geonames.org) through [Open-Meteo](https://open-meteo.com).

OpenAzan isn't connected to Amazon. Alexa and Echo are Amazon's trademarks.

## Licence

[MIT](LICENSE). Recordings are not part of it: each belongs to whoever made it.
