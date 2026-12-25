# Run your own OpenAzan

This guide goes from accounts to your first azan on a real Echo, and then to a public skill.
Allow an afternoon. To try OpenAzan without any accounts, see the [README](../README.md#try-it)
instead.

> These steps follow Amazon's documentation and the app is tested against a pretend Amazon, but
> nobody has walked through them with live accounts yet. If a screen looks different, please
> open an issue.

## What you need

- An Echo set to English, and the Alexa app.
- An [Amazon developer account](https://developer.amazon.com), using the same Amazon account as
  your Echo.
- An AWS account, with the [AWS CLI](https://aws.amazon.com/cli/) signed in. Set a budget alert
  first.
- A [Vercel](https://vercel.com) account, and a domain name.
- A Postgres database, storage that speaks the S3 protocol, and an SMTP server for email. Any
  provider will do. The steps below name one of each as an example.
- An azan recording as an MP3 that you have the right to play to others.
- Node.js 22.18 or later, [pnpm](https://pnpm.io), and the ASK CLI: `npm install -g ask-cli`,
  then `ask configure`.

Choose providers in the same part of the world as most of your listeners, because every azan
needs the database.

## 1. Prepare the services

**Database.** Create a Postgres database and copy its connection address. If your provider
offers a pooled address as well, take that one: each function on AWS opens connections of its
own, and a busy Maghrib could use them all up. The sender uses the database every minute, day and night, so a provider that charges by running time never gets to rest.
Neon's free plan, for example, includes 100 compute hours a month, and its smallest size needs
about 180.

**Storage.** Create a private bucket, for example on Cloudflare R2, and a key that can read and
write it. Admins upload straight from their browser, so allow your website in the bucket's
CORS policy:

```json
[
  {
    "AllowedOrigins": ["https://azan.example.com"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

**Email.** Create SMTP credentials with your provider and verify your domain there.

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
2. Under **Web Settings**, add this **Allowed Return URL**, with your own domain:
   `https://azan.example.com/auth/sign-in/return`

## 4. Fill in your settings

```sh
pnpm install
cp .env.example .env
```

`.env.example` explains every setting. Remove the last line, `PRETEND_SERVICES_URL`, and make two
new secrets with `openssl rand -base64 32`. The app refuses to start on a public address with
the examples. Then check your work:

```sh
pnpm config:check
```

`ALEXA_REGIONS` decides where the skill runs. Alexa calls a different region depending on the
Echo's language and country:

| Region | Echos set to             | On AWS      |
| ------ | ------------------------ | ----------- |
| `EU`   | English (UK) or (India)  | `eu-west-1` |
| `NA`   | English (US) or (Canada) | `us-east-1` |
| `FE`   | English (Australia)      | `us-west-2` |

Start with your own, and put the one nearest your database first.

Git ignores `.env`. Keep a copy in a password manager: `APP_SECRET` can't be recovered, and
without it every listener has to connect Alexa again.

## 5. Put the website online

1. Import the repository in Vercel, and choose `apps/web` as the root directory.
2. Add every setting from `.env` under **Environment Variables**, for **Production** only.
3. Connect your domain, then deploy. Each deployment updates the database first.

## 6. Put the azan service online

```sh
pnpm --filter @openazan/infra exec cdk bootstrap   # only the first time in each region
pnpm config:push     # stores your settings, encrypted, in AWS
pnpm deploy:aws
```

Run `pnpm config:push` again whenever you change a setting. It takes effect within five
minutes.

AWS lets an account read its settings 40 times a second, and at a prayer every Echo in a city
asks at once. Before you have more than about a hundred listeners,
[raise that limit](https://docs.aws.amazon.com/systems-manager/latest/userguide/parameter-store-throughput.html)
in each region. AWS charges a few cents per 10,000 reads for it.

```sh
aws ssm update-service-setting --region eu-west-1 --setting-value true --setting-id \
  arn:aws:ssm:eu-west-1:YOUR_ACCOUNT_ID:servicesetting/ssm/parameter-store/high-throughput-enabled
```

## 7. Upload the skill

```sh
pnpm skill:render
cd skill-package/build
ask smapi update-skill-manifest --skill-id YOUR_SKILL_ID --manifest file:skill.json
ask smapi update-account-linking-info --skill-id YOUR_SKILL_ID \
  --account-linking-request file:account-linking.json
ask smapi set-interaction-model --skill-id YOUR_SKILL_ID --stage development \
  --locale en-GB --interaction-model file:en-GB.json
```

Repeat the last command for each language file in the folder. The folder contains a secret, so
Git ignores it.

Then open the skill's **Account Linking** page in the developer console. Check that linking from
your website is allowed, and that your address ending in `/auth/alexa/return` is in the list of
redirect URLs. If the page shows an Alexa client ID, it has to be the one in your settings.

## 8. Become the owner

1. Open `/admin` on your website. The first visit sends an invitation to `FIRST_ADMIN_EMAIL`.
2. Choose a password, then scan the code with an authenticator app.
3. Under **Recordings**, upload your azan. Under **Azan**, choose which recording plays.
4. Under **Timing**, choose the calculation method and compare the preview with a timetable you
   trust.

The dashboard says what is still missing.

## 9. Hear your first azan

Open the website on your phone and follow the four steps, as any listener would. Until Amazon
has certified the skill, only you and the testers you add in the developer console can use it.

## 10. Run it for a week

Before you invite others, let it play for seven days, both with Alexa+ and without it. Alexa+
applies to a whole Amazon account, so test the two on separate accounts. The dashboard shows
how many azans played and how long the slowest took.

Two things to find out during that week, and please share in an issue:

- **Which routine action is more reliable?** Compare the Skills action with a custom action that
  says "open azan caller", most of all on Alexa+.
- **Can a routine be shared?** Share yours from the Alexa app and open the link on the second
  account. If only the speaker is left to choose, put the link in `ROUTINE_LINK`, and listeners
  get one button instead of five steps.

## 11. Go public

1. Have someone who knows the law where you live check the privacy policy and the terms. They
   describe what the app does, but you answer for them. Their text is in
   `apps/web/src/listener/legal`.
2. Set up [monitoring](OPERATIONS.md#know-when-something-is-wrong), and
   [limit how often](OPERATIONS.md#keep-crowds-out) one visitor can call the website.
3. In the developer console, answer the privacy and export questions, run the validation, and
   submit the skill. The testing instructions for Amazon are already filled in.
4. Once it is live, set `ALEXA_SKILL_STAGE` to `live` in Vercel and deploy again. You and your
   testers are still linked to the development version, so disconnect Alexa under **Settings** and
   connect it again.

Amazon asks you to show that you may use what others own, so have the permission for your
recordings ready. Read its
[policy](https://developer.amazon.com/en-US/docs/alexa/custom-skills/policy-requirements-for-an-alexa-skill.html)
before you submit, above all sections 1 and 8.

## If something goes wrong

| What you see                       | What to try                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| "Signing in didn't work"           | Compare the Allowed Return URL in step 3 with your domain, letter by letter      |
| "Alexa couldn't be connected"      | Upload the account linking file again, then look for the reason in Vercel's logs |
| No **Prayer time** sensor          | Say "Alexa, discover my devices" and wait a minute                               |
| A test says no speaker started     | Run the routine by hand in the Alexa app                                         |
| An upload fails                    | Check the bucket's CORS policy, and that its origin is your exact address        |
| The dashboard says nothing is sent | Look at the Sender function's logs in CloudWatch                                 |
| No invitation arrives              | Fix the SMTP settings and deploy, then use "Forgot password" on `/admin/login`   |

## Remove it

Turn the skill off in the Alexa app and delete the routines. Then run:

```sh
pnpm --filter @openazan/infra exec cdk destroy --all
aws ssm delete-parameter --name /openazan/config --region eu-west-1   # in each region
```

Finally, delete the Vercel project, the database and the bucket.
