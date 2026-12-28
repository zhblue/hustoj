# 在 Windows 上通过 WSL2 运行 HUSTOJ（含判题机）

## 可行性结论

**可行，但必须使用 WSL2，且数据必须放在 WSL 的 ext4 文件系统内。**

HUSTOJ 判题核心（`judged` / `judge_client`）依赖普通 Linux 内核能力：

- `fork/exec`、`setrlimit`、`setuid` 到固定 `judge` 用户（uid 1536）；
- 以 `judge` 身份运行选手程序，依赖 `ptrace` 限制系统调用、`chroot`、`unshare`/命名空间；
- 以 root 运行 `judged`，通过 `iptables -m owner --uid-owner judge -j DROP` 阻断判题用户出网；
- 访问 `/proc`、创建 `run0..runN` 工作目录等。

WSL2 运行的是真正的 Linux 内核（轻量虚拟机），完整支持上述系统调用、cgroup v2 与网络命名空间，因此这些机制都能工作；WSL1 是系统调用翻译层，不支持 `ptrace`/`chroot`/`unshare` 的完整语义，**不能用于判题**。

判题推荐使用 Docker 模式（`judge_client` 通过 `docker run --pids-limit ... --cap-add SYS_PTRACE --cap-add SYS_ADMIN --net=host` 在容器内判题），Docker 引擎运行在 WSL2 内的 systemd 下；容器不可用时脚本会自动回退到 WSL 本机直接判题（由 root 启动 `judged`，选手代码仍以 `judge` 用户受限运行）。

## 前置条件

| 项目 | 要求 |
|---|---|
| Windows 版本 | Windows 10 Build 19041（2004）及以上 / Windows 11；**推荐 Windows 10 22H2（19044+）或 Windows 11** |
| systemd | 需要较新的 WSL（`wsl --update --web-download` 安装 Store 版）；Windows 10 22H2 / Windows 11 内置支持，旧版 inbox WSL 不支持 systemd，脚本会报错并提示 |
| CPU | 64 位（x64 或 ARM64），BIOS/UEFI 已开启 Intel VT-x / AMD-V（SVM） |
| 权限 | 管理员；请在 UAC 提权时使用**当前登录的管理员账户**，否则 WSL 发行版会注册到另一个用户下 |
| 磁盘 | 发行版虚拟磁盘位于 `%ProgramData%\HUSTOJ\WSL\<发行版名>`，动态增长，完整安装后约 3-6 GB（含 Docker 判题镜像） |
| 内存 | WSL2 默认最多使用宿主 50% 内存，可在 `%USERPROFILE%\.wslconfig` 中调整 `memory=` / `processors=` / `swap=` |
| 网络 | 需访问 `cloud-images.ubuntu.com`（下载 Ubuntu 24.04 WSL 基础镜像，约 340 MB）、Ubuntu 软件源与 Docker 镜像源 |

> 本仓库中的脚本在 Windows 10 18363（未安装 WSL）环境下编写，仅完成了静态语法检查（`bash -n`），请在满足上述条件的机器上实测。Windows 10 18363 及更早版本会直接被 `install_windows.bat` 拒绝，需先升级 Windows。

## 一键安装

1. 将本目录（或整个仓库的 `trunk` 目录）复制到 Windows 本地磁盘，例如 `D:\hustoj\trunk\install`。
2. **右键 `install_windows.bat` → 以管理员身份运行**（或在管理员命令行中执行 `install_windows.bat`）。
3. 脚本自动完成以下步骤：

   - `[1/6]` 检查 Windows 版本、CPU 虚拟化，启用 `Microsoft-Windows-Subsystem-Linux` 与 `VirtualMachinePlatform` 功能；若需要重启，会询问是否立即重启（重启后需重新运行脚本）；
   - `[2/6]` 更新 WSL 组件并设置默认版本为 WSL2；
   - `[3/6]` 下载 Ubuntu 24.04（noble）WSL 基础镜像并 `wsl --import HUSTOJ ... --version 2` 导入（已存在同名发行版时直接复用）；
   - `[4/6]` 写入 `/etc/wsl.conf`（开启 `systemd=true`、默认 root 登录、关闭 Windows PATH 注入），重启发行版并等待 systemd 就绪；
   - `[5/6]` 在 WSL 内执行 `install-wsl.sh`：安装 nginx / PHP-FPM / MariaDB / Redis / 判题编译依赖 / Docker，创建 `judge` 用户，导入数据库并生成随机数据库密码，配置 Web 与判题服务、Docker 判题镜像（失败自动回退本机判题），注册 `hustoj-judged.service`；
   - `[6/6]` 从 Windows 侧验证 `http://localhost/` 可访问，注册登录自启动任务 `HUSTOJ WSL AutoStart`，把安装信息保存到 `%ProgramData%\HUSTOJ\install-info.txt`。

4. 安装完成后浏览器打开 `http://localhost/`，**注册用户名为 `admin` 的账号**即自动获得管理员权限。数据库账号、随机密码、常用维护命令见 `%ProgramData%\HUSTOJ\install-info.txt`。

安装过程下载软件包与构建判题镜像可能耗时 10–30 分钟，请保持窗口打开。

### 可选环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `HUSTOJ_DISTRO` | `HUSTOJ` | WSL 发行版名称（不要包含空格） |
| `HUSTOJ_WSL_DIR` | `%ProgramData%\HUSTOJ\WSL\<发行版名>` | 发行版虚拟磁盘目录 |
| `HUSTOJ_ROOTFS_URL` | `https://cloud-images.ubuntu.com/wsl/releases/noble/current/ubuntu-noble-wsl-<arch>-wsl.rootfs.tar.gz` | 自定义 Ubuntu 24.04 WSL rootfs 下载地址（可指向内网镜像） |
| `HUSTOJ_WSL_INSTALL_URL` | `https://raw.githubusercontent.com/zhblue/hustoj/master/trunk/install/install-wsl.sh` | 目录中缺少 `install-wsl.sh` 时的下载地址 |
| `HUSTOJ_KEEP_ROOTFS` | 未设置（安装成功后删除） | 设为任意值则保留已下载的 rootfs 文件 |
| `HUSTOJ_NO_PAUSE` | 未设置 | 设为任意值则结束时不暂停等待按键 |

示例（管理员 cmd）：

```bat
set HUSTOJ_DISTRO=HUSTOJ
set HUSTOJ_WSL_DIR=D:\WSL\HUSTOJ
install_windows.bat
```

当脚本位于仓库的 `trunk\install\` 目录时，会自动识别上级 `trunk` 目录中的源码（`web\include\db_info.inc.php` 与 `core\make.sh` 存在即判定为本地源码），复制到 WSL 内 `/home/judge/src` 安装；否则下载 `http://dl.hustoj.com/hustoj.tar.gz`。

## 单独在 WSL 内运行

`install-wsl.sh` 也可以在任意 Ubuntu 24.04/22.04 的 WSL2 中直接运行（要求 root 且 systemd 已启动）：

```bash
# 在 WSL 内
sudo bash install-wsl.sh
# 或指定本地源码目录与发行版名称
sudo bash install-wsl.sh /path/to/trunk HUSTOJ
```

脚本会把完整日志写入 `/var/log/hustoj-install.log`，结束时打印并写入 `/home/judge/install-info.txt`。

## WSL2 相关的注意事项

- **不要将源码或数据放在 `/mnt/c` 等 Windows 挂载盘**：DrvFs 对 `chmod`/`chown`/`chroot`、符号链接与大小写不敏感，判题与权限校验会异常。脚本已将 `/home/judge` 放在 WSL 虚拟磁盘（ext4）内。
- **不要同时混用 Docker Desktop 与 WSL 内的 Docker 引擎**：本脚本在 WSL 内启用 `docker.service` 运行判题镜像。若已安装 Docker Desktop，建议关闭其 WSL 集成，避免两个 Docker 上下文/守护进程冲突和重复占用资源。
- **Windows 重启后的服务唤醒**：WSL 发行版在首次有进程访问时才会启动 systemd。脚本注册了登录时执行 `wsl.exe -d HUSTOJ -u root -- /bin/true` 的计划任务；无人值守场景请在任务计划或启动脚本中自行唤醒。
- **局域网访问**：`http://localhost/` 由 WSL2 的 localhost 转发提供（默认开启，仅本机）。局域网其他机器访问需要在 Windows 管理员命令行配置端口转发并放行防火墙，例如：

  ```bat
  netsh interface portproxy add v4tov4 listenport=80 listenaddress=0.0.0.0 connectport=80 connectaddress=127.0.0.1
  netsh advfirewall firewall add rule name="HUSTOJ 80" dir=in action=allow protocol=TCP localport=80
  ```

- **备份与迁移**：全部数据（数据库、源码、测试数据）都在 WSL 发行版虚拟磁盘内。可导出/导入整个发行版：

  ```bat
  wsl --export HUSTOJ D:\hustoj-backup.tar
  wsl --import HUSTOJ C:\ProgramData\HUSTOJ\WSL\HUSTOJ D:\hustoj-backup.tar --version 2
  ```

- **判题验证**：安装后建议在后台新建一道简单题（如 A+B）并提交 C++ 代码验证判题。若 Docker 判题异常，可将 `/home/judge/etc/judge.conf` 中 `OJ_USE_DOCKER=1` 改为 `0`，重启服务后使用本机编译器判题（`sudo systemctl restart hustoj-judged`），并确认已安装 `g++`、`python3`（可选 `fp-compiler`、`openjdk-17-jdk`）。
- **性能与生产环境**：WSL2 判题性能接近原生 Linux，但资源受 `.wslconfig` 限制；线上生产环境仍推荐原生 Linux 服务器或独立判题机。远程判题机集群部署（`MultiJudge`）也建议使用原生 Linux。

## 故障排查

```bat
:: 在 Windows 管理员命令行中执行
wsl --status
wsl -d HUSTOJ -u root -- tail -n 100 /var/log/hustoj-install.log
wsl -d HUSTOJ -u root -- systemctl status nginx mariadb php8.3-fpm hustoj-judged docker
wsl -d HUSTOJ -u root -- journalctl -u hustoj-judged -n 50 --no-pager
wsl -d HUSTOJ -u root -- nginx -t
```

- `wsl --import` 失败：确认 BIOS 已开启虚拟化、Windows 功能启用后已重启，且 Arc/ARM 架构与 rootfs 匹配。
- 提示 systemd 未就绪：执行 `wsl --update --web-download`，或在 Windows 10 上升级到 22H2 / 使用 Windows 11。
- Docker 镜像构建失败：脚本会自动尝试从 `dl3.hustoj.com` / `dl.hustoj.com` 下载预构建镜像（`hustoj.docker.*.tar.bz2`）；仍失败时会回退到本机判题并继续安装。
- 数据库密码丢失：查看 `/home/judge/install-info.txt`（root 可读）或 `/home/judge/src/web/include/db_info.inc.php`。
