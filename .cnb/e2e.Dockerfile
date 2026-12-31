FROM node:20-bookworm

ENV DEBIAN_FRONTEND=noninteractive \
    TZ=Asia/Shanghai \
    LANG=C.UTF-8 \
    LC_ALL=C.UTF-8

# HUSTOJ E2E 运行环境：PHP 8.2 + MariaDB + Playwright(Chromium)
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl git python3 unzip \
      php8.2-cli php8.2-mysql php8.2-mbstring php8.2-xml php8.2-gd \
      php8.2-zip php8.2-curl php8.2-bcmath php8.2-sqlite3 php8.2-opcache \
      mariadb-server mariadb-client \
    && rm -rf /var/lib/apt/lists/* \
    && ln -sf /usr/share/zoneinfo/Asia/Shanghai /etc/localtime \
    && echo "Asia/Shanghai" > /etc/timezone

# 预装 E2E npm 依赖与 Chromium，流水线运行时直接复制 node_modules
WORKDIR /opt/e2e
COPY e2e/package.json e2e/package-lock.json ./
RUN npm ci && npx playwright install --with-deps chromium

WORKDIR /workspace
