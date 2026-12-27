# Web 解析

`web` 分为前端页面、`include/` 公共库、`admin/` 后台管理程序、`template/` 视图模板、`lang/` 语言包与 `aiapi/` AI 适配器。

### 目录结构

| 路径 | 说明 |
|---|---|
| `web/*.php` | 前台页面：题目、提交、状态、排名、比赛、用户、讨论、内邮、打印、下载、代码分享等 |
| `web/include/` | `db_info.inc.php`（配置）、`const.inc.php`（常量与语言表）、`init.php`（会话与登录）、`my_func.inc.php`（通用函数）、`login-*.php`、`remote_service.php` 等 |
| `web/admin/` | 后台管理：题目/比赛/用户/权限/设置/重判/导入导出/备份/HTTP 判题接口等 |
| `web/template/` | 15 套可切换模板（默认 `syzoj`），详见 [界面模板与主题](/Templates) |
| `web/lang/` | 多语言语言包（`cn.php`、`en.php` 等） |
| `web/aiapi/` | AI 任务入队、后台 cron 处理与各模型适配器，详见 [AI 辅助功能](/AI) |
| `web/upload/` | 图片与附件上传目录（需可写） |
| `/home/judge/data/<pid>/` | 题目测试数据与附加文件（由 `$OJ_DATA` 指定） |

### 前端

- 常规数据库 CRUD 页面：题目列表/详情、状态列表、排名、用户信息、公告、讨论区、站内信、打印。
- 提交入口把源码写入 `source_code` / `source_code_user`，向 `solution` 写入任务记录，并调用 `trigger_judge()` 通过 UDP 通知判题机（见 [Core 与 Web 连接方式](/Composition-Client)）。
- 考试/比赛控制：`contest.php` 比赛列表、`contest-check.php` 时间与个人限时检查、`contest_register.php` 可注册比赛报名、`contestrank*.php` 榜单（含封榜、OI/NOIP 计分）、各 `problem_locked()` 锁定判断。
- 辅助功能：`download.php` 大样例与 WA 测试点下载（积分消费）、`sharecodelist.php` / `sharecodepage.php` 代码分享、`service.php` NOI Linux 模拟器自测接口、`noilinux.html` 模拟器页面、`remote.php` Remote Judge 提交、`aiapi/` AI 助手入口。

### 管理程序（admin/）

提供 `administrator`、`problem_editor`、`contest_creator`、`user_adder`、`password_setter`、`http_judge` 等权限账号使用的后台功能，核心包括：

- 题目：添加/编辑、导入（FPS/QDUOJ/SYZOJ/HydroOJ/ICPC/DOMjudge/HOJ/TYVJ/Markdown）、导出、离线导入、数据上传、重判。
- 比赛：添加/编辑、名单与学生账号生成、封榜/隐藏、气球与打印。
- 用户与权限：用户列表、批量导入 CSV、队伍账号生成（`team_generate*.php`）、权限授予、指定登录 IP。
- 系统：`settings.php` 在线设置白名单项、数据库更新与备份、判题队列与 HTTP 判题接口（`problem_judge.php`）、在线用户与访问日志。
- 邮箱、公告、新闻、讨论区管理等。

各菜单与权限的对应关系见 [管理员指南](/AdminGuide)，权限字符串见 [权限与比赛锁定标志](/Permissions)。

### 比赛计分扩展

- 数据库 `solution.pass_rate` 记录通过率，OI 模式或按通过率排名的比赛在榜单中把 `solved` 按浮点/得分处理。
- 封榜、NOIP 模式、仅最后一次提交、按 100 分计分等由 `contest.contest_type` 与 `$OJ_RANK_LOCK_*` 等控制，详见 [比赛与考试模式](/ExamMode)。

### 配置文件注释

配置文件：`web/include/db_info.inc.php`。完整配置项（默认值、说明与受保护项）见 [Web 配置项参考](/ConfigWeb)，常见项摘录：

| 配置 | 默认值 | 注释 |
|---|---|---|
| `$DB_HOST` / `$DB_NAME` / `$DB_USER` / `$DB_PASS` | `localhost` / `jol` / `root` / `root` | 数据库连接 |
| `$OJ_NAME` | `HUSTOJ` | 站点名称 |
| `$OJ_HOME` | `./` | 站点根路径 |
| `$OJ_DATA` | `/home/judge/data` | 测试数据目录 |
| `$OJ_LANG` | `cn` | 界面语言 |
| `$OJ_TEMPLATE` | `syzoj` | 默认模板 |
| `$OJ_LANGMASK` | `33554356` | 允许提交语言的位掩码（位为 1 表示禁用，可在比赛中覆盖） |
| `$OJ_SIM` | `false` | 显示相似度结果（实际检测在 `judge.conf`） |
| `$OJ_AUTO_SHARE` / `$OJ_SHARE_CODE` | `false` / `false` | 自动分享 / 代码分享总开关 |
| `$OJ_VCODE` | `false` | 图形验证码 |
| `$OJ_ONLINE` | `false` | 在线用户统计 |
| `$OJ_MEMCACHE` | `false` | 使用 memcached 缓存 |
| `$OJ_RANK_LOCK_PERCENT` | `0` | 封榜比例 |
| `$OJ_SHOW_DIFF` | `true` | WA 输出对比 |
| `$OJ_AI_API_URL` | `aiapi/demo.php` | AI 适配器 |
| `$OJ_UDP` / `$OJ_UDPSERVER` / `$OJ_UDPPORT` | `true` / `127.0.0.1` / `1536` | UDP 通知判题机 |
| `$OJ_REDIS` / `$OJ_REDISSERVER` / `$OJ_REDISPORT` / `$OJ_REDISQNAME` | `false` / `127.0.0.1` / `6379` / `hustoj` | Redis 队列 |

> 文件末尾还会尝试 `require_once` 站点上级目录的 `global.php`，用于覆盖同名配置。
