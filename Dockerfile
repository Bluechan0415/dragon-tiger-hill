# docker build --target page --output dist .   writes the single playable page to dist/index.html
# docker compose up --build                    builds the web version and serves it at http://localhost:8080
FROM oven/bun:1.5.0 AS source
WORKDIR /game
COPY package.json bun.lock ./
# the install script compiles the messages, which the build does by itself
RUN bun install --frozen-lockfile --ignore-scripts
COPY . .

FROM source AS single
RUN bun run build

FROM scratch AS page
COPY --from=single /game/dist/ /

FROM source AS web
RUN bun run build:web

FROM nginx:1.31-alpine AS site
COPY --from=web /game/dist-web/ /usr/share/nginx/html/
