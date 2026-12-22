FROM node:22.23.4-bookworm-slim AS commerce-build

RUN npm install --global npm@10.9.9 \
  && test "$(node --version)" = "v22.23.4" \
  && test "$(npm --version)" = "10.9.9"

WORKDIR /workspace/commerce

COPY package.json package-lock.json ./
RUN test "$(node --version)" = "v22.23.4" \
  && test "$(npm --version)" = "10.9.9" \
  && npm ci

COPY admin ./admin
COPY server ./server
COPY tsconfig.json README.md LICENSE ./
RUN mkdir -p /tmp/commerce-package \
  && npm run build \
  && npm pack --pack-destination /tmp/commerce-package

FROM node:22.23.4-bookworm-slim AS commerce-host-base

RUN npm install --global npm@10.9.9 \
  && test "$(node --version)" = "v22.23.4" \
  && test "$(npm --version)" = "10.9.9"

WORKDIR /opt/commerce-host

COPY services/strapi-host/package.json services/strapi-host/package-lock.json ./
RUN npm ci

COPY services/strapi-host/config ./config
COPY services/strapi-host/validate-entrypoint.js ./validate-entrypoint.js

FROM commerce-host-base AS commerce-host

COPY --from=commerce-build /tmp/commerce-package/strapi-plugin-commerce-*.tgz /tmp/commerce-plugin.tgz
RUN npm install --no-save --package-lock=false /tmp/commerce-plugin.tgz \
  && APP_KEYS=build-only-a,build-only-b npm run build

EXPOSE 1337

CMD ["npm", "run", "develop"]
