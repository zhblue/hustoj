# 远端题库与 Remote Judge

HUSTOJ 支持把外部 OJ（如一本通、POJ、HDU、洛谷等）的题库接入本站，并把提交转发到远端评测（Remote Judge）。相关代码：`remote.php`、`include/remote_*.php`、`admin/problem_add_*` 等。

## 1. 启用方式

1. 在 `include/db_info.inc.php` 中开启：

```php
static $OJ_REMOTE_JUDGE = true;
```

2. 编辑 `web/remote.php`，在 `$remote_ojs` 数组中选择要启用的远端模块，例如：

```php
$remote_ojs = array(
    "bas"   // 一本通启蒙；也可加入 "pku"、"hdu"
);
```

并在 `$sites` 中确认对应站点地址（`demo`、`pku`、`hdu`、`bas` 等）。每个远端模块对应 `include/remote_<名称>.php`，只有文件存在且站点可访问（HTTP 200）时页面才会加载其 iframe/接口。

3. 后台菜单中，开启 `$OJ_REMOTE_JUDGE` 后会显示“一本通远程账户管理”外链；`remote.php` 页面可查看远端模块状态/iframe。

## 2. 数据字段

- `problem.remote_oj`、`problem.remote_id`：题目对应的远端 OJ 名称与原始题号，添加/导入远端题目时写入（`problem_import_*` / `problem_add_*` 页面会用到）。
- `solution.remote_oj`、`solution.remote_id`：跨 OJ 提交时记录来源/远端提交 ID。

## 3. 远端判题流程

- 用户提交到远端题目时，Web 端记录 `remote_oj`/`remote_id`，由 `include/remote_<oj>.php` 负责向远端站点提交并查询结果。
- `cron.php`（Web 根目录）在 `$OJ_REMOTE_JUDGE` 开启时会在处理完 AI 队列后 `require_once("include/remote_bas.php")` 触发远端任务轮询。
- 远端结果回写 `solution` 表（`result`、`time`、`memory` 等），并会重新统计 `users.solved`（排除进行中的 NOIP 类比赛题目，SQL 见 `remote_*.php`）。
- 判题结果码中有 `16 Remote Pending`、`17 Remote Judging`（`const.inc.php`），对应远端等待/评测中状态。

## 4. 导入远端题目

后台题目添加页面中 `problem_add_page_hdu/loj/luogu/pku/uoj/uoj` 等页面提供按远端题号抓取/填写题面的辅助（部分直接请求远端接口，内网可能无法访问）。更稳妥的做法是从远端导出后使用 `problem_import_*` 支持的格式导入（见 [批量导入格式](/ImportFormats)）。

## 5. 注意

- 远端站点的页面结构和接口可能变化，`include/remote_<oj>.php` 需要随对方调整。
- 远端评测的时限/内存与本站换算规则以各模块实现为准。
- 对外转发提交时注意版权与题目来源标注（`problem.source`）。
