#!/usr/bin/env bash
# CNB 云原生构建：使用当前分支代码构建 HUSTOJ Debian/Ubuntu 安装包
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# 同时写入日志文件，失败时由 failStages 作为附件上传，便于排查
exec > >(tee "$ROOT/build-deb.log") 2>&1
set -x

export DEBIAN_FRONTEND=noninteractive

echo "==> [1/4] 安装打包工具"
apt-get update
apt-get install -y --no-install-recommends \
  ca-certificates git debhelper build-essential libmysqlclient-dev dpkg-dev fakeroot

echo "==> [2/4] 获取 hustoj-deb-ubuntu 打包模板"
rm -rf /tmp/hustoj-deb-ubuntu
git clone --depth 1 https://github.com/zhblue/hustoj-deb-ubuntu.git /tmp/hustoj-deb-ubuntu

echo "==> [3/4] 合并当前分支代码"
cp -a trunk/. /tmp/hustoj-deb-ubuntu/
chmod 711 -R /tmp/hustoj-deb-ubuntu

echo "==> [4/4] 构建 .deb"
cd /tmp/hustoj-deb-ubuntu
dpkg-buildpackage -us -uc -b

mkdir -p "$ROOT/dist"
cp -v /tmp/*.deb "$ROOT/dist/"
ls -lh "$ROOT/dist"
