# 安全加固

本文总结 HUSTOJ 部署与运维中的安全配置建议，均对应当前源码/脚本中已有的能力。

## 1. 及时应用修复

- 保留 `fixing.sh` / `quickfix.sh` 升级通道；`quickfix.sh` 会安装 `redis-server` 与 `php-redis`、修正 PHP session 安全项、执行 `secure-redis.sh`，并下载更新 `judged`/`judge_client`。
- 升级后记得在后台执行“更新数据库”（`admin/update_db.php`）并核对数据库结构。

## 2. 配置文件与权限

- `web/include/db_info.inc.php` 含有数据库密码，必须限制访问：
  ```bash
  chmod 750 /home/judge/src/web/include/db_info.inc.php
  ```
  该目录（`include/`）没有 `.htaccess` 保护；后台 `settings.php` 自动备份时也刻意使用 `.bak.php` 后缀，避免备份被当静态文本下载泄露密码。
- `judge.conf` 权限 600/700，属主 root。
- `/home/judge/data` 对 Web 用户可写（题目导入/编辑需要），但不要允许执行：
  ```bash
  chown -R www-data:judge /home/judge/data
  chmod 751 -R /home/judge/data
  ```
  nginx 配置中应禁止 `/upload` 下执行 PHP（安装脚本已加入）：
  ```nginx
  location ~* ^/upload/.*\.php$ { deny all; return 403; }
  ```
- 宝塔等环境注意属主：`chown -R www:$web_user /home/judge/src/web/upload`，`chmod 770`。

## 3. Redis / Session 加固

漏洞 GHSA-95r5-9f5x-r3vq：默认 Redis 无密码且本机任意用户可连，`judge` 用户可读写 PHPRedis 会话键提权。执行：

```bash
sudo bash /home/judge/src/install/secure-redis.sh
```

脚本会：

1. 为 Redis 设置/复用 `requirepass`；
2. 将 `bind` 限制为 `127.0.0.1`；
3. 把所有 `php.ini` 的 `session.save_handler` 改为 `redis`，并在 `session.save_path` 中带上 `auth=`；
4. 将 php.ini 权限收紧为 `root:www-data 0640`；
5. 尝试重启 redis-server 与 php-fpm。

`quickfix.sh` 还会把 php.ini 中 `session.use_strict_mode` 设为 `1`、关闭 `session.upload_progress.enabled`（对应 CVE-2026-109618/109619）。

## 4. HTTPS 与证书

```bash
sudo bash /home/judge/src/install/install-ssl.sh your.domain.com
```

- 依赖域名已解析到本机、80 端口可从公网访问（ACME webroot 验证）。
- 自动安装 `acme.sh`、签发 Let's Encrypt ECC 证书、部署到 `/etc/nginx/ssl/hustoj/`，生成 `/etc/nginx/conf.d/hustoj-ssl.conf`（含 `/upload` 禁 PHP 规则），并注册自动续期。
- 脚本会先做 nginx 配置校验，失败自动回滚。

## 5. 登录与注册防护

- `$OJ_VCODE=true`：开启登录/注册验证码（HTTP 判题账号登录会受影响，见 [MultiJudge](/MultiJudge)）。
- `$OJ_LOGIN_FAIL_LIMIT=5`：5 分钟内失败次数限制（IP 阈值为其 4 倍）。
- `$OJ_LIMIT_TO_1_IP=true`：限制同一账号同时只能一个 IP 登录。
- `$OJ_REGISTER=false`：关闭自主注册；`$OJ_REG_NEED_CONFIRM=true` / `$OJ_EMAIL_CONFIRM=true` 加强审核。
- `$OJ_REG_SPEED`：限制同一 IP 每小时注册数。
- `$OJ_SUBMIT_COOLDOWN_TIME`：提交间隔限制；`$OJ_POISON_BOT_COUNT`：机器人投毒。
- 找回密码/邮件功能可配置 SMTP；管理员应填写真实 `$OJ_ADMIN` 邮箱以接收权限变更告警。

## 6. CSRF 与后台操作

- 后台表单使用 `set_post_key.php`/`check_post_key.php` 校验一次性提交令牌（如 `privilege_add.php`、`problem_import_*.php`、`settings.php`）。
- 后台 `settings.php` 仅允许 `administrator` 且 `$domain == $DOMAIN` 访问，并使用词法分析器安全改写 `db_info.inc.php`，防止旧版正则替换导致的代码注入（GHSA-rr43-5rcf-v7f7）；配置中若有可疑残留语句会拒绝改写。
- `aidba.php` 的 AI 生成 SQL 仅管理员/教师权限可用，查询结果不得暴露密码列。

## 7. 判题安全

- 保持 `judge` 用户低权限（uid 1536，无登录 shell）；`runX` 目录属主 judge、权限 700。
- `judge_client` 使用 ptrace 白名单限制系统调用；出现 “Not allowed system call” 时按提示补充 `okcalls` 白名单，不要直接关闭沙箱。
- 建议使用容器化判题（`OJ_USE_DOCKER=1` 或 `podman.sh`），容器参数包含 `--security-opt=no-new-privileges:true --pids-limit 100 --cap-add SYS_PTRACE`。
- 源码/题目接口：HTTP 判题仅授权给专用 `http_judge` 账号；`service.php` 默认禁用，使用 `service_port` 权限控制并避免对公网开放。
- 相似度 `sim` 仅在 `judge.conf` 开启 `OJ_SIM_ENABLE=1` 后运行；自己抄自己不计（`simfilter` 触发器）。

## 8. 其它

- `$OJ_PUBLIC_STATUS=false` 可隐藏他人提交记录。
- 正式比赛设置 `$OJ_FRIENDLY_LEVEL=-1`、关闭 `$OJ_CUSTOM_TEMPLATE`、检查 `$OJ_AI_*` 与 `$OJ_SHARE_CODE`。
- `install/selinux.sh`、`my-ifconfig.te`、`my-phpfpm.te` 可用于 SELinux 环境（如 CentOS）策略配置。
- 定期备份（[备份与还原](/Backup)）并关注 [FAQ](/FAQ) 的故障排查说明。
