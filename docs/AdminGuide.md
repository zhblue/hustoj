# HUSTOJ 系统管理员指南

> 管理员拥有 `administrator` 权限，可对系统进行全方位配置与维护。本文档按当前源码（`trunk/web/admin/` 与 `trunk/install/`）说明日常运维、用户管理、权限配置、系统设置与安全管理。

---

## 1. 管理员账号与后台入口

- 安装完成后注册用户名为 `admin` 的账号会自动获得 `administrator` 权限（安装脚本也可能预设 admin 账号并打印随机初始密码；`install-ubuntu24.04.sh` 还会给 admin 添加 `source_browser`）。
- 管理员登录后点击顶部 **管理（Admin）** 进入后台（`admin/index.php`，菜单由 `admin/menu.php` 生成）。后台页面框架固定使用 `bs3` 模板。
- 后台菜单按权限显示：

| 菜单分组 | 菜单项（页面） | 所需权限 |
|---|---|---|
| 公告-管理 | 设置公告（`setmsg.php`，仅模板为 `bs3` 时显示）、公告列表（`news_list.php`）、公告添加（`news_add_page.php`） | `administrator` |
| 用户-管理 | 用户列表（`user_list.php`）、修改密码（`changepass.php`） | `administrator` 或 `password_setter` |
| 用户-管理 | 用户添加（`user_add.php`）、用户导入（`user_import.php`） | `administrator` 或 `user_adder` |
| 用户-管理 | 权限列表（`privilege_list.php`）、权限添加（`privilege_add.php`） | `administrator` |
| 问题-管理 | 题目列表（`problem_list.php`） | `administrator` / `problem_editor` / `contest_creator` |
| 问题-管理 | 添加题目（`problem_add_page.php`）、题目导入（`problem_import.php`）、题目导出（`problem_export.php`） | `administrator` / `problem_editor`（`problem_import.php` 也接受 `contest_creator` / `problem_importer`） |
| 竞赛&作业-管理 | 比赛列表（`contest_list.php`）、添加比赛（`contest_add.php`）、指定登录IP（`user_set_ip.php`）、比赛队帐号生成器（`team_generate.php`、`team_generate2.php`）、离线导入（`offline_import.php`） | `administrator` / `contest_creator` |
| 系统-管理 | 重判题目（`rejudge.php`）、转移源码（`source_give.php`）、查看在线用户（`online.php`）、更新数据库（`update_db.php`）、备份数据库（`backup.php`）、导出榜单（`ranklist_export.php`） | `administrator` |
| 底部快捷入口 | SS Report（`solution_statistics.php`）、CopyProblem（`problem_copy.php`）、ReOrderProblem（`problem_changeid.php`）等 | `administrator` |

其它未直接出现在菜单但可通过 URL 访问的管理页面：`settings.php`（系统设置）、`suspect_list.php`（同 IP 多账号审计）、`watch.php`（服务器监控）、`problem_batch_delete.php`（批量删除题目）、`problem_del.php`、`problem_df_change.php`、`contest_df_change.php`、`contest_pr_change.php`、`problem_judge.php`（HTTP 判题接口/手工判题）、`phpfm.php`（文件管理）、`aidba.php`（AI 查库）、`solution_statistics.php`、`source_give.php`、`user_set_ip.php`。

---

## 2. 配置文件

系统有两个核心配置文件，另有大量功能开关见 [Web 配置项参考](/ConfigWeb) 与 [判题配置项参考](/ConfigJudge)。

### 2.1 judge.conf

路径：`/home/judge/etc/judge.conf`（模板：`trunk/install/judge.conf`，安装脚本会自动改写数据库账号、`OJ_RUNNING`、`OJ_COMPILE_CHROOT` 等）。完整字段见 [判题配置项参考](/ConfigJudge)。常用：

| 参数 | 默认/说明 |
|---|---|
| `OJ_HOST_NAME` / `OJ_USER_NAME` / `OJ_PASSWORD` / `OJ_DB_NAME` / `OJ_PORT_NUMBER` | 数据库连接 |
| `OJ_RUNNING` | 最大并发判题数（通常为 CPU 核数） |
| `OJ_SLEEP_TIME` | 轮询间隔（秒） |
| `OJ_UDP_ENABLE` / `OJ_UDP_SERVER` / `OJ_UDP_PORT` | UDP 任务通知 |
| `OJ_HTTP_JUDGE` 及 `OJ_HTTP_*` | HTTP 判题模式 |
| `OJ_SIM_ENABLE` | 代码查重开关 |
| `OJ_OI_MODE` / `OJ_IGNORE_ESOL` / `OJ_FULL_DIFF` | OI 模式、行尾空白、对比级别 |
| `OJ_SHM_RUN` / `OJ_COMPILE_CHROOT` / `OJ_USE_DOCKER` / `OJ_DOCKER_PATH` | 运行与隔离 |
| `OJ_PYTHON_FREE` / `OJ_LANG_SET` / `OJ_CC_STD` / `OJ_CPP_STD` | 语言与编译 |

单题目录下可放 `judge.conf` 覆盖全局判题参数（`judge_client` 会尝试加载）。

### 2.2 db_info.inc.php

路径：`/home/judge/src/web/include/db_info.inc.php`。包含数据库、SMTP、模板、语言、注册登录、比赛、AI、Redis/UDP、日志等约 100 项配置，默认值见 [Web 配置项参考](/ConfigWeb)。

> 修改后无需重启服务，刷新页面生效。**注意语法**：少分号/引号会导致全站空白；后台“设置”页面可改白名单项，数据库账号、`$OJ_DATA`、`$SMTP_PASS` 等受保护项只能手工编辑。

---

## 3. 用户与权限管理

### 3.1 权限系统

权限保存在数据库 `privilege` 表（`user_id`、`rightstr`、`valuestr`、`defunct`）。当前代码支持的主要 `rightstr`：

| 权限标识 | 说明 |
|---|---|
| `administrator` | 系统管理员（所有功能） |
| `problem_editor` | 题目编辑 |
| `problem_importer` | 题目导入 |
| `problem_verifiter` | 题目验证/可见性特权 |
| `contest_creator` | 比赛创建 |
| `source_browser` | 查看任意用户源码、查重与代码对比 |
| `user_adder` | 添加/导入用户 |
| `password_setter` | 修改他人密码 |
| `tag_adder` | 题目分类标签 AI 生成、AI 助手 |
| `http_judge` | HTTP 判题接口/手工判题 |
| `printer` | 打印服务 |
| `balloon` | 气球发放 |
| `vip` | VIP 标识（预留） |
| `problem_start` / `problem_end` | 配合 `valuestr` 指定 HTTP 判题账号领取题号范围 |
| `service_port` | 调用 `service.php` 自测接口 |
| `ai_tutor` | AI 助教特权：`$OJ_AI_TUTOR` 关闭时仍可使用 AI 助教，且使用 AI 功能不扣除积分 |
| `teacher` | 教师身份（部分页面判断） |

特殊权限：`c<cid>`（私有/可注册比赛的参赛资格）、`s<pid>`（单题源码查看）、`p<pid>`（导入题目时给操作者的单题管理/查看权限）、`m<cid>`（比赛相关会话/管理标记）。完整说明与 `contest_type` 位标志见 [权限与比赛锁定标志](/Permissions)。

### 3.2 添加/删除权限

进入 **用户 → 权限 → 添加**（`admin/privilege_add.php`）：

- 常规权限：填写用户名，选择权限类型（`administrator`、`problem_editor`、`source_browser` 等），`valuestr` 默认为 `true`（`problem_start/end` 时填题号）。
- 比赛权限：第二个表单填写用户名 + 比赛编号，自动生成 `c<编号>`。
- 单题源码查看：第三个表单填写用户名 + 题号，生成 `s<题号>`。
- 权限列表（`privilege_list.php`）可筛选、删除（`privilege_delete.php`）。权限变更会向 `$OJ_ADMIN` 发送告警邮件（若已配置 SMTP）。

授予时注意：
- `Http_Judge` 是旧文档写法，实际为 **`http_judge`**；
- `password_changer` 已不再使用，实际为 **`password_setter`**；
- `administrator` 可以访问所有后台页面；教师一般授予 `problem_editor` + `contest_creator`，需要看源码再给 `source_browser`。

### 3.3 用户列表与管理

进入 **用户 → 用户列表**（`admin/user_list.php`）：支持按用户名、昵称、学校、班级（`group_name`）、家长手机号、IP 搜索；分页显示封禁状态、到期日、积分（`coin_earned`/`coin_bonus`/`coin_spent`/余额）。可进行：

- 启用/封禁账号（`user_df_change.php` 切换 `defunct`）；
- 修改昵称、邮箱、学校、班级、家长手机、有效期、`coin_bonus`/`coin_spent`（行内编辑通过 `admin/ajax.php`，需 administrator）；
- 进入用户信息页查看提交统计、登录日志（`loginlog`）。

### 3.4 批量导入用户

进入 **用户 → 用户导入**（`admin/user_import.php`）：上传 CSV 或 zip（逐个导入压缩包内文件）。模板 `admin/users.csv` 表头为 `学号,姓名,密码,学校,邮箱,班级,有效期`；支持 UTF-8 与 GBK；有效期可填日期或天数，缺省使用 `$OJ_EXPIRY_DAYS`；已存在用户会被覆盖更新。详见 [批量导入格式](/ImportFormats)。

### 3.5 批量生成比赛账号

后台 **竞赛&作业 → 比赛队帐号生成器** 有两个页面：

- `team_generate.php`：填写账号前缀、数量、昵称列表（每行一个），生成带随机密码的账号表格；
- `team_generate2.php`：手工提供账号列表、密码列表、昵称列表（逐行对应）生成账号。

生成结果以 HTML 表格展示供复制，可配合比赛报名名单或导入使用；用户名会经过合法性校验。

### 3.6 限制注册与登录安全

```php
static $OJ_REGISTER=true;          // 是否允许自主注册
static $OJ_REG_NEED_CONFIRM=false; // 新注册需审核
static $OJ_EMAIL_CONFIRM=false;    // 邮件激活
static $OJ_REG_SPEED=60;           // 每 IP 每小时最多注册数，0 不限制
static $OJ_LOGIN_FAIL_LIMIT=5;     // 5 分钟内最大登录错误次数
static $OJ_LIMIT_TO_1_IP=true;     // 同一账号同时只允许一个 IP
static $OJ_VCODE=false;            // 验证码（公网建议开启）
```

---

## 4. 题目与数据管理

### 4.1 题目生命周期

- 新建题目默认 `defunct='Y'`（隐藏/停用，后台列表显示红色 `Y`，旧文档称 Reserved），普通用户不可见；
- 在题目列表点击切换为 `N`（Available）后普通用户可见可提交；
- 逻辑删除/隐藏使用 `defunct='Y'`；彻底删除可用 `problem_del.php` / `problem_batch_delete.php`（注意数据目录清理）。

### 4.2 添加/编辑题目

**问题 → 添加**（`admin/problem_add_page.php`）：

- 标题、描述、输入/输出说明、样例、提示、来源；支持 Markdown（`[md]...[/md]` 或 `<div class='md'>`，取决于 `$OJ_MARKDOWN`）；
- 时限（支持小数秒，数据库 `DECIMAL(10,3)`）、内存（KB/MB 按表单提示）、题目积分 `coin`（默认 1）；
- 评测方式 `spj`：`0` 普通、`1` Special Judge、`2` 文本裁判（选择填空）、`3` 交互题、`4` 通信题（multi-pass）；
- 关联比赛（可选）、远端题号 `remote_oj` / `remote_id`；
- 可直接填写一组 `test input`/`test output`，更多数据放到 `/home/judge/data/<题号>/` 或用列表页上传。

**问题 → 题目列表**（`admin/problem_list.php`）：搜索、编辑、删除/隐藏切换、TestData 上传、AI 生成分类标签（需 `tag_adder` 或相关权限）、查看状态统计等。

### 4.3 批量导入题目

**问题 → 导入**（`admin/problem_import.php`）支持：

- FPS（`.xml` 或含 xml 的 zip）—— 标准格式见 [FPS 格式解析](/FPS)；
- QDUOJ（json/zip）、SYZOJ（zip）、HydroOJ（zip）、ICPC/Kattis（zip，支持 multi-pass 通信题）、DOMjudge（zip，支持 multi-pass）、HOJ（zip）、TYVJ（zip）、Markdown（zip）。

各格式说明见 [批量导入格式](/ImportFormats)。导入前请确认 `$OJ_DATA` 与 `web/upload` 可写、PHP 上传限制已放大（安装脚本默认 500M）。

### 4.4 离线比赛导入

**竞赛&作业 → 离线导入**（`admin/offline_import.php`）：上传 zip，包含 `data/<题名>/*.in|out` 与 `source/<学生>/*.cpp`，自动创建题目、公开比赛与批量提交。格式与 CCF 目录名检查见 [批量导入格式](/ImportFormats)。

### 4.5 题目导出与其它工具

- **导出**：`problem_export.php` / `problem_export_xml.php`（FPS XML）；
- **复制题目**：`problem_copy.php`；**重排题号**：`problem_changeid.php`（危险操作）；**批量删除**：`problem_batch_delete.php`；
- **转移源码**：`source_give.php`（把某提交源码转给其他用户/操作）；
- **文件管理**：`phpfm.php`（在线管理上传与数据文件，注意权限控制）。

### 4.6 数据库更新与备份

- **更新数据库**：**系统 → 更新数据库**（`admin/update_db.php`），按版本逐步补齐表/字段/触发器/存储过程，可重复执行；也可命令行执行 `install/update.sql`。
- **备份数据库**：**系统 → 备份数据库**（`admin/backup.php`）会在 `$OJ_DATA/0/` 生成 SQL 和包含数据、上传文件、SQL 的 zip，可在页面用 phpfm 查看/下载。注意 `data/0` 不要暴露到公网。
- **命令行备份/还原**：`install/bak.sh`、`bak2.sh`、`restore.sh`、`backup+.sh`、`restore+.sh`，详见 [备份与还原](/Backup)。

---

## 5. 系统设置（Settings）

进入 **系统 → 设置**（`/admin/settings.php`，需 `administrator` 且域名匹配 `$DOMAIN`）可在线修改 `db_info.inc.php` 中白名单内的配置项，包括：系统名、主页、语言、到期天数、友好级别、注册相关开关、模板选择（`syzoj/bs3/sidebar/mdui/sweet/bshark`）、CSS、语言掩码、首页公告标题、备案号、邮件/验证码、登录限制、日志开关、各种功能开关（`OJ_SIM`、`OJ_DICT`、`OJ_AUTO_SHARE`、`OJ_PRINTER`、`OJ_ONLINE`、`OJ_INDENT`、`OJ_BLOCKLY`、`OJ_TEST_RUN`、`OJ_DOWNLOAD`、`OJ_SHARE_CODE`、`OJ_DIV_FILTER`、`OJ_ENCODE_SUBMIT`、`OJ_FREE_PRACTICE`、`OJ_PUBLIC_STATUS`、`OJ_FANCY_RESULT`、`OJ_NO_CONTEST_WATCHER`、`OJ_CONTEST_TOTAL_100`、`OJ_OLD_FASHIONED`、`OJ_AINO`、`OJ_SHOW_DIFF`、`OJ_SHOW_METAL`、`OJ_HIDE_RIGHT_ANSWER`、`OJ_CONTEST_RANK_FIX_HEADER`、`OJ_OI_MODE`、`OJ_OI_1_SOLUTION_ONLY`、`OJ_CE_PENALTY`、`OJ_APPENDCODE`、`OJ_OFFLINE_ZIP_CCF_DIRNAME`、`OJ_NOIP_HINT`、`OJ_DL_1ST_WA_ONLY`、`OJ_RECENT_CONTEST`、`OJ_REMOTE_JUDGE`、`OJ_NICK_IMMUTABLE` 等）。

安全机制：页面用 PHP 词法分析器定位赋值语句并只写入纯字面量，写入前后做语法与危险 token 校验并备份；检测到配置文件已有可疑注入内容时拒绝自动改写。**受保护不可在线修改**的项：`$DB_HOST/$DB_NAME/$DB_USER/$DB_PASS/$OJ_DATA/$SMTP_PASS/$OJ_ADMIN/$OJ_RANK_HIDDEN/$OJ_LOGIN_MOD/$OJ_WEIBO_ASEC/$OJ_RR_ASEC/$OJ_QQ_ASEC/$OJ_BG/$OJ_CDN_URL/$OJ_AI_HTML/$OJ_FANCY_MP3/$OJ_UDPSERVER/$OJ_JUDGE_HUB_PATH` 等。

---

## 6. 判题服务管理

### 6.1 启停与调试

```bash
sudo /etc/init.d/hustoj restart   # start/stop/restart/status
sudo pkill -9 judged && sudo judged
sudo judged /home/judge debug     # 前台调试
sudo /usr/bin/judge_client <solution_id> <run_id> /home/judge debug
```

安装脚本会注册 `/etc/init.d/hustoj` 并设置开机自启；也保留 `/etc/rc.local` 中 `/usr/bin/judged` 的写法。查看日志：`/home/judge/runX/log/`、`/var/log/hustoj/`。

### 6.2 多实例与分布式

- 多实例：`sudo judged /home/judge2`（各自独立 `judge.conf` 与 `runX` 目录）。
- 分布式判题、Redis 队列、UDP/JudgeHub、HTTP 判题、容器判题分别见 [建立分布式判题系统](/MultiJudge)、[判题队列与调度](/JudgeQueue)、[容器与 Kubernetes 部署](/Docker)。

### 6.3 重判

**系统 → 重判题目**（`admin/rejudge.php`）：可按题目编号或提交编号重判；重判会把结果置为等待并按队列重新分发（支持 Redis/UDP）。也可修正某题数据后批量重判该题所有提交。

### 6.4 HTTP 判题 / 手工判题

`admin/problem_judge.php` 是 HTTP 判题接口，同时为拥有 `http_judge` 权限的账号在状态页提供手工判题/修改结果表单（`manual`、`update_solution`、`checkout`、`getpending`、`getsolution`、`gettestdata` 等动作）。判题账号通常还需关闭验证码 `$OJ_VCODE=false`。

---

## 7. 比赛与考试管理

- 后台 **竞赛&作业 → 添加比赛**（`admin/contest_add.php`）：标题、起止时间、`private`（0 公开 / 1 私有 / 3 可注册）、进入密码、子网限制 `subnet`、语言掩码、9 项 `contest_type` 锁定、描述（支持 `[plist=...]` 题单、`限时xx分钟`）、题目列表、私有用名单 `ulist`（逐行用户名，支持从已有比赛复制名单）。
- 比赛列表（`contest_list.php`）支持编辑（`contest_edit.php`）、删除、隐藏/公开切换（`contest_df_change.php`、`contest_pr_change.php`）、题号顺序调整（`contest_pr_change.php`）。
- 作弊审计：`suspect_list.php`（同 IP 多账号）、`user_set_ip.php`（考试 IP 绑定）；考试/现场赛模式见 [考试与现场赛模式](/ExamMode)。

---

## 8. 邮件系统

在 `db_info.inc.php` 配置 SMTP：

```php
static $SMTP_SERVER="smtp.qq.com";
static $SMTP_PORT=587;
static $SMTP_USER="mailer@qq.com";
static $SMTP_PASS="邮箱授权码";
static $OJ_ADMIN="admin@example.com";   // 接收系统告警
```

可用场景：注册邮件激活（`$OJ_EMAIL_CONFIRM=true`）、找回密码（`lostpassword.php`/`lostpassword2.php` 需要配置邮件）、权限变更告警等。QQ/163 邮箱需使用授权码而非登录密码。

---

## 9. 安全加固

要点（详见 [安全加固](/Security)）：

- `$OJ_VCODE=true`、`$OJ_LOGIN_FAIL_LIMIT`、`$OJ_LIMIT_TO_1_IP`、注册审核；
- `install/secure-redis.sh` 加固 Redis 会话（requirepass + bind 127.0.0.1 + php session auth）；
- `install/quickfix.sh` 应用会话安全与判题程序更新；
- `install/install-ssl.sh 域名` 申请 Let's Encrypt 证书并部署 443；
- `/upload` 禁止 PHP 执行；`db_info.inc.php`、`judge.conf` 权限收紧；
- 正式比赛设置 `$OJ_FRIENDLY_LEVEL=-1`，关闭代码分享与 AI，按需设置比赛锁定；
- 容器判题（`OJ_USE_DOCKER` / `podman.sh`）；
- 系统调用白名单不要随意放行；`service.php` 默认禁用，启用需 `service_port` 权限。

---

## 10. 常见问题排查

| 症状 | 可能原因 | 解决方案 |
|---|---|---|
| 提交后一直 Pending | `judged` 未运行/数据库配置错误/UDP 或 Redis 未通 | 检查 `judged` 进程（`pgrep judged`）、`judge.conf`、Redis/UDP；必要时前台运行 `sudo judged` 调试 |
| 页面空白 | `db_info.inc.php` 语法错误 | 从备份恢复或删除后运行 `fixing.sh` 重新生成 |
| 无法上传大文件 | PHP/Nginx 上传限制 | 修改 php.ini 的 `post_max_size`/`upload_max_filesize`、nginx `client_max_body_size`，重启服务 |
| 添加题目报目录不可写 | `/home/judge/data` 权限 | 按 Web 用户设置属主/组并赋写权限 |
| Java 总是 CE/RE | JDK/内存/JVM 参数 | 检查 JDK 版本、`OJ_JAVA_*` 配置 |
| 查重不生效 | `OJ_SIM_ENABLE=0` 或 `$OJ_SIM=false` | 两处同时开启并重启 judged |
| Redis 会话异常/登录频繁丢失 | Redis 未设置认证或 php session 配置未更新 | 运行 `secure-redis.sh`，检查 `session.save_path` |
| 题目在练习中看不到 | `defunct='Y'` 或在未公开/私有比赛中 | 切换题目状态或调整比赛可见性 |
| 升级后功能异常 | 数据库结构未更新 | 后台“更新数据库” + 重新编译 core |

---

## 11. 目录结构参考

```
/home/judge/
├── etc/
│   ├── judge.conf          # 判题配置（700）
│   └── java0.policy        # Java 安全策略
├── data/
│   ├── <题号>/              # 各题测试数据：*.in/*.out、spj/tpj/upj、interactor、
│   │                       # append.<ext>、sample.zip、可选的单题 judge.conf 等
│   └── 0/                  # 网页备份输出目录（备份 zip/sql，勿对外暴露）
├── src/
│   ├── core/               # judged / judge_client / sim 源码与二进制
│   ├── web/                # Web 源码
│   │   ├── include/        # 公共库与 db_info.inc.php
│   │   ├── admin/          # 管理后台
│   │   ├── aiapi/          # AI 适配器与任务队列处理
│   │   ├── lang/           # 语言包
│   │   └── template/       # 15 套界面模板
│   └── install/            # 安装/升级/备份/SSL/Redis/容器脚本
├── run0..runN/             # 判题运行目录（属主 judge，700）
├── log/                    # 判题日志
└── backup/                 # backup+.sh/restore+.sh 的归档目录
```

> 旧版文档中的“数据目录下 `spj/` 子目录”并不准确：传统特判可执行文件、`spj.cc`、`tpj`、`upj`、`interactor` 均直接放在 `$OJ_DATA/<题号>/` 下。
