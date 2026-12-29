#!/usr/bin/env bash
# HUSTOJ installer for Ubuntu 24.04 running inside WSL2.
#
# Usage (inside WSL, as root):
#   bash install-wsl.sh [local-src-dir] [distro-name]
#
# local-src-dir is optional; when omitted the official hustoj.tar.gz is downloaded.
# All data is installed under /home/judge (ext4 inside the WSL VHDX), never under
# /mnt/c, because DrvFs permission semantics break chroot/ptrace judging.

set -Eeuo pipefail

SRC_ARG="${1:-}"
DISTRO_NAME="${2:-HUSTOJ}"
LOG_FILE="/var/log/hustoj-install.log"
INFO_FILE="/home/judge/install-info.txt"

export DEBIAN_FRONTEND=noninteractive
export NEEDRESTART_MODE=a

mkdir -p /var/log
exec > >(tee -a "$LOG_FILE") 2>&1

log()  { printf '\n[HUSTOJ] %s\n' "$*"; }
warn() { printf '[警告] %s\n' "$*"; }
die()  { printf '[错误] %s\n' "$*" >&2; exit 1; }

trap 'rc=$?; if [ "$rc" -ne 0 ]; then printf "\n[错误] 安装中止（退出码 %s，第 %s 行）：%s\n" "$rc" "$LINENO" "$BASH_COMMAND" >&2; fi' ERR

[ "$(id -u)" = "0" ] || die "请以 root 身份运行本脚本"
if [ "$(cat /proc/1/comm 2>/dev/null)" != "systemd" ]; then
    die "systemd 未运行。请确认 /etc/wsl.conf 已写入 [boot] systemd=true，并重启 WSL 后重试。"
fi

if [ -r /etc/os-release ]; then
    # shellcheck disable=SC1091
    . /etc/os-release
    log "系统: ${PRETTY_NAME:-unknown}"
    case "${VERSION_ID:-}" in
        24.04|22.04) ;;
        *) warn "本脚本针对 Ubuntu 24.04 LTS 编写，当前为 ${VERSION_ID:-unknown}，将继续尝试安装" ;;
    esac
fi

apt_get_retry() {
    local n=0
    until apt-get "$@"; do
        n=$((n + 1))
        if [ "$n" -ge 3 ]; then
            return 1
        fi
        warn "apt 执行失败，正在修复依赖并重试（$n/2）..."
        dpkg --configure -a >/dev/null 2>&1 || true
        apt-get -f install -y >/dev/null 2>&1 || true
        sleep 3
    done
}

install_optional() {
    local pkg
    for pkg in "$@"; do
        if apt-cache show "$pkg" >/dev/null 2>&1; then
            apt_get_retry install -y --no-install-recommends "$pkg" || warn "安装 $pkg 失败，已跳过"
        else
            warn "软件源中没有 $pkg，已跳过"
        fi
    done
}

# ---------------------------------------------------------------------------
# 1. Packages
# ---------------------------------------------------------------------------
log "更新软件源..."
apt_get_retry update
if apt-cache show software-properties-common >/dev/null 2>&1; then
    :
else
    apt_get_retry install -y --no-install-recommends software-properties-common
fi
add-apt-repository -y universe >/dev/null 2>&1 || true
apt_get_retry update

PHP_VER=$(apt-cache search --names-only '^php[0-9]+\.[0-9]+-fpm$' \
    | awk '{print $1}' \
    | sed -E 's/^php([0-9]+\.[0-9]+)-fpm$/\1/' \
    | sort -V | tail -n1)
[ -n "$PHP_VER" ] || PHP_VER="8.3"
log "PHP 版本: $PHP_VER"

log "安装 nginx / MariaDB / PHP / Redis / 判题编译依赖 / Docker..."
BASE_PKGS=(
    ca-certificates curl wget gnupg lsb-release software-properties-common
    tzdata locales cron sudo procps psmisc net-tools iproute2 iptables openssl
    bzip2 zip unzip
    make flex gcc g++ libc6-dev libmariadb-dev libmariadb-dev-compat libmysql++-dev
    nginx mariadb-server mariadb-client redis-server memcached fail2ban
    similarity-tester docker.io
    "php${PHP_VER}-fpm" "php${PHP_VER}-cli" "php${PHP_VER}-common"
    "php${PHP_VER}-mysql" "php${PHP_VER}-gd" "php${PHP_VER}-zip"
    "php${PHP_VER}-mbstring" "php${PHP_VER}-xml" "php${PHP_VER}-curl"
    "php${PHP_VER}-intl"
)
apt_get_retry install -y --no-install-recommends "${BASE_PKGS[@]}"
apt-get purge -y needrestart >/dev/null 2>&1 || true

# libmariadb-dev-compat already provides the mysqlclient headers/libs, installing
# libmysqlclient-dev on top of it would conflict and remove the compat package.
install_optional "php${PHP_VER}-xmlrpc" "php${PHP_VER}-soap" \
    php-redis php-memcache php-memcached php-yaml php-apcu

MYSQL_BIN=$(command -v mariadb || command -v mysql || true)
[ -n "$MYSQL_BIN" ] || die "未找到 mariadb/mysql 客户端"
if ! command -v mysql >/dev/null 2>&1; then
    ln -sf "$MYSQL_BIN" /usr/bin/mysql
fi

ln -sf /usr/share/zoneinfo/Asia/Shanghai /etc/localtime
echo "Asia/Shanghai" > /etc/timezone

# ---------------------------------------------------------------------------
# 2. User and source tree
# ---------------------------------------------------------------------------
if ! id -u judge >/dev/null 2>&1; then
    useradd -m -u 1536 -s /usr/sbin/nologin judge
fi
usermod -s /usr/sbin/nologin judge >/dev/null 2>&1 || true

log "准备 /home/judge/src ..."
mkdir -p /home/judge
if [ -n "$SRC_ARG" ] && [ -d "$SRC_ARG/web" ] && [ -d "$SRC_ARG/core" ]; then
    if [ "$(readlink -f "$SRC_ARG")" != "$(readlink -f /home/judge/src)" ]; then
        rm -rf /home/judge/src
        cp -a "$SRC_ARG" /home/judge/src
    fi
else
    rm -rf /home/judge/src /home/judge/hustoj.tar.gz
    cd /home/judge
    wget -O hustoj.tar.gz http://dl.hustoj.com/hustoj.tar.gz \
        || curl -fL -o hustoj.tar.gz http://dl.hustoj.com/hustoj.tar.gz \
        || die "下载 hustoj.tar.gz 失败"
    tar xzf hustoj.tar.gz
    rm -f hustoj.tar.gz
fi
[ -d /home/judge/src/web ] && [ -d /home/judge/src/install ] || die "源码目录不完整: /home/judge/src"

# Local repository may have been checked out on Windows with CRLF.
find /home/judge/src -type f \
    \( -name '*.sh' -o -name '*.conf' -o -name 'Dockerfile' -o -name '*.cc' -o -name '*.h' -o -name '*.php' \) \
    -exec sed -i 's/\r$//' {} +
chmod +x /home/judge/src/install/*.sh /home/judge/src/core/make.sh /home/judge/src/install/ans2out 2>/dev/null || true

cd /home/judge
mkdir -p etc data log backup
cp -f src/install/java0.policy etc/
cp -f src/install/judge.conf etc/

DB_USER="hustoj"
# Do not pipe /dev/urandom into head: under `set -o pipefail` the SIGPIPE from
# head would fail the pipeline and abort the installation.
DB_PASS=$(openssl rand -hex 15 2>/dev/null || true)
if [ -z "$DB_PASS" ]; then
    DB_PASS=$(od -An -tx1 -N 32 /dev/urandom | tr -d ' \n' | cut -c1-30)
fi
[ -n "$DB_PASS" ] || die "无法生成数据库密码"
CPU=$(nproc 2>/dev/null || echo 1)
case "$CPU" in
    ''|*[!0-9]*) CPU=1 ;;
esac
[ "$CPU" -ge 1 ] || CPU=1
[ "$CPU" -gt 32 ] && CPU=32

sed -i -E "s/^OJ_USER_NAME=.*/OJ_USER_NAME=${DB_USER}/" etc/judge.conf
sed -i -E "s/^OJ_PASSWORD=.*/OJ_PASSWORD=${DB_PASS}/" etc/judge.conf
sed -i -E 's/^OJ_COMPILE_CHROOT=.*/OJ_COMPILE_CHROOT=0/' etc/judge.conf
sed -i -E "s/^OJ_RUNNING=.*/OJ_RUNNING=${CPU}/" etc/judge.conf
sed -i -E 's/^OJ_SHM_RUN=.*/OJ_SHM_RUN=0/' etc/judge.conf

# WSL2 exposes the host CPU speed through bogomips as well; fall back to 1.0.
COMP="1.0"
MIPS=$(grep -m1 -i 'bogomips' /proc/cpuinfo 2>/dev/null | awk -F: '{print $2}' | tr -d ' ' || true)
if [ -n "$MIPS" ] && awk -v m="$MIPS" 'BEGIN { exit !(m > 100) }'; then
    COMP=$(awk -v m="$MIPS" 'BEGIN { c=m/7000; if (c<0.5) c=0.5; if (c>2.0) c=2.0; printf "%.2f", c }')
fi
sed -i -E "s/^OJ_CPU_COMPENSATION=.*/OJ_CPU_COMPENSATION=${COMP}/" etc/judge.conf

if grep -q '^OJ_SHM_RUN=0' etc/judge.conf; then
    for N in $(seq 0 $((CPU - 1))); do
        mkdir -p "run$N"
        chown judge:judge "run$N"
        chmod 700 "run$N"
    done
fi

chmod 700 backup etc etc/judge.conf
chown -R root:root etc
chgrp www-data /home/judge
chmod 751 /home/judge
chown www-data:judge data
chmod 750 -R data
chown www-data:judge log
chmod 750 log

# ---------------------------------------------------------------------------
# 3. Database
# ---------------------------------------------------------------------------
log "启动 MariaDB 并导入数据..."
systemctl enable --now mariadb >/dev/null 2>&1 || systemctl start mariadb >/dev/null 2>&1 || true
for i in $(seq 1 30); do
    if "$MYSQL_BIN" -e 'SELECT 1' >/dev/null 2>&1; then
        break
    fi
    sleep 1
done
"$MYSQL_BIN" -e 'SELECT 1' >/dev/null 2>&1 || die "MariaDB 未能启动，请检查 systemctl status mariadb"

"$MYSQL_BIN" < /home/judge/src/install/db.sql
"$MYSQL_BIN" <<SQL
DROP USER IF EXISTS '${DB_USER}'@'localhost';
DROP USER IF EXISTS '${DB_USER}'@'127.0.0.1';
CREATE USER '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
CREATE USER '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${DB_PASS}';
GRANT ALL PRIVILEGES ON jol.* TO '${DB_USER}'@'localhost';
GRANT ALL PRIVILEGES ON jol.* TO '${DB_USER}'@'127.0.0.1';
DELETE FROM jol.privilege WHERE user_id='admin' AND rightstr IN ('administrator','source_browser');
INSERT INTO jol.privilege VALUES('admin','administrator','true','N');
INSERT INTO jol.privilege VALUES('admin','source_browser','true','N');
FLUSH PRIVILEGES;
SQL

# ---------------------------------------------------------------------------
# 4. PHP / nginx / Redis
# ---------------------------------------------------------------------------
DB_INFO="/home/judge/src/web/include/db_info.inc.php"
[ -f "$DB_INFO" ] || die "找不到 $DB_INFO"
sed -i "s/DB_USER=\"root\"/DB_USER=\"${DB_USER}\"/g" "$DB_INFO"
sed -i "s/DB_PASS=\"root\"/DB_PASS=\"${DB_PASS}\"/g" "$DB_INFO"
sed -i "s/DB_RO_USER=\"root\"/DB_RO_USER=\"${DB_USER}\"/g" "$DB_INFO"
sed -i "s/DB_RO_PASS=\"root\"/DB_RO_PASS=\"${DB_PASS}\"/g" "$DB_INFO"
grep -q "DB_USER=\"${DB_USER}\"" "$DB_INFO" || die "更新 db_info.inc.php 数据库账号失败"
chmod 700 "$DB_INFO"

PHP_INI="/etc/php/${PHP_VER}/fpm/php.ini"
[ -f "$PHP_INI" ] || die "找不到 $PHP_INI"
sed -i -E 's/^post_max_size[[:space:]]*=.*/post_max_size = 500M/' "$PHP_INI"
sed -i -E 's/^upload_max_filesize[[:space:]]*=.*/upload_max_filesize = 500M/' "$PHP_INI"
sed -i -E 's/^memory_limit[[:space:]]*=.*/memory_limit = 256M/' "$PHP_INI"
sed -i -E 's/^max_execution_time[[:space:]]*=.*/max_execution_time = 120/' "$PHP_INI"
if grep -qE '^;?[[:space:]]*date\.timezone[[:space:]]*=' "$PHP_INI"; then
    sed -i -E 's|^;?[[:space:]]*date\.timezone[[:space:]]*=.*|date.timezone = Asia/Shanghai|' "$PHP_INI"
else
    echo 'date.timezone = Asia/Shanghai' >> "$PHP_INI"
fi
sed -i -E 's/^;?[[:space:]]*session\.use_strict_mode[[:space:]]*=.*/session.use_strict_mode = 1/' "$PHP_INI"
sed -i -E 's/^;?[[:space:]]*session\.upload_progress\.enabled[[:space:]]*=.*/session.upload_progress.enabled = Off/' "$PHP_INI"

WWW_CONF=$(find "/etc/php/${PHP_VER}/fpm" -name www.conf 2>/dev/null | head -n1 || true)
PHP_SOCK="/run/php/php${PHP_VER}-fpm.sock"
if [ -n "$WWW_CONF" ]; then
    sed -i -E 's/^;?[[:space:]]*request_terminate_timeout[[:space:]]*=.*/request_terminate_timeout = 300/' "$WWW_CONF"
    MEM_MB=$(awk '/^MemTotal:/{print int($2/1024)}' /proc/meminfo)
    MAX_CHILDREN=$(( MEM_MB * 40 / 100 / 80 ))
    [ "$MAX_CHILDREN" -lt 4 ] && MAX_CHILDREN=4
    sed -i -E "s|^[[:space:]]*;?[[:space:]]*pm\.max_children[[:space:]]*=.*|pm.max_children = ${MAX_CHILDREN}|" "$WWW_CONF"
    sed -i -E 's/^;?[[:space:]]*listen\.backlog[[:space:]]*=.*/listen.backlog = 4096/' "$WWW_CONF"
    SOCK_FROM_CONF=$(awk -F= '/^[[:space:]]*listen[[:space:]]*=[[:space:]]*\//{gsub(/[[:space:]]/, "", $2); print $2; exit}' "$WWW_CONF" || true)
    [ -n "$SOCK_FROM_CONF" ] && PHP_SOCK="$SOCK_FROM_CONF"
fi

cat > /etc/nginx/sites-available/hustoj <<EOF
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;
    root /home/judge/src/web;
    index index.php index.html index.htm;
    client_max_body_size 500m;

    location / {
        try_files \$uri \$uri/ =404;
    }

    location ~* ^/upload/.*\.php\$ {
        deny all;
        return 403;
    }

    location ~ \.php\$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:${PHP_SOCK};
        fastcgi_read_timeout 300s;
        fastcgi_buffer_size 256k;
        fastcgi_buffers 32 64k;
    }

    location ~ /\.(ht|git) {
        deny all;
    }
}
EOF
rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/hustoj /etc/nginx/sites-enabled/hustoj
nginx -t

chown -R www-data:www-data /home/judge/src/web
chown www-data:www-data /home/judge/src/web/upload 2>/dev/null || true
chmod 700 "$DB_INFO"
chmod 751 /home/judge
chmod 755 /home/judge/src

systemctl enable --now redis-server >/dev/null 2>&1 || systemctl start redis-server || true
systemctl enable "php${PHP_VER}-fpm" >/dev/null 2>&1 || true
systemctl restart "php${PHP_VER}-fpm"
systemctl enable nginx >/dev/null 2>&1 || true
systemctl restart nginx

if /usr/bin/php -m 2>/dev/null | grep -qi '^redis$'; then
    log "加固 Redis 会话存储..."
    bash /home/judge/src/install/secure-redis.sh
    systemctl restart redis-server >/dev/null 2>&1 || true
    systemctl restart "php${PHP_VER}-fpm"
else
    warn "php-redis 扩展未安装，跳过 Redis 会话配置"
fi

systemctl enable --now memcached >/dev/null 2>&1 || true
if systemctl is-active --quiet memcached 2>/dev/null; then
    sed -i -E 's/^-m[[:space:]]+64/-m 16/' /etc/memcached.conf 2>/dev/null || true
    systemctl restart memcached >/dev/null 2>&1 || true
    sed -i 's/\$OJ_MEMCACHE=false/\$OJ_MEMCACHE=true/' "$DB_INFO" || true
    systemctl restart "php${PHP_VER}-fpm" || true
fi

# ---------------------------------------------------------------------------
# 5. Build judge core
# ---------------------------------------------------------------------------
log "编译判题核心 judged / judge_client..."
cd /home/judge/src/core
chmod +x ./make.sh
bash ./make.sh
[ -x /usr/bin/judged ] && [ -x /usr/bin/judge_client ] || die "判题模块编译失败"

if [ -x /usr/bin/mcs ] && [ ! -e /usr/bin/gmcs ]; then
    ln -sf /usr/bin/mcs /usr/bin/gmcs
fi

# ---------------------------------------------------------------------------
# 6. Judge runtime: Docker (preferred) or local compilers fallback
# ---------------------------------------------------------------------------
set_judge_opt() {
    local key="$1" val="$2" file="/home/judge/etc/judge.conf"
    if grep -q "^${key}=" "$file"; then
        sed -i -E "s|^${key}=.*|${key}=${val}|" "$file"
    else
        echo "${key}=${val}" >> "$file"
    fi
}

setup_docker_judge() {
    log "配置 Docker 判题环境..."
    systemctl enable --now docker >/dev/null 2>&1 || systemctl start docker >/dev/null 2>&1 || true
    for i in $(seq 1 30); do
        docker info >/dev/null 2>&1 && break
        sleep 1
    done
    if ! docker info >/dev/null 2>&1; then
        warn "Docker 守护进程不可用"
        return 1
    fi

    DNS=$(awk '/^nameserver/{print $2; exit}' /etc/resolv.conf 2>/dev/null || true)
    mkdir -p /etc/docker
    {
        echo '{'
        if [ -n "$DNS" ]; then
            echo "  \"dns\": [\"$DNS\", \"8.8.8.8\", \"114.114.114.114\"],"
        fi
        echo '  "registry-mirrors": ["https://docker.1ms.run", "https://docker.xuanyuan.me"],'
        echo '  "live-restore": true,'
        echo '  "log-opts": {"max-size": "512m", "max-file": "3"}'
        echo '}'
    } > /etc/docker/daemon.json
    systemctl restart docker >/dev/null 2>&1 || true
    for i in $(seq 1 20); do
        docker info >/dev/null 2>&1 && break
        sleep 1
    done

    cd /home/judge/src/install
    sed -i -E 's/^FROM ubuntu:22\.04/FROM ubuntu:24.04/' Dockerfile
    sed -i 's|/usr/include/c++/9|/usr/include/c++/11|g' Dockerfile

    local ok=0 attempt=1 url
    while [ "$attempt" -le 2 ]; do
        log "构建 hustoj 判题镜像（第 ${attempt}/2 次尝试）..."
        if timeout 900 docker build -t hustoj .; then
            ok=1
            break
        fi
        attempt=$((attempt + 1))
        sleep 5
    done

    if [ "$ok" != "1" ]; then
        warn "本地构建 Docker 镜像失败，尝试下载预构建镜像..."
        for url in \
            "http://dl3.hustoj.com/docker/hustoj.docker.24.04.tar.bz2" \
            "http://dl3.hustoj.com/docker/hustoj.docker.22.04.tar.bz2" \
            "http://dl3.hustoj.com/docker/hustoj.docker.tar.bz2" \
            "http://dl.hustoj.com/docker/hustoj.docker.24.04.tar.bz2" \
            "http://dl.hustoj.com/docker/hustoj.docker.tar.bz2"; do
            rm -f /tmp/hustoj.docker.tar.bz2
            if timeout 600 curl -fL --retry 1 -o /tmp/hustoj.docker.tar.bz2 "$url"; then
                if bzip2 -dc /tmp/hustoj.docker.tar.bz2 | docker load; then
                    ok=1
                    break
                fi
            fi
        done
        rm -f /tmp/hustoj.docker.tar.bz2
    fi

    if [ "$ok" != "1" ]; then
        warn "Docker 判题镜像不可用"
        return 1
    fi

    set_judge_opt OJ_USE_DOCKER 1
    set_judge_opt OJ_PYTHON_FREE 1
    set_judge_opt OJ_DOCKER_PATH /usr/bin/docker
    return 0
}

if ! setup_docker_judge; then
    warn "回退到 WSL 本机直接判题模式，尝试安装基础编译器..."
    install_optional fp-compiler openjdk-17-jdk
    install_optional python3
    set_judge_opt OJ_USE_DOCKER 0
    set_judge_opt OJ_PYTHON_FREE 0
fi

# ---------------------------------------------------------------------------
# 7. systemd service and cron
# ---------------------------------------------------------------------------
cat > /etc/systemd/system/hustoj-judged.service <<'EOF'
[Unit]
Description=HUSTOJ Judge Daemon
After=network-online.target mariadb.service
Wants=mariadb.service

[Service]
Type=forking
PIDFile=/home/judge/etc/judge.pid
ExecStart=/usr/bin/judged
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

cat > /etc/security/limits.d/99-hustoj.conf <<'EOF'
* soft nofile 65535
* hard nofile 65535
root soft nofile 65535
root hard nofile 65535
EOF

systemctl daemon-reload
systemctl enable --now hustoj-judged

# Older Ubuntu versions provide fail2ban differently; never fail the install for it.
systemctl enable --now fail2ban >/dev/null 2>&1 || warn "fail2ban 未能启动（不影响 HUSTOJ 判题）"

systemctl enable --now cron >/dev/null 2>&1 || true
CRON_TMP=$(mktemp)
crontab -l 2>/dev/null > "$CRON_TMP" || true
grep -q '/home/judge/src/install/bak.sh' "$CRON_TMP" || echo '1 0 * * * /home/judge/src/install/bak.sh' >> "$CRON_TMP"
grep -q '/home/judge/src/install/oomsaver.sh' "$CRON_TMP" || echo '0 * * * * /home/judge/src/install/oomsaver.sh' >> "$CRON_TMP"
crontab "$CRON_TMP"
rm -f "$CRON_TMP"

# HTTP smoke test
WEB_OK=0
for i in $(seq 1 20); do
    if curl -fsS -m 5 http://127.0.0.1/ >/dev/null 2>&1; then
        WEB_OK=1
        break
    fi
    sleep 1
done
if [ "$WEB_OK" != "1" ]; then
    warn "http://127.0.0.1/ 暂时无法访问，请检查 nginx / php-fpm 状态"
    systemctl --no-pager --full status nginx "php${PHP_VER}-fpm" 2>/dev/null | tail -n 30 || true
fi

sleep 2
if ! systemctl is-active --quiet hustoj-judged; then
    warn "judged 未能保持运行，最近日志："
    journalctl -u hustoj-judged -n 20 --no-pager 2>/dev/null || true
fi

cat > "$INFO_FILE" <<EOF
HUSTOJ 已安装完成

Windows 访问地址: http://localhost/
首次使用请注册用户名为 admin 的账号，该账号自动获得管理员权限。

WSL 发行版: ${DISTRO_NAME}
进入 WSL:   wsl -d ${DISTRO_NAME}
查看服务:   wsl -d ${DISTRO_NAME} -u root -- systemctl status nginx mariadb php${PHP_VER}-fpm hustoj-judged docker

数据库用户: ${DB_USER}
数据库密码: ${DB_PASS}
数据库名称: jol
Web 配置:   /home/judge/src/web/include/db_info.inc.php
判题配置:   /home/judge/etc/judge.conf
判题模式:   $(grep -E '^OJ_USE_DOCKER=' /home/judge/etc/judge.conf | tail -n1)
日志目录:   /var/log/hustoj  /var/log/nginx
安装日志:   ${LOG_FILE}

请勿将数据库密码发布到公开渠道。
EOF
chmod 600 "$INFO_FILE"

log "安装完成！"
cat "$INFO_FILE"
