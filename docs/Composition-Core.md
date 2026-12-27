# Core 解析

`core` 由 `judged`（调度守护进程）、`judge_client`（单个提交的判题执行程序）、`sim`（代码相似度检测）、`judgehub`（UDP 通知汇聚，可选）组成。源码目录：`trunk/core/`，源码解读另见 [代码解读](/Compostition-Code)。

### judged 解析

#### 简介

`judged` 是常驻服务进程（`d` 即 daemon），负责从 Web 端任务来源（数据库 / Redis / HTTP 接口）取回待判提交，fork 出 `judge_client` 并限制并发数。

![工作流程图](images/work.jpg)

#### 基本参数

```bash
judged [工作主目录] [debug]
```

- 不指定参数时，默认主目录 `/home/judge`。
- 指定其它主目录即可在同一台机器上启动多套相互独立的判题目录：每个主目录拥有自己的 `etc/judge.conf` 和 `runX/` 目录，而测试数据 `data/` 可以共享。
- 第二个参数为 `debug` 时，`judged` 在前台运行并输出调试信息，调用的 `judge_client` 也工作在调试模式。
- 例：`sudo judged /home/judge/local debug`

#### 取题与并发

- 数据库模式：按 `OJ_SLEEP_TIME` 轮询 `solution` 表；启用 `OJ_UDP_ENABLE=1` 时同时监听 UDP 端口，收到通知立即取题。
- Redis 模式：由 Web 端 `$OJ_REDIS=true` 配置，`judged` 从 Redis 列表取任务（详见 [判题队列与调度](/JudgeQueue)）。
- HTTP 模式：`OJ_HTTP_JUDGE=1` 时通过 `OJ_HTTP_BASEURL + OJ_HTTP_APIPATH`（默认 `/admin/problem_judge.php`）与 Web 端交互，不再直连数据库。
- 并发数由 `OJ_RUNNING` 控制，安装脚本通常设为 CPU 核数；老式多机分片参数 `OJ_TOTAL` / `OJ_MOD` 在新版本中保持 `1` / `0` 即可（多机水平扩展推荐使用 UDP/JudgeHub/Redis/HTTP 方式）。

### judge_client 解析

#### 简介

`judge_client` 是实际判题进程，负责准备运行环境与测试数据、编译用户代码、在沙箱中运行、采集时间/内存、逐测试点比对输出并回写结果。

![工作流程图](images/work1.jpg)

#### 命令行

```bash
judge_client [solution_id] [run_id] [oj_home] [debug]
```

例如：

```bash
judge_client 2001 5 /home/judge/demo debug
```

表示在 `/home/judge/demo/run5` 中对 2001 号提交重判并打开调试模式，保留中间文件。可用于排查数据问题与 RE 原因。大多数版本的参数顺序为 `solution_id run_id oj_home [debug]`。

#### 后台安全机制

`judge_client` 通过 `ptrace` + 系统调用白名单限制用户程序（禁止 `fork`、`exec`、`socket`、`mount` 等危险调用），并为 C/C++、Pascal、Java 等语言维护不同的允许列表。编译阶段可选 `OJ_COMPILE_CHROOT=1` 使用 chroot 防止 `#include </dev/random>` 之类的编译期攻击。容器化隔离见 [容器与 Kubernetes 部署](/Docker)。

#### 特判与特殊题型

`problem.spj` 决定判题方式：

| spj | 类型 | 说明 |
|---|---|---|
| 0 | 普通比对 | 忽略行尾空白（`OJ_IGNORE_ESOL`）后与 `.out` 比对 |
| 1 | Special Judge | 在数据目录中按 `upj` → `tpj` → `spj` 顺序查找可执行特判程序，调用参数 `infile outfile userfile`；使 `upj` 时返回 0-100 作为得分比例，100 视为 AC |
| 2 | 文本/填空判 | 使用 `raw_text_judge()`：`data.in` 第一行为题目数，`data.out` 每行 `题号 [分数] 答案`（`*` 表示任意，大小写不敏感），用户输出每行 `题号 答案` |
| 3 | 交互题 | 运行数据目录中的 `interactor`，通过管道与用户程序交互；返回码经 FIFO `p_interactor`（`FIFO_INTER=`）回传；该模式下跳过部分 ptrace 白名单限制 |
| 4 | 通信题（multi-pass） | `SPJ_COMMUNICATION=4`，数据目录提供 `.in` / `.ans`，判题器多轮调用用户程序 |

特判程序以 `www-data` 用户身份运行。更完整的编写指南与示例见 [Special Judge 与交互/通信题](/SpecialJudge)。

#### 判题退出码约定

特判程序/判题辅助脚本的返回码：`0=AC`、`1=WA`、`2=PE`、`3=RE`，其它值按 WA 处理（返回 7 且 `spj!=2` 时可从 `diff.out` 读取 `points <float>` 作为部分分）。题目附加数据文件（`append.*`、`prepend.*`、`template.*`、`sample.zip`）的约定见 [导入导出格式](/ImportFormats)。

### sim 简介

启用 `OJ_SIM_ENABLE=1` 后，`judge_client` 调用 `sim` 对提交做文本/语法相似度分析，将结果写入 `sim` 表；Web 端 `$OJ_SIM=true` 时显示。相似度达标的程序会被复制到题目数据目录的 `ac/` 下作为新参考样本。数据库触发器 `simfilter` 会过滤自己抄自己的记录。

### judgehub 简介

`core/judged/judgehub.cc` 可在一组判题机前汇聚 Web 发来的 UDP 通知，并按需唤醒对应判题机。用法：

```bash
judgehub [farmbase] [udpport] [debug]
```

Web 端 `$OJ_JUDGE_HUB_PATH`（默认 `../judge`）非空时，UDP 报文内容是子路径，由 JudgeHub 解析；为空或注释时直接发送 `solution_id`。详见 [判题队列与调度](/JudgeQueue) 与 [多机分布式判题](/MultiJudge)。

### 配置文件注释

配置文件：`/home/judge/etc/judge.conf`（模板见 `install/judge.conf`）。另外，`judge_client` 会尝试加载 `$OJ_DATA/<pid>/judge.conf` 覆盖单题参数。

| 配置项 | 默认值 | 注释 |
|---|---|---|
| `OJ_HOST_NAME` | `127.0.0.1` | 数据库主机（HTTP 判题模式下忽略） |
| `OJ_USER_NAME` | `root` | 数据库账号 |
| `OJ_PASSWORD` | `root` | 数据库密码 |
| `OJ_DB_NAME` | `jol` | 数据库名 |
| `OJ_PORT_NUMBER` | `3306` | 数据库端口 |
| `OJ_RUNNING` | `1` | 本机最多同时运行的 `judge_client` 数 |
| `OJ_SLEEP_TIME` | `1` | 轮询间隔 / UDP 超时（秒） |
| `OJ_TOTAL` | `1` | 旧式多机分片的总判题机数，保持 1 |
| `OJ_MOD` | `0` | 旧式分片中本机编号，保持 0 |
| `OJ_JAVA_TIME_BONUS` | `2` | Java 等虚拟机语言的额外运行时间 |
| `OJ_JAVA_MEMORY_BONUS` | `64` | Java 等虚拟机语言的额外内存（MB） |
| `OJ_JAVA_XMS` | `-Xms64M` | JVM 初始堆 |
| `OJ_JAVA_XMX` | `-Xmx128M` | JVM 最大堆 |
| `OJ_IGNORE_ESOL` | `1` | 忽略行尾空白；设为 0 更严格（空格差异可能判 PE） |
| `OJ_INTERNAL_MARK` | `0` | 单个测试点部分得分 |
| `OJ_SIM_ENABLE` | `0` | 启用 `sim` 查重 |
| `OJ_RAW_TEXT_DIFF` | `1` | `spj=2` 时在 `reinfo` 显示正确答案 |
| `OJ_HTTP_JUDGE` | `0` | 使用 HTTP 方式与 Web 端交互 |
| `OJ_FULL_DIFF` | `1` | WA 对比显示级别（0-3） |
| `OJ_HTTP_BASEURL` | `http://127.0.0.1/` | HTTP 判题基础地址 |
| `OJ_HTTP_APIPATH` | `/admin/problem_judge.php` | HTTP 判题接口路径 |
| `OJ_HTTP_LOGINPATH` | `/login.php` | HTTP 判题登录路径 |
| `OJ_HTTP_USERNAME` | `admin` | HTTP 判题账号（需 `http_judge` 权限） |
| `OJ_HTTP_PASSWORD` | `admin` | HTTP 判题账号密码 |
| `OJ_HTTP_DOWNLOAD` | `1` | 测试数据下载方式：0 不下载、1 wget、2 `rsync.sh`（放判题主目录） |
| `OJ_OI_MODE` | `1` | 某个测试点失败后继续判剩余数据 |
| `OJ_SHM_RUN` | `0` | 使用 `/dev/shm` 作为运行目录（提高速度，需足够内存） |
| `OJ_USE_MAX_TIME` | `0` | 以最长单点时间作为最终时间 |
| `OJ_TIME_LIMIT_TO_TOTAL` | `1` | 按累计时间判定 TLE |
| `OJ_LANG_SET` | `0,1,...,20` | 允许判题的语言编号集合（编号见 `const.inc.php`） |
| `OJ_COMPILE_CHROOT` | `1` | 编译阶段使用 chroot |
| `OJ_TURBO_MODE` | `0` | 跳过部分中间状态更新以加速 |
| `OJ_CPU_COMPENSATION` | `1.0` | CPU 速度补偿系数：CPU 过快导致该 TLE 的 AC 时调大，过慢误 TLE 时调小 |
| `OJ_UDP_ENABLE` | `1` | 监听 UDP 新提交通知；接收局域网通知时应设置 `OJ_UDP_SERVER=0.0.0.0` 或本机 IP |
| `OJ_UDP_SERVER` | `127.0.0.1` | UDP 监听地址 |
| `OJ_UDP_PORT` | `1536` | UDP 监听端口 |
| `OJ_PYTHON_FREE` | `0` | 允许 Python 使用非核心三方库/不受限环境 |
| `OJ_COPY_DATA` | `0` | 将测试数据复制到运行目录（允许 `data.in` 方式读取） |
| `OJ_USE_DOCKER` | `0` | 使用容器运行 `judge_client`（在 `install` 目录执行 `docker.sh`） |
| `OJ_DOCKER_PATH` | `/usr/bin/docker` | 容器命令路径，使用 Podman 时改为 `/usr/bin/podman` |
| `OJ_INTERNAL_CLIENT` | `1` | 使用容器内置 `judge_client`（0 则使用宿主机上的版本） |
| `OJ_DEDICATED` | `1` | 本机仅作判题，不承担其它任务 |
| `OJ_CC_STD` | （注释，默认由代码决定） | C 编译标准，如 `-std=c99`；修改后需重建判题容器 |
| `OJ_CPP_STD` | （注释，默认由代码决定） | C++ 编译标准，如 `-std=c++17` |
| `OJ_CC_OPT` | （注释，默认 `-O2`） | 编译优化级别 |

> 说明：`judge.conf` 中的语言编号、时限/内存单位换算与 Web 端 `include/const.inc.php` 保持一致；各语言编译命令以 `judge_client.cc` 内为准。完整配置说明另见 [判题配置项参考](/ConfigJudge)。
