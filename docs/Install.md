# 安装

### 注意事项

- **不要照搬网上多年前的旧教程**，也不要使用 `LNMP`、`LAMP`、`Cpanel` 等面板自带的 MySQL/Nginx/Apache/PHP 环境；安装脚本已经包含所需环境。
- **不要安装 Apache**；如果已安装请先停用或卸载，避免 80 端口冲突。
- 若已安装宝塔，推荐参考[宝塔环境安装 HUSTOJ 说明](https://github.com/zhblue/hustoj/raw/master/docs/%E5%AE%9D%E5%A1%94%E7%B3%BB%E7%BB%9F%E5%AE%89%E8%A3%85HUSTOJ%E6%8C%87%E5%8D%97v0.4.docx)，或使用 `install-ubuntu-bt.sh` / `install-ubuntu22.04-bt.sh` / `install-debian12-bt.sh` / `install-centos7-bt.sh` 等宝塔适配脚本。
- 云服务器请放行 80/443 端口；腾讯云用户建议[换软件源](https://developer.aliyun.com/mirror/ubuntu)并启用 `multiverse`；阿里云用户请在安全组放行 80 端口。
- 安装完成后，在浏览器访问服务器地址并**注册用户名为 `admin` 的账号**（或按安装脚本输出使用初始 admin 账号），即可自动获得管理员权限。安装脚本结束时会打印数据库账号与随机密码，请妥善保存，不要发到公开渠道。
- **安装过程不要中途断开**：`install.sh` 会先安装 `screen` 并在 screen 中执行，低内存机器会自动创建 swap。
- 正式判题建议使用 **Ubuntu 24.04 / 22.04**（官方长期支持、PHP 8.x 与 MariaDB/Redis 配置脚本最完整）。

### 自动识别发行版脚本

`install.sh` 会通过 `lsb_release` 识别系统版本，从 `http://dl.hustoj.com/install-<OSID><VER>.sh` 下载对应脚本、测速选择 aliyun/163 源、在 UFW 开启时放行 80/443，然后执行。

```bash
wget http://dl.hustoj.com/install.sh -O install.sh
sudo bash install.sh
```

也可以从 GitHub 获取安装入口：

```bash
wget https://github.com/zhblue/hustoj/raw/master/trunk/install/install+.sh -O install+.sh
sudo bash install+.sh
```

`install+.sh` 会调用 `install.sh` 并完成额外的收尾配置。

### 直接运行对应发行版的脚本

`trunk/install/` 目录中提供以下主要脚本（也可从 `http://dl.hustoj.com/` 下载同名文件）：

| 发行版 | 脚本 |
|---|---|
| Ubuntu 24.04（推荐） | `install-ubuntu24.04.sh` |
| Ubuntu 22.04 | `install-ubuntu22.04.sh`（国内可用 `install-ubuntu22.04.gitee.sh`） |
| Ubuntu 20.04 / 18.04 | `install-ubuntu20.04.sh` / `install-ubuntu18.04.sh` |
| Ubuntu 26.04 | `install-ubuntu26.04.sh` |
| Debian 10+ / 12 / 13 / 14 | `install-debian10+.sh` / `install-debian12.sh` / `install-debian13.sh` / `install-debian14.sh` |
| Ubuntu + 宝塔 | `install-ubuntu-bt.sh` / `install-ubuntu22.04-bt.sh` |
| Debian 12 + 宝塔 | `install-debian12-bt.sh` |
| CentOS 7 | `install-centos7.sh` / `install-centos7-bt.sh` |
| 统信 UOS 20 | `install-uos20.sh` |
| 银河麒麟 V10 | `install-Kylinv10.sh` |
| Deepin 23 | `install-deepin23.sh` |
| Fedora 42 (x86_64) | `install-fedora42-amd64.sh` |
| Raspbian 10（树莓派） | `install-raspbian10.sh` |
| 仅安装判题机 | `install-judge.sh` |

以 Ubuntu 24.04 为例：

```bash
wget http://dl.hustoj.com/install-ubuntu24.04.sh
sudo bash install-ubuntu24.04.sh
```

在安装机器上直接使用仓库脚本也可以：

```bash
cd trunk/install
sudo bash install-ubuntu24.04.sh
```

#### 脚本主要做了什么

以 `install-ubuntu24.04.sh` 为例（其他发行版脚本类似）：

1. 检查是否 WSL（不推荐），内存小于 2GB 时创建并启用 swap；内存较小时安装并调小 memcached。
2. 更换 apt 源（默认 aliyun，`install.sh` 会按测速改为 163 或 aliyun），关闭 needrestart 交互。
3. 创建 `judge` 用户（uid 1536，禁用登录 shell），下载并解压 `http://dl.hustoj.com/hustoj.tar.gz` 到 `/home/judge/src`（或直接使用当前 `trunk`）。
4. 安装 nginx、mariadb、php-fpm 及扩展（mysql、gd、zip、mbstring、xml、curl、intl、redis、memcache、memcached、yaml、apcu）、redis-server、fail2ban 等。
5. 导入 `install/db.sql`，创建 `hustoj` 数据库账号并生成 30 位随机密码，写入 `judge.conf` 与 `db_info.inc.php`。
6. 安装并编译判题核心，生成 `/etc/init.d/hustoj` 服务，`update-rc.d`/`systemctl enable` 开机自启；创建 `run0..runN`（按 CPU 核数）并设置权限。
7. 配置 nginx 默认站点指向 `/home/judge/src/web`（PHP 后端地址、`client_max_body_size 500m`、`/upload` 禁止执行 PHP），将 PHP 上传限制改为 500M，设置时区 `Asia/Shanghai`、PHP-FPM 进程数与 opcache/JIT。
8. 执行 `install/secure-redis.sh` 加固 Redis 会话；启用 fail2ban；写入自动备份与 `oomsaver.sh` 定时任务；设置 `OJ_CPU_COMPENSATION`。
9. 启动 `judged` 并设置服务自启，最终打印数据库账号密码与访问提示。

> 安装后可通过 `http://服务器IP/` 访问；若打不开，请检查安全组/防火墙 80 端口、nginx 与 php-fpm 状态。

### 关于 PHP 上传大小与模块

题目导入、大文件上传依赖 `upload_max_filesize`、`post_max_size`、`memory_limit`、`max_execution_time` 以及 nginx 的 `client_max_body_size`。安装脚本已把关键值设为 500M；如后续自行调整，请同时改 php.ini 与 nginx 并重启对应服务。

验证码默认关闭（`$OJ_VCODE=false`），公网建议开启，参见 [安全加固](/Security)。

### Docker 安装

#### 一体化镜像（快速体验）

```bash
docker build -t hustoj .
docker run -d --name hustoj -p 8080:80 -v ~/volume:/volume hustoj
```

或使用 CI 构建的镜像（文档历史示例）：

```bash
docker run -d --name hustoj -p 8080:80 -v ~/volume:/volume registry.gitlab.com/mgdream/hustoj
```

Web、数据库、判题机打包在同一容器中，无法扩展，不建议生产或分布式使用；**不要**在容器内启用 SHM 运行方式。部署后访问 `http://localhost:8080`。详细说明见 [容器与 Kubernetes 部署](/Docker)。

#### 分布式镜像 / Kubernetes

仓库 `docker/` 与 `kubernetes/` 提供 Web、Judge、MySQL 分离镜像与 `hustoj.yaml` 清单，详见 [容器与 Kubernetes 部署](/Docker)。

### LiveCD 下载安装

Linux 不熟悉的用户可使用 `HUSTOJ_LiveCD`（已更新到 Ubuntu 24.04 并使用 Podman 替代 Docker），下载地址见项目 README 与 `wiki/HUSTOJ_LiveCD.md`；发送 `livecd` 到微信公众号 `onlinejudge` 可获取百度云链接。

旧的 `HUSTOJ_Windows` 仅支持 XP，已不推荐。

### 其他发行版与手工安装

- 对比 `trunk/install/` 下的脚本列表：[脚本目录](https://github.com/zhblue/hustoj/tree/master/trunk/install)。
- 若发行版没有现成脚本，可参考 Ubuntu 脚本手工安装并注意：安装 nginx、PHP-FPM（含 pdo_mysql、mbstring、gd、zip、xml、curl、redis 等扩展）、MariaDB/MySQL、Redis，创建 `judge` 用户，导入 `db.sql`，配置 nginx 指向 `web/`，编译 `core`，配置 `judge.conf` 与 `db_info.inc.php`。
- 参考视频（基于旧版 Ubuntu 18.04，仅作流程参考）：[Bilibili av967577292](https://www.bilibili.com/video/BV1Mp4y1C7Xx)。

### 安装完成后建议

1. 修改 `admin` 默认密码；在后台为管理账号补充 `source_browser` 权限（需要查看源码时）。
2. 检查 `http://服务器IP/` 首页、注册登录、提交判题是否正常（`sudo judged`、`sudo tail -f /var/log/hustoj/*`）。
3. 配置 HTTPS：`sudo bash /home/judge/src/install/install-ssl.sh 你的域名`。
4. 配置自动备份与升级方式，见 [备份与还原](/Backup)、[升级](/Update)。
5. 公网环境按 [安全加固](/Security) 开启验证码、限制登录失败次数等。
