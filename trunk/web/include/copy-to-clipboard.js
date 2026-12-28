/*
 * copy-to-clipboard.js
 * 兼容旧浏览器的复制函数：CopyToClipboard / CreateElementForExecCommand / SelectContent
 * 依赖：无
 * 提供：CopyToClipboard(text)
 * 配置：window.OJ_CLIPBOARD_MSG = {
 *   ok: "复制成功提示", fail: "复制失败提示", display: "alert" | "snackbar" | "none"
 * }
 */
function ojClipboardNotify(msg) {
  if (!msg) return;
  var cfg = window.OJ_CLIPBOARD_MSG || {};
  if (cfg.display === 'none') return;
  if (cfg.display === 'snackbar' && window.mdui && typeof mdui.snackbar === 'function') {
    mdui.snackbar(msg, { position: 'right-bottom' });
  } else {
    alert(msg);
  }
}

function CopyToClipboard(input) {
  var cfg = window.OJ_CLIPBOARD_MSG || {};
  var textToClipboard = input;

  var success = true;
  if (window.clipboardData) { // Internet Explorer
    window.clipboardData.setData("Text", textToClipboard);
  } else {
    // create a temporary element for the execCommand method
    var forExecElement = CreateElementForExecCommand(textToClipboard);

    /* Select the contents of the element
       (the execCommand for 'copy' method works on the selection) */
    SelectContent(forExecElement);

    // UniversalXPConnect privilege is required for clipboard access in Firefox
    try {
      if (window.netscape && netscape.security) {
        netscape.security.PrivilegeManager.enablePrivilege("UniversalXPConnect");
      }

      // Copy the selected content to the clipboard
      // Works in Firefox and in Safari before version 5
      success = document.execCommand("copy", false, null);
    } catch (e) {
      success = false;
    }

    // remove the temporary element
    document.body.removeChild(forExecElement);
  }

  if (success) {
    ojClipboardNotify(cfg.ok !== undefined ? cfg.ok : "The text is on the clipboard, try to paste it!");
  } else {
    ojClipboardNotify(cfg.fail !== undefined ? cfg.fail : "Your browser doesn't allow clipboard access!");
  }
  return success;
}

function CreateElementForExecCommand(textToClipboard) {
  var forExecElement = document.createElement("pre");
  // place outside the visible area
  forExecElement.style.position = "absolute";
  forExecElement.style.left = "-10000px";
  forExecElement.style.top = "-10000px";
  // write the necessary text into the element and append to the document
  forExecElement.textContent = textToClipboard;
  document.body.appendChild(forExecElement);
  // the contentEditable mode is necessary for the execCommand method in Firefox
  forExecElement.contentEditable = true;

  return forExecElement;
}

function SelectContent(element) {
  // first create a range
  var rangeToSelect = document.createRange();
  rangeToSelect.selectNodeContents(element);

  // select the contents
  var selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(rangeToSelect);
}
