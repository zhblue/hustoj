/**
 * recommend-ai.js
 * 题目推荐页（recommend.php）：调用 AI 接口生成推荐题目并渲染结果。
 * 用法：先在模板中设置 window.OJ_RECOMMEND = {
 *   recent: <近期提交/题目数据>, categories: <分类数组>, problemCount: <题目总数>, apiUrl: <接口地址>
 * }，再引用本文件。
 */
(function () {
    // 初始化 marked + highlight（与 skeleton.php 同款，仅用于渲染 AI 推荐结果）
    var md = null;
    if (window.marked && window.markedHighlight && window.hljs) {
        var Marked = window.marked.Marked || window.marked;
        var markedHighlight = window.markedHighlight.markedHighlight || window.markedHighlight;
        md = new Marked(markedHighlight({
            emptyLangClass: 'hljs',
            langPrefix: 'hljs language-',
            highlight: function (code, lang) {
                var language = window.hljs.getLanguage(lang) ? lang : 'plaintext';
                return window.hljs.highlight(code, { language: language }).value;
            }
        }));
    }

    var btn = document.getElementById('gen');
    var statusEl = document.getElementById('status');
    var resultEl = document.getElementById('result');
    var timer = null;

    var cfg = window.OJ_RECOMMEND || {};
    var RECENT = cfg.recent || [];
    var CATEGORIES = cfg.categories || [];
    var PROBLEM_COUNT = cfg.problemCount || 0;

    // 兜底：把 AI 文本中出现的“系统分类名”自动包成可点击链接，
    // 防止 AI 偶尔没按 [分类](problemset.php?search=分类) 格式输出。
    // 先用占位符保护已存在的 Markdown 链接，避免重复包裹。
    function linkifyCategories(text) {
        if (!text) return text;
        var cats = CATEGORIES.slice().sort(function (a, b) { return b.length - a.length; }); // 长优先，避免子串重复
        var protectedLinks = [];
        var s = text.replace(/\[[^\]]*\]\([^)]*\)/g, function (m) {
            protectedLinks.push(m);
            return '@@LNK' + (protectedLinks.length - 1) + '@@';
        });
        cats.forEach(function (cat) {
            if (!cat) return;
            var esc = cat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            var re = new RegExp(esc, 'g');
            s = s.replace(re, function () {
                return '[' + cat + '](problemset.php?search=' + encodeURIComponent(cat) + ')';
            });
        });
        s = s.replace(/@@LNK(\d+)@@/g, function (m, p) { return protectedLinks[+p]; });
        return s;
    }

    function renderResult(text) {
        var safe = linkifyCategories(text);
        if (md) {
            resultEl.innerHTML = md.parse(safe);
            if (window.hljs) {
                resultEl.querySelectorAll('pre code').forEach(function (b) { window.hljs.highlightElement(b); });
            }
        } else {
            resultEl.textContent = safe;
        }
        // 推荐结果里的超链接统一新窗口打开
        resultEl.querySelectorAll('a').forEach(function (a) {
            a.setAttribute('target', '_blank');
            a.setAttribute('rel', 'noopener');
        });
    }

    function poll(id) {
        statusEl.textContent = '任务已提交（#' + id + '），等待 AI 返回…，每 2 秒刷新一次';
        timer = setInterval(function () {
            fetch('aiapi/ajax.php?id=' + id, { credentials: 'same-origin' })
                .then(function (r) { return r.text(); })
                .then(function (text) {
                    var t = (text || '').trim();
                    if (t === 'waiting' || t === '') return; // 尚未完成，继续轮询
                    clearInterval(timer); timer = null;
                    statusEl.textContent = '已完成';
                    renderResult(text);
                    btn.disabled = false;
                    btn.classList.remove('loading');
                })
                .catch(function () { /* 网络抖动，下一轮继续 */ });
        }, 2000);
    }

    btn.addEventListener('click', function () {
        if (timer) { clearInterval(timer); timer = null; }
        btn.disabled = true;
        btn.classList.add('loading');
        resultEl.innerHTML = '';
        statusEl.textContent = '正在创建任务…';

        var fd = new FormData();
        fd.append('recent', JSON.stringify(RECENT));
        fd.append('categories', JSON.stringify(CATEGORIES));
        fd.append('problem_count', PROBLEM_COUNT);

	fetch(cfg.apiUrl || 'aiapi/demo.php', { method: 'POST', body: fd, credentials: 'same-origin' })
            .then(function (r) { return r.text(); })
            .then(function (text) {
                var id = parseInt((text || '').trim(), 10);
                if (!id) {
                    statusEl.textContent = '创建任务失败，请稍后重试。';
                    resultEl.className = 'md';
                    resultEl.textContent = text;
                    btn.disabled = false;
                    btn.classList.remove('loading');
                    return;
                }
                poll(id);
            })
            .catch(function (e) {
                statusEl.textContent = '请求失败';
                resultEl.textContent = String(e);
                btn.disabled = false;
                btn.classList.remove('loading');
            });
    });
    btn.click();
})();
