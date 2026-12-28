/**
 * page-init.js
 * 页面公共初始化（js.php）：登录用户信息加载、公告跑马灯、csrf 加载、菜单/背景布局、
 * 管理员“添加来源”与提示展开，以及控制台项目信息输出。
 * 用法：先在模板中设置 window.OJ_PAGE_INIT = {
 *   template, marquee, pathFix, bg, canAddSource, clickViewHint,
 *   // 以下均为可选配置，默认值与重构前模板行为一致
 *   loginUser, marqueeTarget, marqueeStyle, marqueeClass,
 *   marqueeWrapperClass, marqueePrefixHtml,
 *   menuCenter, screenClass, rowHover, zoomLabel, adminMod,
 *   hintMode ("icon"|"button"), hintHide, hintShowText, hintHideText,
 *   footer, footerHelp, beian, consoleMessages
 * }，再引用本文件。
 */
var OJ_PAGE_CFG = window.OJ_PAGE_INIT || {};
$(document).ready(function () {
  if (OJ_PAGE_CFG.loginUser !== false) {
    $("#login_user_id").load("template/" + OJ_PAGE_CFG.template + "/login_user_id.php");
  }
  if (OJ_PAGE_CFG.marquee) {
    var mqStyle = OJ_PAGE_CFG.marqueeStyle !== undefined ? OJ_PAGE_CFG.marqueeStyle : "margin-top:-10px;margin-bottom:10px";
    var mqClass = OJ_PAGE_CFG.marqueeClass !== undefined ? OJ_PAGE_CFG.marqueeClass : "padding";
    var msg = "<marquee style='" + mqStyle + "' id=broadcast direction='left' scrollamount=3 scrolldelay=50 onMouseOver='this.stop()'" +
      " onMouseOut='this.start()' class='" + mqClass + "' >" + OJ_PAGE_CFG.marquee + "</marquee>";
    if (OJ_PAGE_CFG.marqueeWrapperClass) {
      msg = "<div class='" + OJ_PAGE_CFG.marqueeWrapperClass + "'>" + (OJ_PAGE_CFG.marqueePrefixHtml || "") + msg + "</div>";
    }
    $(OJ_PAGE_CFG.marqueeTarget || "#main").prepend(msg);
  }
  $("form").append("<div id='csrf' />");
  $("#csrf").load((OJ_PAGE_CFG.pathFix || "") + "csrf.php");
  if (OJ_PAGE_CFG.menuCenter !== false) {
    let left = window.innerWidth - parseInt($("#menu").css("width")) - 100;
    left /= 2;
    $("#menu").attr("style", "margin-left:auto;margin-right:auto;");
  }
  var screen_width = window.screen.width;
  var screen_height = window.screen.height;
  if (OJ_PAGE_CFG.screenClass !== false) {
    if (screen_width < 800) $("#main").attr("class", "");
    if (screen_width < 800) $("#MainBg-C").attr("class", "");
  }

  if (OJ_PAGE_CFG.bg) $('body').css('background', 'url(' + OJ_PAGE_CFG.bg + ')').css('background-repeat', 'no-repeat').css('background-size', '100%');
  if (OJ_PAGE_CFG.rowHover !== false && window.location.href.indexOf("rank") == -1) {
    $("tr").mouseover(function () { $(this).addClass("active") });
    $("tr").mouseout(function () { $(this).removeClass("active") })
  }

  if (OJ_PAGE_CFG.canAddSource) {
    $("div[fd=source]").each(function () {
      let pid = $(this).attr('pid');
      $(this).append("<span><span class='label label-success' pid='" + pid + "' onclick='problem_add_source(this," + pid + ");'>+</span></span>");
    });
  }

  if (OJ_PAGE_CFG.zoomLabel) {
    $('a.label').css("cursor", "zoom-in");
  }

  if (OJ_PAGE_CFG.adminMod && typeof admin_mod === 'function') {
    admin_mod();
  }

  if (OJ_PAGE_CFG.footer) {
    $("body").append("<div id=footer class=center >GPLv2 licensed by <a href='https://github.com/zhblue/hustoj' >HUSTOJ</a> " + (new Date()).getFullYear() + " </div>");
    $("body").append("<center>" + (OJ_PAGE_CFG.footerHelp || "") + "</center>");
    $("body").append("<div class=center > <img src='http://cdn.hustoj.com/wx.jpg' width='120px'><img src='http://cdn.hustoj.com/alipay.png' width='120px'><br> 欢迎关注微信公众号onlinejudge</div>");
    if (OJ_PAGE_CFG.beian) {
      $("body").append("<br><center><img src='image/icp.png'><a href='http://beian.miit.gov.cn/' target='_blank'>" + OJ_PAGE_CFG.beian + "</a></center>");
    }
  }

  $(".hint pre").each(function () {
    var content = $(this);
    if (OJ_PAGE_CFG.hintMode === 'button') {
      var showText = OJ_PAGE_CFG.hintShowText || "展开提示";
      var hideText = OJ_PAGE_CFG.hintHideText || "收起提示";
      var btn = $("<button type='button' class='lg-hint-toggle'>" + showText + "</button>");
      $(this).before(btn);
      btn.on('click', function () {
        content.toggle();
        $(this).text(content.is(':visible') ? hideText : showText);
      });
    } else {
      var plus = "<span class='glyphicon glyphicon-plus'>" + (OJ_PAGE_CFG.clickViewHint || "") + "</span>";
      $(this).before(plus);
      $(this).prev().click(function () {
        content.toggle();
      });
    }
    if (OJ_PAGE_CFG.hintHide) {
      $(this).hide();
    }
  });

});


function problem_add_source(sp, pid) {
  console.log("pid:" + pid);
  let p = $(sp).parent();
  p.html("<form onsubmit='return false;'><input type='hidden' name='m' value='problem_add_source'><input type='hidden' name='pid' value='" + pid + "'><input type='text' class='input input-large' name='ns'></form>");
  p.find("input").focus();
  p.find("input").change(function () {
    console.log(p.find("form").serialize());
    let ns = p.find("input[name=ns]").val();
    console.log("new source:" + ns);
    $.post("admin/ajax.php", p.find("form").serialize());
    p.parent().append("<span class='label label-success'>" + ns + "</span>");
    p.html("<span class='label label-success' pid='" + pid + "' onclick='problem_add_source(this," + pid + ");'>+</span>");
  });
}

(function () {
  var msgs = OJ_PAGE_CFG.consoleMessages;
  if (!msgs || !msgs.length) {
    msgs = [
      "If you want to change the appearance of the web pages, make a copy of bs3 under template directory.\nRename it to whatever you like, and change the $OJ_TEMPLATE value in db_info.inc.php\nAfter that modify files under your own directory .\n",
      "To enable mathjax in hustoj, check line 15 in /home/judge/src/web/template/bs3/js.php",
      "█████████████████████████████████████████\n████ ▄▄▄▄▄ ██▄▄ ▀  █▀█▄▄██ ███ ▄▄▄▄▄ ████\n████ █   █ █▀▄  █▀██ ██▄▄  █▄█ █   █ ████\n████ █▄▄▄█ █▄▀ █▄█▀█  ▄▄█▀▀▄██ █▄▄▄█ ████\n████▄▄▄▄▄▄▄█▄▀▄█ █ █▄█▄▀ █ ▀▄█▄▄▄▄▄▄▄████\n████ ▄▀▀█▄▄ █▄ █▄▄▄█▄█▀███▄  ██▀ ▄▀▀█████\n████▀█▀▀▀▀▄▀▀▄▀ ▄▄█▄ █▀▀ ▄▀▀▄  █▄▄▀▄█████\n████▄█ ▀▄▀▄▄ ▄ █▀█▀█ ▄▀▄ █▀▀▄█  ███  ████\n████▄ █▄ █▄▀▀▄██▀▄ ▄ ▄▄█▄█▀█▀   ▄█▀▄▀████\n████▄▄█   ▄▄██ █▄▄▀  ▄▀█▀▀▀ ▄█▀▄▄▀█ ▀████\n█████▄   ▀▄▄█ ▄▀▄▄▀▄▄▄▀▄▀█▀  ▀▀█▄█▀█▄████\n████ ▀ █▄▀▄▄█▀▀▄▀▀▄▄▄ ▀▀█▀ ▀▄▄█▀ ▀█ █████\n████ █▀   ▄ ▄ ▀█▀▄█ █▄▄███▀██▀▀██ ▀▄█████\n████▄▄▄██▄▄█ ▀█▄▄▄▀█ █▀▀█▀ █ ▄▄▄ █▀▄▀████\n████ ▄▄▄▄▄ █ ▄  ▄▄▀  ▄ ▀▄▄▄▄ █▄█   ▄█████\n████ █   █ ██ ▄▄▀▀█ ▀▀▀▀▀ ▄▀  ▄  ▀███████\n████ █▄▄▄█ █▀▄▄▄▀▀█ ▀▄ ▄▀██▄█ ██ █ █▄████\n████▄▄▄▄▄▄▄█▄███▄█▄▄▄████▄▄▄▄▄▄█▄██▄█████\n█████████████████████████████████████████\n            QQ扫码加官方群"
    ];
  }
  for (var i = 0; i < msgs.length; i++) console.log(msgs[i]);
})();
