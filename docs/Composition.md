# 结构简析

### 概述

HUSTOJ 分为两大部分：`core`（判题）和 `web`（数据管理与展示），二者通过数据库 `jol` 协同工作。

`core` 与 `web` 之间的任务分发方式：

1. **数据库轮询（默认）**：`web` 把提交写入 `solution` / `source_code`，`judged` 轮询 `solution` 表取任务。
2. **UDP 通知（默认开启）**：提交后 `web` 通过 UDP 通知判题机即时取题，减少轮询延迟（`$OJ_UDP` / `OJ_UDP_ENABLE`）。
3. **JudgeHub**：汇聚 UDP 通知并按需唤醒多台判题机（`$OJ_JUDGE_HUB_PATH`）。
4. **Redis 队列**：以列表队列代替数据库轮询取任务（`$OJ_REDIS=true`）。
5. **HTTP 判题**：`judge.conf` 中 `OJ_HTTP_JUDGE=1` 时，判题机不直连数据库，而是通过 `admin/problem_judge.php` 领取任务、下载数据并回写结果。

以上机制的配置细节见 [判题队列与调度](/JudgeQueue)。

### 目录关系

```
hustoj/
├── trunk/
│   ├── core/       判题核心：judged、judge_client、sim、judgehub
│   ├── web/        Web 前端与后台（admin/、include/、template/、lang/、aiapi/）
│   └── install/    安装与升级脚本、db.sql、judge.conf 模板
├── docker/         分布式容器化（web/judge/mysql）
├── kubernetes/     K8s 部署清单
└── docs/           本使用文档
```

### 分类

- [Core 解析](/Composition-Core)
- [Web 解析](/Composition-web)
- [Core 与 Web 的连接方式解析](/Composition-Client)
- [数据库解析](/Composition-Database)
- [LiveCD 解析](/Composition-LiveCD)

### 专题文档

- 配置：[Web 配置项](/ConfigWeb)、[判题配置项](/ConfigJudge)
- 模型：[权限与比赛锁定标志](/Permissions)、[比赛与考试模式](/ExamMode)
- 判题：[判题队列与调度](/JudgeQueue)、[Special Judge 与交互/通信题](/SpecialJudge)、[多机分布式判题](/MultiJudge)
- 扩展：[AI 辅助功能](/AI)、[积分系统](/Coin)、[代码分享](/ShareCode)、[NOI Linux 模拟器](/NoiLinux)、[Remote Judge](/RemoteJudge)、[界面模板](/Templates)
- 运维：[安装](/Install)、[升级](/Update)、[备份与还原](/Backup)、[容器与 Kubernetes 部署](/Docker)、[安全加固](/Security)、[导入导出格式](/ImportFormats)

### 思维导图

![](images/hustoj-mind.png)
