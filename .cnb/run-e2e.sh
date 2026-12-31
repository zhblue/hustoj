#!/usr/bin/env bash
# CNB 云原生构建：运行 HUSTOJ Playwright E2E 测试
# 与 .github/workflows/e2e.yml 保持同一套环境（PHP 8.2 + MariaDB 10.11 + Node 20）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# 同时写入日志文件，失败时由 failStages 作为附件上传，便于排查
exec > >(tee "$ROOT/e2e-cnb.log") 2>&1

export BASE_URL="${BASE_URL:-http://127.0.0.1:8080}"
export OJ_DATA_DIR="${OJ_DATA_DIR:-/home/judge/data}"
export TMPDIR="${TMPDIR:-/tmp}"
export TZ="${TZ:-Asia/Shanghai}"
export LANG="${LANG:-C.UTF-8}"
export LC_ALL="${LC_ALL:-C.UTF-8}"
export DB_HOST="${DB_HOST:-127.0.0.1}"
export DB_PORT="${DB_PORT:-3306}"
export DB_USER="${DB_USER:-root}"
export DB_PASS="${DB_PASS:-root}"
export DB_NAME="${DB_NAME:-jol}"
export MYSQL_BIN="${MYSQL_BIN:-mariadb}"
export MYSQL_SKIP_SSL="${MYSQL_SKIP_SSL:-1}"

echo "==> [1/6] 启动 MariaDB"
service mariadb start || true
for i in $(seq 1 30); do
  if mariadb-admin ping --silent >/dev/null 2>&1; then
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "MariaDB 启动失败"
    exit 1
  fi
  sleep 1
done

mariadb -uroot <<'SQL'
ALTER USER 'root'@'localhost' IDENTIFIED BY 'root';
CREATE USER IF NOT EXISTS 'root'@'%' IDENTIFIED BY 'root';
GRANT ALL PRIVILEGES ON *.* TO 'root'@'%' WITH GRANT OPTION;
CREATE DATABASE IF NOT EXISTS jol CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
FLUSH PRIVILEGES;
SQL

mariadb --skip-ssl -h127.0.0.1 -P3306 -uroot -proot -e "SELECT VERSION();"
mariadb --skip-ssl -h127.0.0.1 -P3306 -uroot -proot --default-character-set=utf8mb4 < trunk/install/db.sql
mariadb --skip-ssl -h127.0.0.1 -P3306 -uroot -proot -e "SET GLOBAL time_zone = '+08:00'; SELECT @@global.time_zone, NOW();"

echo "==> [2/6] 准备 OJ_DATA 测试数据"
mkdir -p /home/judge/data/1000 /home/judge/data/0
python3 - <<'PY'
import zipfile
with zipfile.ZipFile('/home/judge/data/1000/sample.zip', 'w', zipfile.ZIP_STORED) as z:
    z.writestr('1.in', '1 2\n')
    z.writestr('1.out', '3\n')
with open('/home/judge/data/1000/1.sample.in', 'w') as f:
    f.write('1 2\n')
PY
chmod -R a+rwX /home/judge/data

echo "==> [3/6] 写入测试配置 global.php"
cat > global.php <<'PHP'
<?php
// CI-only local override consumed by trunk/web/include/db_info.inc.php.
$DB_HOST = '127.0.0.1';
$DB_RO_HOST = '127.0.0.1';
$DB_NAME = 'jol';
$DB_USER = 'root';
$DB_PASS = 'root';
$DB_RO_USER = 'root';
$DB_RO_PASS = 'root';
$OJ_DATA = '/home/judge/data';
$OJ_CUSTOM_TEMPLATE = true;
$OJ_BBS = "discuss3";
$OJ_PRINTER = true;
$OJ_SHARE_CODE = true;
$OJ_MAIL = true;
$OJ_DOWNLOAD = true;
$SMTP_USER = "tester@localhost";
$SMTP_SERVER = "127.0.0.1";
$SMTP_PORT = 1;
PHP

echo "==> [4/6] 准备 E2E 依赖"
if [ ! -d e2e/node_modules ] && [ -d /opt/e2e/node_modules ]; then
  cp -a /opt/e2e/node_modules e2e/node_modules
fi

echo "==> [5/6] 启动 PHP 内置服务器"
php \
  -d opcache.enable=0 \
  -d opcache.enable_cli=0 \
  -d display_errors=On \
  -d error_reporting=E_ALL \
  -d session.save_path=/tmp \
  -d date.timezone=Asia/Shanghai \
  -d output_buffering=4096 \
  -d memory_limit=256M \
  -d max_execution_time=60 \
  -d post_max_size=32M \
  -d upload_max_filesize=32M \
  -S 127.0.0.1:8080 -t trunk/web \
  > php-server.log 2>&1 &
PHP_PID=$!
trap 'kill "$PHP_PID" 2>/dev/null || true' EXIT

for i in $(seq 1 30); do
  if curl -fsS -o /dev/null http://127.0.0.1:8080/index.php; then
    echo "PHP server is ready"
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "PHP server failed to start"
    cat php-server.log
    exit 1
  fi
  sleep 1
done

echo "==> [6/6] 运行 Playwright E2E 测试"
cd e2e
set +e
npx playwright test
rc=$?
set -e
echo "Playwright exit code: $rc"
exit "$rc"
