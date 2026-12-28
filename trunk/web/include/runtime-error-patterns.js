/**
 * runtime-error-patterns.js
 * 运行错误提示模式表（reinfo.php 使用）：按正则匹配评测错误信息并给出本地化解释。
 * 需先设置 window.OJ_ERROR_TEXT = {MSG_xxx: "..."}（由 include/error-patterns-data.php 输出）。
 * 提供：pats、exps 全局数组（供 explain() 使用）。
 */
(function () {
  var T = window.OJ_ERROR_TEXT || {};
  function msg(k) { return T[k] !== undefined ? T[k] : k; }
  var pats = [], exps = [];
  pats.push(/A Not allowed system call/); exps.push(msg('MSG_A_NOT_ALLOWED_SYSTEM_CALL'));
  pats.push(/Segmentation fault/); exps.push(msg('MSG_SEGMETATION_FAULT'));
  pats.push(/Floating point exception/); exps.push(msg('MSG_FLOATING_POINT_EXCEPTION'));
  pats.push(/buffer overflow detected/); exps.push(msg('MSG_BUFFER_OVERFLOW_DETECTED'));
  pats.push(/Killed/); exps.push(msg('MSG_PROCESS_KILLED'));
  pats.push(/Alarm clock/); exps.push(msg('MSG_ALARM_CLOCK'));
  pats.push(/CALLID:20/); exps.push(msg('MSG_CALLID_20'));
  pats.push(/ArrayIndexOutOfBoundsException/); exps.push(msg('MSG_ARRAY_INDEX_OUT_OF_BOUNDS_EXCEPTION'));
  pats.push(/StringIndexOutOfBoundsException/); exps.push(msg('MSG_STRING_INDEX_OUT_OF_BOUNDS_EXCEPTION'));
  pats.push(/Binary files/); exps.push(msg('MSG_WRONG_OUTPUT_TYPE_EXCEPTION'));
  pats.push(/non-zero return/); exps.push(msg('MSG_NON_ZERO_RETURN'));
  window.pats = pats;
  window.exps = exps;
})();
