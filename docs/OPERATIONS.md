# Looking after OpenAzan

## Know when something is wrong

`/api/health` answers `200` while azans are going out, and `503` with a reason when they aren't.
Have a monitoring service call it every few minutes and message you. This matters more than any
other step here: if the sender stops, listeners hear nothing, and silence is easy to miss.

| Problem                | What it means                          | What to do                                       |
| ---------------------- | -------------------------------------- | ------------------------------------------------ |
| `sender-stopped`       | The sender hasn't run for five minutes | Look at the Sender function's logs in CloudWatch |
| `no-timing`            | No one has saved the Timing page       | Save it                                          |
| `no-recording`         | No recording is on air                 | Choose one under Azan                            |
| `database-unreachable` | The website can't reach the database   | Check the provider's status page and your limits |

The dashboard in the admin panel shows the same, plus how many azans played in the last week and
how long the slowest took. A sudden rise in missed azans across many listeners usually points to
Amazon.

## Update

```sh
git pull
pnpm install
pnpm deploy:aws
```

Vercel deploys the website by itself when your copy of `main` changes, and updates the database
first. Pick a quiet moment between two prayers.

## Back up

Turn on daily backups with your database provider, and try restoring one before you need to.
Recordings are only in your bucket, so keep the originals somewhere else as well.

Deleted listeners stay in old backups until those expire. Keep backups for 30 days at most, or
change the privacy policy to match.

## Change a secret

| Secret                                       | What happens when you change it                                           |
| -------------------------------------------- | ------------------------------------------------------------------------- |
| `APP_SECRET`                                 | Everyone is signed out, and **every listener has to connect Alexa again** |
| `ACCOUNT_LINKING_SECRET`                     | Nothing, if you upload the account linking file again right away          |
| `ALEXA_CLIENT_SECRET`, `LOGIN_CLIENT_SECRET` | Nothing, once both places have the new one                                |
| Database, storage and SMTP                   | Nothing, once both places have the new one                                |

After any change, update Vercel and deploy, then run `pnpm config:push`. The functions on AWS
pick up the new settings within five minutes.

Change `APP_SECRET` only if it has leaked. It encrypts the listeners' Alexa credentials.

## Help a listener

Owners can look someone up under **Listeners**, by the email address of their Amazon account. It
shows how far their setup got and whether their azans play. If they ask you to delete their
data, do it there, or point them to **Settings**.

## Help an admin

- **Forgotten password:** "Forgot password" on the sign-in page.
- **Lost phone:** another owner deletes the account and invites them again. If you are the only
  owner, clear your second factor in the database, then sign in and set it up again:

  ```sql
  update admin.admins set totp_secret = null where email = 'you@example.com';
  ```

- **Too many wrong tries:** the account opens again after 15 minutes, or an owner can unlock it.

## What it can carry

The sender starts up to 200 azans at once, and one run handles everything due in its minute. A
big city's Maghrib is the busiest moment, because everyone there shares it. Watch "Slowest
start" on the dashboard as you grow. If it climbs, look at the database first.

City searches go to Open-Meteo, whose free service is for non-commercial use. Results are kept
for a month, so the same search is only sent once.
