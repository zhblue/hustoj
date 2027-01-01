/**
 * ai-tutor.js
 * AI助教页（ai_tutor.php）：多轮对话、轮询 aiapi/ajax.php、Markdown 渲染与 HTML 清洗。
 * 配置：window.OJ_AI_TUTOR = {
 *   apiUrl, ajaxUrl, pid, hasSubmission, price, coin, canAsk, strings
 * }。
 */
(function () {
  var cfg = window.OJ_AI_TUTOR || {};
  var strings = cfg.strings || {};
  var msgBox = document.getElementById('ai-tutor-messages');
  var input = document.getElementById('ai-tutor-input');
  var sendBtn = document.getElementById('ai-tutor-send');
  var clearBtn = document.getElementById('ai-tutor-clear');
  var statusEl = document.getElementById('ai-tutor-status');
  var attachEl = document.getElementById('ai-tutor-attach');
  if (!msgBox || !input || !sendBtn) return;

  var state = { history: [], busy: false, timer: null, deadline: 0, estimateEnd: 0 };
  var STORAGE_KEY = 'hustoj_ai_tutor_' + (cfg.pid || 0);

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

  // 先把代码块/行内代码与 LaTeX 公式保护起来，再交给 marked：
  // marked 会把 \( \[ 等反斜杠转义掉或把 _ * 当成强调语法，导致 MathJax 无法识别。
  // 代码片段保持原样交给 marked；公式替换为占位符，渲染并清洗后再还原（转义后放回 DOM）。
  var MATH_OR_CODE_RE = /```[\s\S]*?```|`[^`\n]*`|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\\\$|\$(?!\$)(?!\s)([^$\n]*[^\s$])\$(?!\d)/g;
  var MATH_PH_RE = /AITUTORMATHPLACEHOLDER(\d+)END/g;

  function protectMath(src) {
    var store = [];
    var text = String(src).replace(MATH_OR_CODE_RE, function (match) {
      if (match.charAt(0) === '`' || match.charAt(0) === '\\' && match.length === 2) return match;
      if (match.indexOf('```') === 0 || match.charAt(0) === '`') return match;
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
    var s = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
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

  // 对指定消息气泡做 MathJax 排版（tex-chtml.js 异步加载时等待其就绪）
  function typesetMath(el) {
    if (!el || !cfg.mathjax) return;
    var startedAt = Date.now();
    function callTypeset() {
      try {
        if (window.MathJax.startup && window.MathJax.startup.promise) {
          window.MathJax.startup.promise.then(function () {
            if (typeof window.MathJax.typesetPromise === 'function') {
              return window.MathJax.typesetPromise([el]);
            }
            if (typeof window.MathJax.typeset === 'function') window.MathJax.typeset([el]);
          }).catch(function () { /* 单条公式错误不影响其余内容 */ });
        } else if (typeof window.MathJax.typesetPromise === 'function') {
          window.MathJax.typesetPromise([el]).catch(function () {});
        } else if (typeof window.MathJax.typeset === 'function') {
          window.MathJax.typeset([el]);
        }
      } catch (e) { /* ignore */ }
    }
    (function waitForMathJax() {
      var mj = window.MathJax;
      var ready = mj && ((mj.startup && mj.startup.promise) ||
        typeof mj.typesetPromise === 'function' || typeof mj.typeset === 'function');
      if (ready) {
        callTypeset();
        return;
      }
      if (Date.now() - startedAt < 20000) setTimeout(waitForMathJax, 250);
    })();
  }

  function scrollToBottom() {
    msgBox.scrollTop = msgBox.scrollHeight;
  }

  function appendMessage(role, content) {
    var wrap = document.createElement('div');
    wrap.className = 'ai-tutor-msg ' + role;
    var bubble = document.createElement('div');
    bubble.className = 'ai-tutor-bubble';
    if (role === 'assistant') {
      bubble.innerHTML = renderMarkdown(content);
      bubble.querySelectorAll('a').forEach(function (a) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener');
      });
      typesetMath(bubble);
    } else {
      bubble.textContent = String(content);
    }
    wrap.appendChild(bubble);
    msgBox.appendChild(wrap);
    scrollToBottom();
    return wrap;
  }

  function saveHistory() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state.history.slice(-8)));
    } catch (e) { /* ignore */ }
  }

  function restoreHistory() {
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return;
      arr.forEach(function (m) {
        if (!m || (m.role !== 'user' && m.role !== 'assistant') || !m.content) return;
        state.history.push({ role: m.role, content: String(m.content) });
        appendMessage(m.role, m.content);
      });
    } catch (e) { /* ignore */ }
  }

  function setBusy(busy) {
    state.busy = busy;
    sendBtn.disabled = busy || cfg.canAsk === false;
    input.disabled = busy || cfg.canAsk === false;
    clearBtn.disabled = busy;
  }

  function setStatus(t) { if (statusEl) statusEl.textContent = t || ''; }

  // 根据预计回复耗时更新倒计时；倒计时结束后任务仍未完成则显示“排队中，请稍后…”。
  function updateCountdownStatus() {
    if (!state.busy) return;
    if (!state.estimateEnd) {
      setStatus(strings.waiting || '任务已提交，等待 AI 助教回复…');
      return;
    }
    var left = Math.ceil((state.estimateEnd - Date.now()) / 1000);
    if (left > 0) {
      var tpl = strings.countdown || 'AI助教正在思考… 预计还需 {seconds} 秒';
      setStatus(tpl.replace('{seconds}', String(left)));
    } else {
      setStatus(strings.queued || '排队中，请稍后…');
    }
  }

  function removeLastUserBubble() {
    var nodes = msgBox.querySelectorAll('.ai-tutor-msg.user');
    if (nodes.length) nodes[nodes.length - 1].remove();
  }

  function failTurn(message) {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    state.estimateEnd = 0;
    state.busy = false;
    setBusy(false);
    setStatus('');
    appendMessage('notice', message || strings.failed || '请求失败，请稍后重试。');
    input.focus();
  }

  function successTurn(question, answer) {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    state.estimateEnd = 0;
    state.busy = false;
    setBusy(false);
    setStatus(strings.done || '');
    state.history.push({ role: 'user', content: question });
    state.history.push({ role: 'assistant', content: answer });
    if (state.history.length > 8) state.history = state.history.slice(-8);
    saveHistory();
    appendMessage('assistant', answer);
    input.focus();
  }

  function poll(id, question, estimateSeconds) {
    state.deadline = Date.now() + 180000;
    var est = parseInt(estimateSeconds, 10);
    state.estimateEnd = est > 0 ? Date.now() + est * 1000 : 0;
    updateCountdownStatus();
    state.timer = setInterval(function () {
      updateCountdownStatus();
      if (Date.now() > state.deadline) {
        failTurn(strings.timeout || '等待超时，请稍后重试。');
        return;
      }
      fetch((cfg.ajaxUrl || 'aiapi/ajax.php') + '?id=' + encodeURIComponent(id), {
        credentials: 'same-origin'
      }).then(function (r) { return r.text(); }).then(function (text) {
        var t = (text || '').trim();
        if (t === '' || t === 'waiting') return;
        if (/^(AI 任务失败|not your ai answer|login required)/.test(t)) {
          failTurn(t);
          return;
        }
        successTurn(question, t);
      }).catch(function () { /* 网络抖动，下一轮继续 */ });
    }, 1000);
  }

  function ask() {
    if (state.busy) return;
    if (cfg.canAsk === false) {
      failTurn(strings.noCoin || '积分不足，暂时无法提问。');
      return;
    }
    var question = (input.value || '').trim();
    if (!question) {
      setStatus(strings.empty || '请输入你的问题。');
      return;
    }
    if (question.length > 1000) {
      setStatus(strings.tooLong || '问题太长了，请精简到 1000 字以内。');
      return;
    }
    state.busy = true;
    setBusy(true);
    setStatus(strings.thinking || 'AI助教正在思考…');
    appendMessage('user', question);
    input.value = '';

    var historyForApi = state.history.slice(-4);
    var fd = new FormData();
    fd.append('action', 'ai_tutor');
    fd.append('message', question);
    fd.append('history', JSON.stringify(historyForApi));
    fd.append('pid', String(cfg.pid || 0));
    fd.append('attach_submission', (attachEl && attachEl.checked) ? '1' : '0');
    fd.append('ask_token', cfg.askToken || '');

    fetch(cfg.apiUrl || 'aiapi/demo.php', {
      method: 'POST',
      body: fd,
      credentials: 'same-origin'
    }).then(function (r) {
      // 一次性令牌：每次提交后服务端都会在响应头下发新的令牌供下一轮使用
      var nextToken = r.headers.get('X-AI-Tutor-Token');
      if (nextToken) cfg.askToken = nextToken;
      // 服务端按发送的 token 数（60 token/s）估算的预计回复秒数
      var estimate = r.headers.get('X-AI-Tutor-Estimate');
      return r.text().then(function (text) { return { text: text, estimate: estimate }; });
    }).then(function (res) {
      var t = (res.text || '').trim();
      if (/^\d+$/.test(t) && parseInt(t, 10) > 0) {
        poll(parseInt(t, 10), question, res.estimate);
        return;
      }
      // 队列中已有其他用户问过完全相同的问题：后端直接返回已有答案（JSON），无需轮询
      if (t.charAt(0) === '{') {
        var hit = null;
        try { hit = JSON.parse(t); } catch (e) { hit = null; }
        if (hit && hit.cached === true && typeof hit.answer === 'string' && hit.answer.trim() !== '') {
          if (hit.token) cfg.askToken = hit.token;
          successTurn(question, hit.answer);
          return;
        }
      }
      removeLastUserBubble();
      input.value = question;
      failTurn(t || strings.failed || '请求失败，请稍后重试。');
    }).catch(function () {
      removeLastUserBubble();
      input.value = question;
      failTurn(strings.failed || '请求失败，请稍后重试。');
    });
  }

  sendBtn.addEventListener('click', ask);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      ask();
    }
  });
  clearBtn.addEventListener('click', function () {
    if (state.busy) return;
    state.history = [];
    msgBox.innerHTML = '';
    saveHistory();
    setStatus('');
    input.value = '';
    input.focus();
  });
  document.querySelectorAll('#ai-tutor-suggest button').forEach(function (b) {
    b.addEventListener('click', function () {
      if (state.busy || cfg.canAsk === false) return;
      input.value = b.getAttribute('data-prompt') || '';
      ask();
    });
  });

  restoreHistory();
  if (cfg.canAsk === false) {
    if (cfg.apiUrl === '') setStatus(strings.noService || 'AI 接口未配置，暂时无法使用 AI 助教。');
    else setStatus(strings.noCoin || '积分不足，暂时无法提问。');
  }
})();
