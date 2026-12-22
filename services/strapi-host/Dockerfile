FROM node:22.23.4-bookworm-slim

RUN npm install --global npm@10.9.9 \
  && test "$(node --version)" = "v22.23.4" \
  && test "$(npm --version)" = "10.9.9"

WORKDIR /opt/commerce-host

COPY package.json package-lock.json ./
RUN test "$(node --version)" = "v22.23.4" \
  && test "$(npm --version)" = "10.9.9" \
  && npm ci

ENV PATH="/opt/commerce-host/node_modules/.bin:${PATH}"

COPY config ./config

EXPOSE 1337

CMD ["npm", "run", "develop"]
