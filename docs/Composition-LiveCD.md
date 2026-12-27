# LiveCD 解析

### LiveCD 简介

LiveCD 是集“演示、体验、安装”于一体的 HUSTOJ 光盘/镜像版本，面向不熟悉 Linux、内网或无外网环境的用户：无需安装、无需硬盘，写入 U 盘或挂载 ISO 即可启动运行完整 OJ。

当前 LiveCD 的基础发行版为 **Ubuntu 24.04**，判题容器由早期的 Docker 改为 **Podman**（对应 `install/podman.sh` 与 `OJ_DOCKER_PATH=/usr/bin/podman`）。

### 实现方式（历史）

早期通过 `uck` 工具解压 `Ubuntu LiveCD` 的 chroot 环境，删除 `oo`、`gnome` 等大型程序释放空间，用 `apt` 安装基础环境，配置 `lxde` 桌面与 HUSTOJ，再用 `uck` 重新打包成 ISO。后续版本改为维护一套完整的 Ubuntu 环境后直接重新制作镜像。

### 使用说明

- 虚拟机中选择“试用”可直接进入图形登录界面；物理机可选择“安装”。
- 系统内已预置 HUSTOJ 与判题环境，启动后浏览器访问本机地址即可使用；注册 `admin` 账号可获得管理员权限。
- 局域网内其它机器可通过本机 IP 访问 OJ。
- 已联网时可在终端执行升级脚本更新程序；具体账号、密码与下载地址见镜像内 README 及仓库根目录 README 的“LiveCD下载安装”一节。

### 获取与升级

- 下载入口：<http://dl3.hustoj.com>（或按根目录 README 中说明，向公众号 `onlinejudge` 发送 `livecd` 获取网盘链接）。
- 常规安装方式请优先参考 [安装](/Install)（Ubuntu 24.04 一键脚本或 Docker 镜像）；LiveCD 更适合无网/教学演示场景。
- 系统内升级思路与普通安装一致：执行 `install/fixing.sh` 或 `update-hustoj`，详见 [升级](/Update)。
