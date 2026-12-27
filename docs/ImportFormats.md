# 批量导入格式

本文汇总后台各导入功能的文件格式与数据约定：用户 CSV、题目导入（多 OJ 格式）、离线比赛 zip、测试数据命名与配分。

## 1. 用户批量导入（User Import）

入口：后台 **用户 → 导入**（`admin/user_import.php`）；需要 `user_adder` 或 `administrator` 权限。支持单个 CSV 文件，或上传 zip（逐个导入压缩包内的文件）。

CSV 表头模板见 `admin/users.csv`：

```csv
学号,姓名,密码,学校,邮箱,班级,有效期
guest2022,name2023,pass2024,school2025,email2026@qq.com,24软工1,2008-11-23
```

- 列含义：学号（用户名）、姓名、密码（明文，导入后按 `pwGen()` 加密）、学校、邮箱、班级（`group_name`）、有效期（`expiry_date`）。
- 编码：支持 UTF-8；若首行第 1 列经 `iconv("gbk","utf-8")` 识别为“学号”也支持 GBK。可先下载后台提供的 `users.csv` 模板再修改。
- 表头若不是“学号”开头则按无表头处理；第 7 列（有效期）若等于 `$MSG_EXPIRY_DATE` 标记会被识别为特殊说明。
- 有效期可填日期（`Y-m-d`）或数字天数（自动从当前日期加 `N` 天）；缺省使用 `$OJ_EXPIRY_DAYS`（默认 365 天）。
- 已存在的用户会被更新（`ON DUPLICATE KEY UPDATE` 覆盖邮箱、密码、昵称、学校、班级、有效期等）。
- 用户名会经过合法性校验（`is_valid_user_name()`），跳过特权账号。

## 2. 题目导入

入口：后台 **问题 → 导入**（`admin/problem_import.php`）。需要 `administrator` / `contest_creator` / `problem_importer` 权限（各导入脚本权限略有差异）。页面要求 `$OJ_DATA` 与 `web/upload` 可写。

当前页面提供的导入格式：

| 格式 | 上传 | 处理脚本 | 说明 |
|---|---|---|---|
| FPS（XML 或含 XML 的 zip） | `.xml`/`.zip` | `problem_import_xml.php` | 标准交换格式，详见 [FPS 格式解析](/FPS)；可填编辑者 `user_id` |
| QDUOJ | json/zip | `problem_import_qduoj.php` | QDUOJ 导出的 `problem_xxx.json` + 数据 |
| SYZOJ | zip | `problem_import_syzoj.php` | SYZOJ 导出的题目包 |
| HydroOJ | zip | `problem_import_hydro.php` | 含 `problem.yaml`/`problem.md`/`config.yaml`/`testdata/`，客观题会生成 `spj=2` 数据，交互题可生成 `spj=3` |
| ICPC 题目包 / Kattis | zip | `problem_import_kattis.php` | 支持带 `submission`/交互的通信题（multi-pass，`spj=4`） |
| DOMjudge | zip | `problem_import_domjudge.php` | 支持 multi-pass 通信题，数据可在 `data/secret/secret.zip` 中 |
| HOJ | zip | `problem_import_hoj.php` | HOJ 导出包 |
| TYVJ | zip | `problem_import_tyvj.php` | TYVJ 导出包 |
| Markdown | zip | `problem_import_md.php` | 以 Markdown 描述并附带数据的题包 |

另有 `problem_import_unkownoj.php` 以及旧版针对特定 OJ 的添加页面（`problem_add_page_hdu/loj/luogu/pku/uoj/waterloo/zju.php`，部分需要网络抓取），可自行参考使用。

上传大小受 PHP `upload_max_filesize`、`post_max_size` 限制，页面会显示当前上限；修改 php.ini 后需重启 php-fpm。超过限制时可拆分或压缩后上传。

## 3. 离线比赛导入（Offline Import）

入口：后台 **竞赛&作业 → 导入**（`admin/offline_import.php`），需要 `administrator` 或 `problem_editor` 权限。上传 `zip` 文件，目录结构（来自该页面提示）：

```
<压缩包名>.zip
├── data
│   ├── problem1
│   │   ├── 1.in
│   │   ├── 1.out
│   │   ├── 2.in
│   │   ├── 2.out
│   │   └── ...（也支持 .ans，会转成 .out）
│   └── problem2
│       └── ...
└── source
    ├── student1
    │   ├── problem1
    │   │   └── problem1.cpp
    │   └── problem2
    │       └── problem2.cpp
    └── student2
        └── ...
```

- `data/<题目名>/` 下每个题目目录用目录名创建题目（默认 1 秒、128MB），并导入 `.in`/`.out`（`.ans` 自动改为 `.out`），随后把题目设为 `defunct='N'` 可用。
- `source/` 下按学生目录收集 `.cpp` 源码，按学生/题目匹配已建题目，创建一场公开比赛（标题取上传 zip 的文件名，默认时长 1 小时），把源码作为提交写入（语言固定为 C++/1，`result=14` 人工确认），并触发判题通知。
- 若 `$OJ_OFFLINE_ZIP_CCF_DIRNAME=true`（默认），会检查 CCF 目录规则：当目录结构不符合要求时，会在提交源码末尾追加 `The dirname of this file is NOT qualified. Will be rated as 0 point!` 并按 0 分处理。
- 源码编码会自动识别 UTF-8/GBK/GB2312/BIG5/CP936，非 UTF-8 自动转为 UTF-8。

## 4. 测试数据约定

- 测试数据位于 `$OJ_DATA/<problem_id>/`，按主文件名成对存放：`xxx.in` / `xxx.out`。
- **配分**：文件名中可用英文中括号写建议分数，如 `testA[30].in` / `testA[30].out` 记为 30 分；未写默认 10 分。累计得分写入 `solution.pass_rate`。
- **大样例**：可在题号目录放置 `sample.zip`，题目页会出现“大样例”下载按钮（`download.php?id=<pid>`）。
- **代码模板**：可放 `append.c`、`append.cc`、`append.py` 等（按语言扩展名），开启 `$OJ_APPENDCODE` 时提交会把模板追加到用户代码后；也支持 `prepend`/`template` 等前缀文件（见源码与 [SpecialJudge](/SpecialJudge)）。
- **Special Judge**：`spj`/`spj.cc`/`spj.c`（传统）、`tpj`（testlib）、`upj`（百分制部分分）、`spj=2` 的 `data.in`/`data.out`、`spj=3` 交互、`spj=4` 通信题等，详见 [Special Judge](/SpecialJudge)。

## 5. 导出

- **题目导出**：后台 **问题 → 导出**（`problem_export.php` / `problem_export_xml.php`），按起始-结束题号或题号列表导出 FPS XML（含测试数据、spj 等）。
- **榜单导出**：`admin/ranklist_export.php` 导出排名数据。
- **源码导出**：`export_ac_code.php`、`export_contest_code.php` 可用于导出通过/比赛代码（具体格式以脚本为准）。
- **数据库/整站备份**：见 [备份与还原](/Backup)。
