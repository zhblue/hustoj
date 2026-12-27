# 数据库解析

### 数据库关系图

![](images/db.jpg)

### 概览

- 默认库名 `jol`，字符集 `utf8mb4`，默认引擎 `MyISAM`，`online` 表为 `MEMORY`。
- 定义文件：`trunk/install/db.sql`（含 23 张表、2 个触发器、1 个存储过程及 2 条初始公告）。
- 升级脚本：`trunk/install/update.sql`（历史升级脚本见 `update.old.sql`）。

| 序号 | 表名 | 作用 | 备注 |
|---|---|---|---|
| 1 | `compileinfo` | 编译错误信息 | 与 `solution` 一对一 |
| 2 | `contest` | 比赛/作业 | 自增起点 1000 |
| 3 | `contest_problem` | 比赛题目 | `num` 为场内序号 |
| 4 | `loginlog` | 登录日志 | 记录成功与失败尝试 |
| 5 | `mail` | 站内信 | |
| 6 | `news` | 公告/新闻 | `menu` 控制菜单显示 |
| 7 | `privilege` | 权限授予 | `c<cid>`、`s<pid>` 等 |
| 8 | `problem` | 题目 | 自增起点 1000 |
| 9 | `reply` | 讨论区回复 | |
| 10 | `sim` | 相似度检测结果 | 防作弊 |
| 11 | `solution` | 提交与判题结果 | 自增起点 1001 |
| 12 | `source_code` | 用户提交源码 | |
| 13 | `source_code_user` | 用户提交源码（结构同 `source_code`） | 用于区分原始源码 |
| 14 | `topic` | 讨论区主题 | |
| 15 | `users` | 用户 | |
| 16 | `online` | 在线用户会话 | `MEMORY` 引擎 |
| 17 | `runtimeinfo` | 运行错误信息 | |
| 18 | `custominput` | 自测输入数据 | |
| 19 | `printer` | 打印任务 | |
| 20 | `balloon` | 气球任务 | |
| 21 | `share_code` | 代码分享 | 自增起点 1000 |
| 22 | `solution_ai_answer` | AI 生成的题解/答疑结果 | 与 `solution` 一对一 |
| 23 | `openai_task_queue` | AI 异步任务队列 | 状态 0/1/2/3 |

### 数据库表详解

**`compileinfo` - 编译错误记录**

| 字段名 | 类型 | 空 | 备注 |
|---|---|---|---|
| `solution_id` | `int(11)` | N | 主键，提交 ID |
| `error` | `text` | Y | 编译错误原因 |

**`contest` - 比赛表**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `contest_id` | `int(11)` | 自增 | 主键，比赛 ID |
| `title` | `varchar(255)` | NULL | 比赛标题 |
| `start_time` | `datetime` | NULL | 开始时间 |
| `end_time` | `datetime` | NULL | 结束时间 |
| `defunct` | `char(1)` | `'N'` | 是否停用（N=正常 Y=停用） |
| `description` | `text` | NULL | 比赛说明 |
| `private` | `tinyint(4)` | `0` | 0=公开，1=私有，3=可注册 |
| `langmask` | `int` | `0` | 本场允许语言的掩码（位为 1 禁用） |
| `password` | `char(16)` | `''` | 进入密码 |
| `contest_type` | `smallint unsigned` | `0` | 比赛类型/锁定标志位（见 [权限与比赛锁定标志](/Permissions)） |
| `subnet` | `varchar(255)` | `''` | 允许参赛的 IP 段 |
| `user_id` | `varchar(48)` | `'admin'` | 创建者账号 |

**`contest_problem` - 比赛题目**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `problem_id` | `int(11)` | `0` | 题号 |
| `contest_id` | `int(11)` | NULL | 所属比赛 ID（普通索引） |
| `title` | `char(200)` | `''` | 比赛内显示的题目标题 |
| `num` | `int(11)` | `0` | 比赛内编号（A/B/C... 对应 0/1/2...） |
| `c_accepted` | `int(11)` | `0` | 比赛内通过次数 |
| `c_submit` | `int(11)` | `0` | 比赛内提交次数 |

**`loginlog` - 登录日志（无论成功失败都记录）**

| 字段名 | 类型 | 备注 |
|---|---|---|
| `log_id` | `int` | 主键，自增 |
| `user_id` | `varchar(48)` | 用户名 |
| `password` | `varchar(40)` | 登录尝试密码（明文，用于审计/个人限时标记） |
| `ip` | `varchar(46)` | 登录 IP |
| `time` | `datetime` | 登录时间 |

索引：`user_log_index(user_id,time)`、`user_time_index(user_id,time)`。

**`mail` - 站内信**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `mail_id` | `int(11)` | 自增 | 主键 |
| `to_user` | `varchar(48)` | `''` | 收件人（索引 `uid`） |
| `from_user` | `varchar(48)` | `''` | 发件人 |
| `title` | `varchar(200)` | `''` | 标题 |
| `content` | `text` | NULL | 正文 |
| `new_mail` | `tinyint(1)` | `1` | 未读标记（1=未读 0=已读） |
| `reply` | `tinyint(4)` | `0` | 回复指向的邮件 ID |
| `in_date` | `datetime` | NULL | 发送时间 |
| `defunct` | `char(1)` | `'N'` | 已删除标记 |

**`news` - 公告/新闻**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `news_id` | `int(11)` | 自增 | 主键 |
| `user_id` | `varchar(48)` | `''` | 发布者 |
| `title` | `varchar(200)` | `''` | 标题 |
| `content` | `mediumtext` | - | 正文 |
| `time` | `datetime` | `'2016-05-13 19:24:00'` | 发布时间 |
| `importance` | `tinyint(4)` | `0` | 重要级别（越大越重要） |
| `menu` | `int(11)` | `0` | 菜单显示标记 |
| `defunct` | `char(1)` | `'N'` | 停用标记（Y=隐藏） |

初始数据包含两条公告：`HelloWorld!` 与 `题单模板`（演示 `[plist=...]...[/plist]` 题单语法）。

**`privilege` - 权限**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `user_id` | `char(48)` | `''` | 用户名（索引） |
| `rightstr` | `char(30)` | `''` | 权限标识（`administrator`、`source_browser`、`c1000` 等） |
| `valuestr` | `char(11)` | `'true'` | 权限值（`problem_start/end` 用于存题号） |
| `defunct` | `char(1)` | `'N'` | 停用标记 |

**`problem` - 题目**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `problem_id` | `int(11)` | 自增 | 主键，题号（起点 1000） |
| `title` | `varchar(200)` | `''` | 标题 |
| `description` | `mediumtext` | NULL | 题目描述 |
| `input` | `mediumtext` | NULL | 输入说明 |
| `output` | `mediumtext` | NULL | 输出说明 |
| `sample_input` | `text` | NULL | 样例输入 |
| `sample_output` | `text` | NULL | 样例输出 |
| `spj` | `char(1)` | `'0'` | 判题方式：0 普通、1 特判、2 文本/填空、3 交互、4 通信（multi-pass） |
| `hint` | `mediumtext` | NULL | 提示 |
| `source` | `varchar(100)` | NULL | 来源 |
| `in_date` | `datetime` | NULL | 添加时间 |
| `time_limit` | `decimal(10,3)` | `0` | 时间限制（秒，可带小数） |
| `memory_limit` | `int(11)` | `0` | 内存限制（**MiB**；判题器按 `memory_limit * 1024 * 1024` 字节使用） |
| `defunct` | `char(1)` | `'N'` | 隐藏标记（Y=隐藏） |
| `accepted` | `int(11)` | `0` | 通过次数 |
| `submit` | `int(11)` | `0` | 提交次数 |
| `solved` | `int(11)` | `0` | 通过人数 |
| `coin` | `int(11)` | `1` | 题目积分分值 |
| `remote_oj` | `varchar(16)` | NULL | 远端 OJ 名称 |
| `remote_id` | `varchar(32)` | NULL | 远端 OJ 原始题号 |

**`reply` - 讨论区回复**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `rid` | `int(11)` | 自增 | 主键 |
| `author_id` | `varchar(48)` | - | 作者（索引） |
| `time` | `datetime` | `'2016-05-13 19:24:00'` | 回复时间 |
| `content` | `text` | - | 内容 |
| `topic_id` | `int(11)` | - | 所属主题 ID |
| `status` | `int(2)` | `0` | 状态（0=可见） |
| `ip` | `varchar(46)` | - | 作者 IP |

**`sim` - 相似度检测**

| 字段名 | 类型 | 备注 |
|---|---|---|
| `s_id` | `int(11)` | 主键，被比对提交 ID |
| `sim_s_id` | `int(11)` | 疑似相似的提交 ID |
| `sim` | `int(11)` | 相似度（0-100） |

**`solution` - 提交与判题结果**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `solution_id` | `int(11) unsigned` | 自增 | 主键，提交 ID（起点 1001） |
| `problem_id` | `int(11)` | `0` | 题号 |
| `user_id` | `char(48)` | - | 提交者 |
| `nick` | `char(20)` | `''` | 提交者昵称快照 |
| `time` | `int(11)` | `0` | 耗时（毫秒） |
| `memory` | `int(11)` | `0` | 占用内存（KB） |
| `in_date` | `datetime` | `'2016-05-13 19:24:00'` | 提交时间 |
| `result` | `smallint(6)` | `0` | 结果码（见 [用户指南](/UserGuide)，4=AC） |
| `language` | `int unsigned` | `0` | 语言编号（见 `const.inc.php`） |
| `ip` | `char(46)` | - | 提交 IP |
| `contest_id` | `int(11)` | `0` | 所属比赛 ID（0=非比赛） |
| `valid` | `tinyint(4)` | `1` | 有效提交标记 |
| `num` | `tinyint(4)` | `-1` | 比赛内提交序号 |
| `code_length` | `int(11)` | `0` | 代码长度（字节） |
| `judgetime` | `timestamp` | `CURRENT_TIMESTAMP` | 判题完成时间 |
| `pass_rate` | `decimal(4,3) unsigned` | `0` | 通过率（0.000-1.000） |
| `first_time` | `tinyint(1)` | `0` | 该用户该题首次 AC 标记（由 `firstAC` 触发器维护） |
| `lint_error` | `int unsigned` | `0` | 静态检查错误数 |
| `judger` | `char(16)` | `'LOCAL'` | 判题机标识 |
| `remote_oj` | `char(16)` | `''` | 远端 OJ 名称（跨 OJ 提交时记录） |
| `remote_id` | `char(32)` | `''` | 远端提交 ID |

索引：`uid(user_id)`、`pid(problem_id)`、`res(result)`、`cid(contest_id)`、`idx_uid_pid`、`idx_uid_pid_res`、`idx_contest_result`、`idx_contest_num`、`idx_contest_user_id`、`idx_cid_result_num_sid`、`fst(first_time)`、`idx_solution_in_date`。

**`source_code` / `source_code_user` - 源码**

| 字段名 | 类型 | 备注 |
|---|---|---|
| `solution_id` | `int(11)` | 主键，提交 ID |
| `source` | `text` | 源代码 |

`source_code_user` 通过 `LIKE source_code` 创建，结构完全一致。

**`topic` - 讨论区主题**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `tid` | `int(11)` | 自增 | 主键 |
| `title` | `varbinary(60)` | - | 标题 |
| `status` | `int(2)` | `0` | 状态（0=可见 1=隐藏等） |
| `top_level` | `int(2)` | `0` | 置顶级别 |
| `cid` | `int(11)` | NULL | 所属比赛 ID |
| `pid` | `int(11)` | - | 所属题目 ID |
| `author_id` | `varchar(48)` | - | 作者 |

索引：`cid(cid,pid)`。

**`users` - 用户**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `user_id` | `varchar(48)` | `''` | 主键，用户名 |
| `email` | `varchar(100)` | NULL | 邮箱 |
| `submit` | `int(11)` | `0` | 提交总数 |
| `solved` | `int(11)` | `0` | 通过总数 |
| `defunct` | `char(1)` | `'N'` | 封禁标记（Y=封禁） |
| `ip` | `varchar(46)` | `''` | 注册 IP |
| `accesstime` | `datetime` | NULL | 最后访问时间 |
| `volume` | `int(11)` | `1` | 默认题册/页码 |
| `language` | `int(11)` | `1` | 默认语言 |
| `password` | `varchar(32)` | NULL | 密码哈希（MD5） |
| `reg_time` | `datetime` | NULL | 注册时间 |
| `expiry_date` | `date` | `'2099-01-01'` | 账号到期日 |
| `nick` | `varchar(20)` | `''` | 昵称 |
| `school` | `varchar(20)` | `''` | 学校 |
| `parent_phone` | `varchar(20)` | `''` | 家长手机号 |
| `group_name` | `varchar(16)` | `''` | 班级 |
| `activecode` | `varchar(16)` | `''` | 邮箱激活码 |
| `starred` | `int(11)` | `0` | 收藏/Star 标记（给项目点 Star 可获 `coin_bonus`） |
| `coin_earned` | `int(11)` | `0` | 做题累计积分 |
| `coin_bonus` | `int(11)` | `0` | 奖励累计积分 |
| `coin_spent` | `int(11)` | `0` | 已消耗积分 |

> 可用积分 = `coin_earned + coin_bonus - coin_spent`，计算与发分规则见 [积分系统](/Coin)。

**`online` - 在线用户（MEMORY 引擎）**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `hash` | `varchar(32)` | - | 主键/唯一键，会话哈希 |
| `ip` | `varchar(46)` | `''` | 访客 IP |
| `ua` | `varchar(255)` | `''` | User-Agent |
| `refer` | `varchar(4096)` | NULL | 来源 URL |
| `lastmove` | `int(10)` | - | 最近活动时间（Unix 秒） |
| `firsttime` | `int(10)` | NULL | 首次访问时间（Unix 秒） |
| `uri` | `varchar(255)` | NULL | 请求 URI |

**`runtimeinfo` - 运行错误信息**

| 字段名 | 类型 | 备注 |
|---|---|---|
| `solution_id` | `int(11)` | 主键，提交 ID |
| `error` | `text` | 运行时错误信息 |

**`custominput` - 自测输入**

| 字段名 | 类型 | 备注 |
|---|---|---|
| `solution_id` | `int(11)` | 主键，提交 ID |
| `input_text` | `text` | 自定义输入数据 |

**`printer` - 打印任务**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `printer_id` | `int(11)` | 自增 | 主键 |
| `user_id` | `char(48)` | - | 申请人 |
| `in_date` | `datetime` | `'2018-03-13 19:38:00'` | 申请时间 |
| `status` | `smallint(6)` | `0` | 状态 |
| `worktime` | `timestamp` | `CURRENT_TIMESTAMP` | 完成时间 |
| `printer` | `char(16)` | `'LOCAL'` | 打印机名称 |
| `content` | `text` | - | 打印内容 |

**`balloon` - 气球任务**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `balloon_id` | `int(11)` | 自增 | 主键 |
| `user_id` | `char(48)` | - | 收气球的用户 |
| `sid` | `int(11)` | - | 提交 ID |
| `cid` | `int(11)` | - | 比赛 ID |
| `pid` | `int(11)` | - | 题号 |
| `status` | `smallint(6)` | `0` | 状态（0=待发 1=已发等） |

**`share_code` - 代码分享**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `share_id` | `int(11)` | 自增 | 主键（起点 1000） |
| `user_id` | `varchar(48)` | NULL | 分享者 |
| `title` | `varchar(32)` | NULL | 分享标题 |
| `share_code` | `text` | NULL | 分享的代码 |
| `language` | `varchar(32)` | NULL | 代码语言 |
| `share_time` | `datetime` | NULL | 分享时间 |

**`solution_ai_answer` - AI 题解/答疑结果**

| 字段名 | 类型 | 备注 |
|---|---|---|
| `solution_id` | `int` | 主键，关联提交 ID |
| `answer` | `mediumtext` | AI 生成内容（题解等） |

**`openai_task_queue` - AI 异步任务队列**

| 字段名 | 类型 | 默认 | 备注 |
|---|---|---|---|
| `id` | `bigint unsigned` | 自增 | 主键 |
| `user_id` | `varchar(40)` | `''` | 提交任务的用户 |
| `task_type` | `varchar(24)` | `''` | 任务类型（`reinfo.php`、`ceinfo.php`、`problem.php` 等） |
| `solution_id` | `bigint` | `0` | 关联提交 ID |
| `problem_id` | `bigint` | `0` | 关联题号 |
| `request_body` | `mediumtext` | - | 请求参数（JSON，OpenAI messages 结构） |
| `status` | `tinyint` | `0` | 0 待处理、1 处理中、2 已完成、3 失败 |
| `response_body` | `mediumtext` | NULL | 返回结果 |
| `error_message` | `text` | NULL | 错误信息 |
| `create_date` | `datetime` | - | 创建时间 |
| `update_date` | `datetime` | - | 最后更新时间 |

索引：`idx_status_create(status,create_date)`、`idx_user_status(user_id,status)`。任务处理见 [AI 辅助功能](/AI)。

### 触发器与存储过程

**`firstAC`（`BEFORE UPDATE ON solution`）**

- 当 `NEW.result = 4`（AC）时：
  - 若该用户该题此前没有 `first_time = 1` 的 AC 记录，且该提交不属于**尚未结束的 NOIP 类比赛**（`contest.end_time > NOW()` 且 `contest_type & 20 > 0`），则置 `NEW.first_time = 1`；若 `OLD.first_time = 0`，同时给 `users.coin_earned` 加上 `problem.coin`（缺省 1）。
  - NOIP 类比赛进行期间产生的 AC 不标记、不发分，比赛结束后由批量更新脚本补发。

**`simfilter`（`BEFORE INSERT ON sim`）**

- 若 `sim.s_id` 与 `sim.sim_s_id` 属于同一用户，则把 `NEW.s_id` 置 0，避免记录“自己抄自己”。

**存储过程 `DEFAULT_ADMINISTRATOR(user_name VARCHAR(48))`**

- 若 `privilege` 表为空，则为 `user_name` 插入一条 `administrator` 权限记录（首次初始化管理员账号时使用）。
