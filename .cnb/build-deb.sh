#!/usr/bin/env bash
# CNB 云原生构建：使用当前分支代码构建 HUSTOJ Debian/Ubuntu 安装包
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# 同时写入日志文件，失败时由 failStages 作为附件上传，便于排查
exec > >(tee "$ROOT/build-deb.log") 2>&1
set -x

export DEBIAN_FRONTEND=noninteractive

echo "==> [1/5] 安装打包工具"
apt-get update
apt-get install -y --no-install-recommends \
  ca-certificates git debhelper build-essential libmysqlclient-dev dpkg-dev fakeroot

echo "==> [2/5] 获取 hustoj-deb-ubuntu 打包模板"
rm -rf /tmp/hustoj-deb-ubuntu
git clone --depth 1 https://github.com/zhblue/hustoj-deb-ubuntu.git /tmp/hustoj-deb-ubuntu

echo "==> [3/5] 合并当前分支代码"
cp -a trunk/. /tmp/hustoj-deb-ubuntu/
chmod 711 -R /tmp/hustoj-deb-ubuntu

echo "==> [4/5] 更新 .deb 版本号为打包日期"
# 产物文件名中的版本号来自 debian/changelog 首行；默认使用北京时间当天日期（YY.M.D，与模板 26.2.13 风格一致）。
# 这里用 UTC+8 计算，避免容器未安装 tzdata 时 TZ=Asia/Shanghai 失效。
# 如需手动指定版本，可在流水线中设置环境变量 DEB_VERSION。
CHANGELOG="/tmp/hustoj-deb-ubuntu/debian/changelog"
OLD_VERSION="$(sed -n '1s/^hustoj (\([^)]*\)).*/\1/p' "$CHANGELOG")"
BUILD_VERSION="${DEB_VERSION:-$(date -u -d '+8 hours' +%y.%-m.%-d)}"
if [ -z "$OLD_VERSION" ]; then
  echo "无法从 debian/changelog 解析版本号，保留原版本号" >&2
else
  # 避免模板版本号比当天日期更新时导致版本倒退（apt 会认为不是升级）
  if dpkg --compare-versions "$BUILD_VERSION" lt "$OLD_VERSION"; then
    echo "日期版本 $BUILD_VERSION 小于模板版本 $OLD_VERSION，保留模板版本"
    BUILD_VERSION="$OLD_VERSION"
  fi
  sed -i "1s/^hustoj ([^)]*)/hustoj (${BUILD_VERSION})/" "$CHANGELOG"
  echo "本次 .deb 版本号：$BUILD_VERSION"
  head -n 1 "$CHANGELOG"
fi

echo "==> [5/5] 构建 .deb"
cd /tmp/hustoj-deb-ubuntu
dpkg-buildpackage -us -uc -b

mkdir -p "$ROOT/dist"
cp -v /tmp/*.deb "$ROOT/dist/"
ls -lh "$ROOT/dist"
