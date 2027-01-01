# 积分系统（Coin）

HUSTOJ 内置一套积分（源码与界面中称为 `coin`，可通过语言包 `$MSG_COIN` 改名）体系，用于奖励学生做题、支持教师加分、约束 AI 答疑消耗以及测试数据下载等。

## 1. 数据字段

- `users.coin_earned`：做题累计获得积分（由首次 AC 自动累加）。
- `users.coin_bonus`：教师/管理员奖励积分（后台用户列表可编辑）。
- `users.coin_spent`：已消耗积分（AI 答疑、后台可调整）。
- `problem.coin`：题目分值，默认 `1`，添加/编辑题目时可设置。
- 当前余额在 `include/init.php` 中计算：`$coin = coin_earned + coin_bonus - coin_spent`。

## 2. 自动获得积分（一血）

`install/db.sql` 中的 `firstAC` 触发器（`BEFORE UPDATE ON solution`）：

1. 当一条提交的 `NEW.result = 4`（AC）时检查该用户该题是否已有 `first_time=1` 的 AC 记录。
2. 若没有，且该提交不属于“尚未结束的 NOIP 类比赛”（`contest.contest_type & 20 > 0` 且 `end_time > NOW()`），则：
   - 置 `NEW.first_time = 1`；
   - 若旧值 `first_time=0`，给 `users.coin_earned` 加上 `problem.coin`（缺省 1）。
3. 处于进行中的 NOIP 类比赛时不标记、不加分，避免学生通过积分变化推测是否 AC；比赛结束后可由相关更新/重算流程补记（`userinfo.php` 会在查看用户信息时按 `first_time=1` 的题目重算 `coin_earned`）。

> 说明：同一用户同一题只奖励一次；`solution.first_time` 也用于状态页 ⭐ 标记与榜单统计（如 `ranklist.php` 的“一血/解题”统计查询会过滤 `first_time=1`）。

## 3. 其它积分来源与消耗

| 场景 | 行为 | 代码位置 |
|---|---|---|
| 教师/管理员奖励或扣减 | 后台用户列表可编辑 `coin_bonus`、`coin_spent` | `admin/user_list.php`、`admin/ajax.php` |
| 收藏/Star 奖励 | 检测到用户给官方仓库点 Star 后可置 `starred=1` 并 `coin_bonus += 5` | `include/my_func.inc.php` |
| AI 运行错误答疑 | 完成任务后 `coin_spent += $OJ_AI_API_PRICE`（默认 1） | `aiapi/cron.php` |
| AI 助教提问 | 完成后 `coin_spent += $OJ_AI_API_PRICE`（默认 1）；若命中相同问题的已有答案直接复用则不扣积分 | `aiapi/cron.php`、`aiapi/common.php` |
| AI 生成题解（后台手动 / 自动生成） | 不扣除积分 | `aiapi/cron.php` |
| 拥有 `ai_tutor` 权限的用户 | 使用 AI 功能（AI 助教、运行错误 AI 答疑等）不扣除积分，也不校验余额；`$OJ_AI_TUTOR` 关闭时仍可使用 AI 助教 | `include/init.php`、`aiapi/common.php`、`aiapi/cron.php` |
| 下载 WA 测试数据 | 要求余额 `> 0` 且开启 `$OJ_DOWNLOAD`，当前 `download.php` 只校验余额、不扣减 | `download.php` |
| 大样例 `sample.zip` | 默认不校验积分（可用 `$OJ_SAMPLE_ZIP_LOGIN` 要求登录） | `download.php` |

## 4. 下载测试数据

### 大样例（题面按钮）

- 数据目录 `$OJ_DATA/<pid>/sample.zip` 存在时，题目页显示“大样例”下载按钮：`download.php?id=<pid>`。
- 默认 `$OJ_SAMPLE_ZIP=true`；可设 `$OJ_SAMPLE_ZIP=false` 关闭、`$OJ_SAMPLE_ZIP_LOGIN=true` 要求登录、`$OJ_SAMPLE_ZIP_LOCK_NOIP=true` 在考试/NOIP 锁定期间禁止非特权用户下载。
- 可见性校验与 `problem.php` 一致：公开练习题或正在进行的比赛中持有对应比赛会话（`c<cid>`/`m<cid>`）且通过子网校验；管理员/题目编辑/比赛创建/题目验证权限始终可见。

### WA 测试点

- 在 `reinfo.php` 中，若开启 `$OJ_DOWNLOAD=true` 且用户余额 `> 0`，错误详情会为出错的测试点提供 `download.php?sid=<solution_id>&name=<文件名>` 下载链接（打包 `.in`/`.out` 为 zip）。
- 仅能下载自己的提交（管理员除外）；可通过 `$OJ_DL_1ST_WA_ONLY=true` 只允许下载第一个 WA 测试点；考试/NOIP 锁定期间禁止。
- 文件名做了白名单校验，路径强制落在 `$OJ_DATA/<pid>/` 内。

## 5. 后台管理

- **题目分值**：题目添加/编辑页面 `coin` 输入框（`admin/problem_add_page.php`、`problem_edit.php`）。
- **用户积分**：`admin/user_list.php` 显示 `coin_earned / coin_bonus / coin_spent / 余额`，其中 `coin_bonus`、`coin_spent` 支持行内编辑（通过 `admin/ajax.php`，需 `administrator`）。
- **用户信息页**：`userinfo.php` 展示三项积分与余额，并重算 `coin_earned`。
