# Security

OpenAzan holds something valuable: permission to act on people's Alexa accounts. If you find a
way to reach it, or anything else you shouldn't be able to, please tell us before you tell
anyone else.

**Report it privately** under **Security**, then **Report a vulnerability**, in this
repository on GitHub. Please say what you did, what happened and what you expected. We aim to
answer within a week.

Only the latest version of `main` receives fixes. If you run your own copy, watch this
repository for releases.

## What we rely on

- Alexa credentials are encrypted with a key that isn't in the database.
- We store hashes of the tokens we give Alexa, never the tokens.
- The azan service answers Alexa's messages only when they come through our own gateway, which
  proves itself with a password. AWS lets nobody but Alexa call that gateway, and only for our
  skill.
- Admins need a password and a code from their phone, and only an owner can invite them.
- When a listener disconnects Alexa on our website or deletes their account, every token stops
  working at once. If they turn the skill off in the Alexa app instead, Alexa tells us the next
  time we send it something, which is at their next azan, and we then forget their tokens.
- Logs never contain a listener's tokens, email address, account ID or device IDs. Payload, which
  the admin panel is built on, may name an admin.

If you find a place where one of these isn't true, that is a vulnerability too.
