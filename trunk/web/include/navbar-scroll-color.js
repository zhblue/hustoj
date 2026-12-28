/**
 * navbar-scroll-color.js
 * bshark 顶部导航栏：页面滚动超过 150px 或鼠标悬停时切换为白底深色文字，否则透明底白色文字。
 * 使用原生 DOM 实现，不依赖 jQuery（部分 bshark 页面未加载 jQuery）。
 */
(function () {
  var tac = 0;
  window.ooottt = window.setInterval(function () {
    var pps = window.pageYOffset || document.documentElement.scrollTop || 0;
    var menus = document.querySelectorAll('.topmenu');
    if (!menus.length) return;
    for (var i = 0; i < menus.length; i++) {
      var m = menus[i];
      if (!m.getAttribute('data-oj-hover-bound')) {
        m.setAttribute('data-oj-hover-bound', '1');
        m.addEventListener('mouseover', function () { tac = 1; });
        m.addEventListener('mouseout', function () { tac = 0; });
      }
    }
    var style = document.getElementById('navbarstyles');
    if (!style) return;
    if (tac == 1 || pps > 150) {
      for (var j = 0; j < menus.length; j++) menus[j].style.backgroundColor = '#fff';
      style.innerHTML = ".topmenu .item{color:#212223 !important;}";
    } else {
      for (var k = 0; k < menus.length; k++) menus[k].style.backgroundColor = 'transparent';
      style.innerHTML = ".topmenu .item{color:#fff !important;}";
    }
  }, 200);
})();
