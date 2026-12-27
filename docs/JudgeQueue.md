# 判题队列与调度

HUSTOJ 的 Web 端与判题端有三种协作方式：数据库轮询（默认）、UDP 通知（可配合 JudgeHub），以及 Redis 队列；判题机获取任务也可走 HTTP 判题接口。

## 1. 数据库轮询（默认）

1. Web 在 `submit.php`（或重判等入口）写入 `solution` 和 `source_code`，初始 `result=0`。
2. `judged` 每隔 `OJ_SLEEP_TIME` 秒查询 `solution` 中未判的记录，按 `OJ_TOTAL` / `OJ_MOD`（新版本保持 1/0）或抢占式更新领取任务。
3. 启动 `judge_client` 完成判题并回写 `solution.result` 等字段。
4. Web 通过 `status-ajax.php` 等轮询展示结果。

## 2. UDP 通知

配置（Web 端 `db_info.inc.php`）：

```php
static $OJ_UDP=true;
static $OJ_UDPSERVER="127.0.0.1";   // 多台用逗号分隔，可写 ip:port
static $OJ_UDPPORT=1536;
static $OJ_JUDGE_HUB_PATH="../judge"; // 删除/注释该行则 UDP 内容直接发 solution_id
```

配置（判题端 `judge.conf`）：

```conf
OJ_UDP_ENABLE=1
OJ_UDP_SERVER=127.0.0.1   # 跨机通知可设 0.0.0.0
OJ_UDP_PORT=1536
```

- `trigger_judge()` 会按 `solution_id % 判题机数量` 选择目标服务器，因此多台判题机可直接在 `$OJ_UDPSERVER` 中列出。
- `$OJ_JUDGE_HUB_PATH` 非空时，发送的是 JudgeHub 子路径（默认 `../judge`），由 JudgeHub 决定唤醒哪台判题机；为空时发送 `solution_id` 给 `judged`。
- 人工智能任务队列也复用该 UDP 通知（发送任务 id）来唤醒处理进程。

## 3. JudgeHub

源码：`core/judged/judgehub.cc`

```bash
judgehub [farmbase] [udpport] [debug]
```

- 监听 UDP 端口，集中接收 Web 端通知，并按需启动/唤醒对应判题目录下的 `judged` 做任务查询，适合判题机较多、希望统一入口的场景。
- Web 端通过 `$OJ_JUDGE_HUB_PATH` 指定发送给 JudgeHub 的子路径；`farmbase` 为判题农场根目录。详细参数请以 `judgehub.cc` 与 `wiki/JudgeHub.md` 为准。

## 4. Redis 队列

Web 端配置：

```php
static $OJ_REDIS=true;
static $OJ_REDISSERVER="127.0.0.1";
static $OJ_REDISPORT=6379;
static $OJ_REDISQNAME="hustoj";
```

- 开启后 `submit.php`、`admin/rejudge.php`、题目导入等入口会把 `solution_id` `lpush` 到队列 `$OJ_REDISQNAME`。
- HTTP 判题模式（`admin/problem_judge.php` 的 `getpending`）会从 Redis `rpop` 取任务；未开启 Redis 时走 SQL 条件领取。
- 会话若也使用 Redis，请参考安装脚本 `install/secure-redis.sh`：要求设置 `requirepass`、`bind 127.0.0.1`，并在 `php.ini` 的 `session.save_path` 中带 `?auth=...`，避免本地低权限用户（`judge`）读写 PHPRedis 会话键提权（GHSA-95r5-9f5x-r3vq）。

## 5. HTTP 判题接口

判题机设置 `OJ_HTTP_JUDGE=1` 后不直连数据库，而是调用 Web 端接口：

```conf
OJ_HTTP_JUDGE=1
OJ_HTTP_BASEURL=http://your-oj/
OJ_HTTP_APIPATH=/admin/problem_judge.php
OJ_HTTP_LOGINPATH=/login.php
OJ_HTTP_USERNAME=admin
OJ_HTTP_PASSWORD=your_password
OJ_HTTP_DOWNLOAD=1   # 0 不下载 1 wget 2 rsync.sh
```

对应账号需要 `http_judge` 权限；登录时会受 `$OJ_VCODE` 验证码影响（HTTP 判题账号登录需关闭验证码或使用可绕过验证码的登录方式）；可用 `problem_start` / `problem_end` 权限限定该账号领取的题号范围。接口支持：`getpending`、`getsolutioninfo`、`getsolution`、`getcustominput`、`getprobleminfo`、`addceinfo`、`addreinfo`、`updateuser`、`updateproblem`、`update_solution`、`gettestdata` 等，具体字段见 `admin/problem_judge.php`。

## 6. 容器化判题

`judge.conf` 中：

```conf
OJ_USE_DOCKER=1
OJ_DOCKER_PATH=/usr/bin/docker   # 或 /usr/bin/podman
OJ_INTERNAL_CLIENT=1             # 使用镜像内置 judge_client
```

安装脚本 `install/docker.sh`（Docker）和 `install/podman.sh`（Podman）会构建判题镜像 `hustoj`、下载失败时从镜像站拉取、并自动把上述开关改为启用。详见 [容器与 Kubernetes 部署](/Docker)。

## 7. 常用维护命令

```bash
# 重启判题服务
sudo pkill -9 judged
sudo judged

# 指定判题目录与调试
sudo judged /home/judge debug

# 单次重判某提交（调试，保留中间文件）
sudo /usr/bin/judge_client <solution_id> <run_id> /home/judge debug
```
