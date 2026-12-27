# FPS 格式解析

## 简介

`FPS`（Free Problem Set）是一种开放式 `ACM/ICPC/NOIP` 题目存储、转换标准，采用 XML 描述题目，目前 `HUSTOJ`、`OpenJudger`、`QDUOJ` 等系统都支持导入/导出这种格式。项目地址：[freeproblemset](https://github.com/zhblue/freeproblemset)。

## 基本结构

一个 FPS 文件为 UTF-8 编码的 XML，根节点 `<fps>`，每个 `<item>` 表示一道题：

```xml
<?xml version="1.0" encoding="UTF-8"?>
<fps version="1.2" url="https://github.com/zhblue/freeproblemset/">
  <generator name="HUSTOJ" url="https://github.com/zhblue/hustoj/"/>
  <item>
    <title><![CDATA[A+B 输入输出练习I]]></title>
    <time_limit unit="s"><![CDATA[2]]></time_limit>
    <memory_limit unit="mb"><![CDATA[128]]></memory_limit>
    <description><![CDATA[<p>题目描述（支持 HTML）</p>]]></description>
    <input><![CDATA[输入说明]]></input>
    <output><![CDATA[输出说明]]></output>
    <sample_input><![CDATA[1 2]]></sample_input>
    <sample_output><![CDATA[3]]></sample_output>
    <test_input name="1"><![CDATA[1 2
3 4]]></test_input>
    <test_output name="1"><![CDATA[3
7]]></test_output>
    <hint><![CDATA[提示]]></hint>
    <source><![CDATA[分类/来源]]></source>
    <!-- 以下为可选 -->
    <spj language="C++"><![CDATA[特判源码]]></spj>
    <!-- 或 <tpj language="C++">...</tpj>、<spj language="Text">...</spj> -->
    <interactor language="C++"><![CDATA[交互器源码]]></interactor>
    <append language="C++"><![CDATA[代码模板（追加在提交代码后）]]></append>
    <prepend language="C++"><![CDATA[代码前缀]]></prepend>
    <template language="C++"><![CDATA[代码模板]]></template>
    <img><![CDATA[题目图片文件名]]></img>
    <remote_oj><![CDATA[pku]]></remote_oj>
    <remote_id><![CDATA[1000]]></remote_id>
  </item>
</fps>
```

### HUSTOJ 导入时识别的字段

`admin/problem_import_xml.php` 的处理规则（当前源码）：

| 节点/属性 | 说明 |
|---|---|
| `<title>` | 题目标题。若已存在同名题目，会自动追加 `_1`、`_2`… |
| `<time_limit unit="s 或 ms">` | 时间限制，单位默认秒；`ms` 会除以 1000 |
| `<memory_limit unit="mb 或 kb">` | 内存限制，默认 MB；`kb` 会除以 1024 |
| `<description>` `<input>` `<output>` `<sample_input>` `<sample_output>` `<hint>` `<source>` | 题面与来源（允许 HTML / CDATA） |
| `<test_input name="...">` `<test_output name="...">` | 多组测试数据；`name` 相同时配成一组（生成 `<name>.in/.out`）；未写 `name` 时按 `test0`、`test1`… 命名 |
| `<sample_input>` / `<sample_output>` | 同时会生成 `sample.in`、`sample.out`（内容非空且不为“无”时） |
| `<spj language="C 或 C++ 或 Text">` | 特判源码：写为 `spj.c`/`spj.cc`，题目 `spj=1`；`language="Text"` 时 `spj=2`。需自行编译可执行文件 `spj` |
| `<tpj language="C 或 C++ 或 Text">` | testlib 风格特判，写为 `tpj.c`/`tpj.cc`（`spj=1`/`2`），需自行编译 |
| `<interactor>` | 交互器源码，写为 `interactor.cc`，题目 `spj=3` |
| `<append>` `<prepend>` `<template>`（`language` 属性） | 按语言扩展名写出 `append.<ext>`、`prepend.<ext>`、`template.<ext>` 到题目数据目录，用于代码拼装/提交模板 |
| `<img>` | 题目图片，支持 `src` 或用 `<base64>` 内嵌，由导入脚本保存到 `upload/` 并替换路径 |
| `<remote_oj>` `<remote_id>` | 远端题目标识；已存在同 `remote_oj+remote_id` 的题目会更新而不是新建，需在 `db_info.inc.php` 开启 `$OJ_REMOTE_JUDGE` 才会保存 |

> 导入时脚本还会为操作者添加 `p<题号>` 权限（单题管理/查看权限），用于题目编辑场景。
>
> 含 `spj`/`tpj` 的题目导入后不会自动编译特判程序，需要按 [Special Judge](/SpecialJudge) 手工编译并 `chmod +x`，否则判题会提示缺少可执行文件。

## 导入与导出

- **导入**：后台 **问题 → 导入**（`admin/problem_import.php`），选择 FPS（`.xml` 或包含 xml 的 `.zip`）上传到 `problem_import_xml.php`。也可以先压缩为 zip 以突破上传大小限制。
- **导出**：后台 **问题 → 导出**（`admin/problem_export.php` / `problem_export_xml.php`），可按题号范围或列表导出 FPS XML，包含题面、测试数据与 `spj` 源文件等；导出的 XML 可直接再次导入其他 HUSTOJ 实例。
- **在线题库**：可在 [TK 题库](http://tk.hustoj.com/) 免费专区下载 FPS 题目；也可用 EasyFPSViewer 查看/拆分 XML。
- **示例**：仓库 `trunk/install/A+B.xml` 是一个可直接导入的 FPS 示例。

## 其它题目导入格式

除 FPS 外，后台还支持 QDUOJ、SYZOJ、HydroOJ、ICPC/Kattis、DOMjudge、HOJ、TYVJ、Markdown 等 zip/json 格式，详见 [批量导入格式](/ImportFormats)。
