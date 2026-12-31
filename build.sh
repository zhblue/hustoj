#!/bin/sh

sudo apt-get -y install debhelper build-essential:native
set -ex \
&& git clone https://github.com/zhblue/hustoj.git \
&& git clone https://github.com/zhblue/hustoj-deb-ubuntu.git \
&& cp hustoj/trunk/* hustoj-deb-ubuntu \
&& chmod 711 -R hustoj-deb-ubuntu \
&& cd hustoj-deb-ubuntu

# 将 .deb 版本号更新为打包日期（YY.M.D，默认按北京时间 UTC+8 计算），可用 DEB_VERSION 手动指定
BUILD_VERSION="${DEB_VERSION:-$(date -u -d '+8 hours' +%y.%-m.%-d)}"
OLD_VERSION="$(sed -n '1s/^hustoj (\([^)]*\)).*/\1/p' debian/changelog)"
if [ -n "$OLD_VERSION" ] && dpkg --compare-versions "$BUILD_VERSION" lt "$OLD_VERSION"; then
  echo "日期版本 $BUILD_VERSION 小于模板版本 $OLD_VERSION，保留模板版本"
  BUILD_VERSION="$OLD_VERSION"
fi
sed -i "1s/^hustoj ([^)]*)/hustoj (${BUILD_VERSION})/" debian/changelog
echo "本次 .deb 版本号：$BUILD_VERSION"
head -n 1 debian/changelog

dpkg-buildpackage
cd ..
#sudo dpkg -i *.deb || sudo apt-get install -f -y
exit 0
