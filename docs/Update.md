# 升级

升级前**务必先备份**（见 [备份与还原](/Backup)），并确认当前代码与数据库正常。

## 1. 使用 `fixing.sh` 升级/修复（推荐）

脚本位置：`/home/judge/src/install/fixing.sh`（或从 `http://dl.hustoj.com/fixing.sh` 下载）。适用于脚本安装的系统，也可用于修复被改坏的代码。

```bash
sudo bash /home/judge/src/install/fixing.sh
```

脚本执行内容：

1. 下载最新 `http://dl.hustoj.com/hustoj.tar.gz` 解压到 `/home/judge/new`。
2. 若已有 `src/web/include/db_info.inc.php`，用 `merge.sh` 合并旧配置到新版本（不存在时按 `/etc/mysql/debian.cnf` 生成数据库账号配置）。
3. 保留旧站点的 `web/upload`、`web/image` 内容。
4. 把旧 `src` 整体改名为 `old.<日期>`（需要回退时可从这里取回）。
5. 更新 `judge.conf` 的 `OJ_INTERNAL_CLIENT=0`。
6. 停止 `judged`、重新编译 `core`、启动 `judged`。
7. 进入 `src/install` 执行 `source update.sql` 更新数据库结构。
8. 修正 `/home/judge` 目录属主与权限（`data` 751，`judge.conf` 700 等）。

升级完成后，建议登录后台执行一次 **系统 → 更新数据库**（`admin/update_db.php`），确认数据库结构与页面功能正常。

## 2. 使用 `update-hustoj` 从 Git 更新

`install/update-hustoj` 从 Gitee 仓库拉取最新代码进行升级：

```bash
sudo bash /home/judge/src/install/update-hustoj
```

主要步骤：`git clone https://gitee.com/zhblue/hustoj.git` → 备份并合并 `db_info.inc.php` → 复制 `trunk` 到 `src` → 停止 `judged`、`core/make.sh` 重新编译 → 导入 `update.sql` → 设置 `OJ_INTERNAL_CLIENT=0` → 启动 `judged` → 修正日志与上传目录权限。若合并脚本或网络环境不理想，优先使用 `fixing.sh`。

## 3. 快速加固/修复脚本

`install/quickfix.sh` 用于快速修补安全与判题程序（会执行 apt 更新、安装 redis-server 与 php-redis、修正 PHP session 配置、运行 `secure-redis.sh`，并从 `dl.hustoj.com` 下载更新 `judged` 和 `judge_client`）：

```bash
sudo bash /home/judge/src/install/quickfix.sh
```

## 4. 手工升级数据库

如果升级后页面报字段/表缺失，可手工执行 `update.sql`（内容可重复执行）：

```bash
sudo su
cd /home/judge/src/install
./mysql.sh
source update.sql
```

`mysql.sh` 会读取数据库配置并进入 MySQL 客户端。也可以直接：

```bash
mysql -u<用户> -p<密码> jol < /home/judge/src/install/update.sql
```

或登录后台执行 **系统 → 更新数据库**（`admin/update_db.php`），它会按版本号逐步补齐新增字段、表、触发器与存储过程。

> 从很老版本升级时，若出现 `'0000-00-00'` 等非法日期导致 SQL 报错，请先清理历史脏数据再执行更新。

## 5. 修复被改坏的代码或配置

- Web 代码改坏：运行 `sudo bash /home/judge/src/install/fixing.sh`，旧代码会保留在 `/home/judge/src/old.<时间>`。
- `db_info.inc.php` 语法错误导致全站空白：备份后删除该文件，再执行 `fixing.sh`（脚本会用默认配置重建并写入数据库账号），或从备份恢复。
- 安装脚本也提供 `setup.sh`（命令行配置工具）、`merge.sh`、`restore.sh` 等辅助脚本。

## 6. 宝塔或自定义 Web 用户环境的权限修正

宝塔安装的 nginx/php 用户可能不是 `www-data`，升级后需修正属主：

```bash
sudo su
cd /home
chown -R www:judge judge
chmod 751 -R judge
chmod 700 /home/judge/etc/judge.conf
chmod 750 /home/judge/src/web/include/db_info.inc.php
chown -R www:www /home/judge/src/web/upload
chmod 770 /home/judge/src/web/upload
```

（将 `www` 替换为实际运行 nginx/php-fpm 的用户，如 `www-data`、`nginx`、`apache` 等。）

## 7. 升级后检查清单

- `ps aux | grep judged` 确认判题进程在运行；提交一道题确认能正常判题。
- 后台执行“更新数据库”。
- 检查 `include/db_info.inc.php` 中的自定义配置是否在合并中保留（尤其是模板、语言、AI、Redis、UDP 等）。
- 如启用了容器判题（`OJ_USE_DOCKER=1`），升级后可能需要重新执行 `install/docker.sh` 或 `install/podman.sh` 重建判题镜像。
- 检查自定义的模板修改是否仍然兼容新版本页面。
