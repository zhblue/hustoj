# 判题配置项参考（judge.conf）

`/home/judge/etc/judge.conf` 是判题机（`judged` / `judge_client`）的主配置文件。安装脚本会基于 `install/judge.conf` 生成并按机器情况改写数据库账号、`OJ_RUNNING` 等。

> 从当前源码看，`judge_client` 还会尝试加载题目数据目录下的 `judge.conf`（`$OJ_DATA/<pid>/judge.conf`，调用 `load_conf(problem_conf, 0)`），可用于覆盖单题判题参数（如特殊时限/语言选项）。
>
> 调试：`judged /home/judge debug` 前台输出调试信息；`judge_client <solution_id> <run_id> <oj_home> debug` 单独重判并保留中间文件。

## 1. 数据库与基础

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `OJ_HOST_NAME` | `127.0.0.1` | 数据库主机（HTTP 判题模式下忽略） |
| `OJ_USER_NAME` | `root` | 数据库账号 |
| `OJ_PASSWORD` | `root` | 数据库密码 |
| `OJ_DB_NAME` | `jol` | 数据库名 |
| `OJ_PORT_NUMBER` | `3306` | 数据库端口 |
| `OJ_RUNNING` | `1` | 本机同时运行的最大判题进程数（安装脚本常设为 CPU 核数） |
| `OJ_SLEEP_TIME` | `1` | 轮询/等待间隔（秒） |
| `OJ_TOTAL` | `1` | 旧式多机分片的总判题机数（新版本保持 1 即可） |
| `OJ_MOD` | `0` | 旧式分片本机编号，从 0 开始（新版本保持 0） |
| `OJ_DEDICATED` | `1` | 专用判题机模式（不承担其它任务） |

## 2. 语言与编译器

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `OJ_JAVA_TIME_BONUS` | `2` | Java 等虚拟机语言的额外时间（倍率/加时，按判题器实现） |
| `OJ_JAVA_MEMORY_BONUS` | `64` | Java 等虚拟机语言额外内存（MB） |
| `OJ_JAVA_XMS` | `-Xms64M` | JVM 初始堆 |
| `OJ_JAVA_XMX` | `-Xmx128M` | JVM 最大堆 |
| `OJ_LANG_SET` | `0,1,2,3,...,20` | 允许判题的语言编号集合（编号见 `const.inc.php`） |
| `OJ_CC_STD` | 注释（代码内默认随 gcc 版本） | C 编译标准，如 `-std=c99` |
| `OJ_CPP_STD` | 注释（代码内默认随 gcc 版本） | C++ 编译标准，如 `-std=c++17` |
| `OJ_CC_OPT` | 注释（默认 `-O2`） | 编译优化级别 |
| `OJ_PYTHON_FREE` | `0` | 允许 Python 使用非核心三方库/不受限环境 |
| `OJ_COMPILE_CHROOT` | `1` | 编译阶段使用 chroot，防止编译器读取敏感文件（部分 Docker/权限环境需改 0） |

## 3. 判题行为与结果

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `OJ_IGNORE_ESOL` | `1` | 忽略每行行尾空白（设为 0 更严格，空格差异判 PE） |
| `OJ_INTERNAL_MARK` | `0` | 单个测试点部分得分（配合题面通过率） |
| `OJ_RAW_TEXT_DIFF` | `1` | 选择填空题（`spj=2`）在 `reinfo` 中显示正确答案 |
| `OJ_FULL_DIFF` | `1` | WA 对比显示级别 0-3 |
| `OJ_OI_MODE` | `1`（模板值） | OI 模式：某测试点失败后继续判剩余数据 |
| `OJ_USE_MAX_TIME` | `0` | 以最大单点时间作为总时限（0 表示按各点累计/总时间） |
| `OJ_TIME_LIMIT_TO_TOTAL` | `1` | 按总时间判定 TLE |
| `OJ_COPY_DATA` | `0` | 将测试数据复制到运行目录（供 `data.in` 方式读取） |
| `OJ_TURBO_MODE` | `0` | 跳过部分中间状态更新以加速判题 |
| `OJ_CPU_COMPENSATION` | `1.0` | CPU 速度补偿系数：CPU 太快导致该 TLE 的 AC 时调大；太慢导致误 TLE 时调小 |
| `OJ_SHM_RUN` | `0` | 使用 `/dev/shm` 作为运行目录（更快，但需足够内存，Docker 中不建议开启） |
| `OJ_SIM_ENABLE` | `0` | 启用 `sim` 代码相似度检测 |
| `OJ_USE_DOCKER` | `0` | 使用容器运行判题客户端以增强隔离 |
| `OJ_DOCKER_PATH` | `/usr/bin/docker` | 容器命令路径；用 Podman 时改为 `/usr/bin/podman` |
| `OJ_INTERNAL_CLIENT` | `1` | 使用容器镜像内置的 `judge_client`（0 则使用宿主机的 `judge_client`） |

## 4. 网络、队列与通知

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `OJ_UDP_ENABLE` | `1` | 监听 UDP 接收 Web 端新提交通知，缩短平均等待时间 |
| `OJ_UDP_SERVER` | `127.0.0.1` | UDP 监听地址；接收局域网通知可设 `0.0.0.0` 或本机网卡 IP |
| `OJ_UDP_PORT` | `1536` | UDP 监听端口 |
| `OJ_HTTP_JUDGE` | `0` | 启用 HTTP 判题模式（不再直连数据库） |
| `OJ_HTTP_BASEURL` | `http://127.0.0.1/` | Web 端基础地址 |
| `OJ_HTTP_APIPATH` | `/admin/problem_judge.php` | HTTP 判题接口路径 |
| `OJ_HTTP_LOGINPATH` | `/login.php` | 登录接口路径 |
| `OJ_HTTP_USERNAME` | `admin` | HTTP 判题账号（需 `http_judge` 权限） |
| `OJ_HTTP_PASSWORD` | `admin` | 账号密码 |
| `OJ_HTTP_DOWNLOAD` | `1` | 测试数据下载方式：`0` 不下载，`1` wget，`2` rsync.sh（脚本位于判题目录） |

## 5. HTTP/JudgeHub 与相关工具

- JudgeHub（`core/judged/judgehub.cc`）用于汇聚 UDP 通知并按需唤醒判题机：`judgehub [farmbase] [udpport] [debug]`。
- Web 端 `$OJ_JUDGE_HUB_PATH` 非空时，UDP 报文内容为 `../judge` 子路径（由 JudgeHub 解释）；为空/注释时直接发送 `solution_id`。
- Redis 队列相关参数不在 `judge.conf` 中，而由 Web 端 `$OJ_REDIS*` 配置，详见 [判题队列与调度](/JudgeQueue)。
- 分布式部署与数据同步见 [建立分布式判题系统](/MultiJudge)；容器化判题见 [容器与 Kubernetes 部署](/Docker)。
