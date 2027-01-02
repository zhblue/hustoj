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
