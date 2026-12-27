# NOI Linux 2.0 模拟器与自测服务

HUSTOJ 提供了一个浏览器内的 “NOI Linux 2.0 桌面模拟器” 页面 `noilinux.html`，以及一个供其调用的自测判题接口 `service.php`，用于让学生在浏览器里熟悉 NOI Linux 环境、完成试卷并在 OJ 上自测。

## 1. 模拟器页面

- 入口文件：`web/noilinux.html`（单文件 HTML/JS）。
- 顶部菜单入口：`template/menu.php` 在 `$OJ_FRIENDLY_LEVEL >= 0` 时输出指向 `noilinux.html` 的链接（`target='noilinux'`）。正式比赛可将 `$OJ_FRIENDLY_LEVEL` 设为 `-1` 关闭各类扩展入口。
- 模拟内容（以页面实际实现为准）：
  - 模拟桌面及任务栏，提供 **Geany**、**Code::Blocks** 等编辑器界面；
  - **JSLinux** 终端与本地 `web/jslinux/` 资源（离线运行）；
  - 文件管理器（如 `/home/noi/Desktop`、试卷 PDF 等）；
  - 可创建如 `A0001` 目录、打开试题 PDF；
  - 通过 `service.php` 连接 HUSTOJ 提交自测并查询判题结果。

`web/jslinux/` 目录随源码提供本地 JSLinux 资源，避免依赖外网。

## 2. service.php 自测接口

`web/service.php` 默认被禁用：文件开头直接返回 404 并退出：

```php
header("HTTP/1.0 404 服务未启用，编辑此文件启用");
exit();
```

需要使用时，注释/删除这两行。**注意：该接口可能被滥用消耗服务器资源，仅建议在受控环境（内网、考试指定机器）启用。**

### 认证方式

- 已登录用户访问：若开启相应逻辑（`service.php` 中已登录分支）会直接设置 `service_port` 会话（是否启用请检查文件顶部初始化逻辑）。
- `$OJ_GUEST=true`：自动以 `Guest` 身份登录，无需账号。
- 未登录时通过 `action=login` 传入 `user_id` / `password` 登录；账号需满足：
  - `defunct='N'` 且 `expiry_date >= curdate()`；
  - `pwCheck()` 通过；
  - `privilege` 表中拥有 `service_port` 权限。

登录成功后写入会话标记 `$_SESSION[$OJ_NAME."_service_port"]=true`。

### 支持的动作（POST JSON，字段 `m` 或 raw JSON body）

| action | 参数 | 返回/说明 |
|---|---|---|
| `login` | `user_id`、`password` | `{"login":"ok"}` 或 `{"login":"fail"}` |
| `submit` | `problem_id`、`language`、`source`；自测时 `problem_id=0` 并附 `input_text` | 插入 `solution`（先写 `result=14` 再改 `0`）并写 `source_code`；`problem_id=0` 时写 `custominput`；返回 `solution_id` |
| `query` | `solution_id` | 查询自己的、同提交 IP 的判题记录 |
| `ce` | `solution_id` | 查询编译错误信息（`compileinfo`） |
| `re` | `solution_id` | 查询运行错误信息（`runtimeinfo`） |

- 所有查询都校验 `solution.user_id` 与当前会话用户一致、`ip` 与当前请求 IP 一致。
- 提交后会调用 `trigger_judge($solution_id)`（UDP 通知判题机）。
- 未登录时 GET 页面会显示 HTML 调试表单与说明，便于开发对接。

## 3. 相关配置

| 配置项 | 说明 |
|---|---|
| `$OJ_FRIENDLY_LEVEL` | `>=0` 才显示模拟器菜单入口；`-1` 关闭 |
| `$OJ_GUEST` | 允许 service.php 以游客身份直接使用 |
| `$OJ_EXAM_CONTEST_ID` / `$OJ_ON_SITE_CONTEST_ID` | 考试/现场赛模式可能限制相关功能 |
| `service_port` 权限 | 允许调用 service.php 的账号权限（后台权限添加） |
