# 界面模板与主题

HUSTOJ 的界面由 `web/template/<模板名>/` 下的视图文件组成。默认模板为 `syzoj`（`$OJ_TEMPLATE="syzoj"`）。

## 1. 内置模板

当前 `web/template/` 目录共 15 套皮肤：

| 模板 | 风格/说明 |
|---|---|
| `syzoj` | 默认模板，功能最完整，配合 `discuss3` 讨论区使用 |
| `bs3` | Bootstrap 3 风格，后台 `menu.php` 固定使用 `bs3` 渲染 |
| `bshark` | Bootstrap 风格变体 |
| `mdui` | MDUI Material 风格 |
| `sidebar` | 侧边栏风格 |
| `sweet` | SweetAlert/圆角风格 |
| `bilibili` | B 站配色风格 |
| `luogu` | 洛谷风格 |
| `backrooms` | Backrooms 主题 |
| `halloween` | 万圣节主题 |
| `hellokity` | Hello Kitty 主题 |
| `matrix` | 黑客帝国风格 |
| `minecraft` | 我的世界像素风格 |
| `stickman` | 火柴人主题 |
| `xmas` | 圣诞主题 |

后台 `admin/settings.php` 的模板下拉框列出常用 6 项：`syzoj`、`bs3`、`sidebar`、`mdui`、`sweet`、`bshark`；如需使用其它模板，可直接修改 `include/db_info.inc.php` 中的 `$OJ_TEMPLATE`。

## 2. 模板选择与切换

- **全局默认**：`$OJ_TEMPLATE="syzoj"`。
- **允许用户自选**：`$OJ_CUSTOM_TEMPLATE=true` 时，顶部菜单会遍历 `template/` 下的所有子目录并以 `?tp=<模板名>` 切换（Cookie 保存 1 天）。正式比赛不建议开启。
- **移动/旧浏览器**：部分页面会按 User-Agent 强制使用 `bs3` 模板（如 w3m/MSIE），以便无 JS 环境也能基本访问。
- **配色**：`$OJ_CSS` 指定模板内的 CSS 文件（默认 `white.css`；`bs3` 等目录内提供 `bing.css`、`black.css`、`blue.css`、`green.css`、`hznu.css`、`kawai.css` 等）。

## 3. 模板目录结构

每套模板通常包含一组与前台页面同名的 PHP 视图文件，例如：

```
template/syzoj/
  index.php, problemset.php, problem.php, submitpage.php, status.php,
  contest.php, contestrank.php, contestrank2/3/4/5.php, contestrank-oi.php,
  ranklist.php, userinfo.php, registerpage.php, loginpage.php, modifypage.php,
  discuss.php, mail.php, printer_*.php, balloon_*.php, sharecodelist.php(部分模板),
  header.php, footer.php, menu.php, error.php, ...
```

- `template/menu.php` 是所有模板共用的顶部菜单扩展文件（不在具体模板目录内），在 `$OJ_FRIENDLY_LEVEL >= 0` 时自动输出：
  - `hello/` 目录存在时显示 “Hello 算法”；
  - “C++调试播放器” 外链；
  - `blocks/` 目录存在时显示 “积木C++”；
  - “NOI Linux 2.0模拟器”（`noilinux.html`，见 [NOI Linux 模拟器](/NoiLinux)）；
  - `$OJ_CUSTOM_TEMPLATE=true` 时列出所有模板供切换；
  - `hello`、`blocks` 等静态资源需自行放入 `web/` 对应目录。

## 4. 静态资源与 CDN

- `web/ace/`、`web/bootstrap/`、`web/highlight/`、`web/kindeditor/`、`web/mergely/`、`web/image/`、`web/upload/`、`web/jslinux/` 等为公共资源目录。
- `$OJ_CDN_URL` 可指定 CDN 前缀替换部分静态资源地址，减轻主站带宽压力。
- `$OJ_BG` 控制背景图（可用表达式按小时切换壁纸；注意后台设置页不支持改写表达式型配置）。
- `$OJ_BEIAN` 备案号会显示在页脚（视模板支持）。

## 5. 新增/修改模板

1. 复制一套现有模板目录（推荐从 `syzoj` 或 `bs3` 开始）。
2. 按同名页面修改对应视图；确保所有输出使用 `htmlspecialchars()` 等转义（当前源码已对大量标题、昵称、公告、分享代码等输出做转义）。
3. 在 `include/db_info.inc.php` 将 `$OJ_TEMPLATE` 指向新目录名，或开启 `$OJ_CUSTOM_TEMPLATE` 后通过 `?tp=<目录名>` 预览。
4. 模板内引用的静态文件请放在该模板目录或公共资源目录下，避免依赖外部不可控 URL。
