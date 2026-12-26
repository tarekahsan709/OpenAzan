#!/bin/sh
# Starts the image named in OPENAZAN_IMAGE the way a server does, and checks that every part
# answers. Uses the example settings and a database of its own.
set -eu
cd "$(dirname "$0")/.."

SECRET=a-gateway-secret-only-for-development
export DATABASE_URL=postgresql://openazan:openazan@database:5432/openazan

stack() {
  docker compose --env-file .env.example --file compose.yaml --file compose.test.yaml "$@"
}

# Asks again until the answer is a good one, because everything is still starting.
ask() {
  curl --fail --silent --show-error --location \
    --retry 30 --retry-delay 2 --retry-all-errors "$@"
}

finish() {
  status=$?
  [ $status = 0 ] || stack logs
  stack down --volumes
  exit $status
}
trap finish EXIT

stack up --detach

echo 'The website and the admin panel answer'
ask localhost:3000/en | grep --quiet OpenAzan
ask localhost:3000/admin --output /dev/null

echo 'What the website saves, the azan service hands out'
stack exec website sh -c 'echo azan > /data/recordings/test.mp3'
ask localhost:4100/recordings/test.mp3 | grep --quiet azan

echo 'Alexa finds the sensor, and strangers find nothing'
discovery='{ "awsRegion": "eu-west-1", "request": { "directive": {
  "header": { "namespace": "Alexa.Discovery", "name": "Discover", "messageId": "1" },
  "payload": { "scope": { "type": "BearerToken", "token": "t" } } } } }'
ask localhost:4100/alexa --header "Authorization: Bearer $SECRET" \
  --json "$discovery" | grep --quiet Discover.Response
status=$(curl --silent --output /dev/null --write-out '%{http_code}' \
  localhost:4100/alexa --json "$discovery")
[ "$status" = 401 ]

echo 'Everything works'
