#!/bin/bash
if grep security.ubuntu.com/ubuntu  /etc/apt/sources.list 
then
    echo "already have repo"
else
    echo deb http://security.ubuntu.com/ubuntu `lsb_release -c|awk '{print $2}'`-security main restricted universe multiverse >> /etc/apt/sources.list
fi

apt-get update 
apt-get upgrade

PHP_FPM=$(service --status-all|grep php|awk '{print $4}')
INSTALL_DIR="$(cd "$(dirname "$0")" && pwd)"
apt-get install redis-server php-redis
for PHP_INI in `find /etc/php/ -name "php.ini"` 
do 
    # CVE-2026-109618,CVE-2026-109619
    echo "fixing ... $PHP_INI"
    sed -i 's|session.use_strict_mode = 0|session.use_strict_mode = 1|'  $PHP_INI
    sed -i 's|;session.upload_progress.enabled = On|session.upload_progress.enabled = Off|'  $PHP_INI
done 
# 会话 Redis 启用密码认证并仅监听 IPv4 本机（GHSA-95r5-9f5x-r3vq）
bash "$INSTALL_DIR/secure-redis.sh"
wget -O judged http://dl.hustoj.com/judged
wget -O judge_client http://dl.hustoj.com/judge_client
pkill -9 judged 
cp judged /usr/bin/judged
cp judge_client /usr/bin/judge_client
cp judge_client /home/judge/src/core/judge_client/judge_client
judged
service $PHP_FPM restart
/etc/init.d/$PHP_FPM restart
