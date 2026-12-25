# Set up OpenAzan on your own Echo

This guide deploys phase 1: your own copy of the azan service and a private Alexa skill that
only you can use. The last part is the week-long test that decides whether phase 1 is done.

> These steps follow Amazon's documentation but haven't been run against live accounts yet. If
> a screen looks different, please open an issue.

## What you need

- An Echo set to English. The skill answers only in English for now.
- An [Amazon developer account](https://developer.amazon.com), using the same Amazon account as
  your Echo.
- An AWS account, with the [AWS CLI](https://aws.amazon.com/cli/) signed in. You pay for what
  it uses, so set a budget alert first.
- Node.js 22.18 or later, [pnpm](https://pnpm.io), and the ASK CLI: `npm install -g ask-cli`,
  then `ask configure`.
- An azan recording as an MP3 that you have the right to use.

## 1. Pick your region

Alexa calls a different AWS region depending on your Echo's language.

| Echo language            | Region      |
| ------------------------ | ----------- |
| English (US) or (Canada) | `us-east-1` |
| English (UK) or (India)  | `eu-west-1` |
| English (Australia)      | `us-west-2` |

## 2. Create the skill

1. In the [Alexa developer console](https://developer.amazon.com/alexa/console/ask), create a
   skill named **OpenAzan** with the **Smart Home** model, and host it yourself.
2. Copy its skill ID.
3. On the **Permissions** page, turn on **Send Alexa Events**. Copy the Alexa client ID and
   secret that appear.

## 3. Add your settings

```sh
pnpm install
cp openazan.config.example.json openazan.config.json
```

Fill in the skill ID, client ID, region, your location and how to calculate prayer times. Git
ignores this file. The choices for `method`, `asr` and `highLatitude` are listed in
[`timing-rule.ts`](../packages/times/src/timing-rule.ts).

Store the secret in AWS, not in the file:

```sh
aws ssm put-parameter --region YOUR_REGION --type SecureString \
  --name /openazan/alexa-client-secret --value "YOUR_CLIENT_SECRET"
```

## 4. Deploy

```sh
pnpm --filter @openazan/infra exec cdk bootstrap   # only the first time in a region
pnpm run deploy
```

Upload your recordings to the bucket named `RecordingsBucket` in the output. You can use the
same file for both.

```sh
aws s3 cp fajr.mp3 s3://YOUR_BUCKET/fajr.mp3 --content-type audio/mpeg
aws s3 cp azan.mp3 s3://YOUR_BUCKET/standard.mp3 --content-type audio/mpeg
```

## 5. Upload the skill

```sh
pnpm skill:render
cd skill-package/build
ask smapi update-skill-manifest --skill-id YOUR_SKILL_ID --manifest file:skill.json
ask smapi set-interaction-model --skill-id YOUR_SKILL_ID --locale en-GB \
  --interaction-model file:en-GB.json
```

Repeat the last command for each language file in the folder.

## 6. Turn on account linking

1. In the [Login with Amazon console](https://developer.amazon.com/loginwithamazon/console/site/lwa/overview.html),
   create a security profile. Copy its client ID and secret. These are different from the ones
   in step 2.
2. On the skill's **Account Linking** page, choose **Auth Code Grant** and enter:

   | Field                 | Value                                  |
   | --------------------- | -------------------------------------- |
   | Web authorization URI | `https://www.amazon.com/ap/oa`         |
   | Access token URI      | `https://api.amazon.com/auth/o2/token` |
   | Client ID and secret  | From the security profile              |
   | Authentication scheme | HTTP Basic                             |
   | Scope                 | `profile:user_id`                      |

3. Copy the redirect URLs at the bottom of that page into the security profile, under **Web
   Settings**, then **Allowed Return URLs**.

## 7. Connect your Echo

1. In the Alexa app, find OpenAzan under your developer skills, turn it on and sign in.
2. Say "Alexa, discover my devices". A motion sensor called **Prayer time** should appear.
3. Create a routine:
   - **When:** Smart Home, then **Prayer time**, then motion **Detected**.
   - **Alexa will:** Skills, then **OpenAzan**. To set the volume, add that action first.
   - **From:** your Echo.
4. Repeat the routine for each Echo.
5. Say "Alexa, open azan caller". It should tell you the next prayer.

## 8. Run the week-long test

Phase 1 is done when every azan starts within a minute for seven days, both with Alexa+ and
without it. Alexa+ applies to a whole Amazon account, so test the two on separate accounts. To
let a second account use the skill, add it to your developer account under **Settings**, then
**User Permissions**.

Check progress at any time:

```sh
pnpm report
```

Two more things to find out during that week, and note in an issue:

- **Which routine action is more reliable?** Compare the Skills action with a custom action
  that says "open azan caller", most of all on Alexa+.
- **Can a routine be shared?** Share your routine from the Alexa app and open the link on the
  second account. If only the speaker is left to choose, phase 3 can use the same kind of link.

## If something goes wrong

| What you see                     | What to try                                                        |
| -------------------------------- | ------------------------------------------------------------------ |
| No **Prayer time** sensor        | Turn the skill off and on, then discover devices again             |
| Linking fails                    | Check that Send Alexa Events was on before you linked, then relink |
| `pnpm report` says **missed**    | Look for errors in the Sender function's logs in CloudWatch        |
| The sensor trips but it's silent | Run the routine by hand in the Alexa app                           |
| "Sorry, something went wrong"    | Check that both recordings are uploaded under the names above      |

## Remove it

Turn the skill off in the Alexa app, delete the routines, then run:

```sh
pnpm --filter @openazan/infra exec cdk destroy
```

Your recordings bucket is kept, so delete it yourself if you no longer need it.
