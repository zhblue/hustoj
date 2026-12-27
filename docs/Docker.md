# 容器与 Kubernetes 部署

仓库内提供了几套不同用途的容器方案，分别面向**一体化体验**、**分布式部署**、**单容器部署**和**判题沙箱隔离**。请根据场景选择，不要把它们混用。

| 方案 | 位置 | 镜像/构建方式 | 适用场景 |
|---|---|---|---|
| 一体化全功能镜像 | 根目录 `Dockerfile`、`docker/` | `docker build -t hustoj .` | 快速体验、单机演示 |
| 分布式镜像 | `docker/web`、`docker/judge`、`docker/mysql` | 仓库 CI 构建，如 `registry.gitlab.com/mgdream/hustoj:web` 等 | K8s / 多容器分布式 |
| 单容器镜像 | `trunk/docker/hustoj`（及旧的 `hustoj-cpp`） | `trunk/docker/hustoj/Dockerfile` | 单容器长期运行（数据挂载 `/data`） |
| 判题沙箱镜像 | `trunk/install/Dockerfile`、`docker.sh`、`podman.sh` | 判题机本地构建 `hustoj` 镜像 | 宿主机与判题环境隔离 |

---

## 1. 一体化镜像（根 Dockerfile）

根目录 `Dockerfile` 基于 **Ubuntu 24.04**，安装 nginx、mysql-server、php-fpm 及扩展，复制 `trunk/` 与 `docker/`，执行 `docker/setup.sh`：

- 启动 mysql 并导入 `trunk/install/db.sql`；
- 生成随机 `admin` 密码（按 `pwGen()` 相同算法入库）并授予 `administrator`，**初始密码会打印在构建/启动日志中**；
- 预置 1000 号 A+B 题及一条示例提交；
- 创建 `judge` 用户（uid 1536）、`/home/judge/run0` 与 `/home/judge/data/1000`，设置目录权限；
- 编译 `judged`、`judge_client`、`sim` 并安装到 `/usr/bin` 及 `/etc/init.d/hustoj`；
- 修改 nginx 站点与 PHP 上传大小限制（`post_max_size`/`upload_max_filesize` 500M）。

`docker/entrypoint.sh` 会把持久化数据复制到 `/volume` 并建立软链（容器重启/重建后保留）：

- `/volume/backup` ↔ `/home/judge/backup`
- `/volume/data` ↔ `/home/judge/data`
- `/volume/etc` ↔ `/home/judge/etc`
- `/volume/web` ↔ `/home/judge/src/web`
- `/volume/mysql` ↔ `/var/lib/mysql`

并按 `./judge.conf` 中的 `OJ_RUNNING` 创建 `run0..runN`，最后启动 mysql、php-fpm、hustoj（`judged`）、nginx。

### 运行

```bash
docker build -t hustoj .
docker run -d --name hustoj -p 8080:80 -v ~/volume:/volume hustoj
```

访问 `http://localhost:8080`。查看日志获取初始 `admin` 密码：

```bash
docker logs hustoj | grep "Generated initial admin password"
```

> 注意：一体化镜像把 Web、数据库、判题机打在一个容器里，无法横向扩展，**不建议用于生产或分布式判题**；也不要在容器内开启 `OJ_SHM_RUN`（共享内存不足会导致沙箱异常）。

---

## 2. 分布式镜像与 Kubernetes

`docker/` 下提供三个镜像构建文件：

- `docker/web/Dockerfile`：Ubuntu 22.04 + nginx + PHP-FPM；`entrypoint.sh` 会读取环境变量 `DB_HOST/DB_NAME/DB_USER/DB_PASS` 以及所有 `static $OJ_*` 对应的同名环境变量，自动改写 `db_info.inc.php`；数据目录 `/home/judge/data` 作为共享卷。
- `docker/judge/Dockerfile`：Ubuntu 22.04 + 编译工具链与 OpenJDK；环境变量 `HOSTNAME`（数据库主机）、`DATABASE`、`USERNAME`、`PASSWORD`，入口修改 `judge.conf` 后启动 `hustoj` 服务。
- `docker/mysql/Dockerfile`：基于 `mysql:5.7`，把 `trunk/install/db.sql` 放入 `/docker-entrypoint-initdb.d/` 初始化。

镜像示例（CI 已构建）：`registry.gitlab.com/mgdream/hustoj:web`、`:judge`、`:mysql`。

### Kubernetes 清单

`kubernetes/` 目录：

- `hustoj.yaml`：一条命令式的完整部署，包括
  - Namespace `hustoj`；
  - `hustoj-mysql`（1 副本，`hostPath` `/srv/hustoj/mysql`，`MYSQL_ROOT_PASSWORD=root`）；
  - `hustoj-web`（3 副本，服务名 `hustoj-mysql`，共享 `/srv/hustoj/data`）；
  - `hustoj-judge`（4 副本，连接 `hustoj-mysql`，共享数据目录）；
  - Service：`hustoj-web`（NodePort `30080` → 80）、`hustoj-mysql`（3306）。
- `namespace.yaml`、`persistent-volume-claim.yaml`、`service.yaml`、`deployment.yaml`：单服务拆分示例。
  - 注意 `deployment.yaml` 的 `apiVersion: app/v1` 拼写有误，实际应为 `apps/v1`，使用前请修正。

```bash
kubectl apply -f kubernetes/hustoj.yaml
# 访问 http://<节点IP>:30080
```

部署前需在各节点准备 `/srv/hustoj/{mysql,data}` 目录；Judge 容器需要 `SYS_PTRACE` 等权限才能运行 ptrace 沙箱（可参考 `judged` 启动 `judge_client` 的容器参数：`--cap-add SYS_PTRACE --pids-limit 100`）。

---

## 3. 单容器镜像（trunk/docker）

`trunk/docker/hustoj/Dockerfile` 基于 **Ubuntu 24.04**，安装 php8.3、mariadb-server、nginx、memcached，从 GitHub 克隆源码并安装为 `/home/judge/src`，使用 `/data` 目录持久化：

- `/data/data` → 测试数据
- `/data/judge.conf` → 判题配置
- `/data/db_info.inc.php` → Web 配置
- `/data/mysql` → 数据库
- `/data/upload` → 上传目录

`docker-entrypoint.sh` 负责首次初始化（把容器内文件迁到 `/data` 并建立软链/拷贝）、修正权限、启动 `mariadb`、`judged`、`php8.3-fpm`、`nginx`，最后 `tail -f /dev/null` 保持容器存活。构建方式：

```bash
cd trunk/docker/hustoj
docker build -t hustoj-single .
docker run -d --name hustoj -p 8080:80 -v hustoj-data:/data hustoj-single
```

`trunk/docker/hustoj-cpp` 是旧版（Debian Jessie + PHP5）示例，不推荐新部署使用。

---

## 4. 判题沙箱镜像（推荐用于正式判题机）

安装脚本 `trunk/install/docker.sh`（Docker）或 `podman.sh`（Podman）会在 `/home/judge/src/install` 目录构建判题镜像 `hustoj`：

- `install/Dockerfile` 基于 Ubuntu 22.04，安装 `g++`、`openjdk-17`、`python3`、`similarity-tester`、多语言运行时（可选取消注释）等，并编译 `judge_client` 等；
- 构建成功后自动设置 `/home/judge/etc/judge.conf`：

```conf
OJ_USE_DOCKER=1
OJ_PYTHON_FREE=1
OJ_DOCKER_PATH=/usr/bin/docker   # podman.sh 改为 /usr/bin/podman
```

并重启 `judged`。构建失败时脚本会尝试从 `dl3.hustoj.com` / `dl.hustoj.com` 下载 `hustoj.docker.<OS>.tar.bz2` 离线加载。

Podman 用法相同：

```bash
cd /home/judge/src/install
sudo bash podman.sh
```

### 注意事项

- `OJ_USE_DOCKER=1` 后，`judged` 通过容器运行 `judge_client`（参数形如 `--security-opt=no-new-privileges:true --pids-limit 100 --rm --cap-add SYS_PTRACE --net=host`，挂载 `log/etc/src/core` 和题目数据），需要保证镜像内 `judge_client` 与数据库结构版本一致，或设置 `OJ_INTERNAL_CLIENT=0` 使用宿主机版本。
- 容器内不要开启 `OJ_SHM_RUN=1`。
- 使用 Docker/Podman 判题时，`OJ_COMPILE_CHROOT` 常需要设为 `0`（安装脚本默认已处理）。
- 如需自定义镜像，请同步修改 `install/Dockerfile` 末尾的语言安装段落并重新 `docker build -t hustoj .`。
