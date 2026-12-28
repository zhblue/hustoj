/*
 * 题目页嵌入提交时（#submit_code）的表单校验与语言切换
 * 依赖：jQuery、ACE 编辑器（editor）
 * 提供：submit_code()
 */
function submit_code() {
  if (!$('#submit_code input[name=answer]').val().trim() && !editor.getValue().trim()) return false;
  $('#submit_code input[name=language]').val($('#languages-menu .item.active').data('value'));
  lastSubmitted = editor.getValue();
  $('#submit_code input[name=code]').val(editor.getValue());
  return true;
}

$(function () {
  $('#languages-menu .item').click(function () {
    $(this)
      .addClass('active')
      .closest('.ui.menu')
      .find('.item')
      .not($(this))
      .removeClass('active');
    editor.getSession().setMode("ace/mode/" + $(this).data('mode'));
  });
});
