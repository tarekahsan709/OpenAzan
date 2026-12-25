# Run your own OpenAzan

This guide goes from accounts to your first azan on a real Echo, and then to a public skill.
Allow an afternoon. To try OpenAzan without any accounts, see the [README](../README.md#try-it)
instead.

> These steps follow Amazon's and Coolify's documentation. The app is tested against a pretend
> Amazon, but nobody has walked through these steps with live accounts yet. If a screen looks
> different, please open an issue.

## What you need

- An Echo set to English, and the Alexa app.
- A server with [Coolify](https://coolify.io) and Docker 25 or later, and a domain name.
- An [Amazon developer account](https://developer.amazon.com/alexa). It's free. Sign in with
  **the same Amazon account as your Echo**, because only that account can hear a skill before
  it is public.
- An [AWS account](https://aws.amazon.com). Alexa can only reach a smart home skill through
  AWS, so one small function there passes its messages on to your server. Your use should stay
  within the free tier, but set a budget alert first.
- An SMTP server for email, from any provider.
- On your computer: Node.js 22.18 or later, [pnpm](https://pnpm.io), and Amazon's own tool for
  uploading a skill: `npm install -g ask-cli`, then `ask configure`.
- An azan recording as an MP3 that you have the right to play to others. This can wait until
  step 8.

The examples below use `azan.example.com` for the website and `service.azan.example.com` for
the azan service. Replace both with your own.

## 1. Point two addresses at your server

At your domain provider, add an `A` record for each of the two addresses, with the IP address of
your server.

## 2. Create the skill

1. In the [Alexa developer console](https://developer.amazon.com/alexa/console/ask), create a
   skill named **OpenAzan** with the **Smart Home** model, and host it yourself.
2. Copy its skill ID.
3. On the **Permissions** page, turn on **Send Alexa Events**. Copy the Alexa client ID and
   secret that appear.
4. On the **Account Linking** page, look at the Alexa redirect URLs. The part after `/link/` is
   your vendor ID.

## 3. Let people sign in with Amazon

1. In the [Login with Amazon console](https://developer.amazon.com/loginwithamazon/console/site/lwa/overview.html),
   create a security profile for the website. Copy its client ID and secret. They are different
   from the ones in step 2.
2. Under **Web Settings**, add this **Allowed Return URL**:
   `https://azan.example.com/auth/sign-in/return`

## 4. Create the database

1. In your Coolify project, add a **PostgreSQL** database, version 17 or later, and start it.
   Leave it private.
2. Copy its **internal** address. It starts with `postgres://`.
3. Under **Backups**, schedule one every day, and keep them for 30 days at most.

## 5. Start OpenAzan

1. In the same project and on the same server, add an application from a **public repository**.
   Enter the address of this repository, or of your fork, and the branch `main`.
2. Choose **Docker Compose** as the way to build, with `/compose.yaml` as the file.
3. Under **Domains**, give each service its address. The number says which port it listens to
   inside, and visitors never see it:

   | Service   | Domain                                  |
   | --------- | --------------------------------------- |
   | `website` | `https://azan.example.com:3000`         |
   | `azan`    | `https://service.azan.example.com:4100` |

4. Under **Advanced**, turn on **Connect to predefined network**. This is how OpenAzan reaches
   the database.
5. Under **Environment Variables**, fill in the settings. Coolify marks the required ones, and
   [`.env.example`](../.env.example) explains each of them. Then lock the secrets.

   | Setting                                                           | Value                                            |
   | ----------------------------------------------------------------- | ------------------------------------------------ |
   | `APP_URL`                                                         | `https://azan.example.com`                       |
   | `AZAN_SERVICE_URL`                                                | `https://service.azan.example.com`               |
   | `DATABASE_URL`                                                    | The internal address from step 4                 |
   | `APP_SECRET`, `ALEXA_GATEWAY_SECRET` and `ACCOUNT_LINKING_SECRET` | A new one for each, from `openssl rand -hex 32`  |
   | `ALEXA_…` and `LOGIN_…`                                           | What you copied in steps 2 and 3                 |
   | `ALEXA_REGIONS`                                                   | `EU`, `NA` or `FE`: see the table in step 6      |
   | `SMTP_URL`                                                        | Such as `smtps://user:password@smtp.example.com` |

6. Deploy. The container named `migrate` prepares the database and stops, which is how it should
   be. The other two keep running.

If one of them keeps restarting, read its log. It lists every setting that needs fixing.

Keep a copy of the three secrets in a password manager. `APP_SECRET` can't be recovered, and
without it every listener has to connect Alexa again.

> **From a fork?** Its first push to `main` publishes your own image under **Packages** on
> GitHub. Make that package public, and set `OPENAZAN_IMAGE` to its name, such as
> `ghcr.io/your-name/openazan:latest`.

## 6. Let Alexa reach your server

Alexa calls a different part of the world depending on the Echo's language. Start with your own:

| `ALEXA_REGIONS` | Echos set to             | Region in AWS         |
| --------------- | ------------------------ | --------------------- |
| `EU`            | English (UK) or (India)  | Ireland, `eu-west-1`  |
| `NA`            | English (US) or (Canada) | Virginia, `us-east-1` |
| `FE`            | English (Australia)      | Oregon, `us-west-2`   |

1. Open [CloudFormation](https://console.aws.amazon.com/cloudformation) in the AWS console, and
   choose the region from the table at the top right.
2. Choose **Create stack**, then **Upload a template file**, and take
   [`infra/alexa-gateway.yaml`](../infra/alexa-gateway.yaml) from this repository.
3. Name the stack `openazan`. Enter your skill ID, and the same `AZAN_SERVICE_URL` and
   `ALEXA_GATEWAY_SECRET` as in Coolify.
4. Confirm that it may create a role, and submit. That role can only write logs.
5. When it is ready, copy the **GatewayArn** from the **Outputs** tab.

For listeners in several regions, repeat this in each, and list them all in Coolify with your
own first: `ALEXA_REGIONS=EU,NA`.

## 7. Upload the skill

In your copy of the repository, with your own values:

```sh
pnpm install
export APP_URL=https://azan.example.com
read -rs ACCOUNT_LINKING_SECRET && export ACCOUNT_LINKING_SECRET   # paste it, then Enter
pnpm skill:render YOUR_GATEWAY_ARN    # one after the other, if you have several

cd skill-package/build
ask smapi update-skill-manifest --skill-id YOUR_SKILL_ID --manifest file:skill.json
ask smapi update-account-linking-info --skill-id YOUR_SKILL_ID \
  --account-linking-request file:account-linking.json
ask smapi set-interaction-model --skill-id YOUR_SKILL_ID --stage development \
  --locale en-GB --interaction-model file:en-GB.json
```

Repeat the last command for each language file in the folder. The folder contains a secret, so
Git ignores it, and you can delete it afterwards.

Then open the skill's **Account Linking** page in the developer console. Check that linking from
your website is allowed, and that your address ending in `/auth/alexa/return` is in the list of
redirect URLs. If the page shows an Alexa client ID, it has to be the one in your settings.

## 8. Become the owner

1. Open `/admin` on your website. The first visit sends an invitation to `FIRST_ADMIN_EMAIL`.
2. Choose a password, then scan the code with an authenticator app.
3. Under **Timing**, choose the calculation method and compare the preview with a timetable you
   trust.
4. Under **Recordings**, upload your azan. Under **Azan**, choose which recording plays.

The dashboard says what is still missing. Nothing plays until there is a recording.

## 9. Hear your first azan

Open the website on your phone and follow the four steps, as any listener would. Until Amazon
has certified the skill, only you and the testers you add in the developer console can use it.

## 10. Deploy new versions by themselves

Every push to `main` is checked, tested and published as a new image. To have Coolify pick it up:

1. In Coolify, turn on **API Access** in the settings, and create an API token that may only
   **deploy**.
2. Open the application's **Webhooks** page and copy the deploy webhook.
3. On GitHub, open your repository's settings, then **Secrets and variables** and **Actions**. Add
   the webhook as `COOLIFY_WEBHOOK` and the token as `COOLIFY_TOKEN`.

A failed check stops everything, so only a version that works gets this far.

## 11. Run it for a week

Before you invite others, let it play for seven days, both with Alexa+ and without it. Alexa+
applies to a whole Amazon account, so test the two on separate accounts. The dashboard shows
how many azans played and how long the slowest took.

Two things to find out during that week, and please share in an issue:

- **Which routine action is more reliable?** Compare the Skills action with a custom action that
  says "open azan caller", most of all on Alexa+.
- **Can a routine be shared?** Share yours from the Alexa app and open the link on the second
  account. If only the speaker is left to choose, put the link in `ROUTINE_LINK`, and listeners
  get one button instead of five steps.

## 12. Go public

1. Have someone who knows the law where you live check the privacy policy and the terms. They
   describe what the app does, but you answer for them. Their text is in
   `apps/web/src/listener/legal`.
2. Set up [monitoring](OPERATIONS.md#know-when-something-is-wrong).
3. In the developer console, answer the privacy and export questions, run the validation, and
   submit the skill. The testing instructions for Amazon are already filled in.
4. Once it is live, set `ALEXA_SKILL_STAGE` to `live` in Coolify and deploy again. You and your
   testers are still linked to the development version, so disconnect Alexa under **Settings** and
   connect it again.

Amazon asks you to show that you may use what others own, so have the permission for your
recordings ready. Read its
[policy](https://developer.amazon.com/en-US/docs/alexa/custom-skills/policy-requirements-for-an-alexa-skill.html)
before you submit, above all sections 1 and 8.

## If something goes wrong

"The logs" are the ones of that service in Coolify.

| What you see                            | What to try                                                                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Coolify can't pull the image            | Open the package on GitHub and make it public                                                                               |
| "No available server" on either address | Check that the domain in Coolify ends in the right port, `:3000` or `:4100`                                                 |
| `migrate` fails                         | Check that the database runs, that you copied its **internal** address, and that the predefined network is on               |
| "Signing in didn't work"                | Compare the Allowed Return URL in step 3 with your domain, letter by letter                                                 |
| "Alexa couldn't be connected"           | Look for the reason in the logs of `website`. Then check that the gateway in AWS has the same address and secret as Coolify |
| No **Prayer time** sensor               | Say "Alexa, discover my devices" and wait a minute                                                                          |
| A test says no speaker started          | Run the routine by hand in the Alexa app. If Alexa says there was a problem, look at the logs of `azan`                     |
| The dashboard says nothing is sent      | Look at the logs of `azan`                                                                                                  |
| No invitation arrives                   | Fix the SMTP settings and deploy, then use "Forgot password" on `/admin/login`                                              |

## Without Coolify

`compose.yaml` is an ordinary Compose file, so any server with Docker can run it. Bring your own
database and a proxy that adds HTTPS, and pass the settings with `--env-file`.

## Remove it

Turn the skill off in the Alexa app and delete the routines. Delete the stack in CloudFormation,
in each region. Then delete the application and the database in Coolify, together with their
volumes.
