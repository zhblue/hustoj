/**
 * judge-result.js
 * 判题结果相关全局变量的初始化（status.php / conteststatus.php / submitpage.php 使用）。
 * 用法：
 *   <script>
 *   window.OJ_JUDGE = {
 *     result: ["Accepted", ...],   // judge_result
 *     color: ["green", ...],       // judge_color
 *     mark: "percent",             // OJ_MARK
 *     userId: "...",               // 当前登录用户（fancy 结果用）
 *     fancyMp3: "...",             // FANCY 结果音效
 *     aiApiPrice: 1,               // 可选
 *     defaultInterval: 800,        // 可选
 *     awt: 0                       // 可选：AWT 毫秒值
 *   };
 *   </script>
 *   <script src="...include/judge-result.js"></script>
 */
(function () {
  var cfg = window.OJ_JUDGE || {};
  window.i = 0;
  window.judge_result = cfg.result || [];
  window.judge_color = cfg.color || [];
  if ('mark' in cfg) window.oj_mark = cfg.mark || '';
  if ('userId' in cfg) window.user_id = cfg.userId || '';
  if ('fancyMp3' in cfg) window.fancy_mp3 = cfg.fancyMp3 || '';
  if (cfg.aiApiPrice !== undefined && cfg.aiApiPrice !== null) {
    window.ai_api_price = cfg.aiApiPrice;
  }
  if (cfg.defaultInterval !== undefined && cfg.defaultInterval !== null) {
    window.defaultInterval = cfg.defaultInterval;
  }
  if (cfg.awt !== undefined) {
    window.AWT = cfg.awt;
  }
})();
