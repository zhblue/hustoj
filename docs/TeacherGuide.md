# HUSTOJ 教师/出题人使用指南

> 教师通常被授予 `problem_editor`（题目编辑）和 `contest_creator`（比赛创建）权限，需要查看学生源码时再加 `source_browser`。登录后点击顶部 **管理** 进入后台，左侧菜单会按权限显示可用功能。本文对照当前源码说明教学管理常用操作。

---

## 1. 权限说明

| 权限标识 | 功能范围 |
|---|---|
| `problem_editor` | 添加/编辑/导入/导出题目，管理测试数据 |
| `problem_importer` | 题目导入 |
| `problem_verifiter` | 题目验证及题目可见性特权 |
| `contest_creator` | 创建/管理比赛、比赛队账号生成、离线导入，也可查看题目列表 |
| `source_browser` | 查看任意用户提交源码、查重结果与代码对比 |
| `tag_adder` | 题目分类标签 AI 生成、AI 助手 |
| `administrator` | 系统管理员（全部功能） |
| `printer` / `balloon` | 打印服务 / 气球发放工作人员 |
| `teacher` | 教师身份（部分页面如 `xiaoke.php` 使用，需管理员手工授予） |

> 完整权限及 `contest_type` 位标志说明见 [权限与比赛锁定标志](/Permissions)。权限由管理员在 **用户 → 权限 → 添加** 中授予；教师一般 `problem_editor,contest_creator` 即可。

---

## 2. 题目管理

### 2.1 添加新题目

进入 **问题 → 添加**（`admin/problem_add_page.php`）：

1. 填写题目基本信息：标题、来源、时间限制（支持小数秒）、内存限制、题目积分 `coin`（默认 1）。
2. 填写题面：描述、输入说明、输出说明、样例输入/输出、提示。支持 HTML，若启用 `$OJ_MARKDOWN` 可用 `[md]...[/md]` 或 `<div class='md'>` 写 Markdown。
3. 选择评测方式（`spj`）：
   - **普通判题（0）**：标准输出比较；
   - **Special Judge（1）**：需要自己编写并编译特判程序；
   - **文本裁判 / RTJ（2）**：选择填空等按题号给分的题目；
   - **交互题（3）**：需要 `interactor`；
   - **通信题（4）**：multi-pass 多轮交互（一般用导入方式生成）。
4. 可填写一组 `test input` / `test output` 作为首组数据；题目列表页有 TestData 上传入口。
5. 提交后题目默认为隐藏/停用状态（`defunct='Y'`）。

> ⚠️ 新题**默认不向普通用户显示**。确认数据无误后，在 **问题 → 题目列表** 中点击题目的红色 `Y` 切换为 `N`（Available）即可开放。

### 2.2 上传多组测试数据

在题目列表（或编辑页）通过 TestData 上传，或直接用 sftp 传到 `/home/judge/data/<题号>/`：

- 主文件名相同的成对文件：`xxx.in`（输入）、`xxx.out`（输出）；
- 文件名可用 `[数字]` 指定建议分数，如 `testA[30].in` 与 `testA[30].out` 占 30 分；未标注默认 10 分；
- 大样例可放 `sample.zip`，题目页会显示“大样例”下载按钮；
- 代码模板：`append.c`、`append.cc`、`append.py` 等（按语言扩展名），开启 `$OJ_APPENDCODE` 时会追加到学生提交代码之后；也支持 `prepend.<ext>`、`template.<ext>`（FPS 导入时会自动写出）；
- 文件属主/权限需让 Web 用户（www-data）与判题用户（judge）可访问，目录权限见 [FAQ](/FAQ)。

### 2.3 评测方式与分数据设置

- 普通题按测试点逐点比较；
- 选择填空/文本裁判（`spj=2`）的数据格式：`data.in` 第一行为题目数量，`data.out` 每行 `题号 [分数] 答案`，学生输出每行 `题号 答案`；详见 [Special Judge](/SpecialJudge)；
- 部分分/通过率：`problem.spj=1` 配合 `upj`（返回 0-100）或 testlib 风格 `tpj` 的 `points` 输出可给部分分；测试点文件名 `[分数]` 也会累计计算 `pass_rate`。

### 2.4 导入外部题目

进入 **问题 → 导入**（`admin/problem_import.php`），当前页面支持：

- **FPS（Free Problem Set）**：`.xml` 或含 `.xml` 的 zip，标准格式见 [FPS 格式解析](/FPS)；
- **QDUOJ**：json/zip；
- **SYZOJ**：zip；
- **HydroOJ**：zip（含 `problem.yaml`/`problem.md`/`testdata/` 等）；
- **ICPC 题目包 / Kattis**：zip，支持通信题 multi-pass；
- **DOMjudge**：zip，支持 multi-pass 数据包；
- **HOJ**：zip；
- **TYVJ**：zip；
- **Markdown**：zip。

上传前确认文件大小不超过页面提示的 PHP 上传上限；FPS 中的 `spj`/`tpj` 源码导入后需手工编译可执行文件。详见 [批量导入格式](/ImportFormats)。

### 2.5 导出题目

进入 **问题 → 导出**（`problem_export.php` / `problem_export_xml.php`），输入题号范围或题号列表，导出 FPS XML（含题面、测试数据、spj 源文件等），可用于备份或迁移到其他 HUSTOJ。

### 2.6 编辑题目

在 **题目列表** 找到题目点击 Edit（`problem_edit.php`）。可修改标题、题面、时限、内存、积分、评测方式、来源、远端题号等；测试数据需通过 TestData 上传或 FTP/SFTP 修改 `$OJ_DATA/<题号>/`。

### 2.7 离线批量导入题目的 zip

**问题 → 导入** 页面支持多种 zip 题目包；若是**离线比赛**（包含题目数据 + 学生源码），使用 **竞赛&作业 → 离线导入**（`admin/offline_import.php`），目录结构为 `data/<题名>/*.in|out` 和 `source/<学生>/<题目>.cpp`，详见 [批量导入格式](/ImportFormats)。

---

## 3. 比赛与作业管理

### 3.1 创建比赛

进入 **竞赛&作业 → 添加**（`admin/contest_add.php`）：

1. **基本信息**：比赛标题、描述（支持 HTML）。
2. **时间**：开始时间、结束时间。
3. **语言限制**：勾选允许的语言（后台会转成 `langmask` 位掩码保存）。
4. **访问权限** `private`：
   - `0` 公开：满足时间/语言/子网条件的登录用户均可参加；
   - `1` 私有：需要进入密码或账号在名单中（`c<cid>`/`m<cid>` 权限）；
   - `3` 可注册：学生可在比赛开始前通过 `contest_register.php` 自助报名。
   还可填写进入密码 `password` 与允许的 IP 段 `subnet`（逗号分隔）。
5. **锁定选项** `contest_type`（可多选）：考试中禁看历史源码、禁止下载、禁止看榜、禁止看他人状态、NOIP 警告、禁止 WA 对比、禁止补题、仅以最后一次提交记分、禁止 AI 求助（位含义见 [权限与比赛锁定标志](/Permissions)）。
6. **题目列表**：输入题号（英文逗号分隔），系统在比赛内显示为 A、B、C…；也可以在题目列表勾选题目后点 `CheckToNewContest` 带入。
7. **私有比赛名单**：`ulist` 文本框逐行填写用户名（可超 3 人），并可从已有比赛复制名单。
8. **描述扩展语法**：
   - `[plist=1001,1002,1003]小节名称[/plist]` 可生成题单区块（首页公告/题单模板同款语法）；
   - 描述中包含 `限时120分钟` 时启用**个人限时**：每位学生首次访问开始计时，超时不能继续（管理员/持有相应会话者例外）。

> 比赛标题包含 `noip`（`$OJ_NOIP_KEYWORD`，大小写不敏感）时会按 NOIP 模式处理：赛中不显示判题结果、源码、榜单等。`$OJ_NOIP_HINT=true` 时才在 NOIP 比赛中显示题面 Hint。

### 3.2 私有比赛与名单

- 创建私有比赛（`private=1`）时可在 `ulist` 名单中批量写入用户名；也可在 **用户 → 权限 → 添加**（第二个表单）逐个添加 `c<比赛编号>` 权限。
- `private=3` 的可注册比赛：学生登录后在比赛列表点击报名（`contest_register.php`），系统写入 `c<cid>` 权限，比赛开始后不能再报名。
- 如无专用页面批量导入比赛名单，可用 `user_import.php` 先创建账号，再在 `contest_edit.php` 粘贴名单；`team_generate.php`/`team_generate2.php` 可批量生成账号和密码。

### 3.3 批量生成比赛账号

**竞赛&作业 → 比赛队帐号生成器**：

- `team_generate.php`：填写账号前缀、数量、昵称列表（每行一个），批量生成 `前缀01…` 之类账号与随机密码，输出表格供复制分发；
- `team_generate2.php`：提供账号列表、密码列表、昵称列表（每行一个，逐行对应）生成账号。

生成时会跳过 `admin` 等特权名，并自动检查/加长 `nick` 字段长度。

### 3.4 查看与管理比赛

**竞赛&作业 → 比赛列表**（`admin/contest_list.php`）：

- 查看/搜索比赛、编辑（`contest_edit.php`）、删除；
- 隐藏/公开切换（`contest_df_change.php`、`contest_pr_change.php`）；
- 查看比赛排名、统计；同 IP 多账号审计入口 `suspect_list.php`；
- 考试等场景可在 `user_set_ip.php` 指定学生登录 IP。

### 3.5 补题（Upsolving）

- 比赛结束后，公开比赛的题目会进入练习，可继续补题；
- 若比赛勾选了 `contest_type` 的 bit6（64，禁止补题），比赛期间/结束后会限制补题（见对应锁定提示）；
- 私有比赛的题目不会自动出现在练习列表，若希望赛后公开，请把比赛 `private` 改为 `0`；或在 `db_info.inc.php` 开启 `$OJ_FREE_PRACTICE=true`（自由练习，不受比赛/作业用题限制）。

---

## 4. 作业与班级管理

- 将比赛设为私有/可注册并设定时间，即可作为课堂作业使用。
- 班级字段 `users.group_name` 可在用户导入 CSV 中批量设置，或后台用户列表修改。
- 班级统计页面：`group_statistics.php`（按班级统计某题的通过情况）、`group_total.php`（全局题单/班级统计），支持在公告中用 `[plist=...]题单名称[/plist]` 定义题单。
- 后台可查看用户列表中的提交/通过/积分，或用 `solution_statistics.php`、`ranklist_export.php` 导出统计数据。

---

## 5. 常用辅助功能

### 5.1 公告管理

**公告 → 添加/列表/设置公告**（`news_add_page.php`、`news_list.php`、`setmsg.php` 需管理员）。公告内容支持 HTML；`$OJ_INDEX_NEWS_TITLE` 指定 syzoj 首页展示的公告标题；公告中可用 `[plist=...]` 生成题单。

### 5.2 打印服务

若开启 `$OJ_PRINTER=true`，拥有 `printer` 权限的工作人员可在打印页面查看/处理打印任务（`printer.php` 及模板 `printer_list.php`、`printer_view.php`）。任务记录在 `printer` 表。

### 5.3 气球发放

比赛气球任务由拥有 `balloon` 权限的工作人员处理（`balloon.php` 及模板 `balloon_list.php`、`balloon_view.php`），记录在 `balloon` 表。

### 5.4 讨论区管理

`$OJ_BBS="discuss3"` 时启用内置讨论区。主题与回复有状态字段（`topic.status`、`reply.status`：0 正常、1 锁定/隐藏、2 删除）；管理入口包括 `discuss.php`、`thread.php`、`threadadmin.php`、`superthread.php` 及帖子操作页面。考试期间讨论区会根据模式受限或禁用。

### 5.5 AI 辅助

拥有 `tag_adder`/`problem_editor` 等权限的教师可使用题目分类标签生成、AI 助手、公告生成等；`reinfo`/`ceinfo` 的 AI 解析由学生使用并消耗积分（受 `$OJ_AI_API_PRICE` 配置）。详见 [AI 辅助功能](/AI)。

---

## 6. 学生管理

### 6.1 查看用户列表

**用户 → 用户列表**（`admin/user_list.php`，需 `password_setter` 或 administrator）：可按用户名、昵称、学校、班级、家长手机号、IP 筛选；查看注册时间、到期时间、积分、封禁状态；可封禁/解封、行内修改部分字段。

### 6.2 批量导入用户

**用户 → 用户导入**（`admin/user_import.php`，需 `user_adder`）：上传 CSV/zip，模板表头 `学号,姓名,密码,学校,邮箱,班级,有效期`，详见 [批量导入格式](/ImportFormats)。`有效期` 可填日期或天数；不填默认为当前日期加 `$OJ_EXPIRY_DAYS`（默认 365 天）。

### 6.3 修改用户权限

**用户 → 权限 → 添加**（`admin/privilege_add.php`）：填写用户 ID，选择权限类型。添加比赛资格用第二个表单（用户 ID + 比赛编号）；单题源码查看用第三个表单（用户 ID + 题号）。

### 6.4 重置用户密码

**用户 → 修改密码**（`admin/changepass.php`，需 `password_setter` 或 administrator）：输入用户名和新密码即可重置。用户也可通过登录页“找回密码”自助重置（需配置 SMTP）。

---

## 7. 考试特殊配置

### 7.1 考试模式

在 `db_info.inc.php` 设置 `$OJ_EXAM_CONTEST_ID` 为考试比赛编号：考试开始前可自由换机，开始后锁定登录 IP，换机需管理员在后台“指定登录IP”修改。设置 `$OJ_ON_SITE_CONTEST_ID` 则进入现场赛模式（全系统跳转该比赛、其它功能禁用）。详见 [考试与现场赛模式](/ExamMode)。

### 7.2 IP 审计

- `suspect_list.php` 查看同 IP 多账号情况；
- `admin/user_set_ip.php` 手工指定/清除考试登录 IP；
- 比赛 `subnet` 字段可限制允许参赛的 IP 段。

### 7.3 封榜与赛制

- 封榜：`$OJ_RANK_LOCK_PERCENT=0.2` 表示最后 20% 时间封榜，`$OJ_RANK_LOCK_DELAY` 控制赛后封榜时长；
- NOIP/OI：`judge.conf` 的 `OJ_OI_MODE=1`、`$OJ_OI_MODE`、`$OJ_OI_1_SOLUTION_ONLY`、`$OJ_MARK="mark"`；
- 比赛按 100 分计分：`$OJ_CONTEST_TOTAL_100=true`。

### 7.4 判题结果与代码查看

- 教师查看学生任意源码需 `source_browser` 权限；
- 相似度查重需管理员在判题端开启 `OJ_SIM_ENABLE=1` 且 `$OJ_SIM=true`；
- 下载学生 WA 测试数据需开启 `$OJ_DOWNLOAD` 且学生在题目上配置/操作（见 [积分系统](/Coin)）。

---

## 8. 数据库更新与升级

升级系统（如 `fixing.sh`）后，请登录后台执行 **系统 → 更新数据库**（`admin/update_db.php`），确保表结构、触发器和存储过程与代码一致。更多见 [升级](/Update)。

---

## 9. 常见问题

### Q: 添加题目后学生看不到？
**A:** 新题默认 `defunct='Y'`（隐藏/停用），在题目列表点击红色 `Y` 切换为 `N`；或把题目加入进行中的公开比赛。

### Q: 学生看不到比赛题目/进不去比赛？
**A:** 检查比赛时间、`private` 设置、进入密码、`subnet` IP 限制、语言掩码；私有比赛需名单（`c<cid>` 权限）或密码；可注册比赛需学生在开赛前报名（`contest_register.php`）；持 `administrator`/`m<cid>` 的账号不受部分限制。

### Q: 如何批量给学生添加同一比赛的参与权限？
**A:** 在 `contest_edit.php` 的名单文本框中粘贴用户名列表保存；或使用 `privilege_add.php` 的比赛权限表单逐个添加；账号可用 `team_generate*.php` 批量生成。

### Q: 比赛期间想临时调整题目？
**A:** 可在 **比赛列表 → Edit** 修改题目列表/时间/锁定项，但开赛后调整题目或时限会影响公平性，建议赛前规划好。

### Q: 学生反馈看不到得分/结果？
**A:** 检查比赛是否处于 NOIP 模式（标题含 `noip` 或勾选了 NOIP 相关 `contest_type` 位）、是否封榜、是否开启 `$OJ_OI_MODE`/`$OJ_MARK`；OI 模式下按测试点得分，`pass_rate` 由判题器计算。

### Q: 学生说题目提示不显示？
**A:** 检查 `$OJ_NOIP_HINT`（NOIP 比赛默认不显示 Hint）以及题目 `hint` 是否填写；部分锁定位也会隐藏提示。
