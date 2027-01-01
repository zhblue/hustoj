# 权限与比赛锁定标志

HUSTOJ 的权限不写在配置文件里，而是保存在数据库 `privilege` 表（`user_id`、`rightstr`、`valuestr`、`defunct`）。后台 **用户-权限-添加**（`admin/privilege_add.php`）只允许管理员操作。

## 1. 全局权限（rightstr）

当前源码后台可选的权限类型：

| rightstr | 说明 | 主要入口 |
|---|---|---|
| `administrator` | 系统管理员，拥有全部功能 | 后台所有菜单、系统设置、权限管理 |
| `problem_editor` | 题目编辑 | 题目列表/添加/导入/导出、离线导入、AI 助手 |
| `problem_importer` | 题目导入（可导入权限） | 题目导入 |
| `problem_verifiter` | 题目验证/查看 | 题目可见性特权 |
| `contest_creator` | 比赛创建者 | 比赛列表/添加、比赛队账号生成、离线导入、题目列表 |
| `source_browser` | 查看任意用户源码、查重结果、站内信对象 | 状态页源码、相似度、代码对比 |
| `user_adder` | 添加/批量导入用户 | 用户添加、用户导入 |
| `password_setter` | 修改他人密码 | 用户列表、修改密码 |
| `tag_adder` | 题目分类标签 AI 生成、AI 助手 | 题目列表分类、`aidba.php` |
| `http_judge` | HTTP 判题接口账号 | `admin/problem_judge.php`（状态页手工判题与 HTTP 判题） |
| `printer` | 打印服务工作人员 | 打印任务列表 |
| `balloon` | 气球发放工作人员 | 气球任务 |
| `vip` | 预留 VIP 标识 | 部分页面展示/限制 |
| `problem_start` | 配合 `valuestr` 指定 HTTP 判题账号可领取的起始题号 | HTTP 判题领取范围 |
| `problem_end` | 配合 `valuestr` 指定 HTTP 判题账号可领取的结束题号 | HTTP 判题领取范围 |
| `service_port` | 允许调用 `service.php` 自测接口 | [NOI Linux 模拟器](/NoiLinux) 自测 |
| `ai_tutor` | AI 助教特权：`$OJ_AI_TUTOR` 关闭时仍可使用 AI 助教；使用 AI 功能不扣除积分 | 题目页/顶部导航的 AI 助教入口、`ai_tutor.php`、`reinfo.php` 的 AI 答疑 |
| `teacher` | 教师身份（如 `xiaoke.php` 等页面使用） | 非后台菜单项，可由 SQL 手工授予 |

### 特殊权限

| rightstr | 说明 |
|---|---|
| `c<cid>` | 私有比赛/可注册比赛的参赛资格。例如 `c1000` 表示可参加 1000 号比赛，也可在 `contest_add.php` 的私有用名单中批量生成 |
| `s<pid>` | 单题源码查看权限（`privilege_add.php` 中“添加题目源码查看权限”表单生成 `s<题号>`） |
| `p<pid>` | 单题管理权限：添加/导入题目后自动授予操作者，可编辑/删除该题、调整可见性、用文件管理器管理该题目录等 |
| `m<cid>` | 会话/比赛管理相关标记（模板与代码中用于跳过个人限时、名单判断等） |

> 说明：
> - `problem_start` / `problem_end` 的 `valuestr` 填题号（如 `1000`），普通权限的 `valuestr` 通常为 `true`。
> - 旧文档中的 `Http_Judge`（大小写不符）与 `password_changer` 已不再使用，正确名称是 `http_judge` 与 `password_setter`。
> - 第一个注册为 `admin` 的用户会自动获得 `administrator`（安装脚本也可能预设 `admin` 账号并赋予 administrator/source_browser）。

## 2. 比赛类型位（contest.contest_type）

`contest_type` 是位或字段，后台添加/编辑比赛时勾选，对应 `const.inc.php` 的 `$contest_locks` 数组（共 9 位）：

| 位 | 值 | 含义 |
|---|---|---|
| bit0 | 1 | 考试中不允许查看以前提交的源码 |
| bit1 | 2 | 禁止下载测试数据 |
| bit2 | 4 | 禁止查看榜单 |
| bit3 | 8 | 禁止查看他人比赛状态 |
| bit4 | 16 | NOIP 警告模式（赛中隐藏结果/源码/榜单等） |
| bit5 | 32 | 禁止显示 WA 差异对比 |
| bit6 | 64 | 禁止赛后补题（Upsolving） |
| bit7 | 128 | 仅以最后一次提交记分 |
| bit8 | 256 | 禁止 AI 错误解析/求助 |

生效前提：比赛处于 `start_time < now < end_time`；**此外比赛标题包含 `$OJ_NOIP_KEYWORD`（默认 `noip`）时，也会按 NOIP 模式处理**。

常用组合与判定代码：`problem_locked($pid, $level)` 会检查 `contest_type & $level > 0`（例如题目页用 `28` = 4|8|16 隐藏通过数、提示等）。详见 [比赛与考试模式](/ExamMode)。

## 3. 用户状态与账号有效期

- `users.defunct='Y'`：封禁账号，不能登录/提交。
- `users.expiry_date`：账号到期日，过期后登录被拒绝（`service.php` 等接口也检查 `expiry_date >= curdate()`）。
- `users.group_name`：班级，用于 `group_statistics.php` / `group_total.php` 班级统计。
- `users.activecode`：邮件激活码（`$OJ_EMAIL_CONFIRM=true` 时使用）。

## 4. 比赛可见性（contest.private）

| 值 | 含义 | 进入方式 |
|---|---|---|
| `0` | 公开 | 登录用户满足时间、语言、子网等条件即可进入 |
| `1` | 私有 | 需比赛密码，或账号被加入名单（`privilege` 中的 `c<cid>` / `m<cid>`） |
| `3` | 可注册 | 用户在比赛开始前通过 `contest_register.php` 自助报名，写入 `c<cid>` 权限 |

其它准入限制：`subnet` 字段（逗号分隔的 IP 段，见 `in_subnet_of_contest()`）、`langmask`（允许语言）、`contest-check.php` 中的时间/个人限时检查。

比赛列表（`contest.php`）可见范围：管理员（`administrator`/`contest_creator`）可见全部未关闭比赛；非管理员不带 `?my` 时只显示公开（`private=0`）和可报名（`private=3`）比赛，私有比赛（`private=1`）不显示；带 `?my` 时显示公开、可报名及自己有权限（`c<cid>`/`m<cid>`、VIP、密码进入或自己创建/参与过）的私有比赛。

相关页面：`contest_register.php`（报名）、`suspect_list.php`（同 IP 多账号审计）、`admin/user_set_ip.php`（考试 IP 锁定手工指定）、`admin/contest_df_change.php` / `contest_pr_change.php`（隐藏/公开切换）。
