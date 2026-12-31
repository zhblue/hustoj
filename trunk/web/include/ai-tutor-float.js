/**
 * ai-tutor-float.js
 * 题目页「AI助教」悬浮窗：点击带 data-ai-tutor-pid 的链接时，不跳转页面，
 * 而是在当前页面内打开可拖动的浮窗，通过 iframe 加载 ai_tutor.php?spa&pid=<题目id>，
 * 方便一边看题面一边看 AI 助教的提示。
 *
 * 渐进增强：脚本未加载或浏览器禁用 JS 时，链接仍会正常跳转到 ai_tutor.php?pid=<题目id>。
 */
(function () {
  if (window.__ojAiTutorFloatLoaded) return;
  window.__ojAiTutorFloatLoaded = true;

  var STYLE_ID = 'oj-ai-float-style';
  var POS_KEY = 'hustoj_ai_tutor_float_pos';
  var DEFAULT_W = 440;
  var DEFAULT_H = 620;

  var state = {
    el: null,
    frame: null,
    titleEl: null,
    pid: null,
    minimized: false,
    dragging: false,
    resizing: false,
    size: null
  };

  function viewportW() {
    return window.innerWidth || document.documentElement.clientWidth || 1024;
  }

  function viewportH() {
    return window.innerHeight || document.documentElement.clientHeight || 768;
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var css =
      '.oj-ai-float{position:fixed;z-index:2147483000;display:none;flex-direction:column;' +
      'background:#fff;border:1px solid #d1d5db;border-radius:12px;overflow:hidden;' +
      'box-shadow:0 12px 36px rgba(15,23,42,.28);box-sizing:border-box;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif;' +
      'line-height:normal;text-align:left;}' +
      '.oj-ai-float.open{display:flex;}' +
      '.oj-ai-float.minimized{height:auto!important;}' +
      '.oj-ai-float.minimized .oj-ai-float-body{display:none;}' +
      '.oj-ai-float.minimized .oj-ai-float-resize{display:none;}' +
      '.oj-ai-float-head{display:flex;align-items:center;justify-content:space-between;gap:8px;' +
      'padding:8px 10px 8px 14px;background:#2563eb;color:#fff;cursor:move;' +
      'user-select:none;-webkit-user-select:none;touch-action:none;flex:0 0 auto;}' +
      '.oj-ai-float-title{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '.oj-ai-float-actions{display:flex;align-items:center;gap:4px;flex:0 0 auto;}' +
      '.oj-ai-float-actions button{appearance:none;-webkit-appearance:none;margin:0;padding:0;' +
      'width:26px;height:26px;border:0;border-radius:6px;background:rgba(255,255,255,.16);' +
      'color:#fff;font-size:16px;line-height:26px;text-align:center;cursor:pointer;' +
      'box-shadow:none;font-family:inherit;min-width:0;text-transform:none;}' +
      '.oj-ai-float-actions button:hover{background:rgba(255,255,255,.32);}' +
      '.oj-ai-float-body{flex:1 1 auto;min-height:0;background:#fff;position:relative;}' +
      '.oj-ai-float-frame{display:block;width:100%;height:100%;border:0;background:#fff;}' +
      '.oj-ai-float-resize{position:absolute;right:0;bottom:0;width:18px;height:18px;z-index:2;cursor:nwse-resize;' +
      'touch-action:none;background:linear-gradient(135deg,transparent 0 55%,rgba(100,116,139,.65) 55% 62%,' +
      'transparent 62% 72%,rgba(100,116,139,.65) 72% 79%,transparent 79%);}' +
      '.oj-ai-float.dragging .oj-ai-float-frame,.oj-ai-float.resizing .oj-ai-float-frame{pointer-events:none;}' +
      'body.oj-ai-float-dragging{user-select:none!important;-webkit-user-select:none!important;cursor:move!important;}' +
      'body.oj-ai-float-resizing{user-select:none!important;-webkit-user-select:none!important;cursor:nwse-resize!important;}' +
      '@media (max-width:640px){.oj-ai-float{max-width:calc(100vw - 12px);max-height:calc(100vh - 12px);}}';
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.appendChild(document.createTextNode(css));
    (document.head || document.documentElement).appendChild(style);
  }

  function clampPos(left, top, w, h) {
    var vw = viewportW();
    var vh = viewportH();
    w = Math.min(w, vw);
    h = Math.min(h, vh);
    var maxLeft = Math.max(0, vw - w);
    var maxTop = Math.max(0, vh - h);
    left = Math.min(Math.max(0, left), maxLeft);
    top = Math.min(Math.max(0, top), maxTop);
    return { left: Math.round(left), top: Math.round(top) };
  }

  function calcSize() {
    var vw = viewportW();
    var vh = viewportH();
    var w = Math.min(DEFAULT_W, vw - 24);
    var h = Math.min(DEFAULT_H, vh - 24);
    if (vw <= 640) {
      w = vw - 12;
      h = Math.round(vh * 0.78);
    }
    return { w: Math.max(220, w), h: Math.max(240, h) };
  }

  function clampSize(w, h, left, top) {
    var vw = viewportW();
    var vh = viewportH();
    var minW = Math.min(300, vw - 12);
    var minH = Math.min(240, vh - 12);
    var maxW = Math.max(minW, vw - Math.max(0, left) - 4);
    var maxH = Math.max(minH, vh - Math.max(0, top) - 4);
    w = Math.min(Math.max(w, minW), maxW);
    h = Math.min(Math.max(h, minH), maxH);
    return { w: Math.round(w), h: Math.round(h) };
  }

  function defaultPos(w, h) {
    var vw = viewportW();
    var vh = viewportH();
    return {
      left: Math.max(8, vw - w - 24),
      top: Math.max(8, vh - h - 24)
    };
  }

  function loadPos() {
    try {
      var raw = localStorage.getItem(POS_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (p && typeof p.left === 'number' && typeof p.top === 'number') return p;
    } catch (e) { /* ignore */ }
    return null;
  }

  function savePos() {
    if (!state.el) return;
    try {
      var r = state.el.getBoundingClientRect();
      var data = {
        left: Math.round(r.left),
        top: Math.round(r.top)
      };
      var size = state.minimized ? state.size : { w: Math.round(r.width), h: Math.round(r.height) };
      if (size && size.w > 0 && size.h > 0) {
        data.w = size.w;
        data.h = size.h;
      }
      localStorage.setItem(POS_KEY, JSON.stringify(data));
    } catch (e) { /* ignore */ }
  }

  function place(el, w, h, pos) {
    var p = clampPos(pos.left, pos.top, w, h);
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.style.left = p.left + 'px';
    el.style.top = p.top + 'px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  }

  function setMinimized(flag) {
    if (!state.el) return;
    state.minimized = !!flag;
    state.el.classList.toggle('minimized', state.minimized);
    var btn = state.el.querySelector('.oj-ai-float-min');
    if (btn) {
      btn.textContent = state.minimized ? '□' : '－';
      var label = state.minimized ? '还原' : '最小化';
      btn.setAttribute('title', label);
      btn.setAttribute('aria-label', label);
    }
    if (!state.minimized) {
      var r = state.el.getBoundingClientRect();
      var want = state.size || calcSize();
      var size = clampSize(want.w, want.h, r.left, r.top);
      place(state.el, size.w, size.h, { left: r.left, top: r.top });
    }
  }

  function bindDrag(el, handle) {
    var startX = 0;
    var startY = 0;
    var startLeft = 0;
    var startTop = 0;

    function pointOf(ev) {
      if (ev.touches && ev.touches.length) return ev.touches[0];
      return ev;
    }

    function onMove(ev) {
      if (!state.dragging) return;
      var p = pointOf(ev);
      var rect = el.getBoundingClientRect();
      var pos = clampPos(startLeft + (p.clientX - startX), startTop + (p.clientY - startY), rect.width, rect.height);
      el.style.left = pos.left + 'px';
      el.style.top = pos.top + 'px';
      if (ev.cancelable) ev.preventDefault();
    }

    function onUp() {
      if (!state.dragging) return;
      state.dragging = false;
      el.classList.remove('dragging');
      document.body.classList.remove('oj-ai-float-dragging');
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onUp);
      document.removeEventListener('touchcancel', onUp);
      savePos();
    }

    function onDown(ev) {
      if (ev.type === 'mousedown' && typeof ev.button === 'number' && ev.button !== 0) return;
      if (ev.target && ev.target.closest && ev.target.closest('button')) return;
      var p = pointOf(ev);
      var rect = el.getBoundingClientRect();
      startX = p.clientX;
      startY = p.clientY;
      startLeft = rect.left;
      startTop = rect.top;
      state.dragging = true;
      el.style.left = startLeft + 'px';
      el.style.top = startTop + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.classList.add('dragging');
      document.body.classList.add('oj-ai-float-dragging');
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      document.addEventListener('touchmove', onMove, { passive: false });
      document.addEventListener('touchend', onUp);
      document.addEventListener('touchcancel', onUp);
      if (ev.cancelable) ev.preventDefault();
    }

    handle.addEventListener('mousedown', onDown);
    handle.addEventListener('touchstart', onDown, { passive: false });
    handle.addEventListener('dblclick', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('button')) return;
      setMinimized(!state.minimized);
    });
  }

  function bindResize(el, handle) {
    var startX = 0;
    var startY = 0;
    var startW = 0;
    var startH = 0;
    var startLeft = 0;
    var startTop = 0;

    function pointOf(ev) {
      if (ev.touches && ev.touches.length) return ev.touches[0];
      return ev;
    }

    function onMove(ev) {
      if (!state.resizing) return;
      var p = pointOf(ev);
      var size = clampSize(
        startW + (p.clientX - startX),
        startH + (p.clientY - startY),
        startLeft,
        startTop
      );
      el.style.width = size.w + 'px';
      el.style.height = size.h + 'px';
      state.size = { w: size.w, h: size.h };
      if (ev.cancelable) ev.preventDefault();
    }

    function onUp() {
      if (!state.resizing) return;
      state.resizing = false;
      el.classList.remove('resizing');
      document.body.classList.remove('oj-ai-float-resizing');
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onUp);
      document.removeEventListener('touchcancel', onUp);
      savePos();
    }

    function onDown(ev) {
      if (ev.type === 'mousedown' && typeof ev.button === 'number' && ev.button !== 0) return;
      var p = pointOf(ev);
      var rect = el.getBoundingClientRect();
      startX = p.clientX;
      startY = p.clientY;
      startW = rect.width;
      startH = rect.height;
      startLeft = rect.left;
      startTop = rect.top;
      state.resizing = true;
      state.size = { w: Math.round(rect.width), h: Math.round(rect.height) };
      el.style.left = startLeft + 'px';
      el.style.top = startTop + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.classList.add('resizing');
      document.body.classList.add('oj-ai-float-resizing');
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      document.addEventListener('touchmove', onMove, { passive: false });
      document.addEventListener('touchend', onUp);
      document.addEventListener('touchcancel', onUp);
      if (ev.cancelable) ev.preventDefault();
    }

    handle.addEventListener('mousedown', onDown);
    handle.addEventListener('touchstart', onDown, { passive: false });
    // 双击拖动手柄恢复默认大小
    handle.addEventListener('dblclick', function (ev) {
      ev.stopPropagation();
      var r = el.getBoundingClientRect();
      var base = calcSize();
      var size = clampSize(base.w, base.h, r.left, r.top);
      state.size = { w: size.w, h: size.h };
      place(el, size.w, size.h, { left: r.left, top: r.top });
      savePos();
    });
  }

  function ensureEl() {
    if (state.el) return state.el;
    injectStyle();
    var el = document.createElement('div');
    el.className = 'oj-ai-float';
    el.id = 'oj-ai-float';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'AI助教');
    el.innerHTML =
      '<div class="oj-ai-float-head">' +
        '<span class="oj-ai-float-title">AI助教</span>' +
        '<div class="oj-ai-float-actions">' +
          '<button type="button" class="oj-ai-float-min" title="最小化" aria-label="最小化">－</button>' +
          '<button type="button" class="oj-ai-float-close" title="关闭" aria-label="关闭">×</button>' +
        '</div>' +
      '</div>' +
      '<div class="oj-ai-float-body">' +
        '<iframe class="oj-ai-float-frame" title="AI助教" allow="clipboard-write"></iframe>' +
      '</div>' +
      '<div class="oj-ai-float-resize" title="拖动调整大小" aria-hidden="true"></div>';
    document.body.appendChild(el);
    state.el = el;
    state.frame = el.querySelector('.oj-ai-float-frame');
    state.titleEl = el.querySelector('.oj-ai-float-title');

    el.querySelector('.oj-ai-float-close').addEventListener('click', function () {
      close();
    });
    el.querySelector('.oj-ai-float-min').addEventListener('click', function () {
      setMinimized(!state.minimized);
    });
    bindDrag(el, el.querySelector('.oj-ai-float-head'));
    bindResize(el, el.querySelector('.oj-ai-float-resize'));

    window.addEventListener('resize', function () {
      if (!state.el || !state.el.classList.contains('open')) return;
      var r = state.el.getBoundingClientRect();
      if (!state.minimized) {
        var want = state.size || calcSize();
        var size = clampSize(want.w, want.h, r.left, r.top);
        place(state.el, size.w, size.h, { left: r.left, top: r.top });
      } else {
        var p = clampPos(r.left, r.top, r.width, r.height);
        state.el.style.left = p.left + 'px';
        state.el.style.top = p.top + 'px';
      }
    });
    return el;
  }

  function open(pid) {
    pid = parseInt(pid, 10) || 0;
    var el = ensureEl();
    var saved = loadPos();
    var base = calcSize();
    var want = saved && typeof saved.w === 'number' && typeof saved.h === 'number' && saved.w > 0 && saved.h > 0
      ? { w: saved.w, h: saved.h }
      : base;
    var pos = saved || defaultPos(want.w, want.h);
    var size = clampSize(want.w, want.h, pos.left, pos.top);
    var posClamped = clampPos(pos.left, pos.top, size.w, size.h);
    state.size = { w: size.w, h: size.h };
    state.minimized = false;
    el.classList.remove('minimized');
    var minBtn = el.querySelector('.oj-ai-float-min');
    if (minBtn) {
      minBtn.textContent = '－';
      minBtn.setAttribute('title', '最小化');
      minBtn.setAttribute('aria-label', '最小化');
    }
    place(el, size.w, size.h, posClamped);
    el.classList.add('open');

    if (state.titleEl) {
      state.titleEl.textContent = 'AI助教' + (pid > 0 ? ' · 题目 #' + pid : '');
    }
    if (state.pid !== pid || !state.frame.getAttribute('src')) {
      state.pid = pid;
      state.frame.src = 'ai_tutor.php?spa&pid=' + encodeURIComponent(pid);
    }
    if (state.frame && state.frame.focus) {
      try { state.frame.focus(); } catch (e) { /* ignore */ }
    }
  }

  function close() {
    if (!state.el) return;
    state.el.classList.remove('open');
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    var link = t && t.closest ? t.closest('a[data-ai-tutor-pid]') : null;
    if (!link) return;
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    open(link.getAttribute('data-ai-tutor-pid'));
  }, false);

  window.OJAiTutorFloat = { open: open, close: close };
})();
