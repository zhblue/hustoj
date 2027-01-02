# AI 辅助功能

HUSTOJ 内置了一套可插拔的 AI 辅助功能，覆盖编译/运行错误解析、题面解答提示、代码生成、题目推荐、题目分类标签、公告生成、测试数据/标程辅助、管理员自然语言查库以及对话式 AI 助教等场景。相关代码位于 `web/aiapi/`，数据表为 `openai_task_queue` 和 `solution_ai_answer`。

## 1. 架构概览

```
页面（reinfo/ceinfo/problem/submitpage/...）
   │  require $OJ_AI_API_URL（如 aiapi/qwen.php）
   ▼
aiapi/common.php  ──► 写入 openai_task_queue（status=0）──► trigger_judge(任务id)
                                                             │
                              CLI: php cron.php（=aiapi/cron.php 循环处理）
                                 │  调用适配器中的 $url / $apiKey / $models
                                 ▼
                        写回 response_body（status=2）/ 失败 status=3
                                 │
页面 JS 轮询 aiapi/ajax.php?id=<任务id> 取结果展示
```

- **任务类型 `task_type`**：记录发起页面名（`reinfo.php`、`ceinfo.php`、`submitpage.php`、`phpfm.php`、`problem_list.php`、`problem.php`、`news_add_page.php`、`ai_tutor.php` 等）。
- **任务状态 `status`**：`0` 待处理、`1` 处理中、`2` 已完成、`3` 失败。
- `aiapi/common.php` 会做短时间去重（同一用户/任务类型/提交/题目 1 分钟内未完成任务直接返回旧 id），并通过 `trigger_judge($insert_id)` 发送 UDP 通知。
- `aiapi/cron.php` 只能由 CLI 运行：会回收卡在 `status=1` 超过 2 分钟的孤儿任务，单轮最多处理 1000 个任务，遇到网络错误会把任务重置为 `0`，HTTP/JSON 异常记为失败。Web 根目录的 `cron.php` 会 `chdir` 到 `aiapi` 并引入它，同时处理 Remote Judge。

## 2. 启用步骤

1. 选择适配器文件（`aiapi/` 目录）：
   `demo.php`、`qwen.php`、`deepseek.php`、`bigmodel.php`、`hy.php`、`hf.php`、`mimo.php`、`slm.php`、`yuanqi.php`、`github.php`、`blossom.php`、`myproxy.php`。
2. 打开对应文件，填写 `$url`、`$apiKey`、`$models`（可多个，随机选择），必要时调整 `$temperature`、`$timeout`。接口按 OpenAI Chat Completions 兼容格式请求（`messages` 结构）。
3. 在 `include/db_info.inc.php` 中设置 `$OJ_AI_API_URL` 指向该文件，例如：

```php
static $OJ_AI_API_URL = "aiapi/qwen.php";
static $OJ_AI_API_PRICE = 1;   // 每次运行错误 AI 答疑扣减的积分
```

4. 配置定时任务执行队列处理器（必须使用 CLI，PHP-CLI 需能访问数据库与适配器）：

```cron
* * * * * /usr/bin/php /home/judge/src/web/cron.php >/dev/null 2>&1
```

5. 检查 `openai_task_queue` 表是否存在（升级后可在后台执行“更新数据库”，`update_db.php` 包含建表与 `problem_id` 字段迁移）。

> 提醒：AI 调用可能产生第三方 API 费用；`demo.php` 使用远程代理地址且需要自备 key，仅用于演示。不要把 `apiKey` 泄露到公开仓库或可被 Web 访问的日志中。

## 3. 页面入口

| 页面/功能 | 说明 |
|---|---|
| `reinfo.php`（运行错误） | 解析 RE 原因，按钮显示需支付 `$OJ_AI_API_PRICE` 积分；任务完成后在 `aiapi/cron.php` 中扣减 `users.coin_spent` |
| `ceinfo.php`（编译错误） | 解析编译错误；同样受考试模式限制 |
| `problem.php` | 题目页解题思路/提示类问答 |
| `ai_tutor.php`（AI 助教） | 多轮对话式答疑：题目页的“AI助教”按钮会在当前页面内打开可拖动的悬浮窗（`ai_tutor.php?spa&pid=<题目id>`，标题栏可拖动，右下角可拖动调整大小（双击恢复默认尺寸），支持最小化/关闭，位置与尺寸保存在浏览器本地，方便一边看题面一边提问）；顶部导航进入独立页面；可携带当前题目与学生本人最近一次提交；若本题已有审核通过的题解或已有 AC 提交代码，也会作为标注为“参考材料（非学生本人提交）”的上下文提供给 AI 参考（与学生的最近一次提交严格区分：参考题解最多 2 篇各 700 字、参考 AC 代码最多 1400 字，未审核/被拒绝的题解不会提供）；提问前校验积分，成功后按 `$OJ_AI_API_PRICE` 扣减 `coin_spent`（拥有 `ai_tutor` 权限的用户不校验余额、不扣积分，界面提示不消耗积分）；支持 `?pid=<题目id>` 关联题目，无 pid 时为通用编程答疑；若 `openai_task_queue` 中已有同一题目与上下文、问题完全相同的已完成助教任务，则直接复用其答案返回前端，不插入新任务、不调用 AI、不扣积分（提交需携带页面发放的一次性 `ask_token`，校验后立即作废并在响应头 `X-AI-Tutor-Token` 下发新令牌，防止脚本直接刷接口套取他人答案）；`?spa` 为悬浮窗 iframe 内嵌模式（不加载模板页头页脚）。为控制请求耗时，助教上下文做了精简：题面最多 3000 字、最近一次提交代码最多 1800 字、报错信息最多 600 字、历史对话最多携带最近 4 条（单条 600 字、合计 2000 字），前端轮询间隔 1 秒；提交后按发送给 AI 的 token 数（CJK 约 1 token/字、其他约 4 字符/token）以 60 token/s 计算预计回复耗时，经响应头 `X-AI-Tutor-Estimate` 返回秒数，前端显示“预计还需 N 秒”倒计时，倒计时结束后任务仍未完成则显示“排队中，请稍后…” |
| `submitpage.php` | 代码生成/补全辅助 |
| `recommend.php` | 题目推荐；通过 `recommend_ai_history_text()` 读取用户历史 AI 答疑摘要（仅 `reinfo.php` / `ceinfo.php` 完成任务，去重、截断后拼入 prompt） |
| `admin/problem_list.php` | 题目分类标签生成（需要 `tag_adder` 或相关权限，结果写回 `problem.source`） |
| `admin/problem_solution_edit.php` | 题解编辑页的“AI 生成题解”按钮：提交 `action=problem_solution`，结果写入 `problem_solution.content`（`source=ai`、`status=0` 草稿），详见第 5 节 |
| `admin/problem_add_page.php` | 出题辅助 |
| `admin/phpfm.php` | 测试数据/标程生成辅助 |
| `admin/news_add_page.php` / `news_edit.php` | 生成公告标题/内容（使用 `aiapi/news.md` 等提示词模板） |
| `admin/aidba.php` | 管理员/教师用自然语言查询数据库，AI 基于 `install/db.sql` 生成 SQL 并以表格展示（不显示密码列） |

提示词模板文件：`aiapi/problem.md`、`news.md`、`title.md`、`genpy.md` 等，可按需修改。

## 4. 开关与考试限制

- `$OJ_AI_TUTOR`：AI 助教总开关，默认 `true`（开启）。设为 `false` 后，题目页与顶部导航中的 AI 助教入口会隐藏，`ai_tutor.php` 页面提示“AI 助教已被管理员关闭”，`aiapi/common.php` 会拒绝 `action=ai_tutor` 的请求，`aiapi/cron.php` 也会直接结束队列中残留的助教任务（不调用 AI、不扣积分）。开启时仍需同时配置 `$OJ_AI_API_URL`。
- **`ai_tutor` 权限（特权用户）**：在后台 **用户-权限-添加** 中选择 `ai_tutor` 授予用户后：
  - 即使 `$OJ_AI_TUTOR` 设为 `false`，该用户仍能看到 AI 助教入口、打开 `ai_tutor.php` 并正常提问（`aiapi/common.php` 与 `aiapi/cron.php` 均放行）；
  - 该用户使用 AI 功能（`ai_tutor.php` 提问、`reinfo.php` 运行错误 AI 答疑等）**不扣除积分**：跳过积分余额校验与 `aiapi/cron.php` 中的 `coin_spent` 累加，`reinfo.php` 余额为 0 时也显示 AI 答疑按钮；
  - 权限按 `privilege` 表 `rightstr='ai_tutor'` 且 `defunct='N'` 判定，授予以数据库为准，通常重新登录后会话中也会带上该标记。
- `$OJ_AI_SOLUTION_AUTO`：自动生成题解开关，默认 `false`（关闭）。开启且配置了 `$OJ_AI_API_URL` 后，`aiapi/cron.php` 只有在队列中没有其他任务（没有待处理 `status=0` 或正在处理 `status=1` 的任务）时，才会自动找出“已有 AC 提交、但还没有任何题解、且不在进行中/私有比赛中”的题目，取该题最早一次 AC 提交的源代码作为参考交给 AI 写题解：先在 `problem_solution` 创建 `source='ai'`、`status=0` 的待审核草稿（作者为 AC 提交人的用户名），再写入 `openai_task_queue`（`task_type=problem_solution.php`）交由队列生成；每个 cron 进程最多新建 1 个自动任务，失败会清理空白草稿并在 10 分钟后重试。生成内容开头会带有“AI生成提示”说明；作者本人可继续编辑该 AI 草稿（不受 `$OJ_SOLUTION_USER_SUBMIT` 开关限制），编辑后仍为待审核状态。管理员可在后台 **设置 → 功能** 中直接开关（对应 `admin/settings.php` 中的 `cfg_OJ_AI_SOLUTION_AUTO`）。同样只在队列空闲（没有待处理或正在处理的其他任务）且没有可生成的 AC 题解时，`aiapi/cron.php` 才会找一个“很多人做不出且还没有题解”的题目（无任何 AC 提交、不同提交人数≥`$OJ_AI_SOLUTION_IDLE_MIN_USERS`（默认 3）且提交次数≥`$OJ_AI_SOLUTION_IDLE_MIN_TRIES`（默认 5）、无任何题解、不在进行中/私有比赛中）让 AI 写题解：不提供参考代码，只给出题面与提交人数/次数统计，草稿 `source='ai'`、`status=0`、作者留空（页面显示为 AI），生成后同样待管理员审核；每轮 cron 最多创建 1 个空闲题解任务，失败清理空白草稿并在 10 分钟后重试。
- `$OJ_AI_HTML`：可填写一段 HTML（如外链 AI 对话），非 false 时在页面展示入口。
- `$OJ_AINO`：开启 AI 防作弊提示。
- **考试/现场赛**：`reinfo.php`、`ceinfo.php` 在检测到比赛锁定时会把 `$OJ_AI_API_URL` 置为 `false`，不提供 AI 解析；比赛 `contest_type` 的 bit8（256）表示“禁止 AI 求助”，会显示对应锁定提示；`sharecodelist` 等在考试/现场赛期间整体不可用。`ai_tutor.php` 在 `$OJ_ON_SITE_CONTEST_ID` 生效时会跳回比赛页，且不会读取进行中比赛/私有比赛的题目内容。
- 管理员可在 `admin/settings.php` 中查看/修改部分 AI 相关设置（`$OJ_AI_HTML` 等受保护项只能手工编辑）。

## 5. 数据库

- `openai_task_queue`：`id`、`user_id`、`task_type`、`solution_id`、`problem_id`、`request_body`（OpenAI 请求 JSON）、`status`、`response_body`、`error_message`、`create_date`、`update_date`，索引 `idx_status_create(status, create_date)`、`idx_user_status(user_id, status)`。
- `solution_ai_answer`：`solution_id` 主键，`answer` 为生成的解析文本（也用于回填到错误详情页）。
- `problem_solution`：题目题解表，`id`、`problem_id`、`user_id`、`title`、`content`（Markdown）、`source`（`admin`/`user`/`ai`）、`status`（0=待审核/草稿，1=已发布，2=已拒绝）、`create_time`、`update_time`。已写入 `install/db.sql`、`install/update.sql` 与 `admin/update_db.php`（`$tsql[65]`）。

### 5.1 题解功能

- 一个题目可以有多篇题解（博客式分析讲解，不要求给出完整答案），前台入口在题目页的“题解”按钮（`problem_solution.php?pid=<题目id>`），列表只展示 `status=1` 的已发布题解。
- 管理员/题目编辑（`administrator`、`problem_editor`）在后台 `admin/problem_solution_list.php` 管理所有题解（筛选、查看、通过、拒绝、删除），在 `admin/problem_solution_edit.php` 新建或编辑题解，可直接发布或保存为草稿；编辑页的“AI 生成题解”按钮会把任务写入 `openai_task_queue`（`task_type=problem_solution.php`，`solution_id` 为题解 id），由 `aiapi/cron.php` 调用 AI 并把生成内容写回草稿（标题为空时自动设为“题解：题目名”）。系统提示词可用语言包 `$MSG_AI_SOLUTION_PROMPT_SYS` 覆盖；默认提示词要求生成精炼题解（正文约 500-900 字、2-4 节、最多约 30 行核心代码），并限制题面/参考代码的截断长度，输出上限由 `$OJ_AI_SOLUTION_MAX_TOKENS`（默认 2000）控制。
- 若在 `include/db_info.inc.php` 中开启 `$OJ_AI_SOLUTION_AUTO = true;`（或后台 **设置 → 功能** 勾选），系统会在 `aiapi/cron.php` 运行且队列中没有其他任务（没有待处理或正在处理的任务）时，自动为“已有 AC 提交但还没有题解”的题目生成待审核 AI 题解：以最早 AC 提交的代码为参考，`user_id` 为 AC 提交人，`source='ai'`、`status=0`，正文开头注明“AI生成提示”。同一题已有任何题解（含草稿/被拒绝）时不会重复生成；AI 生成草稿的作者可以继续编辑，编辑后重新进入待审核。队列空闲时还会按上述规则为“多人未通过且无 AC 提交”的难题自动生成待审核题解（无 AC 作者，显示为 AI）。
- 若在 `include/db_info.inc.php` 中设置 `$OJ_SOLUTION_USER_SUBMIT = true;`，已经通过该题目（`solution.result=4`）的登录用户可从题目页题解列表点击“写题解”提交（`problem_solution_submit.php?pid=<题目id>`）。用户提交的题解 `source=user`、`status=0`，仅作者本人和管理员/编辑可见，管理员在后台“通过”后才对普通用户公开；已发布的题解作者不能再自行修改，编辑后重新进入待审核状态。
- 题解正文按 Markdown 渲染并支持 LaTeX（MathJax），前端脚本为 `include/problem-solution.js`，渲染前会过滤脚本等危险标签。

## 6. 常见问题

- **一直显示 waiting / 无结果**：确认 `$OJ_AI_API_URL` 指向的文件能加载、`aiapi/cron.php` 定时任务在跑、`openai_task_queue` 有 `status=0` 的任务；`aiapi/ajax.php` 在任务未完成时会尝试 `trigger_judge($id)`。
- **HTTP 错误/失败**：`response_body` 为空、`error_message` 有 HTTP 状态与响应片段、`status=3`，多为 key 无效、余额不足、模型名错误或网络不通。
- **积分未扣**：`task_type=reinfo.php` 与 `ai_tutor.php` 的任务在成功返回后由 `aiapi/cron.php` 累加 `coin_spent`（拥有 `ai_tutor` 权限的用户跳过）；其他页面的扣费逻辑以各页面/模板实现为准。
- **AI 助教提示词**：默认提示词内置在 `aiapi/common.php` 中，可在语言包通过 `$MSG_AI_TUTOR_PROMPT_SYS` 覆盖；每轮最多携带最近 4 条历史消息，防刷限制为同一用户最多 2 个进行中任务、每分钟最多 6 次提问。
- **权限**：普通 AI 解析要求登录会话；`admin/aidba.php` 限 `administrator`/`problem_editor`/`contest_creator`/`tag_adder`。
