/**
 * register-validate.js
 * 注册页表单前端校验（用户名长度、密码长度、两次密码一致）。
 * 用法：先在模板中设置 window.OJ_REGISTER_CHECK = {
 *   alert: "native" | "mdui",   // 提示方式，默认 native（alert）
 *   submitId: "",               // 可选：校验通过后要 submit 的表单 id（mdui 用 "register"）
 *   messages: {                 // 提示文案
 *     userIdShort: "...", passwordShort: "...", repeatDiff: "..."
 *   },
 *   liveRptCheck: false,        // true 时实时校验 #rptpassword 并高亮 #rptpasswordf
 *   rptErrorText: "...",        // liveRptCheck 时一致状态下恢复的提示文本
 *   rptField: "#rptpasswordf"   // 可选：mdui 文本框外层元素
 * };
 * 随后引用本文件，校验函数为全局 check()。
 */
(function () {
  var cfg = window.OJ_REGISTER_CHECK || {};
  var msg = cfg.messages || {};
  var useMdui = cfg.alert === 'mdui';

  function warn(text) {
    if (useMdui && window.mdui && mdui.alert) mdui.alert(text);
    else alert(text);
  }

  function markRptInvalid(invalid, text) {
    var field = $(cfg.rptField || '#rptpasswordf');
    if (invalid) {
      if (!field.hasClass('mdui-textfield-invalid')) field.addClass('mdui-textfield-invalid');
    } else {
      field.removeClass('mdui-textfield-invalid');
    }
    field.find('.mdui-textfield-error').text(text);
  }

  window.check = function () {
    if ($("#user_id").val().length < 3) {
      warn(msg.userIdShort || '用户名过短！');
      $("#user_id").trigger('focus');
      return false;
    }
    if ($("#password").val().length < 6) {
      warn(msg.passwordShort || '密码过短！');
      $("#password").trigger('focus');
      return false;
    }
    if ($("#password").val() !== $("#rptpassword").val()) {
      warn(msg.repeatDiff || '两次输入的密码不一致');
      if (useMdui) {
        markRptInvalid(true, msg.repeatDiff || '两次输入的密码不一致');
      }
      $("#rptpassword").trigger('focus');
      return false;
    }
    if (cfg.submitId) {
      document.getElementById(cfg.submitId).submit();
    }
    return true;
  };

  if (cfg.liveRptCheck) {
    $('#rptpassword').on('input', function () {
      if ($("#password").val() != $("#rptpassword").val()) {
        markRptInvalid(true, msg.repeatDiff || '两次输入的密码不一致');
      } else {
        markRptInvalid(false, cfg.rptErrorText || '请输入至少 6 位，且包含大小写字母的密码');
      }
    });
  }
})();
