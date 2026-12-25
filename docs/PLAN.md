# OpenAzan: build plan for version 1 (Alexa)

Last updated: December 25, 2026

## Summary

OpenAzan is a free, open-source web app that plays your chosen azan on an Echo at every prayer. An admin uploads the recordings and sets the calculation method once. A listener signs in, picks a city and saves one Alexa routine.

The main choices in this plan:

- **One hosted service for everyone.** Listeners install nothing at home and need no developer account.
- **Build on Payload, hosted on Vercel.** It already has the admin panel, sign-in and file uploads.
- **Trigger the azan with a virtual motion sensor.** Two live Alexa azan services already work this way.
- **Prove every azan played.** The Echo reports back, and the listener gets an alert when it doesn’t.

**One step can’t be removed.** Amazon [closed its routine-creation kit](https://developer.amazon.com/en-US/docs/alexa/ask-overviews/deprecated-features.html) on May 13, 2026, so each listener must save the routine in the Alexa app. The design goal is to make that a short, guided step.

**Free competitors exist.** [MAWAQIT](https://help.mawaqit.net/en/articles/17771390-frequently-asked-questions-about-mawaqit-for-alexa) follows mosque timetables and offers eight voices. [Daily Adhan](https://dailyadhan.com/) follows calculated times. Neither page mentions uploading your own recording or open code, so those are the reasons to choose OpenAzan.

## Version 1 scope

Version 1 supports Alexa only and has two roles.

| Role | Decides | Never has to |
| --- | --- | --- |
| Admin | Recordings, calculation method, Asr rule, minute offsets | Touch code or redeploy to change them |
| Listener | City, which Echo speakers play, which prayers are on | Understand calculation methods or upload anything |

**Included:** five daily prayers, a separate Fajr recording, several Echo speakers per home, a test button, email alerts for missed azans, and website screens in English and Arabic.

**Left for later:** Google Home, Apple Home, mosque timetables, Ramadan mode, dua after the azan, and native phone apps. A quieter Fajr also waits, because one routine has one volume for all five prayers.

## User experience

A new listener should hear a test azan within three minutes of signing in. That is our target, and every screen is judged against it.

### Listener setup

![Wireframes of the four setup screens. 1: pick a city and see its prayer times. 2: connect Alexa. 3: open the ready-made routine and pick an Echo. 4: a green tick confirms the Echo played the test, and the listener names the speaker.](images/listener-setup.png)

Screen 3 should open a ready-made routine in the Alexa app, so the listener only picks a speaker and saves. MAWAQIT [does this from its website](https://help.mawaqit.net/en/articles/17771391-set-up-mawaqit-on-alexa-from-start-to-finish) but doesn’t publish how. The first week on a real Echo must prove we can do it too. Until then, screen 3 shows five written steps and what the finished routine looks like.

Screen 2 also shows today’s times in the chosen city, so a listener can compare them with their mosque before going on.

Screen 4 turns green only after the Echo reports that it played. It also asks for the speaker’s name, because Alexa gives a skill [an ID for each Echo but no name](https://developer.amazon.com/en-US/docs/alexa/custom-skills/request-and-response-json-reference.html).

### Daily use and admin

![Wireframes with example values. The listener home screen shows the next azan and whether each Echo played the last one; the missed version says to check the Echo and play a test. The admin timing page sets the method, Asr rule, high latitude rule and country exceptions beside a preview for any city.](images/daily-use-and-admin.png)

The listener’s settings page holds everything else: city, prayers on or off, speaker names, email alerts, and deleting the account.

The admin panel has four pages:

- **Recordings:** upload, listen and add a rights note. The Azan page then sets which one plays, with a separate choice for Fajr.
- **Timing:** set the method and preview today’s times in 11 cities before saving.
- **Health:** the last seven days by prayer, with planned, played, missed and the slowest start. It opens first.
- **Listeners:** find someone’s setup problem by email, without showing an exact location.

### Design rules

- One main action per screen, in plain words. Explain “routine” the first time it appears.
- Never show success we haven’t confirmed. “Sent” and “played” are different states.
- Every error names one thing to try, then offers a test.
- Support light and dark themes and right-to-left layout from day one.
- Meet WCAG AA contrast, and make touch targets at least 44 px.
- Make it work as an installable web app, so nobody needs an app store.

## Architecture

The website and the azan service are separate. They share only the database and the recordings, so a website outage can’t silence an azan.

![Architecture. The website on Vercel holds the listener app and admin panel. It writes to a Postgres database and to recordings on Cloudflare R2. The azan service on AWS holds the planner, sender and Alexa skill. At each prayer the sender trips the sensor, the routine opens the skill, the skill starts playback, and the Echo streams the recording.](images/architecture.png)

- **One language throughout.** Use TypeScript for the website, the azan service and the skill.
- **One skill does both jobs.** Amazon allows a [combined skill](https://developer.amazon.com/en-US/docs/alexa/smarthome/about-mcs.html): the smart home half provides the sensor, and the custom half plays the audio.
- **AWS is required for the skill.** Alexa smart home skills [run on AWS Lambda](https://developer.amazon.com/es-ES/docs/alexa/smarthome/wwa-skill-requirements.html), in each Alexa region we support. A listener’s sensor events must go to [the gateway for their region](https://developer.amazon.com/docs/alexaplus/smarthome/send-events.html), so we store that region.
- **Linking can start on our website.** Amazon supports [account linking from a site](https://developer.amazon.com/en-US/docs/alexa/account-linking/app-to-app-account-linking-starting-from-your-app.html), which requires us to run a small OAuth server. An established library answers Alexa’s token requests.
- **Recordings play as streams.** Alexa’s audio player takes [MP3 or AAC over HTTPS](https://developer.amazon.com/en-US/docs/alexa/custom-skills/use-long-form-audio.html). It also tells the skill when playback starts, which is how we confirm each azan.

### Repository layout

One repository holds everything, so the website and the azan service share the same prayer-time code.

```text
apps/web              Listener app and Payload admin panel (Next.js)
services/azan         Planner, sender and Alexa skill (AWS Lambda)
packages/times        Prayer times for a place and a rule
packages/core         The rules and use cases, with no vendor in sight
packages/adapters     Amazon, Postgres, storage, email and city search
packages/config       Every setting, checked at startup
packages/composition  Where all of these meet
skill-package         Alexa skill manifest and voice model
infra                 AWS setup
tools/dev             A pretend Amazon and Echos for development
docs                  This plan and the guides
```

## Open-source code to reuse

Build on Payload, and borrow from three azan projects. We found no open project that offers a hosted Alexa service with an admin panel.

| Project | Licence | Use it for | Still missing |
| --- | --- | --- | --- |
| [Payload](https://payloadcms.com) | [MIT](https://payloadcms.com/get-started) | The admin panel: sign-in, uploads, version history, Postgres | Everything about azan, and the listener app |
| [adhan-js](https://github.com/batoulapps/adhan-js) | MIT | Prayer times, [12 named methods, both Asr rules](https://raw.githubusercontent.com/batoulapps/adhan-js/master/METHODS.md) | Nothing for this job |
| [adhan-worker](https://github.com/tjthouhid/adhan-worker) | MIT | Every-minute check and tested routine settings | Its own skill; it relies on two outside ones |
| [athan-local-server](https://github.com/naveedhuq/athan-local-server) | MIT | Google Cast and AirPlay playback, for later | Alexa |
| [halifax-azan](https://github.com/shoaibsr7/halifax-azan) | None stated | Reading only: it shows a full Alexa sensor-to-azan flow | Permission to copy |

Payload is the best base because its admin panel already covers most of the admin role. Recordings become an upload collection, and timing becomes one settings page.

**Don’t copy halifax-azan code** unless its author adds a licence.

## Timing and playback rules

Every azan is planned ahead as a stored record, so a restart can’t lose it and every miss is visible. The goal is to start within one minute of the prayer time.

1. The planner keeps the next three days planned for every listener, with times stored in UTC. It runs every ten minutes, and at once when someone connects Alexa or changes city.
2. The sender runs every minute, looks 75 seconds ahead and waits for the exact prayer time. It then reports motion `DETECTED` to Alexa. AWS only promises to start a job [at some point within its minute](https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html), so waiting is what keeps the azan on time.
3. It reports `NOT_DETECTED` afterwards. Amazon asks for [at least 30 seconds](https://developer.amazon.com/en-US/docs/alexa/device-apis/alexa-motionsensor.html) between the two.
4. The routine opens the skill, which starts the right recording at once. If someone opens the skill at any other time, it says when the next prayer is.
5. When Alexa sends `PlaybackStarted`, the play is marked as played for that Echo.
6. If no Echo has opened the skill after a minute, the sender tries once more. All speakers in a home share one sensor, so retrying after one has opened would make that one play twice.
7. Three minutes after the prayer time, any Echo that hasn’t started is marked missed. Nothing is sent after that, so an outage can’t cause a late azan.
8. The listener gets one email per outage, not one per prayer. If Alexa disconnects altogether, they get one email about that instead.

An admin timing change takes effect from the next Fajr in each listener’s city, never in the middle of a day.

Where the sun doesn’t rise or set for part of the year, such as northern Norway, times follow the nearest latitude where it does. Mosques there use several different rules, so check this with one before inviting listeners from the far north.

**The service watches itself too.** An outside monitor alerts the admin if the sender hasn’t run for five minutes, because that failure would silence every home at once. It also alerts if the planner stops, or if 20 azans go out in a day and no Echo plays one.

### What we store

| Record | Key fields |
| --- | --- |
| Listener | Hash of the Amazon account ID, email, city, time zone, prayers switched on, consent date |
| Alexa link | Listener, Alexa region, encrypted access and refresh tokens |
| Speaker | Listener, device ID, name the listener gave it, first seen, silent since |
| Recording | File, length, rights note |
| On air | Which recording plays at Fajr and which at the other prayers |
| Timing rule | Country or default, method, Asr rule, high-latitude rule, offsets |
| Play | Listener, prayer, due time, sensor times, played or missed |
| Play result | Play, speaker, opened, started |

Google and Apple speakers will add a platform field to the speaker record later.

## Privacy and security

Having an OpenAzan account can reveal someone’s religion. EU law treats that as [sensitive data](https://gdpr-info.eu/art-9-gdpr/) and generally requires explicit consent, so ask for it at sign-up. Have the privacy notice checked by someone qualified before launch.

- **Collect little.** Store the city, not an address. Use no ads or trackers.
- **Protect Alexa tokens.** Encrypt them and keep them out of logs, because they let us act on a listener’s Alexa account.
- **Clean up when someone leaves.** Disconnecting Alexa on the website turns the skill off and deletes the tokens and planned plays at once. If a listener turns it off in the Alexa app, the same happens at their next azan, when Alexa refuses our message. Deleting the account removes everything.
- **Use our own account ID as the key.** Alexa normally [issues a new user ID](https://developer.amazon.com/en-US/docs/alexa/custom-skills/request-and-response-json-reference.html) when a skill is turned off and on again.
- **Lock down the admin panel.** One admin account controls what plays in every home. Require two-factor sign-in, and record who last changed each recording, the Azan page and the timing.

## Build phases

The code for all five phases is written and tested against a pretend Amazon. What is left needs real Echos, real accounts and real people. The week on a real Echo comes first, because it settles the three biggest unknowns: Alexa+, the sensor trigger and the ready-made routine link.

| Phase | Built | Done when |
| --- | --- | --- |
| 1. Proof | Skill, virtual sensor, sender and one retry | All five azans start within one minute for 7 days, on one Echo with Alexa+ and one without. Alexa+ covers a whole account, so this takes two Amazon accounts |
| 2. Admin | Invitations, two-factor sign-in, recordings, timing with preview, planner | Times match published timetables for 10 cities, including far-north ones |
| 3. Listener | Sign-in and consent, city, Alexa linking, routine, a test the Echo confirms, speaker naming, English and Arabic | Five people who have never seen it finish setup without help, and a native speaker has read the Arabic |
| 4. Trust | Play history, retry, email alerts, dashboard, health address for an outside monitor | Unplugging a real Echo alerts the listener within five minutes, and stopping the sender alerts the admin |
| 5. Launch | Guides, licence, skill listing, automatic checks | The privacy policy is checked, the skill is certified, and someone else has deployed a copy from the guide |

**Don’t invite listeners if Alexa+ is unreliable.** In that case, change the trigger or the skill design first. Alexa+ isn’t offered in every country, so check that the test account can get it.

**Submit for certification as soon as that week succeeds.** Amazon’s review could force design changes, so don’t leave it until the end.

## Risks and running costs

The biggest risk is Amazon changing how Alexa opens skills, because the whole product depends on it.

| Risk | What we know | Response |
| --- | --- | --- |
| Alexa+ sends requests elsewhere | A radio skill maker reports [spoken “play” requests often failing](https://radioservers.com/featured/alexa-legacy-skills/); opening a skill by name works best | Prefer the routine’s Skills action, and compare it with a typed “open azan caller” during the first week |
| Routine link can’t be copied | MAWAQIT offers one, but how it works isn’t published | Test it in the first week; written steps are in place until then |
| No free Alexa hosting | [New Alexa-hosted skills ended](https://developer.amazon.com/en-US/docs/alexa/ask-overviews/deprecated-features.html) on December 8, 2026 | Run the skill on our own AWS account |
| Certification is refused | The sensor isn’t a physical device, though MAWAQIT and Daily Adhan offer the same kind | Submit early, with clear instructions for the testers |
| Recording rights | A recitation can belong to the muezzin or broadcaster | Require a rights note before a recording can be published |
| Prayer times differ from the local mosque | Calculated times are estimates | Say on the website that the mosque’s timetable comes first, and let the admin set offsets |

### Costs that grow with listeners

Audio traffic is the one to watch. A four-minute azan at 128 kbps is about 3.8 MB, so one Echo uses about 580 MB a month and 1,000 use about 580 GB.

Store recordings on Cloudflare R2, which [doesn’t charge for downloads](https://developers.cloudflare.com/r2/pricing/). Any storage that speaks the S3 protocol works too.

Run the every-minute check on AWS, not Vercel. Vercel’s free plan runs schedules [at most every 15 minutes](https://vercel.com/docs/schedules/limits), which is too coarse for prayer times.

The sender uses the database every minute, so a database that charges by running time never rests. [Neon’s free plan](https://neon.com/faqs/free-plan-limits-and-quotas) includes 100 compute hours a month, and its smallest size needs about 180.

## Google Home and Apple Home later

Both will probably need a small helper app at home, so they won’t be as simple as Alexa. Nest speakers take audio through Google Cast and HomePods through AirPlay, and both normally start from a device on the same Wi-Fi. Smart Azan has this limit too: its Google support [needs a phone on the same network](https://smartazan.com/faq).

The helper can reuse the Cast and AirPlay code in athan-local-server. The admin panel, recordings, timing rules and listener accounts stay the same.

Check this again before starting, because both platforms change often.

## Decisions needed

Two are settled: one default calculation method with exceptions by country, and an English-only skill. The rest are yours to make before launch.

- [ ] **Accounts:** who owns the Amazon developer and AWS accounts? Suggested: a project account, not a personal one.
- [ ] **Licence:** is MIT right? It is in the repository, to match the code being reused. Confirm it before inviting contributors, because it’s hard to change later.
- [ ] **Name:** is OpenAzan free as a domain? A quick web search found no app with that exact name, but it hasn’t been checked properly.
- [ ] **Voice name:** what do people say to open the skill? It can’t be “open azan”, because Amazon [bans launch words](https://developer.amazon.com/en-US/docs/alexa/custom-skills/choose-the-invocation-name-for-a-custom-skill.html) such as “open” in a skill’s spoken name. The code uses “azan caller”. It can’t change after launch.
