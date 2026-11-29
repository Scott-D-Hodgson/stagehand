FROM node:26.12.1-bookworm-slim

ARG HUGO_VERSION=0.170.0

RUN apt-get update \
    && apt-get install --yes --no-install-recommends ca-certificates curl git \
        libasound2 libatk-bridge2.0-0 libatk1.0-0 libatspi2.0-0 libcairo2 \
        libcups2 libdbus-1-3 libdrm2 libgbm1 libglib2.0-0 libnspr4 libnss3 \
        libpango-1.0-0 libx11-6 libxcb1 libxcomposite1 libxdamage1 libxext6 \
        libxfixes3 libxkbcommon0 libxrandr2 libfontconfig1 libfreetype6 \
        fonts-freefont-ttf fonts-ipafont-gothic fonts-liberation \
        fonts-noto-color-emoji fonts-tlwg-loma-otf fonts-unifont \
        fonts-wqy-zenhei xfonts-scalable xvfb \
    && curl --fail --location --silent --show-error \
        --output /tmp/hugo.deb \
        "https://github.com/gohugoio/hugo/releases/download/v${HUGO_VERSION}/hugo_${HUGO_VERSION}_linux-amd64.deb" \
    && apt-get install --yes /tmp/hugo.deb \
    && rm --force /tmp/hugo.deb \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global npm@11.20.0 \
    && git config --system core.autocrlf true
