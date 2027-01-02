# Web 配置项参考（db_info.inc.php）

`web/include/db_info.inc.php` 是 Web 端全局配置文件，被几乎所有页面 `require_once`。本文按功能列出该文件中的配置项及默认值（以当前源码为准）。修改后无需重启服务，刷新页面即可生效；但语法错误会导致全站无法打开，建议修改前备份。

> 提示：后台 **系统 → 设置（admin/settings.php）** 可以在线修改其中一部分白名单配置项。数据库账号、`$OJ_DATA`、`$SMTP_PASS`、`$OJ_ADMIN`、`$OJ_RANK_HIDDEN`、`$OJ_LOGIN_MOD`、第三方登录密钥、`$OJ_BG`、`$OJ_CDN_URL`、`$OJ_AI_HTML`、`$OJ_FANCY_MP3`、`$OJ_UDPSERVER`、`$OJ_JUDGE_HUB_PATH` 等受保护项只能手工编辑文件。
>
> 文件末尾还会尝试加载站点根目录外的 `global.php`；若存在，其中的变量会覆盖此文件中的同名设置。可复制仓库根目录的 `global.sample.php` 作为模板（该模板仅含占位示例值，不含任何真实凭据；真实的 `global.php` 已被 `.gitignore` 忽略）。

## 1. 数据库与站点

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$DB_HOST` | `"localhost"` | 数据库主机 |
| `$DB_NAME` | `"jol"` | 数据库名 |
| `$DB_USER` | `"root"` | 数据库账号 |
| `$DB_PASS` | `"root"` | 数据库密码（安装脚本会改为随机密码） |
| `$DB_RO_USER` | `"root"` | 只读数据库账号（预留） |
| `$DB_RO_PASS` | `"root"` | 只读账号密码（预留） |
| `$OJ_NAME` | `"HUSTOJ"` | 左上角系统名称，可含空格等字符；session/cookie 键前缀由 `$skpre = md5(域名 . $OJ_NAME)` 生成（在 `include/init.php` 中初始化） |
| `$OJ_HOME` | `"./"` | 主页目录 |
| `$OJ_ADMIN` | `"root@localhost"` | 管理员邮箱，用于接收系统告警邮件 |
| `$OJ_DATA` | `"/home/judge/data"` | 测试数据根目录 |
| `$OJ_BEIAN` | `false` | 备案号，字符串时显示在页脚 |
| `$OJ_CDN_URL` | `""` | 静态资源 CDN 前缀（如 `http://cdn...`） |
| `$OJ_BG` | `"/image/background.jpg"` | 登录页/背景图地址 |
| `$OJ_SaaS_ENABLE` | `false` | SaaS 多租户模式开关 |

## 2. 邮件（SMTP）

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$SMTP_SERVER` | `"smtp.qq.com"` | SMTP 服务器 |
| `$SMTP_PORT` | `587` | SMTP 端口（25/465/587/80 等视服务商而定） |
| `$SMTP_USER` | `"mailer@qq.com"` | 发件邮箱/用户名 |
| `$SMTP_PASS` | `"your_smpt_auth_password"` | 邮箱授权码 |

用于注册激活邮件、找回密码邮件、管理员告警邮件。配置不当可能导致部分页面超时。

## 3. 语言、模板与界面

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$OJ_LANG` | `"cn"` | 默认界面语言；语言包位于 `web/lang/`，settings 支持 `cn/en/th/ko/fa/ug/ru/he/mn/bo` |
| `$OJ_TEMPLATE` | `"syzoj"` | 默认模板，目录位于 `web/template/`（共 15 套，详见 [界面模板与主题](/Templates)） |
| `$OJ_CUSTOM_TEMPLATE` | `false` | 允许用户通过 `?tp=<模板名>` 自选皮肤 |
| `$OJ_CSS` | `"white.css"` | 模板内的配色 CSS 文件名 |
| `$OJ_MATHJAX` | `true` | 启用 MathJax 数学公式渲染 |
| `$OJ_MARKDOWN` | `"marked.js"` | Markdown 引擎，可选 `marked.js` 或 `markdown-it` |
| `$OJ_ACE_EDITOR` | `true` | 启用带语法高亮的代码编辑框 |
| `$OJ_AUTO_SHOW_OFF` | `false` | 打开题目页默认不自动展开编辑器 |
| `$OJ_INDENT` | `true` | 自动缩进检测 |
| `$OJ_BLOCKLY` | `false` | 启用 Blockly 图形化编程界面（需自行放置 `blockly` 目录） |
| `$OJ_BBCODE_IN_PROBLEM` | `false` | 题面支持 BBCode |
| `$OJ_DIV_FILTER` | `false` | 过滤题面中的 `div`，修复外来题面显示异常 |
| `$OJ_INDEX_NEWS_TITLE` | `'HelloWorld!'` | syzoj 首页显示指定标题的公告 |
| `$OJ_MENU_NEWS` | `true` | 顶部菜单显示公告入口 |
| `$OJ_MENU_DROPDOWN` | `true` | 菜单使用下拉样式 |
| `$OJ_FRIENDLY_LEVEL` | `1` | 友好级别（-1 ~ 9）；越高越易用但安全性越低，正式比赛建议 `-1`。低于 0 时关闭 `template/menu.php` 中的扩展入口 |

## 4. 登录、注册与账号

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$OJ_LOGIN_MOD` | `"hustoj"` | 登录模块，对应 `include/login-<mod>.php`；已包含 `hustoj`、`discuz`、`ldap`、`moodle` |
| `$OJ_REGISTER` | `true` | 允许自主注册 |
| `$OJ_REG_NEED_CONFIRM` | `false` | 新注册用户需要管理员审核 |
| `$OJ_EMAIL_CONFIRM` | `false` | 开启邮件激活账号 |
| `$OJ_EXPIRY_DAYS` | `365` | 手工/批量创建账号的默认有效期天数 |
| `$OJ_NEED_LOGIN` | `false` | 全站访问需先登录 |
| `$OJ_LIMIT_TO_1_IP` | `true` | 同一账号同一时刻只允许一个 IP 登录 |
| `$OJ_LOGIN_FAIL_LIMIT` | `5` | 统计窗口内连续登录失败达到该值即短暂锁定（用户名达到该值或 IP 达到其 4 倍；成功登录后重新计数，0 表示关闭） |
| `$OJ_LOGIN_FAIL_WINDOW` | `5` | 登录失败统计窗口（分钟） |
| `$OJ_LOGIN_FAIL_CAPTCHA_AFTER` | `3` | 同一 IP 在窗口内连续失败达到此次数后，登录表单要求输入验证码（成功登录后计数重置） |
| `$OJ_TRUST_PROXY` | `true` | 是否信任 `Client-IP` / `X-Forwarded-For` / `X-Real-IP` 转发头作为客户端 IP；站点直接暴露公网且无反代时建议设为 `false`，防止伪造转发头绕过 IP 维度限流 |
| `$OJ_LONG_LOGIN` | `false` | 启用长时间登录 Cookie |
| `$OJ_KEEP_TIME` | `"30"` | 长登录 Cookie 有效天数（仅 `$OJ_LONG_LOGIN=true` 时生效） |
| `$OJ_REG_SPEED` | `60` | 每小时同一 IP 最多注册账号数，0 为不限制 |
| `$OJ_NICK_IMMUTABLE` | `false` | 非管理员不可修改昵称（管理员可在后台修改） |
| `$OJ_GUEST` | `false` | 游客模式（供 service.php 等接口使用） |
| `$OJ_SUBMIT_COOLDOWN_TIME` | `10` | 连续两次提交的最小间隔（秒） |
| `$OJ_POISON_BOT_COUNT` | `10` | 机器人投毒阈值：同一账号对某题连续正确提交超过该次数后返回随机结果 |

### 第三方登录（已弃用/预留）

`$OJ_OPENID_PWD`、`$OJ_WEIBO_AUTH`/`_AKEY`/`_ASEC`/`_CBURL`、`$OJ_RR_AUTH`/`_AKEY`/`_ASEC`/`_CBURL`、`$OJ_QQ_AUTH`/`_AKEY`/`_ASEC`/`_CBURL` 为旧版微博/人人/QQ 登录配置，当前默认全部关闭。

## 5. 提交、判题与显示

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$OJ_LANGMASK` | `33554356` | 允许语言的位掩码，**位为 1 表示禁用**。默认允许 C/C++/Java/Python；可用比赛内的 `langmask` 覆盖 |
| `$OJ_APPENDCODE` | `true` | 允许向提交代码追加数据目录下的 `append.<ext>` 模板代码 |
| `$OJ_OI_MODE` | `false` | OI 模式（禁用排名、状态、统计、用户信息、内邮、论坛等） |
| `$OJ_OI_1_SOLUTION_ONLY` | `false` | NOIP 规则：仅保留最后一次提交 |
| `$OJ_MARK` | `"mark"` | 非 AC 显示得分（`mark`）或错误比率（`percent`） |
| `$OJ_CE_PENALTY` | `false` | 编译错误是否罚时 |
| `$OJ_TEST_RUN` | `false` | 提交页允许自测运行 |
| `$OJ_ENCODE_SUBMIT` | `false` | 允许 Base64 编码提交，规避 WAF 误拦 |
| `$OJ_PUBLIC_STATUS` | `true` | 公开所有人的判题结果；`false` 时仅本人和 `source_browser` 可见 |
| `$OJ_SHOW_DIFF` | `true` | 是否显示 WA 的输出对比 |
| `$OJ_FULL_DIFF` | （judge.conf） | 对比显示级别 0-3 在 `judge.conf` 的 `OJ_FULL_DIFF` 中配置 |
| `$OJ_HIDE_RIGHT_ANSWER` | `true` | 隐藏选择填空题的正确答案 |
| `$OJ_BENCHMARK_MODE` | `false` | 仅测试用，会改变提交间隔逻辑，勿随意开启 |
| `$OJ_FANCY_RESULT` | `false` | AC 时播放 `fancy.php` 动画 |
| `$OJ_FANCY_MP3` | `'http://cdn.hustoj.com/mp3.php'` | AC 音效地址 |

### 相似度与代码分享

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$OJ_SIM` | `false` | 显示相似度结果（实际检测开关在 `judge.conf` 的 `OJ_SIM_ENABLE`） |
| `$OJ_AUTO_SHARE` | `false` | 通过题目后可在状态页查看他人代码 |
| `$OJ_SHARE_CODE` | `false` | 代码分享功能总开关（详见 [代码分享](/ShareCode)） |

### 讨论、内邮、打印

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$OJ_BBS` | `false` | 论坛：`"discuss3"` 内置讨论区，`"bbs"` phpBB 桥接，`false` 关闭 |
| `$OJ_ONLINE` | `false` | 记录在线用户（写入 `online` 表） |
| `$OJ_DICT` | `false` | 在线翻译/词典组件 |
| `$OJ_MAIL` | `false` | 站内信 |
| `$OJ_PRINTER` | `false` | 打印服务 |
| `$OJ_DOWNLOAD` | `false` | 允许下载 WA 测试点（需积分，详见 [积分系统](/Coin)） |
| `$OJ_DL_1ST_WA_ONLY` | `false` | 仅允许下载第一个 WA 点（需开启 `$OJ_DOWNLOAD`） |
| `$OJ_SAMPLE_ZIP` | `true`（`download.php` 内默认） | 题面“大样例”下载总开关，取决于数据目录是否存在 `sample.zip` |
| `$OJ_SAMPLE_ZIP_LOGIN` | `false`（`download.php` 内默认） | 下载大样例必须登录 |
| `$OJ_SAMPLE_ZIP_LOCK_NOIP` | `false`（`download.php` 内默认） | 考试/NOIP 锁定期间禁止非特权用户下载大样例 |

## 6. 比赛、排名与特殊赛制

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$OJ_EXAM_CONTEST_ID` | （注释，未启用） | 考试模式比赛 ID；开赛后锁定登录 IP，换机需管理员后台指定 |
| `$OJ_ON_SITE_CONTEST_ID` | （注释，未启用） | 现场赛模式比赛 ID；禁用其它功能并自动跳转该比赛 |
| `$OJ_CONTEST_LIMIT_KEYWORD` | `"限时"` | 比赛描述中的个人限时关键词（`限时xx分钟`） |
| `$OJ_NOIP_KEYWORD` | `"noip"` | 标题包含该词的比赛进入 NOIP 模式 |
| `$OJ_NOIP_HINT` | `false` | NOIP 比赛中是否显示题目 Hint |
| `$OJ_RANK_LOCK_PERCENT` | `0` | 封榜比例（如 `0.2` 表示最后 20% 时间封榜） |
| `$OJ_RANK_LOCK_DELAY` | `3600` | 赛后封榜持续时间（秒） |
| `$OJ_RANK_HIDDEN` | `"'admin','zhblue'"` | 不显示在排名中的账号，单引号包裹，逗号分隔 |
| `$OJ_SHOW_METAL` | `true` | 榜单按比例显示奖牌 |
| `$OJ_ON_SITE_TEAM_TOTAL` | `0` | 按队伍总数计算奖牌；0 表示按榜单实际队伍数 |
| `$OJ_CONTEST_TOTAL_100` | `false` | 比赛按 100 分计分 |
| `$OJ_CONTEST_RANK_FIX_HEADER` | `false` | 比赛榜单横向滚动时固定表头 |
| `$OJ_FREE_PRACTICE` | `false` | 自由练习：不受比赛/作业用题限制 |
| `$OJ_NO_CONTEST_WATCHER` | `false` | 禁止无权限用户观战私有比赛 |
| `$OJ_OLD_FASHINED` | `false` | 保留旧版状态页编辑按钮、后台预览等习惯 |
| `$OJ_RECENT_CONTEST` | `false` | 名校联赛 JSON 地址（如 `"http://algcontest.rainng.com/contests.json"`） |
| `$OJ_OFFLINE_ZIP_CCF_DIRNAME` | `true` | 离线导入比赛时严格检查 CCF 规则目录名，不合格记 0 分 |
| `$OJ_REMOTE_JUDGE` | `false` | 启用 Remote Judge（在 `remote.php` 配置模块） |

## 7. AI 与积分

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$OJ_AI_API_URL` | `"aiapi/demo.php"` | AI 适配器文件，如 `aiapi/qwen.php`、`aiapi/deepseek.php` 等 |
| `$OJ_AI_API_PRICE` | `1` | 每次运行错误 AI 答疑消耗的积分 |
| `$OJ_AI_TUTOR` | `true` | AI 助教总开关；设为 `false` 隐藏入口并拒绝 AI 助教请求（拥有 `ai_tutor` 权限的用户不受此开关限制且使用 AI 功能不扣积分） |
| `$OJ_AI_SOLUTION_MAX_TOKENS` | `2000` | AI 题解生成的输出 token 上限（默认 2000，最小 512；`<=0` 表示不限制），避免生成冗长内容浪费 token |
| `$OJ_AI_SOLUTION_AUTO` | `false` | 自动为已有 AC 提交但还没有题解的题目生成 AI 题解（待审核，作者为 AC 提交人，内容注明 AI 生成）；仅在 `cron.php` 队列中没有其他任务（无待处理/处理中任务）时才自动生成，且优先为已有 AC 提交的题目生成题解，其次为“多人提交未通过且无 AC 提交”的题目生成题解（作者显示为 AI）；可在后台设置页「功能」中开关，需配置 `$OJ_AI_API_URL` 并运行 `cron.php`；阈值可用 `$OJ_AI_SOLUTION_IDLE_MIN_USERS`（默认 3）、`$OJ_AI_SOLUTION_IDLE_MIN_TRIES`（默认 5）覆盖 |
| `$OJ_AI_HTML` | `false` | 自定义 AI 外链 HTML；`false` 时关闭 |
| `$OJ_AINO` | `false` | AI 防作弊提示 |

详见 [AI 辅助功能](/AI) 与 [积分系统](/Coin)。

## 8. 缓存、网络与调度

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$OJ_MEMCACHE` | `false` | 使用 memcached 页面缓存（否则使用文件缓存） |
| `$OJ_MEMSERVER` | `"127.0.0.1"` | memcached 地址 |
| `$OJ_MEMPORT` | `11211` | memcached 端口 |
| `$OJ_UDP` | `true` | 提交后通过 UDP 通知判题机 |
| `$OJ_UDPSERVER` | `"127.0.0.1"` | 判题机地址；多个用逗号分隔，可写成 `ip:port` |
| `$OJ_UDPPORT` | `1536` | UDP 端口 |
| `$OJ_JUDGE_HUB_PATH` | `"../judge"` | UDP 报文发送的 JudgeHub 子路径；删除或注释后发送 solution_id |
| `$OJ_REDIS` | `false` | 使用 Redis 队列分发任务 |
| `$OJ_REDISSERVER` | `"127.0.0.1"` | Redis 地址 |
| `$OJ_REDISPORT` | `6379` | Redis 端口 |
| `$OJ_REDISQNAME` | `"hustoj"` | 队列键名 |
| `$SAE_STORAGE_ROOT` | `http://hustoj-web.stor.sinaapp.com/` | 旧新浪云存储地址（保留） |

队列机制详见 [判题队列与调度](/JudgeQueue)。

## 9. 访问日志

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `$OJ_LOG_ENABLED` | `false` | 开启访问日志 |
| `$OJ_LOG_DATETIME_FORMAT` | `"Y-m-d H:i:s"` | 日志时间格式 |
| `$OJ_LOG_PID_ENABLED` | `false` | 记录进程号 |
| `$OJ_LOG_USER_ENABLED` | `false` | 记录用户 ID |
| `$OJ_LOG_URL_ENABLED` | `false` | 记录 URL |
| `$OJ_LOG_URL_HOST_ENABLED` | `false` | 记录 URL Host |
| `$OJ_LOG_URL_PARAM_ENABLED` | `false` | 记录 URL 参数 |
| `$OJ_LOG_TRACE_ENABLED` | `false` | 记录调用栈 |
| `$OJ_AUDIT_LOG_DIR` | `"/var/log/hustoj"` | 后台操作审计日志目录（文件为 `audit_YYYYMMDD.log`，后台“操作审计日志”页查看；目录不可写时回退系统临时目录 `hustoj_audit`；页面按文件尾部增量读取最近记录） |
| `$OJ_AUDIT_LOG_KEEP_DAYS` | `30` | 审计日志保留天数，超期文件每天自动清理一次（0 表示不自动清理） |
| `$OJ_CONTEST_CLAR_INTERVAL` | `30` | 同一用户在同一比赛内两次提问的最小间隔秒数（0 表示不限制） |
| `$OJ_BACKUP_KEEP_MAX` | `10` | 自动保留的备份压缩包数量上限（0 表示不限制数量） |
| `$OJ_BACKUP_KEEP_DAYS` | `30` | 备份压缩包保留天数（0 表示不限制天数）；打包成功后源 `.sql` 自动删除，压缩包会校验完整性 |

## 10. 安全相关默认值速查

- `$OJ_VCODE=false`：验证码默认关闭，公网环境建议开启（开启后 HTTP 判题账号登录会受影响，见 [MultiJudge](/MultiJudge)）。
- `$OJ_LIMIT_TO_1_IP=true`：默认限制单 IP 登录。
- `$OJ_PUBLIC_STATUS=true`：默认所有判题结果公开，考试场景可关闭。
- `$OJ_FRIENDLY_LEVEL=1`：默认启用扩展菜单；正式比赛建议设为 `-1`。
- 更多加固建议见 [安全加固](/Security)。
