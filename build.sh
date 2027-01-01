#!/bin/bash
# 构建 HUSTOJ Debian/Ubuntu 安装包（.deb），产物输出到仓库根目录。
# .deb 版本号默认取打包当天北京时间日期（YY.M.D），可用环境变量 DEB_VERSION 覆盖。
set -euxo pipefail

export DEBIAN_FRONTEND=noninteractive

sudo apt-get update
sudo apt-get -y install debhelper build-essential:native dpkg-dev fakeroot zlib1g-dev libmysqlclient-dev

git clone --depth 1 https://github.com/zhblue/hustoj-deb-ubuntu.git
cp -a trunk/. hustoj-deb-ubuntu/
chmod 711 -R hustoj-deb-ubuntu
cd hustoj-deb-ubuntu

# 将 .deb 版本号更新为打包日期（YY.M.D，北京时间 UTC+8 计算）。
# 模板版本号比当天日期更新时保留模板版本，避免版本倒退。
BUILD_VERSION="${DEB_VERSION:-$(date -u -d '+8 hours' +%y.%-m.%-d)}"
OLD_VERSION="$(sed -n '1s/^hustoj (\([^)]*\)).*/\1/p' debian/changelog)"
if [ -n "$OLD_VERSION" ] && dpkg --compare-versions "$BUILD_VERSION" lt "$OLD_VERSION"; then
  echo "日期版本 $BUILD_VERSION 小于模板版本 $OLD_VERSION，保留模板版本"
  BUILD_VERSION="$OLD_VERSION"
fi
sed -i "1s/^hustoj ([^)]*)/hustoj (${BUILD_VERSION})/" debian/changelog
echo "本次 .deb 版本号：$BUILD_VERSION"
head -n 1 debian/changelog

fakeroot dpkg-buildpackage -us -uc -b
cd ..
ls -lh ./*.deb
