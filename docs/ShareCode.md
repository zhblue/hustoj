# 代码分享

代码分享功能允许用户把自己编写的代码片段保存到 OJ（`share_code` 表），供自己随时查看、编辑或删除。它不同于 `$OJ_AUTO_SHARE`（后者用于在状态页查看他人已通过题目的代码）。

## 1. 开关与限制

- 配置项：`$OJ_SHARE_CODE`（默认 `false`，设为 `true` 开启）。
- 以下情况功能整体不可用（页面显示错误并退出）：
  - 设置了 `$OJ_EXAM_CONTEST_ID > 0`（考试模式）；
  - 设置了 `$OJ_ON_SITE_CONTEST_ID > 0`（现场赛模式）；
  - `$OJ_SHARE_CODE` 为假。
- 页面需要登录；分享列表仅显示当前用户自己的分享。

## 2. 页面与请求

- `sharecodelist.php`：当前用户的分享列表，按 `share_time` 倒序，每页 50 条。
- `sharecodepage.php`：
  - 无参数 GET：进入新建代码页面（需登录）。
  - `GET ?sid=<share_id>`：查看某条分享；作者本人可编辑，其他登录用户只读（代码不存在或未登录会显示错误页）。
  - `POST code=...`：保存/更新分享，必须携带会话验证码字段 `vcode`（与 `$_SESSION[$OJ_NAME."_vcode"]` 比较）。字段包括 `title`、`language`、`code`，带 `sid` 时为更新，否则新建。成功/失败以 JSON 返回 `status` 与 `msg`、`data.sid`。
  - `POST delete=<share_id>`：删除自己的分享，校验 `checkCodeOwner()`，返回 JSON。
- 前端页面模板：`template/bs3/sharecodelist.php`、`template/bs3/sharecodepage.php` 以及 `template/mdui/` 下的同名文件（其余模板未提供对应视图文件）。

## 3. 数据表

`share_code`（`install/db.sql`）：

| 字段 | 类型 | 说明 |
|---|---|---|
| `share_id` | int PK AI（起点 1000） | 分享 ID |
| `user_id` | varchar(48) | 分享者 |
| `title` | varchar(32) | 标题 |
| `share_code` | text | 分享的代码 |
| `language` | varchar(32) | 代码语言 |
| `share_time` | datetime | 分享时间 |

## 4. 相关配置

- `$OJ_AUTO_SHARE`：设为 `true` 时，做出一道题后可在该题的 `Status` 中查看其他人的通过代码（与分享表无关）。
- `$OJ_SHARE_CODE`：代码分享功能总开关（默认关闭）。
