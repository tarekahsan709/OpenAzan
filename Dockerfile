# One image for all of OpenAzan. compose.yaml says what each container runs.

FROM node:24-slim AS packages
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
RUN npm install --global pnpm@12.30.1
# Everything the lockfile lists is downloaded once, and again only when the lockfile changes.
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .

FROM packages AS build
RUN pnpm install --frozen-lockfile --offline
# The example settings are only for the build. The real ones are read when a container starts.
RUN cp .env.example .env && pnpm build && rm -r apps/web/.next/cache

FROM packages AS runtime
RUN pnpm install --frozen-lockfile --offline --prod \
  --filter @openazan/web... --filter @openazan/azan-service...
COPY --from=build /app/apps/web/.next apps/web/.next

FROM node:24-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=runtime /app .
# A new volume takes over the owner of the folder it covers.
RUN mkdir -p /data/recordings && chown -R node:node /data apps/web/.next
USER node
