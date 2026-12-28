/*
 * 题目页选择/填空题自动生成控件，并将作答同步写入提交页编辑器
 * 依赖：jQuery、分屏 iframe（#ansFrame）中的 ACE 编辑器
 * 提供：selectOne / selectMulti / generateAutoSelect / generateMarkdownAutoSelect / bindSelect
 */
var did_auto_select = false;

function selectOne(num, answer) {
  let editor = $("#ansFrame")[0].contentWindow.$("#source");
  let old = editor.val();
  let key = num + ".*";
  console.log(key);
  let rep = old.replace(new RegExp(key), num + " " + answer);
  editor.val(rep);
}

function selectMulti(num, answer) {
  let editor = $("#ansFrame")[0].contentWindow.$("#source");
  let old = editor.val();
  let key = num + ".*";
  console.log(key);
  let rep = old.replace(new RegExp(key), num + " " + answer);
  editor.val(rep);
}

function generateAutoSelect() {
  if (did_auto_select) return;
  else did_auto_select = true;
  // 单纯文本 1. A. B. C. D. 自动变控件
  $('span[class=auto_select]').each(function () {
    let i = 1;
    let start = 0;
    let next = 0;
    let raw = $(this).html();
    let options = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    console.log("scanning...");
    while (start >= 0) {
      start = raw.indexOf("\n" + i + ".", start);
      if (start < 0) break;
      let end = start;
      let type = "radio";
      for (let j = 0; j < options.length; j++) {
        let option = options[j];
        end = raw.indexOf(option + ".", start);
        next = raw.indexOf("\n" + (i + 1) + ".", start);
        console.log("[" + raw.substring(start, end) + "]");
        if (end < 0 || (end > next && next > 0)) {
          console.log("i:" + i + " j:" + option + " end:" + end + " next:" + next);
          end = start;
          break;
        }
        if (j == 0 && raw.substring(start, end).indexOf("多选") > 0) type = "checkbox";
        let disp = "<input type=\"" + type + "\" name=\"" + i + "\" value=\"" + option + "\" />" + option + ".";
        //console.log(disp);
        raw = raw.substring(0, end - 1) + disp + raw.substring(end + 2);
        start += disp.length;
      }
      start = end + 1;
      i++;
    }
    //console.log(raw);
    $(this).html(raw);
  });

  bindSelect();
}

function generateMarkdownAutoSelect() {
  // subjective problems from hydroOJ markdown and embeded marks
  $('span[class="md auto_select"]').each(function () {
    let i = 1;
    let options = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    $(this).find("ul").each(function () {
      let type = "radio";
      let ol = $(this).prev("ol");
      if (ol != undefined && ol.attr("start") != undefined) i = ol.attr("start");
      console.log("id[" + i + "]");
      if (ol != undefined && ol.html() != undefined && ($(ol).html().indexOf("多选") > 0 || ol.html().indexOf("multiselect") > 0)) type = "checkbox";
      let j = 0;
      $(this).find("li").each(function () {
        let option = options[j];
        let disp = "<input type=\"" + type + "\" name=\"" + i + "\" value=\"" + option + "\" />" + option + ".";
        $(this).prepend(disp);
        //console.log(options[j]);
        j++;
      });
      i++;
    });
    let html = $(this).html();
    for (; i > 0; i--) {
      console.log("searching..." + i);
      html = html.replace("{{ input(" + i + ") }}", "<input type='text' size=5 name='" + i + "' placeholder='第" + i + "题' ><br>");
    }
    html = html.replaceAll("＜", "&lt;");
    html = html.replaceAll("＞", "&gt;");
    $(this).html(html);
  });
  bindSelect();
}

function bindSelect() {
  $(".auto_select").find('input[type="text"]').change(function () {
    selectOne($(this).attr("name"), $(this).val());
  });

  $('input[type="radio"]').click(function () {
    if ($(this).is(':checked'))
      selectOne($(this).attr("name"), $(this).val());
  }).css("width", "24px").css("height", "21px");

  $('input[type="checkbox"]').click(function () {
    let num = $(this).attr("name");
    let answer = "";
    $("input[type=checkbox][name=" + num + "]").each(function () {
      if ($(this).is(':checked'))
        answer += $(this).val();
    });
    selectMulti(num, answer);
  }).css("width", "24px").css("height", "21px");
}
