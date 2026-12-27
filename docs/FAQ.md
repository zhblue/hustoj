# HUSTOJ FAQ

## 安装与访问

### 如何安装？
按 [安装](/Install) 选择对应发行版脚本。推荐 Ubuntu 24.04/22.04，一条命令即可：
```bash
wget http://dl.hustoj.com/install.sh && sudo bash install.sh
```
不要用 Apache，也不要混用宝塔/LNMP 的 PHP/MySQL 环境（除非使用 `install-ubuntu-bt.sh` 等宝塔专用脚本）。

### 无法访问页面 / 打不开 80 端口
检查云服务器安全组与系统防火墙（`ufw status`、`firewall-cmd --list-all`）是否放行 80/443；`systemctl status nginx php*-fpm mariadb`；查看 `/var/log/nginx/error.log` 和 `/var/log/hustoj/`。

### 国内无法访问 GitHub 如何安装？
使用 `http://dl.hustoj.com/` 上的脚本，或使用 Gitee 版 `trunk/install/install-ubuntu22.04.gitee.sh`：
```bash
wget https://gitee.com/zhblue/hustoj/raw/master/trunk/install/install-ubuntu22.04.gitee.sh
sudo bash install-ubuntu22.04.gitee.sh
```

### 如何获得管理员账号？
安装后注册一个用户名为 `admin` 的账号即可自动获得 `administrator` 权限（安装脚本也可能已创建初始 admin 并在结束时打印随机密码与数据库账号）。若已存在普通用户，可在数据库 `privilege` 表为其添加 `administrator`。

### 如何进入后台？
用管理员账号登录，点击顶部 **管理/Admin**；后台左侧菜单包括公告、用户、问题、竞赛&作业、系统等分组。

---

## 配置与判题

### 数据库账号密码在哪？如何登录 MySQL？
配置保存在：
- `/home/judge/etc/judge.conf`
- `/home/judge/src/web/include/db_info.inc.php`

快速进入 MySQL 客户端：
```bash
sudo bash /home/judge/src/install/mysql.sh
```

### 如何重启判题机/判题服务？
```bash
sudo pkill -9 judged
sudo judged
# 或使用服务脚本
sudo service hustoj restart
```
`judged` 需要 root 身份启动以完成降权和沙箱。

### 提交后一直 Pending？
- 确认 `judged` 在运行：`ps aux | grep judged`；
- 检查 `judge.conf` 的数据库地址/账号密码是否正确（`sudo /usr/bin/judge_client <sid> <runid> /home/judge debug` 可调试单次判题）；
- 使用 Redis/HTTP 判题/UDP 时检查相关服务与端口；
- 查看 `/home/judge/run*/log/` 与 `/var/log/hustoj/`。

### 升级后不能提交或判题？
多为数据库结构不一致：
1. 登录后台执行 **系统 → 更新数据库**；
2. 或命令行执行 `mysql ... jol < /home/judge/src/install/update.sql`；
3. 老版本遗留的 `'0000-00-00'` 等非法日期会导致 MySQL 报错，需先清理；
4. 重新编译 `core`（`cd /home/judge/src/core && sudo bash make.sh`）并重启 `judged`。

### 如何升级 / 修复被改坏的代码？
```bash
sudo bash /home/judge/src/install/fixing.sh
```
从 `dl.hustoj.com` 下载最新包并合并 `db_info.inc.php`，旧代码会保留在 `/home/judge/src/old.<时间>`。详见 [升级](/Update)。

### 如何修改配置（db_info.inc.php）？
可直接编辑 `/home/judge/src/web/include/db_info.inc.php`（改前备份），或由管理员在后台 **系统 → 设置** 修改白名单项。注意分号/引号，语法错误会导致全站空白。完整配置见 [Web 配置项参考](/ConfigWeb)。

### 如何修改默认字体大小 / 界面样式？
模板与 CSS 位于 `/home/judge/src/web/template/<模板名>/`，默认模板为 `syzoj`。可在 `$OJ_TEMPLATE` 切换模板（见 [界面模板与主题](/Templates)），或修改模板目录中的 CSS/页面文件。

### 如何启用验证码？
`$OJ_VCODE=true`。注意启用后 HTTP 判题账号登录会受影响。

### 如何关闭注册 / 限制注册？
```php
static $OJ_REGISTER=false;          // 关闭自主注册
static $OJ_REG_NEED_CONFIRM=true;   // 新注册需审核
static $OJ_REG_SPEED=60;            // 每 IP 每小时最多注册数，0 不限
```
关闭注册后可用后台“比赛队帐号生成器”（`admin/team_generate.php` / `team_generate2.php`）批量生成账号，或用 CSV 批量导入（见 [批量导入格式](/ImportFormats)）。

### 如何导入用户？
后台 **用户 → 导入** 上传 CSV（模板 `admin/users.csv`，列：学号、姓名、密码、学校、邮箱、班级、有效期），支持 UTF-8/GBK，也支持 zip 批量。详见 [批量导入格式](/ImportFormats)。

### 用户密码如何存储/重置？
密码使用 `pwGen()`：`base64(sha1(md5(password).salt).salt)`。管理员后台 **用户 → 修改密码**（`admin/changepass.php`）可重置。登录尝试记录在 `loginlog`（`password` 字段记录尝试值以便审计）。

### 如何设置题目分值/给测试数据打分？
- 测试点分数：文件名可包含 `[分数]`，如 `testA[30].in` / `testA[30].out` 得 30 分，未写默认 10 分，汇总写入 `pass_rate`。
- 题目积分：`problem.coin`（后台编辑题目时可设），用户首次 AC 时 `firstAC` 触发器加 `users.coin_earned`。见 [积分系统](/Coin)。

### 比赛后题目看不见了 / 如何让比赛题目在练习中可见？
- 比赛进行期间，比赛题目不会出现在练习列表，防止泄题。
- 私有比赛（`private=1` 或 `3`）的题目默认不会出现在练习列表（即使比赛结束）；若希望赛后公开可做，把比赛 `private` 改为 `0`（后台编辑比赛）或配合 `$OJ_FREE_PRACTICE=true`（自由练习，不受比赛/作业用题限制）。
- 若比赛勾选了 `contest_type` 的 bit6（64，禁止补题），则结束后也不允许补题。

### 关于 NOIP/OI 赛制
- `judge.conf`：`OJ_OI_MODE=1`（逐点判完，不因单点 WA 停止）；
- `db_info.inc.php`：`$OJ_MARK="mark"`（非 AC 显示得分而非错误比率）、`$OJ_OI_1_SOLUTION_ONLY=true`（仅保留最后一次提交）；
- 比赛标题包含 `noip`（`$OJ_NOIP_KEYWORD` 可改）或勾选 `contest_type` 的 NOIP 相关位时，赛中不显示结果，详情见 [考试与现场赛模式](/ExamMode)。

### 如何封榜？
设置 `$OJ_RANK_LOCK_PERCENT`（如 0.2 表示最后 20% 时间封榜）与 `$OJ_RANK_LOCK_DELAY`（赛后封榜持续秒数）。

### 如何启用查重？
1. `judge.conf`：`OJ_SIM_ENABLE=1` 并重启 `judged`；
2. `db_info.inc.php`：`$OJ_SIM=true`。
只在不同账号之间比对，自己抄自己不计；拥有 `source_browser` 权限者可看具体相似度与代码对比。

### 为什么题目默认不可见？
新题默认 `problem.defunct='Y'`（后台列表显示红色 `Y`，旧称 Reserved），确认数据无误后在题目列表点击该标记切换为 `N`（Available）即可；比赛题目会自动按比赛可见性开放。

### 如何上传多组测试数据？
题目添加后可在后台题目列表/编辑页上传，或直接通过 sftp 传到 `/home/judge/data/<题号>/`；命名规则为同主文件名成对的 `*.in`、`*.out`（大样例可放 `sample.zip`）。注意目录权限（见下）。

### 添加题目时警告 / 数据目录无法写入
需要让 Web 用户可写数据目录，例如 Ubuntu 下：
```bash
sudo chgrp www-data -R /home/judge/data
sudo chmod g+rw -R /home/judge/data
```
或按当前系统 Web 用户（`www-data`/`nginx`/`www`）调整属主。

### 后台导入题目失败
1. 用浏览器或 `xmllint` 检查 XML 语法，按提示行号修正；
2. 超过上传限制时拆分成多个文件，或压缩为 zip 上传（ZIP 内放 `.xml`）；
3. 修改 php.ini 中的 `upload_max_filesize`、`post_max_size`、`memory_limit`、`max_execution_time` 并重启 php-fpm；nginx 同时检查 `client_max_body_size`；
4. 确认 `$OJ_DATA` 与 `web/upload` 可写（导入页面会检测并提示）。

### 如何配置 HTTP 判题？
1. 注册判题账号（如 `judger1`），管理员在后台给它添加 `http_judge` 权限；
2. 判题机 `judge.conf` 配置：
   ```conf
   OJ_HTTP_JUDGE=1
   OJ_HTTP_BASEURL=http://OJ地址/
   OJ_HTTP_APIPATH=/admin/problem_judge.php
   OJ_HTTP_LOGINPATH=/login.php
   OJ_HTTP_USERNAME=judger1
   OJ_HTTP_PASSWORD=密码
   OJ_HTTP_DOWNLOAD=1
   ```
3. 关闭验证码 `$OJ_VCODE=false`（或确保账号可登录）；
4. 重启判题机。详见 [建立分布式判题系统](/MultiJudge)。

### 如何启用 Redis 队列？
`db_info.inc.php` 设 `$OJ_REDIS=true` 及 `$OJ_REDISSERVER/PORT/QNAME`；若 Redis 同时作为 PHP Session 存储，请运行 `install/secure-redis.sh` 设置密码并只监听本机。详见 [判题队列与调度](/JudgeQueue)。

### 如何启用 AI 辅助？
选择 `aiapi/` 下的适配器并填写 API Key，设置 `$OJ_AI_API_URL`，配置定时任务执行 `php /home/judge/src/web/cron.php`。详见 [AI 辅助功能](/AI)。

### 如何配置邮件（SMTP）？
修改 `db_info.inc.php` 中的 `$SMTP_SERVER`、`$SMTP_PORT`、`$SMTP_USER`、`$SMTP_PASS`（邮箱授权码，不是登录密码），并设置 `$OJ_ADMIN` 管理员邮箱。可用于激活账号、找回密码、权限变更告警。

### 如何显示 MathJax 公式？
`$OJ_MATHJAX=true`。用户需要能访问 MathJax CDN，内网环境可自建镜像并修改模板中的脚本地址。

### 如何只允许管理员注册 / 账户到期？
注册开关见上；账户有效期字段 `expiry_date` 可在后台用户列表或批量导入 CSV 中设置，过期无法登录。

### 如何防止一个账号多人共用 / 固定 IP？
`$OJ_LIMIT_TO_1_IP=true`（默认开启）限制同一账号同一时刻只能在一个 IP 登录；考试模式 `$OJ_EXAM_CONTEST_ID` 下开赛后锁定首次/最后登录 IP，换机需管理员在后台“指定登录IP”修改。

### 判题机 CPU 太快，暴力也能过，如何让时间限制更严格？
调大 `judge.conf` 的 `OJ_CPU_COMPENSATION`（默认 1.0）。最高可设 100（1ms 数据计为 100ms）。安装脚本会根据 CPU bogomips 初始化该值。

### 如何忽略行尾空白 / 严格比较空格？
`judge.conf` 的 `OJ_IGNORE_ESOL=1` 忽略行尾空白（默认）；设为 `0` 则更严格，行尾空格差异会判 Presentation Error。

### 调整对比信息显示？
`judge.conf`：`OJ_FULL_DIFF`（0-3）控制 WA 对比输出级别；`$OJ_SHOW_DIFF=true` 控制页面是否显示 WA 对比；`$OJ_RAW_TEXT_DIFF=1` 显示选择填空正确答案。

### 随机 CE / 编译不稳定
- 检查 `OJ_RUNNING` 与 `run0..runN` 目录数量是否一致，目录属主 `judge`、权限 700；
- 确认磁盘空间充足、`/home/judge` 权限正确；
- 检查 `OJ_COMPILE_CHROOT` 是否与系统/Docker 环境兼容（部分环境需设为 0）；
- 必要时查看 `runX/log/` 下的编译日志。

### Runtime Error: `A Not allowed system call: ... CALLID:20`
说明程序用到了系统调用白名单外的调用。编辑 `core/judge_client/okcalls64.h` 或 `okcalls32.h`（按 `uname -m`），在对应语言数组（如 `LANG_CV`）中加入该 CALLID（0 需加在首位），然后重新编译：
```bash
cd /home/judge/src/core && sudo bash make.sh
```
重启 `judged` 后重判。可参考 [知乎说明](https://zhuanlan.zhihu.com/p/24498599)。

### Java 总是 CE/RE？
确认使用受支持的 OpenJDK/Sun JDK，并检查 `judge.conf` 的 `OJ_JAVA_TIME_BONUS`、`OJ_JAVA_MEMORY_BONUS`、`OJ_JAVA_XMS`、`OJ_JAVA_XMX`；安装脚本默认安装的 JDK 版本请与判题镜像保持一致。

### 如何使用 Docker / Podman 判题？
运行 `sudo bash /home/judge/src/install/docker.sh` 或 `podman.sh`，脚本会构建镜像并设置 `OJ_USE_DOCKER=1`、`OJ_PYTHON_FREE=1`、`OJ_DOCKER_PATH`。详见 [容器与 Kubernetes 部署](/Docker)。

### 如何查看某个文件在哪？
```bash
sudo find /home/judge -name "文件名"
```

### 如何启用 NOI Linux 2.0 模拟器？
`template/menu.php` 在 `$OJ_FRIENDLY_LEVEL >= 0` 时自动显示入口 `noilinux.html`；自测接口 `service.php` 默认禁用（返回 404），需手工启用并配置 `service_port` 权限，详见 [NOI Linux 模拟器](/NoiLinux)。

### 如何启用 SSL/HTTPS？
```bash
sudo bash /home/judge/src/install/install-ssl.sh your.domain.com
```
详见 [安全加固](/Security)。

### 忘记管理员密码 / 管理员不能看别人代码？
- 忘记密码可用 `mysql.sh` 进入数据库，或让管理员用后台“修改密码”重置；
- 管理员查看任意源码/查重需要 `source_browser` 权限，在后台 **用户 → 权限 → 添加** 授予（`admin` 默认可能已有）。

### 页面总是需要刷新才显示（旧浏览器）
现代浏览器已少见。若使用老旧 IE，可尝试改用现代浏览器或 `bs3` 模板。

### 使用 HUSTOJ 要花多少钱？
HUSTOJ 是 GPL 开源项目，可免费使用；第三方 AI 接口、云服务器、短信等外部服务可能产生费用。

### 如何下载题库？
- [FreeProblemSet 样例](https://github.com/zhblue/freeproblemset/)
- [TK 题库](http://tk.hustoj.com/) 免费专区
- 导入格式见 [FPS 格式解析](/FPS) 与 [批量导入格式](/ImportFormats)。

### 从哪里获取更多帮助？
- GitHub Issues：<https://github.com/zhblue/hustoj/issues>
- 官方 QQ 群：23361372（群共享有题库与工具）
- 项目 Wiki：<https://github.com/zhblue/hustoj/tree/master/wiki>
- 需求与规格详表：[HUSTOJ 需求与设计规格](/HUSTOJ-需求与设计规格)
