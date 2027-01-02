-- HUSTOJ Playwright E2E fixture data.
-- Password for every seeded user: root123  (HUSTOJ pwGen hash, length 32 compat)
USE jol;
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DELETE FROM solution;
DELETE FROM source_code;
DELETE FROM source_code_user;
DELETE FROM compileinfo;
DELETE FROM runtimeinfo;
DELETE FROM contest_problem;
DELETE FROM contest;
DELETE FROM problem;
DELETE FROM privilege;
DELETE FROM users;
DELETE FROM news;
DELETE FROM mail;
DELETE FROM topic;
DELETE FROM reply;
DELETE FROM balloon;
DELETE FROM printer;
DELETE FROM share_code;
DELETE FROM sim;
DELETE FROM online;
DELETE FROM loginlog;
DELETE FROM custominput;
DELETE FROM solution_ai_answer;
DELETE FROM openai_task_queue;
DELETE FROM problem_solution;
DELETE FROM contest_clarification;
DELETE FROM loginlog;

INSERT INTO users (user_id,email,password,defunct,ip,reg_time,expiry_date,volume,language,nick,school,parent_phone,group_name,activecode,submit,solved,accesstime)
VALUES
('admin','admin@localhost','UuBmHH15CttiaD5DQChCyPm2cxY0NTZi','N','127.0.0.1',NOW(),'2099-01-01',1,1,'管理员','HUSTOJ','','A','',3,1,NOW()),
('teacher','teacher@localhost','UuBmHH15CttiaD5DQChCyPm2cxY0NTZi','N','127.0.0.1',NOW(),'2099-01-01',1,1,'教练','HUSTOJ中学','','A','',1,1,NOW()),
('testuser','test@localhost','UuBmHH15CttiaD5DQChCyPm2cxY0NTZi','N','127.0.0.1',NOW(),'2099-01-01',1,1,'测试用户','HUSTOJ','','B','',4,2,NOW()),
('user2','user2@localhost','UuBmHH15CttiaD5DQChCyPm2cxY0NTZi','N','127.0.0.1',NOW(),'2099-01-01',1,1,'用户二','HUSTOJ','','B','',0,0,NOW()),
('defunctuser','defunct@localhost','UuBmHH15CttiaD5DQChCyPm2cxY0NTZi','Y','127.0.0.1',NOW(),'2099-01-01',1,1,'已停用','HUSTOJ','','C','',0,0,NOW()),
('vipuser','vip@localhost','UuBmHH15CttiaD5DQChCyPm2cxY0NTZi','N','127.0.0.1',NOW(),'2099-01-01',1,1,'VIP用户','HUSTOJ','','C','',0,0,NOW());

UPDATE users SET coin_earned=100 WHERE user_id IN ('testuser','admin');

INSERT INTO privilege (user_id,rightstr,valuestr,defunct) VALUES
('admin','administrator','true','N'),
('teacher','problem_editor','true','N'),
('teacher','contest_creator','true','N'),
('teacher','source_browser','true','N'),
('teacher','http_judge','true','N'),
('teacher','password_setter','true','N'),
('testuser','vip','true','N'),
('testuser','c1003','true','N'),
('testuser','c1005','true','N'),
('vipuser','vip','true','N'),
('admin','balloon','true','N'),
('teacher','balloon','true','N'),
('admin','printer','true','N');

INSERT INTO problem (problem_id,title,description,input,output,sample_input,sample_output,spj,hint,source,in_date,time_limit,memory_limit,defunct,accepted,submit,solved,coin,remote_oj,remote_id)
VALUES
(1000,'A+B Problem','<div class="md">计算两个整数的和。\n\n**输入**：两个整数 `a` 和 `b`\n\n**输出**：它们的和</div>','一行两个整数 a 和 b，用空格分隔。','输出一个整数表示 a+b。','1 2','3','0','注意数据范围。','入门','2026-01-01 00:00:00',1.000,128,'N',2,5,2,1,'',''),
(1001,'字符串反转','给定一个字符串，输出它的反转。','一行一个字符串 s。','输出反转后的字符串。','hello','olleh','0','','入门','2026-01-01 00:00:00',1.000,128,'N',0,3,0,1,'',''),
(1002,'隐藏的旧题目','这是一道已下架的题目。','输入','输出','1','1','0','','旧题','2025-01-01 00:00:00',1.000,64,'Y',0,0,0,0,'',''),
(1003,'带 SPJ 的题目','判断两个数是否相等，输出 YES 或 NO。','两个整数','YES 或 NO','1 1','YES','1','SPJ 特殊评测','测试','2026-01-01 00:00:00',2.000,256,'N',1,2,1,2,'',''),
(1004,'远程评测题目','[md]这是一道 **Markdown** 题面，公式 $a+b=c$。[/md]','输入','输出','1 2','3','0','','远程','2026-01-01 00:00:00',1.000,128,'N',0,1,0,1,'HDU','1000'),
(1005,'带引号与特殊字符 <题目>','<p>输入输出样例包含 &lt; &gt; &amp; 等字符，测试转义与 XSS 过滤。</p>','输入 x','输出 x','a<b','a&lt;b','0','提示 <b>加粗</b>','来源 O\'Reilly','2026-01-01 00:00:00',1.000,128,'N',0,0,0,1,'',''),
(2000,'比赛 A+B','<div class="md">计算两个整数的和。</div>','一行两个整数 a 和 b，用空格分隔。','输出一个整数表示 a+b。','1 2','3','0','','比赛题','2026-01-01 00:00:00',1.000,128,'N',1,2,1,1,'',''),
(2001,'比赛 字符串反转','给定一个字符串，输出它的反转。','一行一个字符串 s。','输出反转后的字符串。','hello','olleh','0','','比赛题','2026-01-01 00:00:00',1.000,128,'N',0,2,0,1,'',''),
(2002,'比赛 SPJ','比赛中的 SPJ 题目。','输入','输出','1','1','1','','比赛题','2026-01-01 00:00:00',1.000,128,'N',0,1,0,1,'',''),
(2003,'比赛 远程题','比赛中的远程评测题。','输入','输出','1','1','0','','比赛题','2026-01-01 00:00:00',1.000,128,'N',0,0,0,1,'HDU','1001'),
(2100,'已结束比赛题 A','已结束比赛题目 A。','输入','输出','1','1','0','','比赛题','2025-01-01 00:00:00',1.000,128,'N',1,1,1,1,'',''),
(2101,'已结束比赛题 B','已结束比赛题目 B。','输入','输出','2','2','0','','比赛题','2025-01-01 00:00:00',1.000,128,'N',0,1,0,1,'',''),
(3000,'未来比赛题 A','未来比赛题目。','输入','输出','1','1','0','','比赛题','2026-01-01 00:00:00',1.000,128,'N',0,0,0,1,'',''),
(4000,'私密比赛题 A','私密比赛题目。','输入','输出','1','1','0','','比赛题','2026-01-01 00:00:00',1.000,128,'N',0,0,0,1,'',''),
(5000,'VIP 比赛题 A','VIP 比赛题目。','输入','输出','1','1','0','','比赛题','2026-01-01 00:00:00',1.000,128,'N',0,0,0,1,'',''),
(6000,'限时比赛题 A','个人限时比赛题目。','输入','输出','1','1','0','','比赛题','2026-01-01 00:00:00',1.000,128,'N',0,0,0,1,'',''),
(7000,'NOIP 比赛题 A','NOIP 模拟比赛题目。','输入','输出','1','1','0','','比赛题','2026-01-01 00:00:00',1.000,128,'N',0,0,0,1,'','');

INSERT INTO contest (contest_id,title,start_time,end_time,defunct,description,private,langmask,password,contest_type,subnet,user_id)
VALUES
(1000,'测试比赛',DATE_SUB(NOW(), INTERVAL 1 DAY),DATE_ADD(NOW(), INTERVAL 1 DAY),'N','本地测试用比赛，计算总分。',0,0,'',0,'','admin'),
(1001,'已结束的比赛',DATE_SUB(NOW(), INTERVAL 10 DAY),DATE_SUB(NOW(), INTERVAL 9 DAY),'N','已经结束的比赛。',0,0,'',0,'','admin'),
(1002,'未来比赛',DATE_ADD(NOW(), INTERVAL 1 DAY),DATE_ADD(NOW(), INTERVAL 2 DAY),'N','尚未开始的比赛。',0,0,'',0,'','admin'),
(1003,'私密比赛',DATE_SUB(NOW(), INTERVAL 1 DAY),DATE_ADD(NOW(), INTERVAL 1 DAY),'N','需要权限的私密比赛。',1,0,'secret',0,'','admin'),
(1004,'[VIP] VIP专享赛',DATE_SUB(NOW(), INTERVAL 1 DAY),DATE_ADD(NOW(), INTERVAL 1 DAY),'N','VIP 可以访问的比赛。',1,0,'',0,'','admin'),
(1005,'个人限时训练',DATE_SUB(NOW(), INTERVAL 1 DAY),DATE_ADD(NOW(), INTERVAL 1 DAY),'N','个人限时60分钟训练赛',0,0,'',0,'','admin'),
(1006,'可报名比赛',DATE_ADD(NOW(), INTERVAL 2 DAY),DATE_ADD(NOW(), INTERVAL 3 DAY),'N','开放报名的比赛。',3,0,'',0,'','admin'),
(1007,'NOIP模拟赛',DATE_SUB(NOW(), INTERVAL 10 DAY),DATE_SUB(NOW(), INTERVAL 9 DAY),'N','noip 规则比赛。',0,0,'',16,'','admin'),
(1008,'已关闭的比赛',DATE_SUB(NOW(), INTERVAL 1 DAY),DATE_ADD(NOW(), INTERVAL 1 DAY),'Y','defunct 比赛。',0,0,'',0,'','admin'),
(1009,'子网限制比赛',DATE_SUB(NOW(), INTERVAL 1 DAY),DATE_ADD(NOW(), INTERVAL 1 DAY),'N','仅限校内子网。',0,0,'',0,'192.168.0.0/16','admin'),
(1010,'语言限制比赛',DATE_SUB(NOW(), INTERVAL 1 DAY),DATE_ADD(NOW(), INTERVAL 1 DAY),'N','只允许 C++ 提交。',0,1,'',0,'','admin');

INSERT INTO contest_problem (problem_id,contest_id,title,num,c_accepted,c_submit) VALUES
(2000,1000,'A+B Problem',0,1,2),
(2001,1000,'字符串反转',1,0,2),
(2002,1000,'比赛 SPJ',2,0,1),
(2003,1000,'比赛 远程题',3,0,0),
(2100,1001,'已结束比赛题 A',0,1,1),
(2101,1001,'已结束比赛题 B',1,0,1),
(3000,1002,'未来比赛题 A',0,0,0),
(4000,1003,'私密比赛题 A',0,0,0),
(5000,1004,'VIP 比赛题 A',0,0,0),
(6000,1005,'限时比赛题 A',0,0,0),
(7000,1007,'NOIP 比赛题 A',0,0,0),
(2000,1010,'语言限制题',0,0,0);

-- Solutions cover result codes 0..11, languages 0..6, contest/non-contest, valid 0/1, sim rows.
INSERT INTO solution (solution_id,problem_id,user_id,nick,time,memory,in_date,result,language,ip,contest_id,valid,num,code_length,judgetime,pass_rate,first_time,lint_error,judger,remote_oj,remote_id)
VALUES
(1,1000,'testuser','测试用户',15,1560,DATE_SUB(NOW(), INTERVAL 5 HOUR),4,1,'127.0.0.1',0,1,-1,92,NOW(),1.000,1,0,'LOCAL','',''),
(2,1000,'admin','管理员',14,1560,DATE_SUB(NOW(), INTERVAL 4 HOUR),6,1,'127.0.0.1',0,1,-1,88,NOW(),0.500,0,0,'LOCAL','',''),
(3,1001,'admin','管理员',0,0,DATE_SUB(NOW(), INTERVAL 3 HOUR),11,1,'127.0.0.1',0,1,-1,40,NOW(),0.000,0,0,'LOCAL','',''),
(4,1001,'testuser','测试用户',3,1024,DATE_SUB(NOW(), INTERVAL 2 HOUR),10,1,'127.0.0.1',0,1,-1,75,NOW(),0.000,0,0,'LOCAL','',''),
(5,2000,'testuser','测试用户',15,1560,DATE_SUB(NOW(), INTERVAL 90 MINUTE),4,1,'127.0.0.1',1000,1,0,92,NOW(),1.000,1,0,'LOCAL','',''),
(6,2001,'admin','管理员',1001,2048,DATE_SUB(NOW(), INTERVAL 80 MINUTE),7,1,'127.0.0.1',1000,1,1,75,NOW(),0.000,0,0,'LOCAL','',''),
(7,2001,'testuser','测试用户',500,2048,DATE_SUB(NOW(), INTERVAL 70 MINUTE),6,2,'127.0.0.1',1000,1,1,60,NOW(),0.000,0,0,'LOCAL','',''),
(8,2000,'admin','管理员',20,1600,DATE_SUB(NOW(), INTERVAL 60 MINUTE),5,1,'127.0.0.1',1000,1,0,100,NOW(),0.000,0,0,'LOCAL','',''),
(9,2100,'testuser','测试用户',5,800,DATE_SUB(NOW(), INTERVAL 9 DAY),4,3,'127.0.0.1',1001,1,0,120,NOW(),1.000,1,0,'LOCAL','',''),
(10,2101,'testuser','测试用户',0,0,DATE_SUB(NOW(), INTERVAL 9 DAY),11,4,'127.0.0.1',1001,1,1,50,NOW(),0.000,0,0,'LOCAL','',''),
(11,1000,'testuser','测试用户',0,0,DATE_SUB(NOW(), INTERVAL 30 MINUTE),1,5,'127.0.0.1',0,1,-1,30,NOW(),0.000,0,0,'','',''),
(12,1000,'testuser','测试用户',0,0,DATE_SUB(NOW(), INTERVAL 29 MINUTE),2,6,'127.0.0.1',0,1,-1,30,NOW(),0.000,0,0,'','',''),
(13,1000,'user2','用户二',500,1024,DATE_SUB(NOW(), INTERVAL 28 MINUTE),8,0,'127.0.0.1',0,1,-1,35,NOW(),0.000,0,0,'','',''),
(14,1000,'user2','用户二',500,1024,DATE_SUB(NOW(), INTERVAL 27 MINUTE),9,1,'127.0.0.1',0,1,-1,35,NOW(),0.000,0,0,'','',''),
(15,1000,'testuser','测试用户',500,1024,DATE_SUB(NOW(), INTERVAL 26 MINUTE),0,1,'127.0.0.1',0,1,-1,35,NOW(),0.000,0,0,'','',''),
(16,2002,'testuser','测试用户',10,1200,DATE_SUB(NOW(), INTERVAL 20 MINUTE),12,1,'127.0.0.1',1000,1,2,40,NOW(),0.500,0,0,'','',''),
(17,2003,'admin','管理员',10,1200,DATE_SUB(NOW(), INTERVAL 19 MINUTE),13,1,'127.0.0.1',1000,1,3,40,NOW(),0.000,0,0,'','','');

INSERT INTO source_code (solution_id,source) VALUES
(1,'#include <iostream>\nusing namespace std;\nint main(){int a,b;cin>>a>>b;cout<<a+b<<endl;return 0;}\n'),
(2,'#include <iostream>\nusing namespace std;\nint main(){int a,b;cin>>a>>b;cout<<a-b<<endl;return 0;}\n'),
(3,'#include <iostream>\nint main(){int a b; return 0;}\n'),
(4,'#include <iostream>\nint main(){int *p=0; *p=1; return 0;}\n'),
(5,'#include <iostream>\nusing namespace std;\nint main(){int a,b;cin>>a>>b;cout<<a+b<<endl;return 0;}\n'),
(6,'#include <iostream>\nusing namespace std;\nint main(){while(true);return 0;}\n'),
(7,'#include <iostream>\nusing namespace std;\nint main(){int a=1; cout<<a; return 0;}\n'),
(8,'#include <iostream>\nusing namespace std;\nint main(){cout<<"{}{}"<<endl;return 0;}\n'),
(9,'public class Main{public static void main(String[] a){System.out.println("ok");}}\n'),
(10,'print(1)\n'),
(11,'#include <stdio.h>\nint main(){return 0;}\n'),
(12,'print "hello"\n'),
(13,'int main(){return 0;}\n'),
(14,'<html><body>hello</body></html>\n'),
(15,'<?php echo 1; ?>\n'),
(16,'#include <iostream>\nint main(){return 0;}\n'),
(17,'#include <iostream>\nint main(){return 0;}\n');
INSERT INTO source_code_user (solution_id,source) SELECT solution_id,source FROM source_code;
INSERT INTO compileinfo (solution_id,error) VALUES (3,'main.cpp:2:18: error: expected semicolon before b');
INSERT INTO runtimeinfo (solution_id,error) VALUES (4,'Segmentation fault (core dumped)');
INSERT INTO custominput (solution_id,input_text) VALUES (1,'1 2\n3 4\n');

INSERT INTO news (news_id,user_id,title,content,time,importance,menu,defunct) VALUES
(1000,'admin','HelloWorld!','<p>欢迎使用 HUSTOJ 本地测试环境。</p>',DATE_SUB(NOW(), INTERVAL 2 DAY),1,1,'N'),
(1001,'admin','比赛通知','<p>本周将举行测试比赛，请同学们踊跃参加。</p>',DATE_SUB(NOW(), INTERVAL 1 DAY),2,0,'N'),
(1002,'admin','系统公告','<p>系统维护通知。</p>',DATE_SUB(NOW(), INTERVAL 3 DAY),0,0,'N'),
(1003,'admin','隐藏公告','<p>这是一条已隐藏的公告。</p>',DATE_SUB(NOW(), INTERVAL 4 DAY),0,0,'Y'),
(1004,'admin','菜单公告','<p>菜单中显示的公告。</p>',DATE_SUB(NOW(), INTERVAL 5 DAY),1,1,'N'),
(1005,'admin','faqs.en','<p>English FAQ from news.</p>',DATE_SUB(NOW(), INTERVAL 6 DAY),0,0,'N'),
(1006,'admin','分组题目列表','<p>[plist=1000,1001,1002]基础题单[/plist]</p>',DATE_SUB(NOW(), INTERVAL 7 DAY),0,0,'N');

INSERT INTO mail (mail_id,to_user,from_user,title,content,new_mail,reply,in_date,defunct) VALUES
(1,'admin','testuser','测试邮件','你好，这是一封测试邮件。',1,0,DATE_SUB(NOW(), INTERVAL 1 HOUR),'N'),
(2,'testuser','admin','回复：测试邮件','收到，谢谢。',0,1,DATE_SUB(NOW(), INTERVAL 30 MINUTE),'N'),
(3,'user2','admin','欢迎信','欢迎加入。',1,0,DATE_SUB(NOW(), INTERVAL 2 HOUR),'N');

INSERT INTO topic (tid,title,status,top_level,cid,pid,author_id) VALUES
(1,'如何提高算法能力？',0,1,0,-1,'testuser'),
(2,'关于测试比赛题目 A 的讨论',0,0,1000,0,'user2'),
(3,'已关闭的讨论',1,0,0,-1,'admin'),
(4,'题目 1000 的疑问',0,0,0,1000,'testuser');

INSERT INTO reply (rid,author_id,time,content,topic_id,status,ip) VALUES
(1,'admin',DATE_SUB(NOW(), INTERVAL 20 MINUTE),'多做题、多总结。',1,0,'127.0.0.1'),
(2,'testuser',DATE_SUB(NOW(), INTERVAL 10 MINUTE),'谢谢老师！',1,0,'127.0.0.1'),
(3,'user2',DATE_SUB(NOW(), INTERVAL 5 MINUTE),'同问，这道题怎么优化？',2,0,'127.0.0.1');

INSERT INTO balloon (balloon_id,user_id,sid,cid,pid,status) VALUES
(1,'testuser',5,1000,0,0),
(2,'admin',5,1000,0,1),
(3,'testuser',9,1001,0,2);

INSERT INTO printer (printer_id,user_id,in_date,status,content) VALUES
(1,'testuser',DATE_SUB(NOW(), INTERVAL 1 HOUR),0,'A+B Problem 代码打印'),
(2,'testuser',DATE_SUB(NOW(), INTERVAL 2 HOUR),1,'字符串反转 代码打印');

INSERT INTO share_code (share_id,user_id,title,share_code,language,share_time) VALUES
(1,'testuser','A+B 题解','#include <iostream>\nint main(){int a,b;cin>>a>>b;cout<<a+b;}\n','1',DATE_SUB(NOW(), INTERVAL 3 HOUR)),
(2,'admin','排序模板','void sort(int *a,int n){}','1',DATE_SUB(NOW(), INTERVAL 4 HOUR));

INSERT INTO sim (s_id,sim_s_id,sim) VALUES (2,1,85);

INSERT INTO online (hash,ip,ua,refer,lastmove,firsttime,uri) VALUES
('abcdef0123456789abcdef0123456789','127.0.0.1','Mozilla/5.0 Test Browser','/index.php',UNIX_TIMESTAMP()-60,UNIX_TIMESTAMP()-3600,'/problemset.php'),
('1234567890abcdef1234567890abcdef','127.0.0.2','Mozilla/5.0 Other Browser','/contest.php',UNIX_TIMESTAMP()-120,UNIX_TIMESTAMP()-7200,'/contest.php?cid=1000');

INSERT INTO loginlog (user_id,password,ip,time) VALUES
('admin','c1005','127.0.0.1',DATE_SUB(NOW(), INTERVAL 10 MINUTE)),
('testuser','c1005','127.0.0.1',DATE_SUB(NOW(), INTERVAL 5 MINUTE)),
('admin','root123','127.0.0.1',DATE_SUB(NOW(), INTERVAL 1 HOUR));

INSERT INTO solution_ai_answer (solution_id,answer) VALUES (1,'这是测试用的 AI 题解。');
INSERT INTO openai_task_queue (id,user_id,task_type,solution_id,problem_id,request_body,status,response_body,error_message,create_date,update_date) VALUES
(1,'testuser','explain',1,1000,'{}',1,'done','',DATE_SUB(NOW(), INTERVAL 2 HOUR),DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(2,'testuser','explain',2,1000,'{}',0,'','',DATE_SUB(NOW(), INTERVAL 1 HOUR),DATE_SUB(NOW(), INTERVAL 1 HOUR));

SET FOREIGN_KEY_CHECKS = 1;
