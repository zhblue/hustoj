# 考试与现场赛模式

HUSTOJ 提供多种比赛约束机制，可组合出考试、现场赛、NOIP 模拟赛、课堂限时作业等模式。

## 1. 考试模式（`$OJ_EXAM_CONTEST_ID`）

在 `include/db_info.inc.php` 中设置（默认注释未启用）：

```php
static $OJ_EXAM_CONTEST_ID = 1000;   // 考试比赛 ID
```

行为要点（以源码为准）：

- 考试开始前可自由登录/换机；比赛开始后锁定登录 IP，同一账号只能从最后一次登录位置访问。
- 更换机器需要管理员在后台 **竞赛&作业 → 指定登录IP**（`admin/user_set_ip.php`）手工指定。
- 考试期间代码分享、部分讨论/内函/源码查看等被限制；`contest-check.php` 负责准入校验。
- 其他相关锁定由 `contest_type` 位控制（见下文）。

## 2. 现场赛模式（`$OJ_ON_SITE_CONTEST_ID`）

```php
static $OJ_ON_SITE_CONTEST_ID = 1000;   // 现场赛比赛 ID
```

启用后系统其他功能基本禁用，并自动跳转到指定比赛；代码分享等页面直接不可用。适合只保留比赛界面的现场环境。

## 3. 比赛类型位（`contest.contest_type`）

后台添加/编辑比赛时可勾选的 9 个选项，按位或保存（详见 [权限与比赛锁定标志](/Permissions)）：

| 位 | 值 | 效果 |
|---|---|---|
| bit0 | 1 | 考试中不允许查看以前提交的代码（`source_available()`） |
| bit1 | 2 | 禁止下载测试数据（`download.php` 的 WA 数据/大样例锁定等） |
| bit2 | 4 | 禁止查看榜单 |
| bit3 | 8 | 禁止查看他人比赛状态（状态页只看自己） |
| bit4 | 16 | NOIP 警告模式（赛中隐藏结果/源码/榜单等） |
| bit5 | 32 | 禁止显示 WA 差异对比 |
| bit6 | 64 | 禁止赛后补题（Upsolving） |
| bit7 | 128 | 仅以最后一次提交记分 |
| bit8 | 256 | 禁止 AI 错误解析/求助 |

这些锁定只在比赛进行期间（`start_time < now < end_time`）生效；在 `problem.php` 等页面通过 `problem_locked($pid, $level)` 检查，例如题目页以 `28`（4|8|16）隐藏通过数、提交统计和提示。

## 4. NOIP 模式

- 比赛标题包含 `$OJ_NOIP_KEYWORD`（默认 `"noip"`，大小写不敏感）时，即使不勾选任何 `contest_type` 位，也按 NOIP 模式处理（`stripos($title, $OJ_NOIP_KEYWORD)` 或 `contest_type & 20 > 0` 等判定）。
- 赛中不显示判题结果、源码、榜单等；`$OJ_NOIP_HINT=true` 时才在 NOIP 比赛中显示题面 Hint。
- 相关配置：
  ```php
  static $OJ_OI_MODE = false;            // 开启后禁用全局排名/状态/统计等（OI 比赛专用）
  static $OJ_OI_1_SOLUTION_ONLY = false; // 仅保留最后一次提交（新提交会删除本场该题旧提交）
  static $OJ_MARK = "mark";              // 非 AC 显示得分而非错误比率
  ```
  `judge.conf` 中设置 `OJ_OI_MODE=1` 可让判题器逐点判完所有数据而不是首个错误即停。
- 进行中的 NOIP 类比赛（`contest_type & 20 > 0`）不会在 AC 时立即发放积分/标记一血，避免通过积分变化猜出结果（`firstAC` 触发器逻辑，详见 [积分系统](/Coin)）。

## 5. 个人限时（`$OJ_CONTEST_LIMIT_KEYWORD`）

- 配置项默认 `"限时"`。
- 在比赛描述中写入 `限时120分钟` 之类文字，学生首次访问比赛时会记录一条 `loginlog`（`password='c<cid>'`），之后按该时长倒计时，超时后非管理员无法继续进入比赛（`contest-check.php`）。
- 未写数字时默认 120 分钟；页面会显示剩余时间。

## 6. 封榜与榜单

```php
static $OJ_RANK_LOCK_PERCENT = 0;     // 如 0.2 表示比赛最后 20% 时间封榜
static $OJ_RANK_LOCK_DELAY = 3600;    // 赛后封榜持续时间（秒）
static $OJ_RANK_HIDDEN = "'admin','zhblue'"; // 不显示在榜单的账号
static $OJ_SHOW_METAL = true;         // 按比例显示奖牌
static $OJ_ON_SITE_TEAM_TOTAL = 0;    // 奖牌计算总队伍数，0 按榜单实际
static $OJ_CONTEST_TOTAL_100 = false; // 按 100 分计分
```

相关页面：`contestrank.php`、`contestrank2/3/4/5.php`、`contestrank-oi.php`、`contestrank-team.php`（模板内）、`conteststatistics.php`、`contest.php`、`portal.php`。

## 7. 私有比赛、可注册比赛与准入

- `contest.private`：`0` 公开、`1` 私有（密码或名单）、`3` 可注册（学生可在比赛开始前通过 `contest_register.php` 自助报名，写入 `c<cid>` 权限）。
- `contest.password`：进入密码；`contest.subnet`：允许的 IP 段（逗号分隔），见 `in_subnet_of_contest()`。
- 私有比赛名单：在 `admin/contest_add.php` / `contest_edit.php` 的 `ulist` 文本框中逐行填写用户名（或在 `privilege_add.php` 添加比赛权限），也可在后台批量生成比赛账号（`team_generate.php` / `team_generate2.php`）。
- 结束后题目是否可在练习中看到：见 [UserGuide](/UserGuide) 与 [FAQ](/FAQ)。

## 8. 防作弊与审计

- `suspect_list.php`：同 IP 多账号审计。
- `admin/user_set_ip.php`：手工指定/清除考试登录 IP。
- `$OJ_LIMIT_TO_1_IP`、`$OJ_LOGIN_FAIL_LIMIT`、`$OJ_SUBMIT_COOLDOWN_TIME`、`$OJ_POISON_BOT_COUNT` 等全局防作弊配置见 [ConfigWeb](/ConfigWeb)。
- 考试/现场赛期间 AI（reinfo/ceinfo）、代码分享、大样例锁定等按上述开关自动禁用；可在比赛上勾选 bit8 禁止 AI 求助。
