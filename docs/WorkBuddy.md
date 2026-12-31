# 用 WorkBuddy 安装部署与二次开发 HUSTOJ

[WorkBuddy](https://www.workbuddy.cn/) 是腾讯出品的 AI 工作台（AI Agent）：你描述目标，它在本机读写文件、执行命令、连接远程服务器，并把任务做完。把 HUSTOJ 的部署和开发交给 WorkBuddy，可以少敲很多命令，也能让新功能按仓库既有规范落地。

本文分三部分：

1. 安装并配置 WorkBuddy；
2. 让 WorkBuddy 通过 SSH 连接服务器，安装部署 HUSTOJ；
3. 让 WorkBuddy 在本地代码仓库里做二次开发，添加新功能并跑测试。

> 说明：WorkBuddy 版本迭代较快，界面文字、入口位置以你安装的版本为准；本文涉及的 HUSTOJ 安装参数以仓库内 [安装文档](/Install) 为准。

---

## 一、安装 WorkBuddy

### 1. 系统要求与下载

打开 WorkBuddy 官网 <https://www.workbuddy.cn/>，点击**立即下载**，按当前设备选择对应版本：

| 系统 | 要求 | 安装方式 |
|---|---|---|
| Windows | Windows 10 及以上，x64 | 下载 `.exe` 安装包，双击按向导安装 |
| macOS | macOS 12 (Monterey) 及以上 | M 系列芯片选 **Mac ARM64**，Intel 芯片选 **Mac X64**；下载 `.dmg` 拖入「应用程序」 |
| 统信 UOS | UOS 桌面版，x86_64 / ARM64 | 在系统「应用商店」搜索 `WorkBuddy` 安装 |
| 银河麒麟 | 银河麒麟桌面版 V10，x86_64 / ARM64 | 在系统「软件商店」搜索 `WorkBuddy` 安装 |

Windows 安装时建议勾选「创建桌面快捷方式」；macOS 必须把 WorkBuddy 拖进「应用程序」再启动，否则后续无法自动更新。

### 2. 登录与首次使用

1. 启动 WorkBuddy，点击**登录**，浏览器会打开 `workbuddy.cn` 登录页；勾选协议后用**微信扫码**登录，也支持手机号、邮箱、SSO。
2. 登录成功后回到客户端，点击**新建任务**。
3. 首页场景选择**代码开发**（后续做 HUSTOJ 部署、写代码都建议用这个场景）。
4. 在输入框描述任务；需要操作本地代码时，把仓库文件夹选为本次任务的**工作空间**。
5. 任务执行中 WorkBuddy 会请求确认高风险操作（写文件、执行命令、访问网络等），确认前看清路径和命令；重要操作建议保持**默认权限**，只在隔离目录或可恢复的任务里临时开启「允许完全访问」。
6. 结果在右侧结果区查看，产物可点开预览或打开所在文件夹。

### 3. 推荐配置（可选）

- **安全中心**：默认已开启自动备份和删除保护，建议保持开启；生产环境相关操作不要随意关闭。
- **技能**：左侧「专家·技能·连接器」→「技能」，可按需搜索安装技能。远程管理服务器可在技能市场搜索 `SSH`、`远程服务器`、`腾讯云` 等关键词（例如 ssh-remote-skill、cloud-server-connect 等，具体名称和可用性以技能市场为准），也可以在对话里直接说「帮我找一个能通过 SSH 连接服务器的技能」。
- **连接器 / 自定义 MCP**：如果后续需要接入腾讯文档、TAPD、邮箱等外部服务，可在「连接器」中添加并授权。
- **项目**：团队协作时，可以把仓库说明、规范、常用提示词放进「项目」的指令里，成员发起任务会自动继承。

> 安装与界面细节可参考官方文档：<https://www.workbuddy.cn/docs/workbuddy/Overview>。

---

## 二、让 WorkBuddy 连接服务器并部署 HUSTOJ

整体思路：**WorkBuddy 运行在你本地电脑上，通过本机的 SSH 客户端连接云服务器，在服务器上执行安装与检查命令。** 你不需要在服务器上安装 WorkBuddy。

### 1. 部署前准备

在云服务器控制台准备好：

- 一台 **Ubuntu 24.04 / 22.04**（推荐）或 Debian 12 的服务器，建议至少 2 核 4G（1 核 1G 也能跑，但安装和判题会慢）；
- 公网 IP、SSH 端口（默认 22）、具有 `sudo` 权限的登录账号（如 `ubuntu` 或 `root`）；
- 登录方式：**优先配置 SSH 密钥**；临时用密码也可以，部署完成后建议改为密钥登录并关闭密码登录；
- 安全组/防火墙放行 **22、80、443** 端口（数据库 3306、Redis 6379 **不要**对公网开放）；
- 建议先给服务器打一个快照，方便失败时回滚；
- 如使用宝塔面板，请先看 [安装文档](/Install) 中宝塔相关说明，使用 `install-ubuntu-bt.sh` 等适配脚本，不要照搬旧的 LNMP/LAMP 教程。

#### 方式 A（推荐）：先把 SSH 配通，再让 WorkBuddy 使用别名

在本机终端（Windows 10/11 自带 OpenSSH）执行一次：

```bash
ssh-keygen -t ed25519
ssh-copy-id -i ~/.ssh/id_ed25519.pub ubuntu@<服务器IP>
```

在本机 `~/.ssh/config` 中加入：

```sshconfig
Host hustoj-server
    HostName <服务器IP>
    User ubuntu
    Port 22
    IdentityFile ~/.ssh/id_ed25519
```

验证能免密登录：

```bash
ssh hustoj-server 'echo ok'
```

之后在 WorkBuddy 对话里直接说「通过 `ssh hustoj-server` 登录服务器」即可，不需要把密码写进对话。

#### 方式 B：在对话里直接给连接信息

如果还没配密钥，也可以在 WorkBuddy 对话中直接说明：

```text
请通过 SSH 连接我的服务器。
IP：<服务器IP>
端口：22
用户名：ubuntu
密码：<密码>
```

WorkBuddy 会在本机执行 `ssh` 连接。首次连接会提示确认主机指纹，请核对后再确认；密码可能被会话记录保存，**部署完成后请立即修改密码或改为密钥登录**。

#### 方式 C：使用 SSH 类技能

在技能市场安装 SSH/云服务器相关技能后，按其说明保存主机信息，再在对话中让它「用 xxx 技能连接 hustoj-server」。适合需要管理多台服务器或经常上传下载文件的场景。

### 2. 第一步：让 WorkBuddy 只读检查服务器

不要一上来就让它装，先做环境检查，避免和已有服务冲突。把下面提示词发给 WorkBuddy（按需替换别名和系统）：

```text
请通过 SSH 登录 hustoj-server（只读检查，不要修改任何配置）。
检查并汇报：
1. 系统发行版和版本、CPU 架构、内存、磁盘剩余空间；
2. 是否已安装 Apache / Nginx / MySQL / MariaDB / PHP，80、443、3306 端口占用情况；
3. 当前是否已有 /home/judge 目录或 HUSTOJ 相关进程；
4. sudo 是否可用，服务器能否访问外网（例如 curl -I http://dl.hustoj.com）。
先只汇报结果和风险，不要执行安装。
```

根据结果确认：没有 Apache 占用 80；没有旧版 HUSTOJ 或旧数据库；磁盘、内存满足要求。

### 3. 第二步：安装 HUSTOJ

HUSTOJ 官方提供自动识别发行版的 `install.sh`，也提供各发行版独立脚本（见 [安装文档](/Install)）。让 WorkBuddy 按下面的提示词执行，核心是**用官方脚本、后台运行、保留日志、最后自检**：

```text
请通过 SSH 登录 hustoj-server，按 HUSTOJ 官方方式安装：
1. 先确认系统版本，Ubuntu 24.04/22.04 优先使用官方 install.sh：
   wget http://dl.hustoj.com/install.sh -O install.sh
   sudo bash install.sh
   如果系统是 Debian 或其他版本，请按 https://github.com/zhblue/hustoj/blob/master/docs/Install.md 选择对应脚本。
2. 安装耗时较长，请用 screen 或 nohup 在后台执行，把日志写到 /root/hustoj-install.log，并定期查看日志直到结束，不要中途断开。
3. 安装结束后汇报：
   - 脚本输出的数据库账号和密码（只告诉我，不要写入代码仓库或公开日志）；
   - Nginx、MariaDB、PHP-FPM、判题服务（judged/hustoj）是否正常运行；
   - 本机访问 http://127.0.0.1 是否返回正常页面；
   - 安全组需要放行的端口。
4. 不要安装 Apache，不要使用宝塔/LNMP 自带的 PHP/MySQL 环境。
```

安装脚本会自动安装依赖、导入数据库、配置 Nginx 与 PHP、编译判题核心并设置服务自启。期间 WorkBuddy 可能需要你确认执行命令或访问网络，核对后放行即可。

### 4. 第三步：验证与初始化

安装完成后，在浏览器访问 `http://<服务器IP>/`：

1. 第一时间注册用户名为 **`admin`** 的账号（按安装脚本提示），该账号自动获得管理员权限；
2. 登录后台，进入「题目」确认示例题目存在，提交一次代码确认判题正常；
3. 妥善保存安装脚本输出的数据库账号和随机密码，不要发到公开群或提交到 Git；
4. 云服务器安全组确认只放行 22、80、443（需要 HTTPS 时再放行 443 并配置证书）。

可以继续让 WorkBuddy 做一次部署自检：

```text
请通过 SSH 登录 hustoj-server 做部署自检（只读）：
1. 检查 nginx、mariadb、php-fpm、judged/hustoj 服务状态；
2. 查看 /var/log/hustoj/ 和 nginx 错误日志最近 50 行，有报错请解释；
3. curl -I http://127.0.0.1 和 http://<服务器IP> 是否正常；
4. 检查 80、443、3306、6379 的监听地址，确认数据库和 Redis 没有监听公网。
```

### 5. 常见部署问题

| 现象 | 处理方式 |
|---|---|
| 80 端口被占用 | 多半是预装了 Apache，让 WorkBuddy 检查并停用/卸载 Apache 后重试 |
| 安装中断或卡住 | 重新连接后用 `screen -r` 查看安装会话，或查看安装日志继续 |
| 浏览器打不开 | 检查云安全组 80 端口、服务器防火墙（UFW/firewalld）、Nginx 是否启动 |
| 数据库连不上 | 让 WorkBuddy 检查 MariaDB 服务、`db_info.inc.php` 与安装脚本输出的密码是否一致 |
| 判题一直 Pending | 检查判题服务（`judged`/`hustoj`）与 `/home/judge/data` 权限、判题日志 |
| 安装脚本输出数据库密码 | 只保存在安全位置，不要贴到对话、工单或 Git 仓库 |

后续运维（备份、升级、加题、SSL、查日志）也可以直接对话，例如：

```text
请通过 SSH 登录 hustoj-server：
1. 备份数据库 jol 到 /home/judge/backup/jol-$(date +%F).sql，并保留最近 7 天；
2. 检查 /home/judge/data 磁盘占用，列出最大的 10 个题目目录；
3. 只读检查，不要删除任何文件。
```

> 安全提醒：给 WorkBuddy 的服务器账号尽量使用普通用户 + `sudo`，不要长期把 root 密码放在对话里；涉及删除、覆盖、清库等操作时，先让它列出清单，你确认后再执行。

---

## 三、让 WorkBuddy 做二次开发（添加新功能）

HUSTOJ 是 PHP + MariaDB + 判题核心的项目，代码在 `trunk/web`，安装脚本在 `trunk/install`，文档在 `docs/`。仓库根目录有一份专门给 AI 协作者的 [AGENTS.md](https://github.com/zhblue/hustoj/blob/master/AGENTS.md)，里面写了数据访问、零迁移、单文件优先、安全审计等约定——**这是让 WorkBuddy 少走弯路的关键文件**。

### 1. 准备本地代码和运行环境

```bash
git clone git@github.com:zhblue/hustoj.git
cd hustoj
git checkout -b feature/my-new-feature
```

建议本地具备：

- PHP 8.x（含 `pdo_mysql`、`mysqli`、`mbstring`、`gd`、`curl`、`zip` 等扩展）；
- MariaDB / MySQL；
- Node.js 20+（跑 Playwright E2E 测试用）；
- Git。

如果你不想在本地搭环境，也可以先让 WorkBuddy 通过 SSH 在测试服务器上改代码和验证，但**不要直接在生产服务器上开发**。

### 2. 在 WorkBuddy 中打开仓库

1. 新建任务，场景选择**代码开发**；
2. 选择本地 `hustoj` 仓库目录作为工作空间；首次打开带开发配置的目录时，选择信任工作区；
3. 先发一条「熟悉项目」的提示词：

```text
请先阅读仓库根目录的 AGENTS.md，以及 docs/Composition-web.md、docs/Composition-Database.md、
docs/ConfigWeb.md 和 docs/AI.md（如涉及 AI 功能），了解 HUSTOJ 的代码结构、模板机制、
数据库脚本约定和测试方式。先不要修改任何文件，用要点总结：
1. 一个前台页面通常由哪些文件组成；
2. 后台页面如何做权限校验和 CSRF 防护；
3. 新增数据表需要同步修改哪些文件；
4. 本地如何运行 E2E 测试。
```

### 3. 描述需求：先方案，后编码

不要只说「帮我加个功能」，尽量给出：**谁用、在哪个页面、要做什么、权限规则、数据怎么存、验收标准**。示例：

```text
我想给 HUSTOJ 增加「题目题解」功能：
- 每个题目可以有多篇题解，类似博客，内容支持 Markdown 和 LaTeX 公式；
- 管理员可以在后台新建、编辑、发布、删除题解；
- 管理员可以在后台点击按钮让 AI 生成题解（走 aiapi 队列和 cron.php）；
- 如果配置允许，已经通过该题的用户可以提交题解，提交后需管理员审核通过才公开；
- 题目页需要入口，前台有列表页和详情页；
- 新增表要同步更新 db.sql、update.sql、update_db.php。

请先阅读 AGENTS.md 和相关代码，输出实现方案：涉及的新增/修改文件、数据库表结构、
权限判断、安全注意点、测试计划。先不要写代码，等我确认方案。
```

方案确认后再让它实现：

```text
方案可以，请按方案实现。要求：
1. 遵守 AGENTS.md：数据库用 pdo_query，注意模板回退、语言包中英文、后台 postkey 校验；
2. 新表同步写入 trunk/install/db.sql、trunk/install/update.sql 和 trunk/web/admin/update_db.php；
3. 新增 e2e 用例覆盖核心流程；
4. 完成后运行 php -l、node --check 和相关 E2E 测试，并汇报结果。
```

### 4. 开发约定速查

把下面这些点告诉 WorkBuddy，能显著减少返工（详细内容见 `AGENTS.md`）：

- **数据库**：使用 HUSTOJ 自带的 `pdo_query()` 与 `?` 占位符，禁止拼接 SQL、禁止 `mysql_query()`；数值参数先 `intval()`。
- **少建表**：优先复用现有表；确需新表/新字段时，同步更新 `trunk/install/db.sql`、`trunk/install/update.sql`、`trunk/web/admin/update_db.php`，并考虑老站升级。
- **权限与 CSRF**：后台页面引入 `admin-header.php`，按 `administrator` / `problem_editor` 等角色判断权限；表单使用 `include/set_post_key.php` 和 `include/check_post_key.php`。
- **输出与输入**：页面输出用 `htmlspecialchars()` 或项目既有转义函数；前端 Markdown 渲染要做 HTML 清洗，防止 XSS。
- **模板**：新页面一般同时提供控制器（`trunk/web/xxx.php`）和模板视图（`trunk/web/template/<模板名>/xxx.php`）；模板缺失时要有回退，避免切换主题后白屏。
- **多语言**：文案写入 `trunk/web/lang/cn.php` 与 `trunk/web/lang/en.php`，模板中用 `$MSG_xxx` 并给默认值。
- **兼容性**：PHP 8.x，不要引入新的第三方依赖或新框架；页面风格沿用现有模板。
- **测试**：改 PHP 后跑 `php -l`；改 JS 后跑 `node --check`；新增功能补 Playwright 用例（`e2e/tests/*.spec.js`）。

### 5. 本地测试

改完代码后，让 WorkBuddy 跑检查与回归：

```text
请对本次改动做自测：
1. 对所有新增/修改的 PHP 文件执行 php -l，对 JS 文件执行 node --check；
2. 启动本地 PHP 内置服务器和 MariaDB（如果还没启动），按 e2e 目录下的配置准备测试库；
3. 运行 npx playwright test tests/<相关用例>.spec.js，再跑相关回归；
4. 全部通过后汇报 git diff --stat 和测试结果；有失败请先定位原因，不要跳过失败用例。
```

E2E 测试说明：

- 测试位于 `e2e/tests/`，使用 Playwright，默认地址 `http://127.0.0.1:8080`；
- 首次运行：`cd e2e && npm ci && npx playwright install chromium`；
- 测试会重置测试数据库并写入 `e2e/fixtures/seed.sql`，**只能用于测试库，不能指向生产库**；
- 本地没有安装 `phpbin/php.exe` 时，相关用例会使用系统 `PATH` 中的 `php`；
- 完整 CI 流程可参考 `.github/workflows/e2e.yml`。

### 6. 提交与发布

1. 让 WorkBuddy 检查 `git diff` 和 `git status`，确认没有把密码、`global.php`、临时文件提交进去；
2. 按仓库习惯写提交信息（如 `feat(xxx): ...` / `fix(xxx): ...`）；
3. 推送到自己的分支，在 GitHub 发起 Pull Request，等待 CI（E2E Tests、Debian Package）通过；
4. 部署到测试服务器验证无误后，再合并并升级生产环境。

可以这样让 WorkBuddy 收尾：

```text
请检查当前改动：列出 git status 和 diff 摘要，确认没有敏感信息或临时文件；
然后更新 docs/ 下相关文档和 docs/_sidebar.md（如需要），
再提交为一个 commit（不要 push，等我确认后再推）。
```

### 7. 二次开发常见问题

| 问题 | 排查方式 |
|---|---|
| WorkBuddy 找不到项目文件 | 确认新建任务时选的工作空间是 `hustoj` 仓库目录，而不是它的上级目录 |
| 改了代码页面没变化 | 确认改的是 `trunk/web` 下当前模板的文件；PHP 内置服务器是否开启 opcache；清浏览器缓存 |
| 页面报 500 / 白屏 | 查看 PHP 错误日志；让 WorkBuddy 检查 `php -l`、模板路径、`$OJ_TEMPLATE` 回退 |
| E2E 全部失败 | 检查 PHP 服务、MariaDB 是否运行，`global.php` 是否指向测试库，测试数据是否被污染 |
| 新表在旧站不存在 | 让 WorkBuddy 按项目约定在 `update_db.php` 加迁移，并在页面里做降级提示 |
| 权限校验不通过 | 确认后台页面有 `admin-header.php`，角色名与 `admin/menu.php` 中的分组一致 |
| 误改文件想回退 | 用 `git diff` 查看，或让 WorkBuddy 基于 `git checkout -- <file>` 恢复；重要操作前先备份 |

---

## 四、常用提示词模板

**服务器部署**

```text
请通过 SSH 登录 hustoj-server，先只读检查系统版本、内存磁盘、端口占用和是否已有 Apache/MySQL/PHP；
给出安装 HUSTOJ 的计划和风险，等我确认后再执行官方 install.sh。
```

**查看服务状态**

```text
请通过 SSH 登录 hustoj-server，只读检查 nginx、mariadb、php-fpm、judged/hustoj 的运行状态，
查看最近 50 行错误日志，并用中文总结是否有异常。
```

**需求分析**

```text
阅读 AGENTS.md 和相关代码，针对以下需求先给出实现方案（涉及文件、表结构、权限、安全、测试），不要写代码：
<需求描述>
```

**实现并测试**

```text
按已确认方案实现，遵守 AGENTS.md 约定；同步更新 db.sql/update.sql/update_db.php（如有新表）、
中英文语言包和 docs 文档；补充 E2E 用例并运行相关测试，最后汇报改动清单和测试结果。
```

**代码审查**

```text
请审查当前分支相对 master 的改动：检查 SQL 注入、XSS、越权、CSRF、文件上传、路径穿越、
PHP 8 兼容性和模板回退，列出问题并按严重程度排序，先不要直接改。
```

---

## 五、参考链接

- WorkBuddy 官网：<https://www.workbuddy.cn/>
- WorkBuddy 官方文档：<https://www.workbuddy.cn/docs/workbuddy/Overview>
- HUSTOJ 仓库：<https://github.com/zhblue/hustoj>
- HUSTOJ 安装文档：[安装](/Install)
- HUSTOJ AI 功能：[AI 辅助功能](/AI)
- HUSTOJ 代码协作规范：仓库根目录 `AGENTS.md`
