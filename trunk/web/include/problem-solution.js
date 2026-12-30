/**
 * problem-solution.js
 * 题解页面：把 Markdown + LaTeX 题解内容渲染到指定容器。
 * 依赖：marked（可选）、MathJax（可选）。
 * 用法：OJProblemSolution.render(element, markdownText)
 */
(function () {
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function sanitizeHtml(html) {
    var tpl = document.createElement('template');
    tpl.innerHTML = html;
    var bad = 'script,style,iframe,object,embed,link,meta,form,input,button,textarea,select';
    tpl.content.querySelectorAll(bad).forEach(function (n) { n.remove(); });
    tpl.content.querySelectorAll('*').forEach(function (el) {
      Array.prototype.slice.call(el.attributes).forEach(function (a) {
        var name = a.name.toLowerCase();
        var val = (a.value || '').trim().toLowerCase();
        if (name.indexOf('on') === 0 || name === 'srcdoc' ||
            ((name === 'href' || name === 'src' || name === 'xlink:href') &&
             (val.indexOf('javascript:') === 0 || val.indexOf('data:text/html') === 0))) {
          el.removeAttribute(a.name);
        }
      });
    });
    return tpl.innerHTML;
  }

  // 保护代码块/行内代码与 LaTeX 公式，避免 marked 破坏公式语法
  var MATH_OR_CODE_RE = /```[\s\S]*?```|`[^`\n]*`|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\\\$|\$(?!\$)(?!\s)([^$\n]*[^\s$])\$(?!\d)/g;
  var MATH_PH_RE = /AITUTORMATHPLACEHOLDER(\d+)END/g;

  function protectMath(src) {
    var store = [];
    var text = String(src).replace(MATH_OR_CODE_RE, function (match) {
      if (match.charAt(0) === '`' || (match.charAt(0) === '\\' && match.length === 2)) return match;
      store.push(match);
      return 'AITUTORMATHPLACEHOLDER' + (store.length - 1) + 'END';
    });
    return { text: text, store: store };
  }

  function restoreMath(html, store) {
    return String(html).replace(MATH_PH_RE, function (m, idx) {
      var tex = store[parseInt(idx, 10)];
      return tex === undefined ? '' : esc(tex);
    });
  }

  function renderMarkdown(text) {
    var s = String(text || '').replace(/^\s*[\s\S]*?<\/think>\s*/, '').trim();
    var math = protectMath(s);
    s = math.text;
    var html = '';
    try {
      if (window.marked) {
        if (typeof window.marked.parse === 'function') {
          html = window.marked.parse(s);
        } else if (window.marked.Marked) {
          var M = window.marked.Marked;
          if (typeof M.parse === 'function') html = M.parse(s);
          else html = new M().parse(s);
        }
      }
    } catch (e) { html = ''; }
    if (!html) {
      html = esc(s).replace(/\n/g, '<br>');
    } else {
      html = sanitizeHtml(html);
    }
    return restoreMath(html, math.store);
  }

  function typesetMath(el) {
    var startedAt = Date.now();
    function callTypeset() {
      try {
        if (window.MathJax.startup && window.MathJax.startup.promise) {
          window.MathJax.startup.promise.then(function () {
            if (typeof window.MathJax.typesetPromise === 'function') {
              return window.MathJax.typesetPromise([el]);
            }
            if (typeof window.MathJax.typeset === 'function') window.MathJax.typeset([el]);
          }).catch(function () {});
        } else if (typeof window.MathJax.typesetPromise === 'function') {
          window.MathJax.typesetPromise([el]).catch(function () {});
        } else if (typeof window.MathJax.typeset === 'function') {
          window.MathJax.typeset([el]);
        }
      } catch (e) { /* ignore */ }
    }
    (function waitForMathJax() {
      var mj = window.MathJax;
      // 注意：mathjax-config.js 会先挂一个仅含 tex/startup 配置的 window.MathJax，
      // 必须等到 tex-chtml.js 真正加载（出现 startup.promise 或 typeset 函数）后再排版。
      var ready = mj && ((mj.startup && mj.startup.promise) ||
        typeof mj.typesetPromise === 'function' || typeof mj.typeset === 'function');
      if (ready) {
        callTypeset();
        return;
      }
      if (Date.now() - startedAt < 20000) setTimeout(waitForMathJax, 250);
    })();
  }

  function render(el, text) {
    if (!el) return;
    el.innerHTML = renderMarkdown(text);
    el.querySelectorAll('a').forEach(function (a) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener');
    });
    typesetMath(el);
  }

  window.OJProblemSolution = {
    render: render,
    renderMarkdown: renderMarkdown
  };
})();
