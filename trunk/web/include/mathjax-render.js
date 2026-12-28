/*
 * 统一的 MathJax 排版函数：等待 MathJax 异步加载完成后再执行，避免竞态
 * 依赖：MathJax（tex-chtml.js）
 * 提供：renderMathJax()
 */
function renderMathJax() {
  if (window.MathJax && MathJax.startup && MathJax.startup.promise) {
    // MathJax 已就绪，等其启动完成后排版
    MathJax.startup.promise.then(function () {
      try { MathJax.typeset(); } catch (e) { console.error('MathJax typeset error:', e); }
    });
  } else if (window.MathJax && typeof MathJax.typeset === 'function') {
    try { MathJax.typeset(); } catch (e) { console.error('MathJax typeset error:', e); }
  } else {
    // MathJax 仍在异步加载（async 脚本可能晚于此处执行），轮询重试直到就绪
    setTimeout(renderMathJax, 3000);
  }
}
