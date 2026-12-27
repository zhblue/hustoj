# 备份与还原

HUSTOJ 提供多套备份/还原脚本与后台网页备份，可按系统与迁移场景选择。

## 1. 命令行备份（脚本安装用户）

### `bak.sh`：日常全量备份（推荐）

```bash
sudo bash /home/judge/src/install/bak.sh
```

执行内容：

1. 从 `/home/judge/etc/judge.conf` 读取数据库连接信息。
2. 检查 `/var/backups` 剩余空间，必要时清理 2 天前的旧备份；清理数据库历史数据并 `REPAIR/OPTIMIZE` 常用表（清理 `problem_id=0` 的测试运行源码、超过 6 个月的 `loginlog` 等）。
3. `mysqldump` 导出数据库到 `/var/backups/db_YYYYMMDD.sql.bz2`。
4. 打包 `/home/judge/data`（排除 `data/0`）、`/home/judge/src/web`、`/home/judge/src/core`、`/home/judge/etc` 及数据库导出文件到 `/var/backups/hustoj_YYYYMMDD.tar.bz2`。
5. 清理策略：成功时删除 1 天前的 `db_*.sql.bz2`、3 天前的 `hustoj_*.tar.bz2`；失败时清理旧备份并报错退出。

自动备份：安装脚本通常已写入类似 crontab 条目，也可以手工设置：

```cron
1 0 * * * /home/judge/src/install/bak.sh
0 * * * * /home/judge/src/install/oomsaver.sh
```

（修改后执行 `sudo crontab -e` 并确认 cron 服务运行。）

### `bak2.sh`：以站点目录名命名的备份

`install/bak2.sh` 同样在 `/var/backups` 生成备份，但文件名使用 OJ 根目录名：

- `/var/backups/${OJ_NAME}_${DATE}.sql.bz2`
- `/var/backups/${OJ_NAME}_${DATE}.tar.bz2`

适合一台机器上运行多套 OJ 的场景。

### 后台网页备份

管理员后台 **系统 → 备份数据库**（`admin/backup.php`）：

- 在 `$OJ_DATA/0/` 下生成 `<DB_NAME>_<时间>.sql`；
- 打包 `data/`、`upload/`（按域名/子目录）与 SQL 文件为 `$OJ_DATA/0/backup_<时间>.zip`；
- 页面提供“查看备份文件”（调用 `phpfm`）下载/管理。

该备份保存在测试数据目录中，**请勿把 `data/0` 暴露到公网**，并定期转存。

## 2. 还原

### 同系统还原：`restore.sh`（`bak.sh` 的归档）

将归档复制到 `/home/judge/backup` 目录（脚本会在当前目录查找归档）：

```bash
sudo cp /var/backups/hustoj_20220711.tar.bz2 /home/judge/backup/
cd /home/judge/backup
sudo bash ../src/install/restore.sh hustoj_20220711.tar.bz2
```

脚本先自动运行一次 `bak.sh` 作为回滚保护，然后：

1. 解压归档到 `hustoj-restore` 临时目录；
2. 把现有 `/home/judge/data` 改名为 `data.del.<时间>`，恢复归档中的 `data`；
3. 替换 `/home/judge/src/web/upload`；
4. 解压并导入数据库 SQL（自动处理 `utf8mb4_0900_ai_ci` 排序规则差异），再执行 `install/update.sql` 补齐结构。

### 跨系统迁移：`backup+.sh` / `restore+.sh`

`backup+.sh` 与 `restore+.sh` 面向 **非 Ubuntu 系统**（如 CentOS；脚本检测到 Ubuntu 会提示改用 `bak.sh`/`restore.sh`）。

```bash
# 源机器
sudo bash /home/judge/src/install/backup+.sh
# 归档生成在 /home/judge/backup/YYYY-MM-DD-HH-MM-SS.tar.gz

# 目标机器（先安装好同版本 HUSTOJ）
sudo cp /path/YYYY-MM-DD-HH-MM-SS.tar.gz /home/judge/backup/
sudo bash /home/judge/src/install/restore+.sh YYYY-MM-DD-HH-MM-SS.tar.gz
# 不带参数时默认取 /home/judge/backup 下按名称排序最大的归档
```

`backup+.sh` 归档内容包括：`jol.sql` 数据库导出、`/home/judge/data`、`judge.conf`、`java0.policy`、`/home/judge/src/web`。`restore+.sh` 会清空并恢复 `/home/judge/data`、`/home/judge/etc`、`/home/judge/src/web`，导入 SQL，并根据目标机实际 CPU 核数修改 `OJ_RUNNING`、同步数据库账号密码到 `judge.conf` 与 `db_info.inc.php`，最后修正属主与权限。

> 注意：`restore+.sh` 中的属主判断基于较老发行版名称，较新系统恢复后请检查 `/home/judge/data`、`check web/upload`、`db_info.inc.php` 的属主（通常应为 `www-data:www-data` 或实际 Web 用户）。

## 3. 系统迁移建议流程

1. 在源机器备份：`sudo bash /home/judge/src/install/bak.sh`（或 `backup+.sh`）。
2. 在目标机器用安装脚本安装同版本或更新版本的 HUSTOJ。
3. 传送归档到目标机器的 `/home/judge/backup/`。
4. 按上文执行对应还原脚本。
5. 检查 `judge.conf`、`db_info.inc.php` 中的路径与账号；重启服务：

```bash
sudo pkill -9 judged
sudo judged
sudo service nginx restart
sudo service php*-fpm restart   # 或实际服务名
```

6. 登录后台执行一次“更新数据库”，提交测试确认判题正常。

## 4. 手工备份与还原（最小集合）

```bash
# 备份数据库
mysqldump --default-character-set=utf8mb4 -uroot -p jol > jol.sql
# 备份关键文件
tar czf hustoj-files.tar.gz /home/judge/data /home/judge/etc /home/judge/src/web/include/db_info.inc.php

# 还原数据库
mysql -uroot -p jol < jol.sql
```

## 5. 注意事项

- 备份前确认 `/var/backups` 或 `/home/judge/backup` 空间充足；归档可能较大，建议定期从服务器下载到异地保存。
- 数据库与文件应尽量在同一备份时间点，避免 `solution` 记录与 `source_code`、测试数据不一致。
- 不要将 `$OJ_DATA/0` 或 `backup_*.zip` 放到可被公网直接下载的位置。
