# Looking after OpenAzan

## Know when something is wrong

`/api/health` answers `200` while azans are going out, and `503` with a reason when they aren't.
Have a monitoring service call it every few minutes and message you. This matters more than any
other step here: if the sender stops, listeners hear nothing, and silence is easy to miss.

| Problem                | What it means                                                 | What to do                                                                             |
| ---------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `sender-stopped`       | The sender hasn't run for five minutes                        | Look at the Sender function's logs in CloudWatch                                       |
| `planner-stopped`      | The planner hasn't run for an hour                            | Look at the Planner function's logs. Planned azans still play for two days             |
| `nothing-plays`        | At least 20 azans went out in a day and no speaker played one | Play a test yourself. Then check the skill in the developer console, and the recording |
| `no-timing`            | No one has saved the Timing page                              | Save it                                                                                |
| `no-recording`         | No recording is on air                                        | Choose one under Azan                                                                  |
| `database-unreachable` | The website can't reach the database                          | Check the provider's status page and your limits                                       |

The dashboard in the admin panel shows the same, plus how many azans played in the last week and
how long the slowest took. It also counts listeners without planned azans, which should be zero.
A sudden rise in missed azans across many listeners usually points to
Amazon.

## Keep crowds out

The city search uses a free service that others need too, and every page costs you something. Add
a rule in your host's firewall that allows one address about 300 requests a minute. On Vercel
that is [rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting), under
**Firewall**. Leave out paths that start with `/oauth/`: Alexa calls those for all listeners from
a few addresses.

The admin panel has its own limit. Five wrong passwords lock an account for 15 minutes.

## Update

Pick a quiet moment between two prayers. The database has to be updated before the functions on
AWS, and Vercel does that when it deploys the website:

1. Bring the new version into your own copy of the repository, and push it to `main`.
2. Wait until Vercel shows that deployment as ready.
3. Update the functions:

   ```sh
   pnpm install
   pnpm deploy:aws
   ```

## Back up

Turn on daily backups with your database provider, and try restoring one before you need to.
Recordings are only in your bucket, so keep the originals somewhere else as well.

Deleted listeners stay in old backups until those expire. Keep backups for 30 days at most, or
change the privacy policy to match.

## Change a secret

| Secret                                       | What happens when you change it                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `APP_SECRET`                                 | Everyone is signed out, and **every listener has to connect Alexa again**. They get an email when their next azan is due |
| `ACCOUNT_LINKING_SECRET`                     | Nothing, if you upload the account linking file again right away                                                         |
| `ALEXA_CLIENT_SECRET`, `LOGIN_CLIENT_SECRET` | Nothing, once both places have the new one                                                                               |
| Database, storage and SMTP                   | Nothing, once both places have the new one                                                                               |

After any change, update Vercel and deploy, then run `pnpm config:push`. The functions on AWS
pick up the new settings within five minutes.

Change `APP_SECRET` only if it has leaked. It encrypts the listeners' Alexa credentials.

## Help a listener

Owners can look someone up under **Listeners**, by the email address of their Amazon account. It
shows how far their setup got and whether their azans play. If they ask you to delete their
data, do it there, or point them to **Settings**.

## Help an admin

- **Forgotten password:** "Forgot password" on the sign-in page.
- **New or lost phone:** another owner deletes the account and invites them again. If you are the only
  owner, clear your second factor in the database, then sign in and set it up again:

  ```sql
  update admin.admins set totp_secret = null where email = 'you@example.com';
  ```

- **Too many wrong tries:** the account opens again after 15 minutes, or an owner can unlock it.

## What it can carry

One run of the sender handles everything due in its minute, and works on 200 homes at the same
time. A big city's Maghrib is the busiest moment, because everyone there shares it. Before you
have more than about a hundred listeners, raise the AWS limit in
[step 6 of the setup guide](SETUP.md#6-put-the-azan-service-online). Watch "Slowest
start" on the dashboard as you grow. If it climbs, look at the database first.

City searches go to Open-Meteo, whose free service is for non-commercial use. Results are kept
for a month, so the same search is only sent once.
