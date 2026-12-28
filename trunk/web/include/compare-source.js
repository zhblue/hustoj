/**
 * compare-source.js
 * contestsource 对比页（mergely）的初始化与文件拖放/下载辅助。
 * 用法：
 *   <script>window.OJ_COMPARE = {left: 123, right: 456};</script>
 *   <script src="...include/compare-source.js"></script>
 */
$(document).ready(function () {
  $('#compare').mergely({
    width: 'auto',
    height: 'auto', // containing div must be given a height
    cmsettings: { readOnly: false },
  });
  var cfg = window.OJ_COMPARE || {};
  var lhs_url = 'getsource.php?id=' + parseInt(cfg.left || 0, 10);
  var rhs_url = 'getsource.php?id=' + parseInt(cfg.right || 0, 10);
  $.ajax({
    type: 'GET', async: true, dataType: 'text',
    url: lhs_url,
    success: function (response) {
      $('#path-lhs').text(lhs_url);
      $('#compare').mergely('lhs', response);
    }
  });
  $.ajax({
    type: 'GET', async: true, dataType: 'text',
    url: rhs_url,
    success: function (response) {
      $('#path-rhs').text(rhs_url);
      $('#compare').mergely('rhs', response);
    }
  });

  function checkFileList(files) {
    if (typeof window.FileReader !== 'function')
      error_msg("The file API isn't supported on this browser yet.");

    if (files.length > 0) readFile(files[0], "lhs");
    if (files.length > 1) readFile(files[1], "rhs");
  }

  function readFile(file, side) {
    var reader = new FileReader();
    reader.onload = function file_onload() {
      $('#path-' + side).text(file.name);
      $('#compare').mergely(side, reader.result);
    };
    reader.readAsBinaryString(file);
  }
  function handleDragOver(evt) {
    evt.stopPropagation();
    evt.preventDefault();
    evt.dataTransfer.dropEffect = 'copy';
  }
  function handleFileSelect(evt) {
    document.getElementById('drop_zone').visibility = "collapse";
    evt.stopPropagation();
    evt.preventDefault();
    var files = evt.dataTransfer.files;
    checkFileList(files);
  }
  document.body.addEventListener('dragover', handleDragOver, false);
  document.body.addEventListener('drop', handleFileSelect, false);

  function download_content(a, side) {
    var txt = $('#compare').mergely('get', side);
    var datauri = "data:plain/text;charset=UTF-8," + encodeURIComponent(txt);
    a.setAttribute('download', side + ".txt");
    a.setAttribute('href', datauri);
  }
  document.getElementById('save-lhs').addEventListener('mouseover', function () { download_content(this, "lhs"); }, false);
  document.getElementById('save-rhs').addEventListener('mouseover', function () { download_content(this, "lhs"); }, false);
  document.getElementById('ignorews').addEventListener('change', function () {
    $('#compare').mergely('options', { ignorews: this.checked });
  }, false);
});
