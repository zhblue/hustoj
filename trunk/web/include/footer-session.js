/**
 * footer-session.js
 * 页面停留 20 分钟后刷新会话（更新 #sk 中的 session.php）。
 */
$(document).ready(function(){
                window.setTimeout("$('#sk').attr('src','session.php');",1200000);
        });
