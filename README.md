# HUSTOJ

> 流行的OJ系统，跨平台、易安装、有题库、二次开发门槛低。

Ubuntu环境一句话安装
--

```
curl -fsSL http://dl.hustoj.com/install.sh | bash
```

常见问题请先查阅
--
**[FAQ常见问答](http://hustoj.com)**

**[使用 WorkBuddy 安装部署与二次开发 HUSTOJ](docs/WorkBuddy.md)**


## 目录

**[模板演示](#自带的5种模板演示)**

**[版权说明](#版权说明)**

**[致谢](#感谢下述及其他被使用到的开源代码项目贡献者来自这些项目的代码及衍生代码遵循其原有开源协议不受本项目的gpl授权影响)**

**[更新日志](#更新日志)**

<details>
	<summary><b>安装说明</b></summary>
<br>
	
[安装说明](#安装说明)
	
[注意事项](#注意事项)
	
[系统演示](#系统演示)

[硬件需求](#硬件需求)

[校园网安装](#校园网安装)

[基于 Ubuntu 24.04 安装](#基于-ubuntu-2004-安装)  ***新手首选, 各类软件最新，最容易操作成功***

[Ubuntu 更换软件源](#ubuntu-更换软件源)

[基于Deepin深度安装](#基于 Deepin 20+ 安装)

[基于CentOS安装](#基于-centos-安装)

[基于Docker安装](#基于-docker-安装)

[基于其他发行版安装](#基于其他发行版安装)

[LiveCD下载安装](#livecd下载安装)

[卸载阿里云盾](#卸载阿里云盾)
	
	
</details>

<details>
	<summary><b>装后须知</b></summary>	
<br>
	
[装后须知](#装后须知)

[备份](#备份)

[迁移](#迁移)

[更新升级](#更新升级)

[修复](#修复)
	
[二次开发](https://github.com/zhblue/hustoj/blob/master/wiki/SecondaryDevelopment.md)

[使用 WorkBuddy 部署与开发](docs/WorkBuddy.md)

</details>

**[支持捐助、加入社区](#支持捐助加入社区)**

**[免费题库](#免费题库)**

**[求助 报错](https://github.com/zhblue/hustoj/issues/new/choose)**

**如果您喜欢在线聊天，希望问题获得及时反馈，请加官方QQ群 `23361372`**

**如果需要付费服务，如：远程协助、服务器抢救、相关技术咨询，可加微信号:hustoj**

**如有远程协助需求，请提前安装[向日葵](https://sunlogin.oray.com/)，或准备好公网可连接的SSH账号。**

## 自带的5种模板演示

[syzoj主题](http://demo.hustoj.com/)  added by[@renbaoshuo](https://github.com/renbaoshuo)

[sidebar主题](http://demo.hustoj.com/?tp=sidebar)

[bs3原版](http://demo.hustoj.com/?tp=bs3)

[sweet主题](http://demo.hustoj.com/?tp=sweet)

[bshark主题](http://demo.hustoj.com/?tp=bshark)  added by [@yemaster](https://github.com/yemaster)

[mdui主题](http://demo.hustoj.com/?tp=mdui)  added by[@renbaoshuo](https://github.com/renbaoshuo)

> 修改 `db_info.inc.php[默认位置/home/judge/src/web/include]` 中 `$OJ_TEMPLATE` 的值，即可使用上述模板。


## 版权说明

HUSTOJ is an [GPL](https://github.com/zhblue/hustoj/blob/master/trunk/web/gpl-2.0.txt) Free Software.

HUSTOJ 是采用 GPL 的自由软件。(仅限原创部分代码，其中使用了其他开源项目的组件，请遵循原组件的协议。)

<details>
	
## 感谢下述及其他被使用到的开源代码项目贡献者，来自这些项目的代码及衍生代码遵循其原有开源协议，不受本项目的GPL授权影响。

* masteroj uoj loj syzoj zoj qduoj openJudger [scratch-run](https://github.com/VNOI-Admin/scratch-run) [PHPMailer](https://github.com/zhblue/hustoj/tree/PHPMailer)
* linux apache nginx php mysql mariadb memcached [sqlite](https://sqlite.org/)
* bootstrap kindeditor ACEeditor blockly codemirror katex phpfilemanager mdui
* sim gcc clang openjdk freepascal mono docker SyntaxHighlighter marked.js

排名不分先后本列表欢迎补充

## 注意：基于本项目源码从事科研、论文、系统开发，请在文中或系统中表明来自于本项目的内容和创意。

论文请引用参考文献 [基于开放式云平台的开源在线评测系统设计与实现](http://kns.cnki.net/KCMS/detail/detail.aspx?dbcode=CJFQ&dbname=CJFD2012&filename=JSJA2012S3088) 

如果打算进行二次开发， [Wiki](https://github.com/zhblue/hustoj/tree/master/wiki) 和这份[FAQ](http://hustoj.com/) 可能有帮助。

## 上面这是建议，不是强制要求。

[GPLv2](https://github.com/zhblue/hustoj/blob/master/trunk/web/gpl-2.0.txt) 唯一实质性要求的是，当你基于本项目进行二次开发，请在分发时提供源代码，这里的分发，指您将二次开发的产品安装在您“客户”的服务器上使用，这时需要一并提供您修改过的源码，给您的“客户”（不是我，不是公开在网上）并在其中包含[GPLv2](https://github.com/zhblue/hustoj/blob/master/trunk/web/gpl-2.0.txt)的协议，并明示[GPLv2](https://github.com/zhblue/hustoj/blob/master/trunk/web/gpl-2.0.txt)的授权。这里的“客户”可以是收费的，也可以是免费的。仅提供SaaS模式的服务，让其他人在您自己的服务器上使用本软件的衍生品，并不构成这里的分发。因此，您可以部署本系统的二次开发品作为SaaS服务出租，而无需公开源码，也无需在前端页面标注，甚至可以去除原先页脚的版权信息而不破坏授权，只要您不将本系统的衍生物安装到客户的服务器上，或提供给他们二进制编译后或加密后的可运行程序使用，就不算分发。另外，如果您的软件或系统通过数据库或HTTP请求调用API来访问本系统的功能,不受本系统GPL授权的影响。

简单总结，二次开发时页脚的标注可以删除，Web目录下的[GPLv2](https://github.com/zhblue/hustoj/blob/master/trunk/web/gpl-2.0.txt)，在分发时必须保留。

如果您是完全重新开发一套Web界面，只在数据库和API层面与本品耦合，[GPLv2](https://github.com/zhblue/hustoj/blob/master/trunk/web/gpl-2.0.txt)不会对您所开发的Web部分代码构成感染。

如果您在淘宝购买了本系统的二次开发产品，请注意索取未加密的源代码，如商家拒绝提供，可以找店小二投诉，要求退款。
 
</details>

有关安装、使用问题请先查阅 **[FAQ常见问答](http://hustoj.com)** 和 **[文档](https://zhblue.github.io/hustoj)** 或使用搜索引擎。 

如果这个项目对你有用，请：

* 挥动鼠标，右上角给个 `**Star**` !
* 保留网站页脚的二维码
* 访问 [tk题库](http://tk.hustoj.com) ，充值下载题目
* 向同学同事推荐这个项目
* 每天扫一扫本页底部的支付宝红包
* 在您的论文参考文献中写出本项目的网址

Star us, please!

## 更新日志

<details open>
<summary><b>2027年</b></summary>
	
日期  | 类型 |  更新内容 | 图
------- | :--:  | :--: | :-------
01-03 | 调整 | 评测错误详情页恢复为简洁的原始差异文本展示，移除信息重复且排版凌乱的并排对比视图。
01-02 | 更新 | 登录限流与审计优化：连续失败在成功登录后重置，`loginlog` 增加 IP 索引，可配置是否信任反代转发头，登录失败/验证码失败/锁定写入审计并统一 IP；审计日志改为从文件尾部读取、按保留天数自动清理。 |
01-02 | 更新 | 比赛提问增强：提问频率限制、仅比赛进行中可提问、回答后发送站内信通知、回答/删除写入审计、列表分页；备份增加保留数量/天数自动清理与压缩包完整性校验；AI 助教高频统计增加索引与缓存；题解编辑器支持草稿自动保存恢复与粘贴/上传图片。 |
01-02 | 更新 | 题解编辑页支持 Markdown 工具栏、左右分栏与实时预览（后台题解编辑页与常用模板已接入，支持 MathJax 公式）。 |
01-02 | 更新 | 题解列表支持按来源（管理员/用户/AI）筛选与计数、批量通过/拒绝/删除，以及行内预览。 |
01-02 | 更新 | 新增题目质量体检：批量检查题目描述、输入输出格式、样例、测试数据、SPJ 与分类是否完整；按目录 mtime 缓存，避免每次全量扫描。 |
01-02 | 更新 | 新增操作审计日志：记录登录、设置修改、用户与权限变更、题目/比赛增删改、重判、删除题目、修改密码、备份创建/下载/删除等敏感操作，后台可按日期、操作、用户筛选。 |
01-02 | 更新 | 新增 AI 助教提问历史：学生可查看自己的提问记录与回答，后台支持按题目、状态、用户筛选及高频问题统计。 |
01-02 | 更新 | 备份增强：支持完整备份、仅数据库、仅题目数据三种模式；列出历史备份并支持下载与删除；打包时跳过历史备份文件，避免备份体积越滚越大。 |
01-02 | 更新 | 登录失败限流升级：同一用户/IP 连续失败达到上限后短时间锁定，同一 IP 失败多次后登录页与登录接口要求验证码；阈值可在后台设置，每个失败窗口内达到上限即锁定。 |
01-02 | 更新 | 新增比赛内提问与澄清：选手可针对比赛题目提问，管理员回答并可选择公开或仅提问者可见。 |
01-02 | 补丁 | 修复数据库连接选项数组被重排导致自动提交关闭、部分写入未持久化的问题。 |
01-02 | 更新 | AI 自动题解仅在队列中没有任何待处理或处理中任务时才生成，避免影响正常问答；精简 AI 题解提示词并限制输出 token 与题面/参考代码长度，减少冗长内容；标题生成提示词改为“根据日期前后的节日与历史事件”，避免模型声称无法联网。 |
01-01 | 更新 | 新增系统健康自检、设置项搜索过滤与 AI 任务队列监控。 |
01-01 | 更新 | AI 助教参考已审核题解与 AC 代码，按发送 token 数估算回复倒计时，超时未完成时显示排队状态。 |
01-01 | 更新 | 新增 CNB 云原生构建流水线与 deb 打包；比赛列表按可见范围过滤，私有比赛仅在“我的比赛”或拥有权限时显示。 |

</details>

<details>
<summary><b>2026年</b></summary>
	
日期  | 类型 |  更新内容 | 图
------- | :--:  | :--: | :-------
12-31 | 更新 | 新增「AI 助教」：多轮对话式编程答疑，可携带当前题目与学生最近一次提交，支持数学公式渲染，按积分计费；题目页可在页内打开悬浮窗，支持拖动、调整大小、最小化，方便一边看题面一边提问。 |
12-31 | 更新 | 新增 AI 助教总开关 `$OJ_AI_TUTOR` 与后台 `ai_tutor` 权限：关闭开关后仅拥有 `ai_tutor` 权限的用户可用，且这类用户使用 AI 功能不扣积分。 |
12-31 | 更新 | 新增题目题解功能：后台编辑/审核、用户投稿、AI 辅助生成题解。 |
12-31 | 更新 | 会话前缀改用 `$skpre`（`md5(域名 + $OJ_NAME)`），`$OJ_NAME` 可包含空格等字符；升级后旧会话失效需重新登录。 |
12-31 | 更新 | 新增 Playwright E2E 自动化测试与 GitHub Actions CI，覆盖登录、判题、比赛、AI 助教等核心流程，并修复多处 PHP 8 兼容问题。 |
12-31 | 更新 | 安全加固：修复存储型 XSS、SQL 注入，以及 bshark 内置 moment 的 locale 路径穿越（CVE-2022-24785）。 |
12-31 | 更新 | 新增 `docs/WorkBuddy.md`：介绍如何用 WorkBuddy 安装部署 HUSTOJ 并进行二次开发；支持在 Windows 10/11 上通过 WSL2 一键安装。 |
10-26 | 更新 | 新增多组AI开发的皮肤模板 | http://demo.hustoj.com
10-18 | 更新 | 增加NOI Linux 2.0 桌面模拟器，支持模拟看试题要求、创建目录结构、创建源码文件，模拟体验Geany和CodeBlockly编译运行程序，体验简单Linux命令行。|<img width="1221" height="768" alt="image" src="https://github.com/user-attachments/assets/34987fc9-ea3c-410a-a1df-b47e7d23d75c" />
05-17 | 更新 | 支持基于testlib.h的交互器判题| 感谢Firefly提供的交互器例子。
05-15 | 更新 | 下载测试数据（download.php）和运行错误、错误答案的解析（reinfo.php），升级为收费（积分Coin）服务。|用 🪙 标识
05-12 | 更新 | 用户做题可得积分(金币)，管理员可给用户积分奖励，积分可由管理员进行消费抵扣(线下奖励)，用户自行二次开发可增加积分消费功能。| <img width="227" height="48" alt="image" src="https://github.com/user-attachments/assets/b89faa7c-5021-4e01-b289-edc94385dcd3" />
01-29 | 更新 | 基于人工智能的题目分类标签生成 | ![QQ20260129-151030](https://github.com/user-attachments/assets/8018bda2-1af1-4690-a537-9b13c70dd83f)
01-22 | 更新 | 修改AI调用为异步模式运行，不再影响php-fpm的进程池。|在db_info.inc.php中增加变量 $OJ_AI_API_URL=”aiapi/qwen.php”;    //根据所需选择aiapi目录中的某个文件。配置$OJ_AI_API_URL所指向的文件，主要是提供其中的$apiKey 的值，其他内容可根据自己需求修改调整。
01-01 | 更新 | 允许AI辅助造题，纯鼠标点击的造题模式。|<img width="623" height="531" alt="image" src="https://github.com/user-attachments/assets/b6d4d937-142b-4068-b0b4-e06f0841492f" />

</details>

<details>
<summary><b>2025年</b></summary>
	
日期  | 类型 |  更新内容 | 图
------- | :--:  | :--: | :-------
12-30 | 更新 | 增加了新的人工智能造数据、标程工具 |<img width="1084" height="175" alt="image" src="https://github.com/user-attachments/assets/615146fb-fee6-4c49-88c7-f27359d103e9" />
12-09 | 更新 | 增加一个命令行配置工具setup.sh | <img width="390" height="278" alt="image" src="https://github.com/user-attachments/assets/1a1ac6a8-4dc0-4a41-99d5-01d0ece016cb" />
12-05 | 更新 | 增加比赛的AI辅助开关 | <img width="429" height="361" alt="image" src="https://github.com/user-attachments/assets/f8c5f3f3-bb85-45a6-ba33-323f5c93d849" />
11-16 | 更新 | 增加aiapi目录，放入千问、Bigmodel、腾讯元宝、腾讯混元、huggingface 等模型接口文件，db_info.inc.php中的$QWEN_API_KEY去掉，换成$OJ_AI_API_URL来指定加载加载AI答疑文件路径。
11-05 | 更新 | 接入Qwen3-coder-480b-a35b-instruct API , 进一步解析编译错误和运行错误。 (此功能需要阿里千问的付费服务)|<img width="650" alt="image" src="https://github.com/user-attachments/assets/95ca3c13-b3aa-4c3b-9a14-371fc856a0d0" /> 在qwen.php中配置 $apiKey后可以使用。
10-26 | 更新 | 增加比赛只按最后一次提交记分可选项，之前的提交记0分，算做测试运行。|<img width="336" height="230" alt="image" src="https://github.com/user-attachments/assets/a04400ab-8053-400d-8642-79407a1535d0" />
10-24 | 更新 | LiveCD基础发行版更新到Ubuntu24.04，podman替代docker作为判题容器。
06-08 | 更新 | 在用户信息页增加参赛信息统计，以帮助部分培训机构满足“消课”信息的快速确认。|<img width="996" height="609" alt="image" src="https://github.com/user-attachments/assets/4561fede-393a-4314-a331-cbcccac9c26a" />
05-24 | 更新 | 增加检测是否首次AC的触发器，让本月之星排名更合理。|<img width="348" height="137" alt="image" src="https://github.com/user-attachments/assets/59f53842-84f3-49dc-ac6c-559b04ff5bee" />
05-17 | 更新 | 用Wasm版本的SQLite在浏览器中执行SQL语言的测试运行，分散服务器测试运行的压力。
05-06 | 补丁 | 修复markdown中的选择题选项控件。
05-05 | 更新 | 比赛禁止补题选项。|![79f8dff90b22d13e8a1fd5f09fc4e96e](https://github.com/user-attachments/assets/2e99ae26-86d0-4b29-8f11-f5109a77d5c5)
04-25 | 更新 | PHP8.4 兼容。
04-03 | 更新 | 支持截屏粘贴转为上传文件。
04-02 | 更新 | 支持文件管理器里复制图片文件，在编辑器中粘贴。支持粘贴pdf文件，自动转换为iframe直接显示。|<img width="647" alt="f41bb38f9bf0b811724cead0bd99775" src="https://github.com/user-attachments/assets/e4ade558-f3bd-4d37-b43f-48a45ea706db" />
04-01 | 更新 | 支持一次上传多个文件。|![image](https://github.com/user-attachments/assets/422df37d-c48a-441d-9791-bf92365c55ae)
03-16 | 补丁 | 修复个人限时赛中露一手的工作异常。
03-08 | 补丁 | 修订对比和一些细节，祝天下妈妈们身体健康！
03-02 | 更新 | 初步支持龙芯架构loongarch。
01-23 | 更新 | 优化用户列表的显示。 | ![image](https://github.com/user-attachments/assets/4f703d94-523e-4afa-9e47-66207c3bc182)
01-20 | 更新 | 增加比赛的禁止选项。| ![image](https://github.com/user-attachments/assets/1f82abcc-eac3-4278-bffc-59d31225edee)
01-07 | 更新 | 增加矩阵转置按钮。| ![image](https://github.com/user-attachments/assets/835135b0-72d8-4515-8df1-070835689a9b)
01-06 | 更新 | 增加全局题单班组(group_name)统计显示页group_total.php 。 | ![image](https://github.com/user-attachments/assets/86d8f6ca-dd11-4336-964f-907cac988f54)
01-04 | 更新 | 增加题单的班组(group_name)统计显示页group_statistics.php 。 |  ![image](https://github.com/user-attachments/assets/3173e20a-df5c-4588-9b74-60564c6c1975)
01-02 | 更新 | 允许新闻用importance字段排序，允许双击修改importance。| ![image](https://github.com/user-attachments/assets/fb20d0bd-5ef9-4d73-893f-575487d16131)
01-01 | 预定 | 新年好！| ![image](https://github.com/user-attachments/assets/23d4fb3c-b324-46fa-a482-2cad341e5e1f)

</details>

<details>

<summary><b>2024年</b></summary>
	
日期  | 类型 |  更新内容
------- | :--: | :-------
12-20 | 补丁 | 改善用户导入功能，支持带BOM的UTF8编码csv文件。优化用户删除功能的界面提示。
12-10 | 更新 | 远程调用客户端remote_service.php。
12-09 | 更新 | 远程调用接口service.php。
12-07 | 更新 | 导入用户可以设置有效期。
11-30 | 更新 | 初步增加仓颉语言支持。
11-26 | 更新 | 增加用户账户有效期，管理员手工添加的账户有从当前日期开始365天的过期时间。 老用户、自己注册的用户过期时间默认2099-01-01，默认过期天数在db_info中可以手工调节，用户名单中双击，可以修改过期时间。
11-25 | 更新 | 增加upj类型特判流程，返回值为百分制分数。
11-24 | 更新 | 增加单例部分分开关OJ_INTERNAL_MARK，对比输出中给首个不同的位置加红色。
11-23 | 更新 | 允许测试数据目录中存在judge.conf，对单题覆盖系统部分判题设置。
11-15 | 更新 | 更友善的对比输出，对单个测试数据提供部分分计算，可用OJ_INTERNAL_MARK控制。
10-19 | 更新 | 默认安装memcached，开启缓存，Docker环境在Ubuntu24.04中同步更新到24.04。
10-07 | 更新 | 修订install-deepin23.sh，并在deepin23发行版测试通过。
09-22 | 更新 | 管理员菜单增加AI链接。
09-21 | 更新 | 对在github上给项目加星的同名账号给予回应，在用户信息页点亮“排名”左侧的⭐。
09-14 | 更新 | 修订semantic ui对1200以上的屏幕宽度适应，修订MathJax的渲染过程。
09-13 | 更新 | 更加友善的错误答案对比输出。
09-08 | 更新 | 提交答案异步刷新为正确时，触发js网页特效。
09-03 | 更新 | 用[PHPMailer](https://github.com/zhblue/hustoj/tree/PHPMailer)替换原邮件组件。
08-27 | 更新 | 打包更新[LiveCD](http://cdn.m.hustoj.com:8090/)，更新其中的QQ、向日葵、小熊猫C++，增加非snap独立运行的Chromium。
08-24 | 更新 | 提高判断选择题格式容错性。
08-19 | 更新 | 用户管理页增加IP地址列。
07-25 | 更新 | 增加problem表、contest表索引。
07-24 | 更新 | syzoj强制提交文件名，solution.name。
07-22 | 更新 | 基于syzoj修改增加侧边栏皮肤sidebar。
07-20 | 更新 | 增加[待完成的任务](https://mp.weixin.qq.com/s?__biz=MzI1MTAwMTI2NA==&mid=2656403434&idx=1&sn=d974b097b3849f1b5d567b0bad03771c&chksm=f2587f35c52ff6232c6e0676a3009e543cd40ed0b9ac77116ef9bbc4bfb1237f7d920352c9ef&token=2034119594&lang=zh_CN#rd)功能页。
07-19 | 更新 | 允许参加私有比赛的人在比赛结束后补题，免开自由练习模式。
07-13 | 更新 | 给syzoj增加打印服务功能页。
07-03 | 更新 | 调整策略，在CPU核心数大于7的机器上，增加判题的反应速度，减少平均等待时间。
06-29 | 更新 | 调整一本通检测URL，导出xml时增加markdown标记中的图片打包。
06-22 | 更新 | 适当重构状态页，增加学校班级过滤条件。
06-12 | 更新 | 增加导入zip压缩的.md文件为题目的功能。
06-11 | 补丁 | 修补syzoj中部分中文为国际化文本常量。
06-08 | 更新 | 为国内Docker镜像失效准备临时镜像。
05-31 | 更新 | 改良下载的比赛排名，让每个学生只占一行，方便后期公式计算。
05-29 | 更新 | 增加编辑题目的预览窗口。
05-14 | 更新 | 增加新华社敏感词。
04-26 | 更新 | Ubuntu24.04安装脚本初版。
04-22 | 更新 | 增加导入离线比赛模式。
04-23 | 补丁 | 修补03-26引入的mathjax解析错误。
04-22 | 更新 | 增加scratch3上传文件模式。
04-06 | 更新 | 测试数据管理界面增加了生成input.name/output.name文件的功能。
04-05 | 更新 | [@Tiang-88](https://github.com/Tiang-88) 增加了露一手功能中，左右屏幕占比调整的功能。
03-26 | 更新 | 增加对来自hydro的主观题格式题目导入，支持图片附件的导入。允许更换markdown-it作为markdown解析器。
03-24 | 更新 | 增加R语言支持，仅限x64环境。
03-16 | 更新 | [@Tiang-88](https://github.com/Tiang-88) 改善MathJax渲染，补充了字体并修订了部分显示效果。
03-15 | 更新 | 代码提交页按Ctrl+双击鼠标整理C语言代码缩进，给比赛题目增加全局提交记录查询按钮。
03-06 | 更新 | 支持data目录为一级软连接，以满足nas共享测试数据分布式判题的需要。
03-05 | 更新 | 支持来自hydro系统题库的md中的多样例格式。
03-01 | 更新 | [@melongist](https://github.com/melongist) 改善讨论板。
02-25 | 补丁 | 修补管理-导出排名(ranklist_export.php)
02-16 | 更新 | 允许比赛描述中用 "限时xx分钟" 规定个人做题时间。
02-15 | 更新 | 简单的班级功能。
02-13 | 更新 | 改良测试输出生成脚本。
02-08 | 更新 | 调试.deb打包脚本。
02-07 | 补丁 | 修订bbcode与php8.1的兼容性。
02-01 | 补丁 | 选择填空支持0.5分。
01-28 | 补丁 | 修复联赛页功能。
01-23 | 补丁 | 修订查重未能收录全部非抄袭用户答案用于未来参考的问题。
01-14 | 更新 | 添加比赛时，选择一个以前的比赛复制学生名单。
01-11 | 更新 | 增加开关OJ_HIDE_RIGHT_ANSWER屏蔽选择填空题答案。适配HDU的编码提交模式。
01-04 | 更新 | syzoj的首页*最近更新* 语义修改为 *未解之谜*
01-03 | 更新 | 增加服务器监控图表。	
01-02 | 更新 | 修复bing壁纸。
</details>

<details>

<summary><b>2023年</b></summary>
	
  日期  | 类型 |  更新内容
------- | :--: | :-------
12-06 | 更新 | syzoj增加月度之星,改善排名效率和页码,修复bing壁纸。
11-24 | 更新 | syzoj模板中的比赛榜单提供下载链接。
10-09 | 更新 | 私有比赛结束后，比赛创建者可以看到比赛中正在被其他私有比赛使用的题目的标题和链接。导入题目的标题重复时，自动加数字后缀导入。
09-29 | 更新 | 支持导入HOJ导出的json+in/out的zip文件。
09-17 | 更新 | 当增加用户权限时，给管理员email / $OJ_ADMIN 发送提醒邮件，以备查偷偷给自己加权限的学生。
09-06 | 更新 | 增加邮件激活账号功能。
08-25 | 更新 | 选择题题面用span class=auto_select标记的范围，自动生成单选框控件；题面标注“多选”，生成复选框。
08-05 | 更新 | 在AC时记实际分数，不再是100分，比赛可以组合合适的题目，使OI排名中的总分为100分。
08-04 | 更新 | 支持多选题，允许用&lt;input type=checkbox name=1 value=A&gt; 添加多选按钮。
08-03 | 更新 | 当题目是选择题时ACE自动关闭,露一手中提交显示分数，选择题允许用&lt;input type=radio name=1 value=A&gt; 添加单选按钮。
07-23 | 补丁 | 改善远程判题remote_bas的性能，更新部分菜单中文显示，修补手动判题功能。
06-20 | 更新 | 后台题目列表支持跨页选择，自动保存已选题目状态。优化ubuntu22.04安装脚本，支持512M迷你服务器。
06-08 | 补丁 | 改善对hydroOJ题目导入的支持。
04-21 | 更新 | 支持基于文件名的subtask绑定。默认字体颜色调黑。
04-17 | 更新 | 设置$OJ_BG="bing";每小时从bing.com动态更新一次背景图片。
04-10 | 更新 | 增加对syzoj导出的zip文件的支持（可以导入题面和数据）。开源《信息学奥赛一本通 —— 编程启蒙》题库接口。
04-07 | 更新 | 22.04的安装脚本开始用podman作为默认容器管理程序。
04-05 | 更新 | 增加了OJ_DEDICATE参数优化判题效率，增加podman可选平替docker（感谢Azure99指点迷津）。
04-03 | 更新 | 增加了每小时注册数量限制$OJ_REG_SPEED，私有比赛的观战限制开关$OJ_NO_CONTEST_WATCHER。
03-31 | 更新 | 优化了对于内存小于1G的系统安装时mysql占用问题，解决个人信息不能修改的问题。
03-27 | 更新 | 优化了查重功能，减少系统资源占用。zzb16888 贡献了导出总排名功能。
03-25 | 更新 | TK题库所有含洛谷标签的题目，全部免费下载。
03-24 | 更新 | 毛玻璃特效和更便捷的背景图片，为syzoj皮肤增加首页提交图表。
03-23 | 更新 | 增加RemoteOJ的开关，默认关闭，修订remote_hdu.php。 宝硕贡献remote-luogu.php。
03-20 | 补丁 | 修正部分题面因不正确使用大于小于号导致的显示问题。
03-19 | 补丁 | 优化RemoteOJ的轮询频次和逻辑。
03-06 | 补丁 | 改善RemoteOJ方式的题目的分类标签显示形式。
03-01 | 更新 | 测试数据管理界面显示题目的标题，Main.c/cc不存在的时候自动生成9对空文件供填写。
02-28 | 补丁 | 万能头和iostream同时使用可能导致编译出错（更新Dockerfile，重新运行docker.sh）
02-27 | 更新 | RemoteJudge 模块（vjudge-hdu）
02-26 | 更新 | 新题分类默认继承最后一题
02-25 | 更新 | RemoteJudge 模块（vjudge-poj）
02-14 | 补丁 | 修复测试数据压缩操作失败问题。

</details>

<details>	
<summary><b>2022年</b></summary>

  日期  | 类型 |  更新内容
------- | :--: | :-------
12-14 | 更新 | 手机界面优化，单IP登录限制。
12-06 | 致敬 | 长者一路走好！
11-30 | 更新 | syzoj皮肤增加了利用localStorage自动保存临时代码的功能。
11-18 | 更新 | 管理后台帮助页首行增加服务器状态。
11-16 | 补丁 | 给Docker容器中的/usr/include/c++/9/iostream打补丁，禁用endl的cout.flush()操作，提高cout性能。
11-15 | 补丁 | 修复新版本golang报错Urgent I/O condition和 Forbidden system call:35 [35]
11-12 | 补丁 | 修补中间的特定数量题目以后，大序号的题目不显示的问题。
11-06 | 更新 | 增加简单的导入HydroOJ打包zip(yaml+目录)格式题目的功能，目前不支持图片等高级特性,老版本需要自行安装php-yaml(sudo apt install php-yaml)。
10-19 | 更新 | 将syzoj首页中的排名更换为标题为HelloWorld!的新闻内容，可在db_info.inc.php中配置$OJ_INDEX_NEWS_TITLE的值来选择要在首页显示的新闻。
10-18 | 更新 | 增加以csv格式导入用户列表的功能，如有中文内容，需以UTF-8编码。
10-12 | 更新 | 增加简单的导入QDUOJ打包zip(json+目录)格式题目的功能，目前不支持图片等高级特性。
10-08 | 更新 | 增加$OJ_MARKDOWN开关，实验性支持markdown语法，用[md] [/md]在源码模式嵌入题面和新闻，也支持&lt;div class='md' &gt;&lt;/div&gt;
10-05 | 更新 | 允许在题面、新闻中上传更多的文件类型。
09-19 | 更新 | 优化了露一手功能的页面布局
08-31 | 补丁 | QQ邮箱作为发件邮箱，不能发送找回密码邮件。
08-30 | 补丁 | 修复管理员前台不能翻页到最后几页，看不全题目。
08-29 | 补丁 | docker镜像切换阿里云后自动重新加载。
08-14 | 更新 | spj扩展了2=RawTextJudge，用于[选择填空题](https://github.com/zhblue/hustoj/blob/master/wiki/RTJ.md)的判题。
07-18 | 更新 | 存档很少人用的blockly目录到blockly.tar.gz, 未来从web目录中删除，留一个web下载链接在db_info.inc.php供需要的用户下载。
07-14 | 补丁 | 修复了论坛无贴打不开的问题。
07-10 | 补丁 | 修复了php8.1(Ubuntu22.04) 不能上传图片和不能压缩文件的问题。
06-05 | 更新 | 新增了HelloWorld公告，Cobol，Github的自动化集成测试增加判题测试，基于docker/Ubuntu22.04.
05-17 | 更新 | 对Ubuntu22.04及PHP8.1进行了针对性修复。
05-09 | 更新 | 增加了ubuntu20.04下的宝塔安装脚本与配套说明。
01-15 | 更新 | 测试数据文件管理器中增加生成.out文件和.ans文件批量改名功能。
01-12 | 补丁 | 修复nodejs，增加部分系统调用。
01-10 | 更新 | 移除部分老式代码，为php8.1进行兼容性调整，增加适用于Ubuntu22.04lts的安装脚本。
01-03 | 补丁 | 修复图片上传路径的问题。
01-01 | 补丁 | 修复Docker中-lm不能加载sqrt函数的问题。
 1月  | 喜讯 | star过2.5k!

</details>

<details>
<summary><b>2021年</b></summary>

  日期  | 类型 |  更新内容
------- | :--: | :-------
12-31 | 更新 | 增加UOS20安装脚本
12-21 | 更新 | 让题单plist元素可以收缩，标题链接打开新窗口。
12-18 | 更新 | 给admin下的problem_list等页增加汉化
12-16 | 补丁 | 给龙芯补充新的系统调用
10-17 | 更新 | 给默认syzoj添加discuss
10-16 | 更新 | 设置默认模板为syzoj
10-15 | 更新 | syzoj模板国际化字符串替换
10-12 | 更新 | SaaS模式实例 MyOJ 上线 http://my.hustoj.com/
09-30 | 更新 | 增加JudgeHub程序，为SaaS建立技术平台。
09-28 | 更新 | 增加友善级别$OJ_FRENDLY_LEVEL,辅助初级用户快速配置系统。
09-03 | 更新 | 增加管理员双击修改用户昵称的功能。
09-01 | 更新 | 新增一个OJ_AUTO_RESULT=4,让机器判断结果AC可以被设定为4或者14,4代表正确，14代表机器判断通过，等待人工复核。让拥有HTTP_JUDGE权限的用户手工给出结果。
08-17 | 补丁 | 修复了Mathlab等多种语言在Ubuntu20.04的运行环境，对docker增加了限制参数，对运行的环境变量做了统一。
07-11 | 更新 | 增加了新闻页对BBcode的支持，并增加了`[plist=1000,1001]题单名称[/plist]`语法，支持在新闻页中添加题单。
07-05 | 补丁 | 修补并增强了隐藏功能中的UOJ题目摘抄功能，使用时注意频率，请勿给UOJ带来过多流量压力。
06-22 | 补丁 | 修复其他模板运行结果自动刷新的问题。
06-20 | 补丁 | 修复其他模板部分静态资源不走CDN的问题。
06-20 | 补丁 | 修复bs3部分静态资源不走CDN的问题。
06-19 | 更新 | 允许设置不参与ranklist排名的管理员列表，$OJ_RANK_HIDDEN="'admin','zhblue'";
06-18 | 更新 | 允许在docker内使用外部的judge_client判题，方便更新judge_client。judge.conf新增选项：OJ_INTERNAL_CLIENT=1
06-16 | 更新 | 允许使用"tpj"作为文件名，命名一个基于testlib.h的spj，当"tpj"文件存在时，优先用tpj进行特判。	
06-12 | 更新 | gcc/g++ 优化级别可配置，默认-O2,允许用OJ_CC_OPT进行覆盖。
06-06 | 更新 | Ubuntu20.04的机器上，让C的标准升级为C17，允许用OJ_CC_STD进行覆盖。
06-05 | 更新 | Ubuntu20.04的机器上，让C++的标准升级为C++17，允许用OJ_CPP_STD进行覆盖。
05-02 | 补丁 | 禁止查看进行中的比赛所用的题目在比赛之前提交的源码，避免训练中偷懒复制老代码。
04-08 | 更新 | 增加可选的docker作为judge_client外部容器，以增强安全性。[参考用法](https://github.com/zhblue/hustoj/blob/master/wiki/FAQ.md#python%E5%88%A4%E9%A2%98%E5%A5%BD%E6%85%A2%E5%A5%BD%E6%85%A2%E5%A6%82%E4%BD%95%E5%8A%A0%E9%80%9F)
03-26 | 更新 | 增加权限类型VIP,拥有VIP权限的账户，可以参加所有标题含`[VIP]`标记的私有比赛。
03-08 | 补丁 | 修复在Ubuntu20.04上运行sqlite3
02-06 | 更新 | 新的模板 [`mdui`](https://github.com/zhblue/hustoj/pull/742) 基本可用，如需启用新模板，只需修改 `/home/judge/src/web/include/db_info.inc.php` ，设置 `$OJ_TEMPLATE="mdui";` 即可。*如需内网使用，请在 `/home/judge/src/web/include/db_info.inc.php` 末尾添加 `$MDUI_OFFLINE=true;` 即可。* (Author: [@renbaoshuo](https://github.com/renbaoshuo))
01-01 | 更新 | 新的模板 [`syzoj`](https://github.com/zhblue/hustoj/pull/722) 基本可用，如需启用新模板，只需修改 `/home/judge/src/web/include/db_info.inc.php` ，设置 `$OJ_TEMPLATE="syzoj";` 即可。 (Author: [@renbaoshuo](https://github.com/renbaoshuo))

</details>

<details>
<summary><b>2020年</b></summary>

日期   | 类型 | 更新内容
----- | :--: | :-------
12-30 | 更新 | 新版 wiki 已经迁移至本仓库，可通过 <https://zhblue.github.io/hustoj/> 访问。
12-29 | 更新 | 导入导出FPS(xml)时，增加文件名，默认排序。
12-28 | 更新 | 增加手工指定测试数据分值的特性，文件名test01[60].in 代表1号数据60分。
12-27 | 补丁 | 修补龙芯上因为系统调用而提前超时的问题。
12-21 | 补丁 | 修补手工添加题目失败的问题。
12-07 | 更新 | HTTP判题机可以通过账号的problem_start/problem_end限制其领取任务的题目号范围，配合judge.conf中的HTTP_DOWNLOAD=0可以让不方便更新判题数据的判题机发挥部分功效。
12月  | 喜讯 | star过2.0k!
11-30 | 更新 | 优化s树莓派4安装脚本，修补漏洞、合并关于下载排名文件的更新。
11-29 | 更新 | 优化输入数据提供方式，提高整体判题效率。
11-28 | 补丁 | 修复18.04以上系统里C++编译错误，对C/C++输出中文尝试支持。
11-22 | 补丁 | 修复部分RuntimeError, 更合理的限时控制。
09-23 | 更新 | 针对Github国内访问缓慢，安装脚本SVN超时的情况进行了安装脚本优化，解决了18.04/20.04安装失败的问题。
09-20 | 补丁 | 修复私有比赛题目不正确列出的问题。
08-08 | 补丁 | 增加了环境"PYTHONIOENCODING=utf-8"，修复Python3环境下不能输出中文字符的问题。
07-13 | 更新 | 允许长时间维持登录状态,管理员可自定义维持时间. 开启方式:修改 `/home/judge/src/web/include/db_info.inc.php`,设置 `OJ_COOKIE_LOGIN=true;`,自定义`OJ_KEEP_TIME`为**自最后一次登陆起**最长允许保持登录的时间
07-12 | 更新 | 允许在WA掉的时候，ShOW_DIFF打开的情况下，下载出错的一组测试数，zip方式打包.in/.out文件
02-10 | 更新 | 新的模板 `bshark` 基本可用，如需启用新模板，只需修改 `/home/judge/src/web/include/db_info.inc.php` ，设置 `$OJ_TEMPLATE="bshark";`
01-31 | 更新 | [@melongist](https://github.com/melongist) 增加了很多页面美化。
01-27 | 更新 | 题目限时增强为浮点型，3位小数精度，即标称毫秒(ms)。
01-26 | 更新 | 允许为每个Web添加多个UDP通知对象，每个判题服务器允许使用不同的UDP端口监听消息。阿里云+腾讯云测试通过。
01-23 | 更新 | 修订了[Moodle集成代码](https://github.com/zhblue/hustoj/blob/master/wiki/MoodleIntegration.md)，实现HUSTOJ给moodle系统作业自动判分。
01-20 | 更新 | 删除 `noip` 模式比赛的多余提交记录，允许自定义 `noip` 关键词，增加 `privilege` 表 `user_id` 索引。

</details>

<details>
<summary><b>2019年</b></summary>

日期  | 类型 | 更新内容
----- | :--: | :-------
12-19 | 更新 | 增加了 `judge.conf` 中的注释，提供了备案号变量 `$OJ_BEIAN` ，对系统判题时间分辨率进行了更新优化，提高灵活度。
11-23 | 喜讯 | `hustoj` 在首届深度软件开发大赛中获得**三等奖**。
11-21 | 补丁 | 修复比赛中点击 `Edit` 按钮后可以选择出题人禁用的语言提交【感谢湘潭大学谢老师的报告】。
11-20 | 更新 | 在运行结果对比输出（`OJ_SHOW_DIFF`）中提示每个数据点的结果(AC/WA/TLE...)。
11-16 | 优化 | [@muzea](https://github.com/muzea) 开发了从 GitHub 到 [Gitee](https://gitee.com/zhblue/hustoj) 的同步机制，并部署了CI。
11-13 | 更新 | 在运行时错误(RuntimeError)中显示数据点文件名(infile)
10-30 | 更新 | 提供 `$OJ_OI_MODE` 开关。
10-29 | 更新 | 加强了 `OI` 模式下的限制，控制 `Web` 行为。
10-03 | 更新 | 修订测试 `deepin 15.11` 安装脚本
10-03 | 补丁 | 注册页面验证 `csrf`
09-23 | 补丁 | 修复昵称比赛中不更新问题，以及提醒官方群用户及时更新处理504超时问题。
09-21 | 补丁 | 修复部分安装脚本不能执行第二次的问题
08-06 | 更新 | 支持用UDP数据包触发判题轮询，实现Web本地judge秒判。
07-26 | 更新 | 支持华为鲲鹏服务器，aarch64，感谢深度科技公司和华为云提供鲲鹏服务器。
07-06 | 更新 | 对于标题带有 `NOIP` 字样的比赛，比赛结束后才能看到结果。
07-04 | 更新 | 设置 `$OJ_MARK="mark"` 显示得分，`$OJ_MARK="percent"` 显示错误率(WA)或通过率（AC），设置 `$OJ_MARK=""` 只显示最终结果。
06-24 | 文档 | 对项目首页进行分块标注，调整顺序和内容，增加目录。
06-12 | 更新 | 添加 `Fortran` 语言、`Matlab(Octave)`，修订：比赛结束后编辑时丢失提交统计数据、修复部分RE。
05-18 | 修订 | 16.04以上版本FB显示异常。 [基于OpenJudger的Windows集成便携版](https://github.com/Azure99/WinHustOJ/releases) [浙传网盘](https://pan.cuz.edu.cn:8443/share/b02149ee631b2776e93590b461)
05-17 | 修订 | 改善ajax，减少并发量，降低web压力，提高judge轮询效率。
05-15 | 修订 | 修复了部分TLE误判为RE的情况，主要是在Ubuntu18/19 Deepin15.9/15.10 以上的版本，估计与gcc/g++有关。
05-07 | 更新 | [@muzea](https://github.com/muzea) 提供了 Debian 安装包打包(`*.deb`)， <https://github.com/zhblue/hustoj/releases>
04-13 | 更新 | 支持 SQL 判题，基于 `SQLite3` ，支持龙芯3A3000（致谢江苏航天龙梦信息技术有限公司提供龙芯主机！）。
03-14 | 更新 | 主线支持  树莓派(arm)  <b>龙芯(loongson-2f)</b>  i386 x86_64 

</details>

## 安装说明

### 视频教程

[Ubuntu 安装](https://www.bilibili.com/video/BV1Mp4y1C7Xx) 视频中以18.04安装，不代表推荐使用18.04，推荐用最新Ubuntu LTS版本，如24.04 22.04 。

### 注意事项

根据你选择的发行版不同，从下面三个脚本里选一个来用。

**不要相信百度来的长篇大论的所谓教程，那些都是好几年前的老皇历了，会导致不判题，不显示，不好升级等等问题。**
	
尤其**别装** `Apache` ，如果已经安装，请先停用或卸载，以免80端口冲突。

**不要** 使用 `LNMP` `LAMP` `Cpanel` 或其他面板程序提供的 `Mysql` `Nginx` `Apache` `PHP` 环境，安装脚本已经包含所有必须环境的安装。

**腾讯云用户请 [换软件源](https://developer.aliyun.com/mirror/ubuntu)** ，增加 `multiverse` 。

阿里云用户请百度 `阿里云 80端口`

### 基于 Ubuntu 24.04 安装

**各类公有云首选, 最容易，成功率最高，近期部署数量最多，开发者原型机，有用户使用WSL部署成功**
	
### 基于 Ubuntu 26.04 安装	
	
**有问题在群中反馈，优先解决**	

### 基于 Debian12  安装	

**支持各类虚拟机、云服务、物理机**

### 以上三种环境都用下面的脚本

```bash
wget http://dl.hustoj.com/install.sh
sudo bash install.sh
```

**建议服务器配置双核2G内存以上,最低配置1核1G内存**
	
脚本运行完成直接浏览器输入ip地址即可访问，如不能打开请检查**访问策略**、**防火墙**设置是否打开80端口。
	
提醒：阿里云的 Ubuntu 20.04 预装了 `apparmor` ，小概率可能会造成 `systemd` 和 `umount` 进程卡CPU 100%
可能的解决方案1:安装docker(运行judge_client目录下的docker.sh)并启用OJ_USE_DOCKER=1
或2:[卸载阿里云盾](#卸载阿里云盾)。**

	
### 内网安装

军政网、教育网等，限制服务器访问外网的用户，请先安装标准版Ubuntu24.04 LTS Desktop，然后下载 
```
http://dl.hustoj.com/hustoj-offline.tar.gz
``` 
用U盘等方式复制到服务器中。

```bash
tar xzf hustoj-offline.tar.gz
cd hustoj-offline
sudo bash install.sh
```
### 基于 Ubuntu 22.04+宝塔 安装
	
*先看*[宝塔系统安装HUSTOJ指南v0.4.docx](https://github.com/zhblue/hustoj/raw/master/docs/%E5%AE%9D%E5%A1%94%E7%B3%BB%E7%BB%9F%E5%AE%89%E8%A3%85HUSTOJ%E6%8C%87%E5%8D%97v0.4.docx)


	
```bash
wget http://dl.hustoj.com/install-ubuntu-bt.sh
sudo bash install-ubuntu-bt.sh
```	
	
	
### Ubuntu 更换软件源

下列两个脚本可以二选一，对于使用**腾讯云镜像**和**Ubuntu 原版镜像的用户**，推荐使用脚本二。

+ 脚本一

```shell
wget http://dl.hustoj.com/sources.list.sh
sudo bash sources.list.sh
```

+ 脚本二

```shell
wget http://dl.hustoj.com/update-sources-ubuntu.sh
sudo bash update-sources-ubuntu.sh
```
    
### 基于 Deepin 20+ 安装

国内桌面用户 `Deepin 20+` (内置QQ、微信、WPS方便出题人本地测试，最新20测试通过)

```bash
wget http://dl.hustoj.com/install-deepin20+.sh
sudo bash install-deepin20+.sh
```
	
### 基于 UOS 20+ 安装

国内桌面用户 `UOS 20+` (内置QQ、微信、WPS方便出题人本地测试，最新20测试通过)

```bash
wget http://dl.hustoj.com/install-uos20.sh
sudo bash install-uos20.sh
```
    
### 基于 CentOS 安装 CentOS发行策略改变，未来前景不确定，不推荐

假如你不得已非要用centos7 （有的语言可能不支持，但是某些机架式服务器的Raid卡Ubuntu不认只能装CentOS），可以用下面脚本快速安装OJ：  

```bash
wget https://raw.githubusercontent.com/zhblue/hustoj/master/trunk/install/install-centos7.sh
sudo bash install-centos7.sh
```

REDHAT / CentOS 用户请浏览 

<https://github.com/zhblue/hustoj/blob/master/wiki/CentOSx86_64.md>

<https://github.com/zhblue/hustoj/blob/master/wiki/CentOS.md>

### 关于Docker 请移步
[Docker方式的安装](https://github.com/zhblue/hustoj/blob/master/wiki/Docker.md)

### 基于其他发行版安装

其他的发行版，如Debian10+(Debian10/11) 树莓派的 `raspbian8/9` , `ubuntu14.04`的安装脚本在 `install` 目录可以找到，但是可能存在少量细节不完善，安装后需要部分手工修复调整。

<https://www.youtube.com/watch?v=hRap7ettUWc>

树莓派用户请用 `rpi` 分支源码（实验性质）手工搭建 `web` ，并编译安装 `core` 目录下的 `judged` 和 `judge_client` 。

[更多安装方法](https://github.com/zhblue/hustoj/blob/master/trunk/install/README)


### LiveCD下载安装

[家宽下载](http://dl3.hustoj.com) Linux不熟悉的用户、内网用户、无网用户无法使用标准版Ubuntu安装时可以使用。

HUSTOJ_LiveCD(发送"livecd"到微信公众号 `onlinejudge` ，获得百度云下载链接)

使用说明见iso中README,也可以参考[LiveCD简介](https://github.com/zhblue/hustoj/tree/master/wiki/HUSTOJ_LiveCD.md)  

Linux新手请看[鸟哥的私房菜](http://cn.linux.vbird.org/linux_basic/linux_basic.php)

建好系统需要题目，请访问[TK题库](http://tk.hustoj.com/) 和 [freeeproblemset项目](https://github.com/zhblue/freeproblemset)


## 装后须知

[Python重度用户注意查阅](https://github.com/zhblue/hustoj/blob/master/wiki/FAQ.md#python%E5%88%A4%E9%A2%98%E5%A5%BD%E6%85%A2%E5%A5%BD%E6%85%A2%E5%A6%82%E4%BD%95%E5%8A%A0%E9%80%9F)


常见问题自动应答微信公众号: `hustoj`
<img src="http://hustoj.com/wx.jpg" height="180">

关注后回复： 新装系统、升级、目录等关键词，系统会自动回复相关帮助。

有问题请先查阅
**[FAQ常见问答](https://github.com/zhblue/hustoj/blob/master/wiki/FAQ.md)** 和 **[Wiki使用技巧](https://github.com/zhblue/hustoj/tree/master/wiki)** 或使用搜索引擎。 

**安装完成，用admin作为用户名注册一个用户，自动成为管理员。**

大部分功能和选项的开关和参数调整都在配置文件中，安装后几个重要配置文件的位置如下：

路径                                                                                |  内容
----------------------------------------------------------------------------------- | ----------------------------
`/home/judge/etc/judge.conf`                                                        |  判题 `judged` `judge_client`
`/home/judge/src/web/include/db_info.inc.php`                                       |  Web
`/etc/php5/fpm/php.ini` 或 `/etc/php7.0/fpm/php.ini` 或 `/etc/php.ini` (in Centos7)  |  php
`/etc/nginx/sites-enabled/default` 或 `/etc/nginx/nginx.conf` (in Centos7)           |  nginx
    
如果用户量比较大，报 `50x` 错误，可能需要修改 `/etc/nginx/nginx.conf` 中的设置：

```conf
	worker_processes 8;    #其中数字8可以取CPU核心数的整数倍。
	events {
		worker_connections 2048;
		multi_accept on;
	}
```
如果遇到比赛人数多，比赛排名 `xls` 文件无法下载，请修改 `/etc/nginx/sites-enabled/default` ，在 `fastcgi_pass` 一行的后面增加

```
 	fastcgi_buffer_size 128k;
        fastcgi_buffers 32 32k;
```
保存后，重启 `nginx`

## 性能测试

可以导入这个[FPS文件](https://github.com/zhblue/freeproblemset/blob/master/fps-examples/PerformanceTest.xml)
等待判题完成。

![fdb2ade0dbba910e77ef31543aff7946](https://github.com/zhblue/hustoj/assets/3926566/109d4068-879b-49b2-adfd-e24b9d30a6fa)

最后全部判完，这个AWT越小，说明判题速度越快，大致估算一下用7200去除这个值，就是服务器能承载的比赛人数。


## 备份

脚本安装的用户，可以使用 `install` 目录中的 `bak.sh`进行备份。

```
sudo bash /home/judge/src/install/bak.sh
```

备份后的数据在 `/var/backups/` 目录下, 命名格式为 hustoj_%Y%m%d.tar.bz2。

百度学习crontab的用法后，可以使用 `sudo crontab -e` 定制自动备份计划，部分安装脚本中包含了自动备份，但可能需要运行上面的语句一次来激活。

## 迁移到CentOS
如果你需要进行跨系统迁移（如从 Ubuntu 迁移到 CentOS ），可以尝试使用下面的脚本backup+.sh进行备份, 对应的*.tar.gz，备份的文件需要用restore+.sh还原。

```shell
sudo bash /home/judge/src/install/backup+.sh  #备份后的归档在 `/home/judge/backup` 命名格式为 +%Y-%m-%d-%H-%M-%S.tar.gz
```


## 迁移

首先在新服务器上做全新安装和测试，没有问题后，再迁移数据。

将你需要迁移的归档复制到目标系统的/home/judge/src/install目录下，执行下面的脚本进行恢复（ 脚本的第一个参数为恢复的目标归档，20221026 指你实际复制过来的文件名中的日期数字）。

```shell
sudo su
cd /home/judge/src/install/
bash restore.sh hustoj_20221026.tar.bz2
```
脚本的第一个参数为恢复的目标归档，如果没有参数则默认为按名字排序后字典序最大的归档

*如果是backup+.sh备份的.tar.gz文件，用restore+.sh还原。
```shell
sudo su
cd /home/judge/src/install/
bash restore+.sh 备份文件的文件名
```

## 更新升级

脚本安装的用户，可以使用 `install` 目录中的 `fixing.sh` 进行更新升级。

```
sudo bash /home/judge/src/install/fixing.sh
```

升级脚本执行后，可能需要登陆web端管理后台，执行一次更新数据库。
	
* hustoj开源版的所有历史版本，只要没有对数据库结构进行改动，都可以无损升级到最新版本，包括10年以上历史的早期版本。
* 更新后，原来系统的目录会移动到 old.日期 目录里。
* 如果老系统更新有疑问，随时加官方群咨询群主。

## 修复

自己不小心改坏了 `web` 代码，可以使用 `install` 目录中的 `fixing.sh` 进行系统修复。
```
sudo bash /home/judge/src/install/fixing.sh
```

## 支持捐助、加入社区

使用上需要帮助，请加用户交流 QQ 群 `23361372` ，验证问题答案：`【学校、公司、机构】姓名`。

群共享有题库、安装盘、文档 ，群内可以讨论、答疑 。
新加群，请改群名片，5分钟后可以发言。

群内可以探讨技术，不能攻击、侮辱他人。
请尊重开源软件开发者的辛苦劳动，出言不逊者将被踢出。

您可以用这几种方式支援本项目：

1、领取并使用支付宝红包

<img src="http://tk.hustoj.com/upload/image/20180621/20180621190059_62537.png" width="140px" />

2、在 [TK题库](http://tk.hustoj.com) 充值下载题目

3、右上角点击Star，给本项目加星

4、保留您安装使用的系统中页脚的公众号和红包二维码

5、在您的论文中引用本项目的网址

6、向其他老师同学推荐本项目

## 系统演示

[前台演示](http://demo.hustoj.com/)
[龙芯部署](http://my.hustoj.com/)

## 后台功能

![image](https://github.com/zhblue/hustoj/assets/3926566/01746a51-02e4-4252-83c1-653b787b1214)


## 硬件需求

处理器1CPU核心， 1G内存，20G硬盘可以安装，1Mbps 网络带宽，约能满足20~50人轻度使用。

人数每增加50人，等比例增加核心数，内存，硬盘空间和网络带宽。


[阿里云](https://www.aliyun.com/)，[腾讯云](https://curl.qcloud.com/kevnXODi)，[华为云](https://activity.huaweicloud.com/)，最小学生机均可稳定运行。

<img src="https://raw.githubusercontent.com/zhblue/hustoj/master/wiki/hardware.png" />

更严谨的请求数 QPS 测试,请参考 [@muzea](https://github.com/muzea) 的 [HUSTOJ web 跑分小工具](https://github.com/muzea/hustoj-benchmark) 。

## 免费题库

访问项目[FPS](https://github.com/zhblue/freeproblemset/tree/master/fps-examples)下载免费例程。

访问[TK题库免费专区](http://tk.hustoj.com/problemset.php?search=free)

FQ访问[谷歌代码存档版](http://code.google.com/p/freeproblemset)，下载老版本 FPS 共享题库。

## 你可能感兴趣的项目

[HUSTOJ-Reborn](https://github.com/Azure99/hustoj-reborn) 基于TS和Rust的AI重现版本。

[HUSTOJ-Go](https://github.com/sempr/hustoj-go) Go重写的独立判题机

	
## 推荐云服务商
[搬-瓦+工](https://bandwagonhost.com/aff.php?aff=67213)
[UCloud年度大促](https://www.ucloud.cn/site/active/kuaijie.html?invitation_code=C1x6A291CBB02E8)
[快杰云主机推广](https://www.ucloud.cn/site/active/ohost.html?invitation_code=C1x6A291CBB02E8)
	
## 推荐开源IDE
[小熊猫](https://github.com/royqh1979/RedPanda-CPP/releases)
