/*
 * Markdown 代码高亮渲染器初始化（marked + marked-highlight + highlight.js）
 * 依赖：template/<模板>/js/highlight.min.js、marked.umd.js、marked-highlight.umd.js
 * 提供：全局 marked、htmlDecode、escapeHtml
 */
const { Marked } = globalThis.marked;
const { markedHighlight } = globalThis.markedHighlight;

// HTML 实体反向解码：&amp; 必须最后处理，避免二次解码
// 只处理基本实体，不动 &nbsp; &#x...; 这类
function htmlDecode(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

// 标准 HTML 转义，供行内代码渲染器使用
function escapeHtml(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const marked = new Marked(
  markedHighlight({
    emptyLangClass: 'hljs',
    langPrefix: 'hljs language-',
    highlight(code, lang, info) {
      // 关键修复：先反向解码，让 hljs 拿到原始 `<<` `>>`
      // hljs 内部会再做一次规范转义，输出 `<span>&lt;&lt;</span>` 等安全片段
      const decoded = htmlDecode(code);
      const language = hljs.getLanguage(lang) ? lang : 'plaintext';
      return hljs.highlight(decoded, { language }).value;
    }
  })
);

// 行内代码（单反引号）：marked 默认会 escape，也需要先 decode 再 escape
// 否则行内 `<<` 会变成 &amp;lt;&amp;lt;
marked.use({
  renderer: {
    codespan(token) {
      return `<code>${escapeHtml(htmlDecode(token.text))}</code>`;
    }
  }
});
