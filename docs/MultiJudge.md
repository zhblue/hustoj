# 建立分布式判题系统

HUSTOJ 支持一台数据库服务器 + 多台 Web 服务器 + 多台判题服务器，以承担较高的访问负荷。可选方式包括：各判题机直连数据库、HTTP 判题模式、Redis 任务队列、UDP/JudgeHub 通知与容器化判题。

[最新参考文章](https://mp.weixin.qq.com/s?__biz=MzI1MTAwMTI2NA==&mid=2656403413&idx=1&sn=9101091ce4c8eaeadaf5c26e09a896e6&chksm=f2587f0ac52ff61cd1fb86600e25f168973a7b4d75010a3bfd38d95c8c11d2f89eef085915bb&token=1679186159&lang=zh_CN#rd)

## 1. 数据库服务器

创建允许远程连接的账号（注意 SQL 中引号应为英文直引号）：

```sql
CREATE USER 'judge'@'%' IDENTIFIED BY 'judge_pass';
GRANT ALL PRIVILEGES ON jol.* TO 'judge'@'%';
FLUSH PRIVILEGES;
```

检查 `/etc/mysql/mysql.conf.d/mysqld.cnf`（或 MariaDB 对应配置）中的 `bind-address = 0.0.0.0`。

高负载时适当提高 `max_connections`（如 512），并限制数据库端口只对 Web/判题机所在内网开放（防火墙/安全组）。

## 2. 配置 Web 服务器

在每台 Web 服务器的 `include/db_info.inc.php` 中：

```php
static $DB_HOST = "数据库服务器IP";
static $DB_NAME = "jol";
static $DB_USER = "judge";
static $DB_PASS = "judge_pass";
```

多台 Web 服务器之间需要共享或同步：

- `web/upload/`（题目图片、附件）；
- `web/image/`（自定义图片）；
- 若使用文件缓存而非 memcache，还需注意缓存目录；
- 判题数据 `/home/judge/data` 若判题机不单独保存，也需要共享（见下文）。

建议数据库与 Web/判题机处于同一内网；对外仅暴露 Web 的 80/443。

## 3. 配置判题服务器

每台判题机安装好 HUSTOJ（可用安装脚本，或参考 `install-judge.sh`），修改 `/home/judge/etc/judge.conf`：

```conf
OJ_HOST_NAME=数据库服务器IP
OJ_USER_NAME=judge
OJ_PASSWORD=judge_pass
OJ_DB_NAME=jol
```

分配任务：

```conf
OJ_RUNNING=8      # 本机并发判题数，通常设为 CPU 核数
OJ_TOTAL=1        # 新版本保持 1
OJ_MOD=0          # 新版本保持 0
```

> 自 r784 起，不再需要分别配置 `OJ_TOTAL` 和 `OJ_MOD`，全部设为 `1` 和 `0` 即可，判题机通过数据库抢占任务。

核心进程需要 root 启动（用于降权到 `judge` 用户并启用沙箱）：

```bash
sudo pkill -9 judged
sudo judged
```

## 4. 测试数据同步

### 方式 A：直接复制/同步数据目录

各判题机本地保存 `/home/judge/data`：

```bash
# 从主机推送到判题机
scp -r /home/judge/data root@判题机IP:/home/judge/
rsync -vzrtopg --delete /home/judge/data root@判题机IP:/home/judge/

# 或在判题机上拉取
scp -r root@主机IP:/home/judge/data /home/judge/
rsync -vzrtopg --progress --delete root@主机IP:/home/judge/data /home/judge/
```

也可以使用 NFS/共享存储挂载到所有判题机的 `/home/judge/data`，权限保持 `www-data` 可读、`judge` 可执行访问。

### 方式 B：HTTP 判题按需下载

从 r1520 起，启用 `OJ_HTTP_JUDGE=1` 后判题机不必预先复制数据，可从 Web 服务器按需下载：

```conf
OJ_HTTP_JUDGE=1
OJ_HTTP_BASEURL=http://Web服务器地址/
OJ_HTTP_APIPATH=/admin/problem_judge.php
OJ_HTTP_LOGINPATH=/login.php
OJ_HTTP_USERNAME=judger1        # 需 http_judge 权限的账号
OJ_HTTP_PASSWORD=password
OJ_HTTP_DOWNLOAD=1              # 0 不下载，1 wget，2 rsync.sh
```

使用 `OJ_HTTP_DOWNLOAD=2` 时需按 `install/rsync.sh` 修改其中的 `WEBSERVER` 等参数并放到判题目录。

注意：

- HTTP 判题账号必须具备 `http_judge` 权限；
- Web 端需关闭验证码 `$OJ_VCODE=false`，否则账号登录失败；
- 可用 `problem_start` / `problem_end` 权限限定该账号可领取的题号范围；
- 多台判题机同时使用 HTTP 判题时，任务通过 Web 端接口领取（开启 Redis 时从 Redis 队列弹出）。

## 5. 任务通知与队列

- **UDP 通知**：Web 端 `$OJ_UDP=true`，`$OJ_UDPSERVER` 可填多台判题机地址（逗号分隔，可写 `ip:port`）。`trigger_judge()` 按 `solution_id % 判题机数` 选择目标；判题机 `OJ_UDP_ENABLE=1`，跨机通知时把 `OJ_UDP_SERVER` 设为 `0.0.0.0` 或本机内网 IP。
- **JudgeHub**：`judgepart` 集中接收 UDP 通知并调度，Web 端用 `$OJ_JUDGE_HUB_PATH="../judge"` 指定发送子路径。
- **Redis 队列**：Web 端设置 `$OJ_REDIS=true`、`$OJ_REDISSERVER/PORT/QNAME`，提交与重判将任务 `lpush` 到队列，适合任务量大、需要持久缓冲的场景；Redis 若同时用于 PHP Session，请执行 `install/secure-redis.sh` 加固。
- 详见 [判题队列与调度](/JudgeQueue) 与 [判题配置项参考](/ConfigJudge)。

## 6. 多实例与容器化判题

- 单机可运行多个完全独立的 OJ：`sudo judged /home/judge2`，各实例拥有自己的 `judge.conf`、`runX` 目录，可共享数据目录。
- 每台判题机可启用容器判题隔离：`OJ_USE_DOCKER=1`、`OJ_DOCKER_PATH`、`OJ_INTERNAL_CLIENT=1/0`，由 `install/docker.sh` 或 `install/podman.sh` 安装配置。
- Kubernetes 部署示例见 `kubernetes/hustoj.yaml`（1 个 MySQL + 3 个 Web + 4 个 Judge 副本），完整说明见 [容器与 Kubernetes 部署](/Docker)。

## 7. 重启与检查

```bash
sudo pkill -9 judged
sudo judged
ps aux | grep judged
```

在 Web 端提交一题，确认 `solution.result` 变为 AC，且 `solution.judger` 字段记录了判题机账号（HTTP 判题模式）。

## 8. 常见问题

| 症状 | 排查方向 |
|---|---|
| 一直 Pending | 判题机 `judged` 未启动、数据库连接失败、UDP 未通、Redis 队列未被消费 |
| 判题机报缺数据 | 数据目录未同步，或 HTTP 判题下载配置错误（`OJ_HTTP_DOWNLOAD`、`rsync.sh`、Web 端上传目录权限） |
| Web 多台显示不一致 | `upload/`、`image/` 未共享；或未使用共享缓存 |
| 数据库连接过多 | 增大 `max_connections`，或改用 HTTP 判题减少判题机直连数据库的连接数 |
| 时间限制不一致 | 调整各判题机 `OJ_CPU_COMPENSATION`（或保持硬件一致） |
