/**
 * markdown-editor.js
 * 为带 data-markdown-editor 属性的 textarea 提供工具栏与实时预览。
 * 预览复用 problem-solution.js 的渲染与 XSS 过滤逻辑；MathJax 可选。
 */
(function () {
  if (window.OJMarkdownEditor) return;

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var TOOLS = [
    { label: 'H2', title: '二级标题', before: '\n## ', after: '', placeholder: '标题', block: true },
    { label: 'B', title: '粗体', before: '**', after: '**', placeholder: '粗体文字' },
    { label: 'I', title: '斜体', before: '*', after: '*', placeholder: '斜体文字' },
    { label: '代码', title: '行内代码', before: '`', after: '`', placeholder: 'code' },
    { label: '代码块', title: '代码块', before: '```\n', after: '\n```', placeholder: '代码', block: true },
    { label: '链接', title: '链接', before: '[', after: '](https://)', placeholder: '链接文字' },
    { label: '公式', title: '行内公式', before: '$', after: '$', placeholder: 'x^2' },
    { label: '公式块', title: '公式块', before: '$$\n', after: '\n$$', placeholder: '\\sum_{i=1}^n i', block: true },
    { label: '引用', title: '引用', before: '\n> ', after: '', placeholder: '引用内容', block: true },
    { label: '列表', title: '无序列表', before: '\n- ', after: '', placeholder: '列表项', block: true }
  ];

  function insertAtCursor(ta, before, after, placeholder, block) {
    var start = ta.selectionStart;
    var end = ta.selectionEnd;
    var val = ta.value;
    var sel = val.substring(start, end);
    if (!sel) sel = placeholder || '';
    var prefix = before;
    if (block && start > 0 && val.charAt(start - 1) !== '\n') prefix = '\n' + before;
    var replacement = prefix + sel + after;
    ta.value = val.substring(0, start) + replacement + val.substring(end);
    var selStart = start + prefix.length;
    var selEnd = selStart + sel.length;
    ta.focus();
    if (typeof ta.setSelectionRange === 'function') ta.setSelectionRange(selStart, selEnd);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function renderPreview(preview, text) {
    if (window.OJProblemSolution && typeof window.OJProblemSolution.renderMarkdown === 'function') {
      try {
        preview.innerHTML = window.OJProblemSolution.renderMarkdown(text);
        var links = preview.querySelectorAll('a');
        for (var i = 0; i < links.length; i++) {
          links[i].setAttribute('target', '_blank');
          links[i].setAttribute('rel', 'noopener');
        }
        return true;
      } catch (e) { /* fall through */ }
    }
    if (window.marked && typeof window.marked.parse === 'function') {
      try {
        preview.innerHTML = window.marked.parse(String(text || ''));
        return true;
      } catch (e) { /* fall through */ }
    }
    preview.innerHTML = escapeHtml(String(text || '')).replace(/\n/g, '<br>');
    return false;
  }

  function scheduleTypeset(preview) {
    if (!window.MathJax) return;
    var attempts = 0;
    function tryTypeset() {
      var mj = window.MathJax;
      if (mj && typeof mj.typesetPromise === 'function') {
        try { mj.typesetPromise([preview]).catch(function () {}); } catch (e) { /* ignore */ }
        return;
      }
      if (attempts++ < 40) setTimeout(tryTypeset, 250);
    }
    tryTypeset();
  }

  function insertRaw(ta, text) {
    var start = ta.selectionStart;
    var end = ta.selectionEnd;
    var val = ta.value;
    ta.value = val.substring(0, start) + text + val.substring(end);
    var pos = start + text.length;
    ta.focus();
    if (typeof ta.setSelectionRange === 'function') ta.setSelectionRange(pos, pos);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function setupDraft(ta, wrap) {
    var key = ta.getAttribute('data-draft-key');
    if (!key) return;
    var storageKey = 'oj_md_draft_' + key;
    var timer = null;
    function readDraft() {
      try {
        var raw = window.localStorage.getItem(storageKey);
        if (!raw) return null;
        var obj = JSON.parse(raw);
        if (!obj || typeof obj.content !== 'string' || obj.content === '') return null;
        return obj;
      } catch (e) { return null; }
    }
    function clearDraft() {
      try { window.localStorage.removeItem(storageKey); } catch (e) {}
    }
    function saveDraft() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        try {
          if (ta.value) {
            window.localStorage.setItem(storageKey, JSON.stringify({ content: ta.value, time: Date.now() }));
          } else {
            window.localStorage.removeItem(storageKey);
          }
        } catch (e) {}
      }, 400);
    }
    ta.addEventListener('input', saveDraft);
    var form = ta.closest ? ta.closest('form') : null;
    if (form) {
      form.addEventListener('submit', function () { clearDraft(); });
    }
    var draft = readDraft();
    if (draft && draft.content !== ta.value) {
      var bar = document.createElement('div');
      bar.className = 'md-draft-bar';
      var msg = document.createElement('span');
      msg.textContent = '检测到未保存的草稿' + (draft.time ? '（' + new Date(draft.time).toLocaleString() + '）' : '');
      var restore = document.createElement('button');
      restore.type = 'button';
      restore.textContent = '恢复草稿';
      restore.addEventListener('click', function () {
        ta.value = draft.content;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        if (bar.parentNode) bar.parentNode.removeChild(bar);
      });
      var discard = document.createElement('button');
      discard.type = 'button';
      discard.textContent = '丢弃';
      discard.addEventListener('click', function () {
        clearDraft();
        if (bar.parentNode) bar.parentNode.removeChild(bar);
      });
      bar.appendChild(msg);
      bar.appendChild(restore);
      bar.appendChild(discard);
      wrap.insertBefore(bar, wrap.firstChild);
    }
  }

  function uploadImage(ta, file) {
    var cfg = window.OJ_MD_UPLOAD;
    if (!cfg || !cfg.url || !cfg.key) return;
    if (!file || !/^image\//.test(file.type || '')) {
      window.alert('请选择图片文件');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      window.alert('图片不能超过 2MB');
      return;
    }
    function finish(url, name) {
      var alt = String(name || '图片').replace(/\.[^.]+$/, '').replace(/[[\]]/g, '');
      var href = (cfg.base || '') + url;
      insertRaw(ta, '![' + (alt || '图片') + '](' + href + ')');
    }
    var fd = new FormData();
    fd.append('image', file);
    fd.append('key', cfg.key);
    var xhr = new XMLHttpRequest();
    xhr.open('POST', cfg.url, true);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.onload = function () {
      var data = null;
      try { data = JSON.parse(xhr.responseText); } catch (e) { data = null; }
      if (xhr.status >= 200 && xhr.status < 300 && data && data.ok && data.url) {
        finish(data.url, file.name);
      } else {
        window.alert((data && data.error) ? data.error : '图片上传失败，请稍后重试');
      }
    };
    xhr.onerror = function () { window.alert('图片上传失败，请检查网络连接'); };
    xhr.send(fd);
  }

  function enhance(ta) {
    if (!ta || ta.getAttribute('data-md-editor-ready') === '1') return;
    ta.setAttribute('data-md-editor-ready', '1');

    var wrap = document.createElement('div');
    wrap.className = 'md-editor-wrap';

    var toolbar = document.createElement('div');
    toolbar.className = 'md-editor-toolbar';
    toolbar.setAttribute('role', 'toolbar');
    toolbar.setAttribute('aria-label', 'Markdown 工具栏');

    var grid = document.createElement('div');
    grid.className = 'md-editor-grid';

    var left = document.createElement('div');
    left.className = 'md-editor-pane';
    var leftLabel = document.createElement('div');
    leftLabel.className = 'md-editor-pane-label';
    leftLabel.textContent = 'Markdown 编辑';
    left.appendChild(leftLabel);

    var right = document.createElement('div');
    right.className = 'md-editor-pane';
    var rightLabel = document.createElement('div');
    rightLabel.className = 'md-editor-pane-label';
    rightLabel.textContent = '实时预览';
    var preview = document.createElement('div');
    preview.className = 'md-editor-preview';
    preview.setAttribute('aria-live', 'polite');
    right.appendChild(rightLabel);
    right.appendChild(preview);

    TOOLS.forEach(function (tool) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = tool.label;
      btn.title = tool.title;
      btn.addEventListener('click', function () {
        insertAtCursor(ta, tool.before, tool.after, tool.placeholder, !!tool.block);
      });
      toolbar.appendChild(btn);
    });

    if (window.OJ_MD_UPLOAD && window.OJ_MD_UPLOAD.url && window.OJ_MD_UPLOAD.key) {
      var fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      fileInput.className = 'md-editor-file';
      fileInput.style.display = 'none';
      fileInput.addEventListener('change', function () {
        if (fileInput.files && fileInput.files[0]) uploadImage(ta, fileInput.files[0]);
        fileInput.value = '';
      });
      wrap.appendChild(fileInput);
      var imgBtn = document.createElement('button');
      imgBtn.type = 'button';
      imgBtn.textContent = '图片';
      imgBtn.title = '上传图片（也可直接粘贴图片）';
      imgBtn.addEventListener('click', function () { fileInput.click(); });
      toolbar.appendChild(imgBtn);
      ta.addEventListener('paste', function (e) {
        var cd = e.clipboardData || window.clipboardData;
        if (!cd || !cd.items) return;
        for (var i = 0; i < cd.items.length; i++) {
          var it = cd.items[i];
          if (it && it.type && it.type.indexOf('image/') === 0) {
            var f = it.getAsFile && it.getAsFile();
            if (f) {
              e.preventDefault();
              uploadImage(ta, f);
            }
            break;
          }
        }
      });
    }

    var parent = ta.parentNode;
    parent.insertBefore(wrap, ta);
    left.appendChild(ta);
    grid.appendChild(left);
    grid.appendChild(right);
    wrap.appendChild(toolbar);
    wrap.appendChild(grid);

    var timer = null;
    function update() {
      renderPreview(preview, ta.value);
      scheduleTypeset(preview);
    }
    ta.addEventListener('input', function () {
      if (timer) clearTimeout(timer);
      timer = setTimeout(update, 220);
    });
    ta.addEventListener('keydown', function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      var k = (e.key || '').toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        insertAtCursor(ta, '**', '**', '粗体文字', false);
      } else if (k === 'i') {
        e.preventDefault();
        insertAtCursor(ta, '*', '*', '斜体文字', false);
      }
    });
    setupDraft(ta, wrap);
    update();
  }

  function init(root) {
    var scope = root || document;
    var list = scope.querySelectorAll ? scope.querySelectorAll('textarea[data-markdown-editor]') : [];
    for (var i = 0; i < list.length; i++) enhance(list[i]);
  }

  window.OJMarkdownEditor = { init: init };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { init(document); });
  } else {
    init(document);
  }
})();
