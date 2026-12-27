# Core 与 Web 的连接方式解析

### 简化 ER 图

![](images/c2web.jpg)

### 数据库连接（默认）

1. `web` 接收提交，向 `solution` 表插入判题记录，向 `source_code`（及 `source_code_user`）表写入源码。
2. `web` 调用 `trigger_judge($solution_id)`：若开启 UDP，则按 `$OJ_UDPSERVER`（逗号分隔，可带端口）以 `solution_id % 判题机数` 选择目标判题机发送通知；配置了 `$OJ_JUDGE_HUB_PATH` 时发送 `../judge` 子路径，否则直接发送 `solution_id`。
3. `judged` 收到 UDP 通知或等待超时后轮询 `solution` 表，发现待判记录并 fork `judge_client`。若为 JudgeHub 收到通知，则由 JudgeHub 唤醒对应判题机查询任务。
4. `judge_client` 编译并运行用户程序，完成判题。
5. `judge_client` 将结果（`result`、`time`、`memory`、`pass_rate` 等）回写 `solution` 表，编译/运行错误写入 `compileinfo` / `runtimeinfo`。
6. `web` 端页面轮询 `solution` 表显示结果。

### Redis 队列方式

Web 端开启 `$OJ_REDIS=true` 后，提交任务被推入 Redis 列表（`$OJ_REDISSERVER`、`$OJ_REDISPORT`、`$OJ_REDISQNAME`），`judged` 从队列取任务，避免高频数据库轮询；其余判题与回写流程与数据库方式一致。详见 [判题队列与调度](/JudgeQueue)。

### HTTP 方式连接

当 `judge.conf` 中 `OJ_HTTP_JUDGE=1` 时，判题机不直连数据库，全部通过 Web 端 `admin/problem_judge.php` 交互：

1. `web` 插入 `solution` / `source_code`。
2. `web` 发送 UDP 通知（可选，不通知则判题机定时轮询）。
3. `judged` 使用 `OJ_HTTP_USERNAME` / `OJ_HTTP_PASSWORD` 登录（账号需 `http_judge` 权限，且登录时不能开启图形验证码；可先登录后开启），访问 `OJ_HTTP_BASEURL + OJ_HTTP_APIPATH`（默认 `/admin/problem_judge.php`）发现新记录。
4. `judge_client` 根据 `OJ_HTTP_DOWNLOAD` 决定是否下载测试数据（`0` 不下载、`1` wget、`2` 调用判题主目录的 `rsync.sh`），通过 `problem_judge.php` 拉取数据与自定义输入。
5. `judge_client` 向 `problem_judge.php` 回传结果（`update_solution` / `addceinfo` / `addreinfo` 等），由其更新 `solution` 表。
6. `web` 端轮询 `solution` 显示结果。

`problem_judge.php` 支持的动作（部分）：`manual`、`update_solution`、`checkout`、`getpending`（支持 Redis `rpop` 或 SQL 取题）、`getsolutioninfo`、`getsolution`、`getcustominput`、`getprobleminfo`、`addceinfo`、`addreinfo`、`updateuser`、`updateproblem`、`checklogin`、`gettestdatalist`、`gettestdata`。其权限要求见 [权限与比赛锁定标志](/Permissions)。

### 多判题机与水平扩展

- **UDP 直连**：`$OJ_UDPSERVER` 配多个 `ip:port`，Web 端按 `solution_id % 判题机数` 轮询投递。
- **JudgeHub**：UDP 通知统一发给 JudgeHub，由其按前缀/负载唤醒判题机；对应 `$OJ_JUDGE_HUB_PATH`。
- **数据库分片**：`OJ_TOTAL` / `OJ_MOD` 为旧式 `solution_id % OJ_TOTAL == OJ_MOD` 分片方案，新版本保持默认即可。
- **HTTP 判题**：判题机只需能访问 Web 的 HTTP 接口，适合 NAT/容器/云主机场景。
- 多机部署与测试数据同步方式见 [建立分布式判题系统](/MultiJudge)。
