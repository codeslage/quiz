# Quiz-App (ADR 0001): Build mit allen Abhängigkeiten, Laufzeit nur mit Produktionsabhängigkeiten, ohne Root.
# Basis-Image per Digest gepinnt (wie in werkstatt), Updates über Dependabot.
FROM node:24-alpine@sha256:116b800c3754b440ee0aa3ed2f20f5bf3d99a554bfd9adeea09ea8017f6e85f5 AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY astro.config.ts tsconfig.json tsconfig.base.json ./
COPY src src
RUN ASTRO_TELEMETRY_DISABLED=1 pnpm build && pnpm prune --prod

FROM node:24-alpine@sha256:116b800c3754b440ee0aa3ed2f20f5bf3d99a554bfd9adeea09ea8017f6e85f5
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3100
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY src src
COPY drizzle drizzle
# Freigegebener Demo-Inhalt für HEROES_DEMO=true (AK-36); liest src/server/heroes/demo.ts beim Start.
COPY seed/ai-heroes-demo/content.json seed/ai-heroes-demo/content.json
USER node
EXPOSE 3100
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/health" || exit 1
CMD ["node", "src/start.ts"]
