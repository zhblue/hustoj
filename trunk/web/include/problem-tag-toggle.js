/**
 * problem-tag-toggle.js
 * 题库页“显示标签”开关，状态保存在 localStorage('show_tag')。
 * 可选配置：
 *   window.OJ_TAG_TOGGLE = {
 *     containerClass: "checked",              // 开启时给 #show_tag 添加的类名
 *     styleOn: "",                            // 开启时 #show_tag_style 内容
 *     styleOff: ".show_tag_controled { display: none !important; }", // 关闭时样式
 *     ariaPressed: false,                     // 是否为按钮式开关同步 aria-pressed
 *     noTransition: true                      // 是否移除 #show_tag 的 no-transition 类
 *   };
 * 无 #show_tag_input 时按 containerClass 判断状态（luogu 模板的开关按钮）。
 */
(function () {
  var cfg = window.OJ_TAG_TOGGLE || {};
  var container = document.getElementById('show_tag');
  var input = document.getElementById('show_tag_input');
  var style = document.getElementById('show_tag_style');
  if (!container || !style) return;

  var cls = cfg.containerClass || 'checked';
  var styleOn = cfg.styleOn !== undefined ? cfg.styleOn : '';
  var styleOff = cfg.styleOff !== undefined ? cfg.styleOff : '.show_tag_controled { display: none !important; }';

  function apply(on, save) {
    if (input) input.checked = on;
    if (on) container.classList.add(cls);
    else container.classList.remove(cls);
    if (cfg.ariaPressed) container.setAttribute('aria-pressed', on ? 'true' : 'false');
    style.innerHTML = on ? styleOn : styleOff;
    if (save) localStorage.setItem('show_tag', on ? '1' : '0');
  }

  apply(localStorage.getItem('show_tag') !== '0', false);

  if (cfg.noTransition !== false) {
    setTimeout(function () {
      container.classList.remove('no-transition');
    }, 50);
  }

  $(document).ready(function () {
    $('#show_tag').on('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var isNowChecked = input ? !input.checked : !container.classList.contains(cls);
      apply(isNowChecked, true);
    });
  });
})();
