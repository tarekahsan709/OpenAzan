# Looking after OpenAzan

## Know when something is wrong

`/api/health` on the website answers `200` while azans are going out, and `503` with a reason
when they aren't. Have a monitoring service **outside your server** call it every few minutes and
message you. This matters more than any other step here: if the sender stops, listeners hear
nothing, and silence is easy to miss.

| Problem                | What it means                                                 | What to do                                                                           |
| ---------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `sender-stopped`       | The sender hasn't run for five minutes                        | Check in Coolify that `azan` is running, and read its logs                           |
| `planner-stopped`      | The planner hasn't run for an hour                            | Read the logs of `azan`. Planned azans still play for two days                       |
| `nothing-plays`        | At least 20 azans went out in a day and no speaker played one | Play a test yourself. Then check the skill in the developer console, and the gateway |
| `no-timing`            | No one has saved the Timing page                              | Save it                                                                              |
| `no-recording`         | No recording is on air                                        | Choose one under Azan                                                                |
| `database-unreachable` | The website can't reach the database                          | Check in Coolify that the database is running                                        |

The dashboard in the admin panel shows the same, plus how many azans played in the last week and
how long the slowest took. It also counts listeners without planned azans, which should be zero.
A sudden rise in missed azans across many listeners usually points to Amazon.

The gateway writes its own logs to CloudWatch in AWS. Look there if `azan` is well but Alexa says
there was a problem.

## Update

A push to `main` updates everything, once
[automatic deployment](SETUP.md#10-deploy-new-versions-by-themselves) is set up. Otherwise press
**Deploy** in Coolify. The database is updated first, and then both services start again.

That takes the azan service away for some seconds. Nothing is lost, because every azan is planned
in the database, and the gateway keeps trying for seven seconds. Still, pick a moment between two
prayers if you can.

If `infra/alexa-gateway.yaml` has changed, update the stack in CloudFormation as well, in each
region.

**To go back**, set `OPENAZAN_IMAGE` in Coolify to an earlier image and deploy. Each one is named
after its commit, such as `ghcr.io/tarekahsan709/openazan:1a2b3c…`, and you find them under
**Packages** on GitHub. Going back doesn't undo changes to the database, but the version before
the current one always runs on it.

## Back up

Coolify backs up the database if you have scheduled it. Send a copy to storage outside your
server too, and try restoring one before you need to. Recordings are in a volume that Coolify
doesn't back up, so keep the originals somewhere else.

Deleted listeners stay in old backups until those expire. Keep backups for 30 days at most, or
change the privacy policy to match.

## Change a secret

| Secret                                       | What happens when you change it                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `APP_SECRET`                                 | Everyone is signed out, and **every listener has to connect Alexa again**. They get an email when their next azan is due |
| `ALEXA_GATEWAY_SECRET`                       | Alexa can't reach you until the stack in CloudFormation has the new one as well, in each region                          |
| `ACCOUNT_LINKING_SECRET`                     | Nothing, if you [upload the skill](SETUP.md#7-upload-the-skill) again right away                                         |
| `ALEXA_CLIENT_SECRET`, `LOGIN_CLIENT_SECRET` | Nothing, once both places have the new one                                                                               |
| Database and SMTP                            | Nothing, once both places have the new one                                                                               |

Deploy after any change, so that the services start with it.

Change `APP_SECRET` only if it has leaked. It encrypts the listeners' Alexa credentials.

## Help a listener

Owners can look someone up under **Listeners**, by the email address of their Amazon account. It
shows how far their setup got and whether their azans play. If they ask you to delete their
data, do it there, or point them to **Settings**.

## Help an admin

- **Forgotten password:** "Forgot password" on the sign-in page.
- **New or lost phone:** another owner deletes the account and invites them again. If you are the
  only owner, clear your second factor in the database, then sign in and set it up again:

  ```sql
  update admin.admins set totp_secret = null where email = 'you@example.com';
  ```

- **Too many wrong tries:** the account opens again after 15 minutes, or an owner can unlock it.

## What it can carry

One run of the sender handles everything due in its minute, and works on 200 homes at the same
time. A big city's Maghrib is the busiest moment, because everyone there shares it. Watch
"Slowest start" on the dashboard as you grow.

Your server's connection is the other limit. Every Echo streams the recording from it, so 1,000
Echos playing a 128 kbit/s recording together need 128 Mbit/s. A smaller file helps at once.

City searches go to Open-Meteo, whose free service is for non-commercial use. Results are kept
for a month, and one listener can search 60 times a minute.

Run only one `azan` container. A second one does no harm, because only one of them can start an
azan, but it doesn't help either.
