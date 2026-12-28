/**
 * server-clock.js
 * 在页面 #nowdate 元素中显示与服务器同步的当前时间（每秒刷新）。
 * 用法：先在模板中设置 window.OJ_SERVER_TIME = "<服务器当前时间 Y/m/d H:i:s>"，再引用本文件。
 */
(function () {
  var cfg = window.OJ_SERVER_TIME || '';
  var diff = cfg ? new Date(cfg).getTime() - new Date().getTime() : 0;
  if (isNaN(diff)) diff = 0;

  function pad(v) {
    return v < 10 ? '0' + v : '' + v;
  }

  window.clock = function clock() {
    var x = new Date(new Date().getTime() + diff);
    var y = x.getYear() + 1900;
    if (y > 3000) y -= 1900;
    var n = y + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()) + ' ' +
      pad(x.getHours()) + ':' + pad(x.getMinutes()) + ':' + pad(x.getSeconds());
    var el = document.getElementById('nowdate');
    if (el) el.innerHTML = n;
    setTimeout(clock, 1000);
  };
  clock();
})();
