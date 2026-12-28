/**
 * submit-page.js
 * 提交页（submitpage.php）主逻辑：提交/编码提交/自测运行/状态轮询/结果展示/
 * SQLite 在线运行/语言切换/Blockly 转换等。
 * 用法：
 *   <script>
 *   window.OJ_SUBMIT = {
 *     judgeResult: [...], languageExt: "cc", lastlang: 1,
 *     fancyMp3: "...", breakTimeMsg: "...", noipKeyword: "...",
 *     submitSuccessLockMsg: "...", contestLockMsg: "...",
 *     fancyResult: false, isContest: false, problemId: 0, contestId: 0,
 *     spa: false, solutionName: false, cooldown: 10, remoteJudge: false,
 *     appendSQL: "", msgSubmit: "Submit", msgTR: "Test Run"
 *   };
 *   </script>
 *   <script src="...include/submit-page.js"></script>
 */
var sid=0;
var i=0;
var using_blockly=false;
var OJ_SUBMIT_CFG = window.OJ_SUBMIT || {};
var judge_result = OJ_SUBMIT_CFG.judgeResult || [];
function ojSubmitAlert(msg) {
    if (OJ_SUBMIT_CFG.alertStyle === 'mdui' && window.mdui && typeof mdui.alert === 'function') {
        mdui.alert(msg);
    } else {
        alert(msg);
    }
}
function ojSubmitCheckVcode() {
    var sel = OJ_SUBMIT_CFG.vcodeSelector;
    if (sel && $(sel).length && !$(sel).val()) {
        ojSubmitAlert(OJ_SUBMIT_CFG.vcodeMsg || '请输入验证码！');
        return false;
    }
    return true;
}
function removeContentBeforeSeparator(text) {
    // 查找分隔符 "--|--|--|--|--" 的位置
    const separator = "filename|size|result|memory|time";
    const separatorIndex = text.indexOf(separator);

    // 如果找到了分隔符
    if (separatorIndex !== -1) {
        // 计算分隔符结束的位置
        const separatorEndIndex = separatorIndex ;

        // 删除分隔符及其之前的所有内容，返回剩余部分
        return text.substring(separatorEndIndex);
    }

    // 如果没有找到分隔符，返回原始字符串
    return text;
}
function parseToCompactCards(data) {
	//console.log(data);
	data=removeContentBeforeSeparator(data);
	const lines = data.trim().split('\n');
	const headers = lines[0].split('|');
	const dataLines = lines.slice(2);
	
	const resultContainer = $('#reinfo');
	resultContainer.empty();
	resultContainer.show();
	
	// 统计结果
	let acCount = 0, waCount = 0, reCount = 0;
	
	dataLines.forEach(line => {
	    if (line.trim() === '') return;
	    
	    const values = line.split('|');
	    const item = {};
	    
	    headers.forEach((header, index) => {
		item[header] = values[index] || '';
	    });
	    
	    // 确定结果类型
	    const resultType = item.result.split('/')[0];
	    let resultClass = 'warning'; // 默认
	    
	    if (resultType === 'AC') {
		resultClass = 'success';
	    } else if (resultType === 'PE') {
		resultClass = 'info';
		reCount++;
	    } else if (resultType === 'WA') {
		resultClass = 'danger';
		reCount++;
	    } else {
		acCount++;
	    }
	    
	    // 创建紧凑卡片
	    const $card = $(`
		<div class="label label-${resultClass}" title="${item.filename}">
		    <span class="filename">${item.filename}</span>
		    <span class="size">${item.size} B</span><br>
		    <span class="result">${item.result}</span><br>
			<span class="stat-item">
			    <span class="stat-label">内存:</span>
			    <span class="stat-value">${item.memory}</span>
			</span><br>
			<span class="stat-item">
			    <span class="stat-label">时间:</span>
			    <span class="stat-value">${item.time}</span>
			</span>
		</div>
	    `);
	    
	    resultContainer.append($card);
	});
	
	// 更新统计信息
	const totalCount = acCount + waCount + reCount;
	const passRate = totalCount > 0 ? ((acCount / totalCount) * 100).toFixed(1) : 0;
	
	$('#statsSummary').html(`
	    <div class="stats-item">总计: <span class="stats-value">${totalCount}</span></div>
	    <div class="stats-item">通过率: <span class="stats-value">${passRate}%</span></div>
	    <div class="stats-item">AC: <span class="stats-value ac-count">${acCount}</span></div>
	    <div class="stats-item">WA: <span class="stats-value wa-count">${waCount}</span></div>
	    <div class="stats-item">RE: <span class="stats-value re-count">${reCount}</span></div>
	`);
}
function print_result(solution_id) {
var sid = solution_id;

$.ajax({
url: "status-ajax.php",
type: "GET",
data: { tr: 1, solution_id: solution_id },
success: function(data) {
    $("#out").val(data);
     console.log(jresult);
    var resultVariable = data;
     if (jresult== 11) {
	$("#out").show();
	var errorLines = [];

	var regex = new RegExp("(\\w+\\.(?:" + (OJ_SUBMIT_CFG.languageExt || "") + ")):(\\d+):\\d+:", "g");
	var match;
	while ((match = regex.exec(resultVariable)) !== null) {
	    var lineNumber = parseInt(match[2], 10);
	    errorLines.push(lineNumber);
	}
	
	errorLines.forEach(function(line) {
	    var Range = ace.require("ace/range").Range;
	    var range = new Range(line - 1, 0, line - 1, Infinity);
	    editor.getSession().addMarker(range, "ace_error_marker", "fullLine", false);
	});
     }else if(jresult==13){
	$("#reinfo").hide();
	$("#out").show();
     }else{
	$("#out").hide();
	$("#reinfo").show();
	parseToCompactCards(data);	
     }
     
},
error: function(xhr, status, error) {
    console.error("Error fetching data: ", error);
}
});
}
function fancy(td){
$("body",parent.document).append("<div id='bannerFancy' style='position:absolute;top:0px;left:0px;width:100%;z-index:3' class='ui main container'></div><audio autoplay=\"autoplay\" preload=\"auto\" src=\"" + (OJ_SUBMIT_CFG.fancyMp3 || "") + "\"> </audio>");
window.setTimeout("$(\"#bannerFancy\",parent.document).html(\"<iframe border=0 src='fancy.php' width='100%' height='800px'></iframe>\");",500);
window.setTimeout("$(\"#bannerFancy\",parent.document).remove();",10000);
}
function fresh_result(solution_id)
{
var tb=window.document.getElementById('result');
if(solution_id==undefined){
	tb.innerHTML="Vcode Error!";		
	if($("#vcode")!=null) $("#vcode").click();
	return ;
}

sid=parseInt(solution_id);
if(sid<=0){
	tb.innerHTML = OJ_SUBMIT_CFG.breakTimeMsg || "";
	if($("#vcode")!=null) $("#vcode").click();
	return ;
}

var xmlhttp;
if (window.XMLHttpRequest)
{// code for IE7+, Firefox, Chrome, Opera, Safari
xmlhttp=new XMLHttpRequest();
}
else
{// code for IE6, IE5
xmlhttp=new ActiveXObject("Microsoft.XMLHTTP");
}
xmlhttp.onreadystatechange=function()
	{
		if (xmlhttp.readyState==4 && xmlhttp.status==200)
		{
			var r=xmlhttp.responseText;
			if(r==OJ_SUBMIT_CFG.noipKeyword) {
				alert(OJ_SUBMIT_CFG.submitSuccessLockMsg || "");
				tb.innerHTML = OJ_SUBMIT_CFG.contestLockMsg || "";
				return;
			}
			var ra=r.split(",");
			// alert(r);
			// alert(judge_result[r]);
			var loader="<img width=18 src=image/loader.gif>";
			var tag="span";
			window.jresult = ra[0];
			if(ra[0]<4) tag="span disabled=true";
			else tag="a";
			{
				if(ra[0]==11||ra[0]>15)
					tb.innerHTML="<"+tag+" href='ceinfo.php?sid="+solution_id+"' class='badge badge-info' target=_blank>"+judge_result[ra[0]]+"</"+tag+">";
				else
					tb.innerHTML="<"+tag+" href='reinfo.php?sid="+solution_id+"' class='badge badge-info' target=_blank>"+judge_result[ra[0]]+"AC:"+ra[4]+"</"+tag+">";
			}
			if(ra[0]<4||ra[0]>15)
				tb.innerHTML+=loader;
			tb.innerHTML+="Memory:"+ra[1]+"&nbsp;&nbsp;";
			tb.innerHTML+="Time:"+ra[2]+"";
			if(ra[0]<4||ra[0]>15)
				window.setTimeout("fresh_result("+solution_id+")",2000);
			else{
				window.setTimeout("print_result("+solution_id+")",2000);
				count=1;
				if (OJ_SUBMIT_CFG.spinner) $(OJ_SUBMIT_CFG.spinner).hide();
			}
			if (OJ_SUBMIT_CFG.fancyResult && ra[0] == 4) fancy(tb);
		}
	}
	xmlhttp.open("GET","status-ajax.php?solution_id="+solution_id,true);
	xmlhttp.send();
}
function getSID(){
var ofrm1 = document.getElementById("testRun").document;
var ret="0";
if (ofrm1==undefined)
{
ofrm1 = document.getElementById("testRun").contentWindow.document;
var ff = ofrm1;
ret=ff.innerHTML;
}
else
{
var ie = document.frames["frame1"].document;
ret=ie.innerText;
}
return ret+"";
}
var count=0;
 
function encoded_submit(){
	if (!ojSubmitCheckVcode()) return;
      var mark = OJ_SUBMIT_CFG.isContest ? 'cid' : 'problem_id';
        var problem_id=document.getElementById(mark);

	if(typeof(editor) != "undefined")
		$("#hide_source").val(editor.getValue());
        if(mark=='problem_id')
                problem_id.value = OJ_SUBMIT_CFG.problemId;
        else
                problem_id.value = OJ_SUBMIT_CFG.contestId;

        document.getElementById("frmSolution").target="_self";
        document.getElementById("encoded_submit_mark").name="encoded_submit";
        var source=$("#source").val();
	if(typeof(editor) != "undefined") {
		source=editor.getValue();
        	$("#hide_source").val(encode64(utf16to8(source)));
	}else{
        	$("#source").val(encode64(utf16to8(source)));
	}
//      source.value=source.value.split("").reverse().join("");
//      alert(source.value);
if (OJ_SUBMIT_CFG.spa) {
	if (OJ_SUBMIT_CFG.solutionName) { document.getElementById("frmSolution").submit(); }  //如果是指定文件名，则强制用文件post方式提交。
        $.post("submit.php?ajax",$("#frmSolution").serialize(),function(data){fresh_result(data);});
        $("#Encoded").prop('disabled', true);
        $("#TestRun").prop('disabled', true);
        count = OJ_SUBMIT_CFG.cooldown * 2;
        handler_interval= window.setTimeout("resume();",1000);
	if (OJ_SUBMIT_CFG.remoteJudge) { $("#sk").attr("src","remote.php"); }
} else {
        document.getElementById("frmSolution").submit();
}
}

function do_submit(){
	 if (!ojSubmitCheckVcode()) return;
	 $("#Submit").attr("disabled","true");   // mouse has a bad key1
	if (OJ_SUBMIT_CFG.longLoginRefresh) {
		try {
			var ojLoginXhr = new XMLHttpRequest();
			ojLoginXhr.open('GET', 'login.php', true);
			ojLoginXhr.send();
		} catch (e) {}
	}
	if(using_blockly) 
		 translate();
	if(typeof(editor) != "undefined"){ 
		$("#hide_source").val(editor.getValue());
	}
	var mark = OJ_SUBMIT_CFG.isContest ? 'cid' : 'problem_id';
	var problem_id=document.getElementById(mark);
	if(mark=='problem_id')
	problem_id.value = OJ_SUBMIT_CFG.problemId;
	else
	problem_id.value = OJ_SUBMIT_CFG.contestId;
	document.getElementById("frmSolution").target="_self";
	
if (OJ_SUBMIT_CFG.spa) {
	if (OJ_SUBMIT_CFG.solutionName) { document.getElementById("frmSolution").submit(); }  //如果是指定文件名，则强制用文件post方式提交。
        $.post("submit.php?ajax",$("#frmSolution").serialize(),function(data){fresh_result(data);});
        $("#Submit").prop('disabled', true);
        $("#TestRun").prop('disabled', true);
        count = OJ_SUBMIT_CFG.cooldown * 2;
        handler_interval= window.setTimeout("resume();",1000);
	if (OJ_SUBMIT_CFG.remoteJudge) { $("#sk").attr("src","remote.php"); }
} else {
        document.getElementById("frmSolution").submit();
}

}
var appendSQL = OJ_SUBMIT_CFG.appendSQL || "";

function startSQL (sqlite3,input_sql,user_sql){
 // log('Running SQLite3 version', sqlite3.version.libVersion);
  const db = new sqlite3.oo1.DB('/mydb.sqlite3', 'ct');
 // log('Created transient database', db.filename);

  try {
   // log('Creating a table...');
    try{
            db.exec(input_sql);
    }finally{};
   // log('Query data with exec()...');
    db.exec({
      sql: user_sql + (OJ_SUBMIT_CFG.appendSQL || ''),
      callback: (row) => {
        $("#out").val($("#out").val()+(row.join("|")+"\n"));
        console.log(row);
      },
    });
  } finally {
    db.close();
  }
};

function runSQL(input,sql){
//      log('Loading and initializing SQLite3 module...');
        sqlite3InitModule().then((sqlite3) => {
//        log('Done initializing. Running demo...');
          try {
            $("#out").val("");
            startSQL(sqlite3,input,sql);
          } catch (err) {
            console.log(err.name, err.message);
          }
        });

}


var handler_interval;
function do_test_run(){
	if (!ojSubmitCheckVcode()) return;
	if( handler_interval) window.clearInterval( handler_interval);
	var loader="<img width=18 src=image/loader.gif>";
	var tb=window.document.getElementById('result');
        var source=$("#source").val();
	if(typeof(editor) != "undefined") {
		source=editor.getValue();
        	$("#hide_source").val(source);
	}
        let lang=$("#language").val();
        if(lang==18){
                console.log("Using Wasm SQLite");
                runSQL($("#input_text").val(),source);
                return;
        }
	if(source.length < (OJ_SUBMIT_CFG.minSourceLen || 10))
		return ojSubmitAlert(OJ_SUBMIT_CFG.shortSourceMsg || "too short!");
	if(tb!=null)tb.innerHTML=loader;
	if (OJ_SUBMIT_CFG.spinner) $(OJ_SUBMIT_CFG.spinner).show();

	var mark = OJ_SUBMIT_CFG.isContest ? 'cid' : 'problem_id';
	var problem_id=document.getElementById(mark);
	problem_id.value=-problem_id.value;
	document.getElementById("frmSolution").target="testRun";
	//$("#hide_source").val(editor.getValue());
	//document.getElementById("frmSolution").submit();
	$.post("submit.php?ajax",$("#frmSolution").serialize(),function(data){fresh_result(data);});
  	$("#Submit").prop('disabled', true);
  	$("#TestRun").prop('disabled', true);
	problem_id.value=-problem_id.value;
	count = OJ_SUBMIT_CFG.cooldown * 2;
	handler_interval= window.setTimeout("resume();",1000);
}
function resume(){
	count--;
	var s=$("#Submit")[0];
	var t=$("#TestRun")[0];
	if(count<0){
		 $("#Submit").attr("disabled",false);
		 $("#Encoded").attr("disabled",false);
		 $("#Submit").val(OJ_SUBMIT_CFG.msgSubmit);
		if(t!=null) $("#TestRun").attr("disabled",false);
		if(t!=null) $("#TestRun").val(OJ_SUBMIT_CFG.msgTR);
		if( handler_interval) window.clearInterval( handler_interval);
		if($("#vcode")!=null) $("#vcode").click();
	}else{
		 $("#Submit").val(OJ_SUBMIT_CFG.msgSubmit + "(" + count + ")");
		if(t!=null)t.value=OJ_SUBMIT_CFG.msgTR + "(" + count + ")";
		window.setTimeout("resume();",1000);
	}
}
function switchLang(lang){
   var langnames=new Array("c_cpp","c_cpp","pascal","java","ruby","sh","python","php","perl","csharp","objectivec","vbscript","scheme","c_cpp","c_cpp","lua","javascript","golang","sql","fortran","matlab","cobol","r","c_cpp","python");
   editor.getSession().setMode("ace/mode/"+langnames[lang]);

}
function reloadtemplate(lang){
   if(lang==undefined){
        switchLang(1);
           return;
   }
   console.log("reload:" + OJ_SUBMIT_CFG.lastlang + " -->" + lang);
   document.cookie="lastlang="+lang;
   var url=window.location.href;
   var i=url.indexOf("sid=");
   switchLang(lang);
   if(lang != OJ_SUBMIT_CFG.lastlang) {
        if (OJ_SUBMIT_CFG.confirmReloadMsg && !confirm(OJ_SUBMIT_CFG.confirmReloadMsg)) return;
        document.location.href=url;
   }
}

function openBlockly(){
   $("#source").hide();
   $("#TestRun").hide();
   $("#language")[0].scrollIntoView();
   $("#language").val(6).hide();
   //$("#language_span").hide();
   $("#EditAreaArroundInfos_source").hide();
   $('#blockly').html('<iframe name=\'frmBlockly\' width=90% height=580 src=\'blockly/demos/code/index.html\'></iframe>'); 
  $("#blockly_loader").hide();
  $("#transrun").show();
  //$("#Submit").prop('disabled', true);
  using_blockly=true;
  
}
function translate(){
  var blockly=$(window.frames['frmBlockly'].document);
  var tb=blockly.find('td[id=tab_python]');
  var python=blockly.find('pre[id=content_python]');
  tb.click();
  blockly.find('td[id=tab_blocks]').click();
  if(typeof(editor) != "undefined") editor.setValue(python.text());
  else $("#source").val(python.text());
  $("#language").val(6);
 
}
function loadFromBlockly(){
 translate();
 do_test_run();
  $("#frame_source").hide();
//  $("#Submit").prop('disabled', false);
}
