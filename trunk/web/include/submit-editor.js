/**
 * submit-editor.js
 * 提交页 ACE 编辑器初始化、自动保存与本地草稿恢复。
 * 用法：先在模板中设置 window.OJ_SUBMIT_EDITOR = {lastlang: <语言编号>, isContest: <bool>, userId: "<用户名>"}，
 * 再引用本文件。
 */
var OJ_SUBMIT_EDITOR_CFG = window.OJ_SUBMIT_EDITOR || {};
ace.require("ace/ext/language_tools");
    var editor = ace.edit("source");
    editor.setTheme(OJ_SUBMIT_EDITOR_CFG.theme || "ace/theme/xcode");
    switchLang(OJ_SUBMIT_EDITOR_CFG.lastlang);
    editor.setOptions({
        enableBasicAutocompletion: true,
        enableSnippets: true,
        enableLiveAutocompletion: OJ_SUBMIT_EDITOR_CFG.liveAutocompletion !== false,  //改为true,打开自动补齐功能，改为false关闭
        // fontFamily: "Consolas",  // MacOS missing align
	// theme: "ace/theme/ambiance",   // Black theme
        fontSize: OJ_SUBMIT_EDITOR_CFG.fontSize || "18px"
    });
    
editor.getSession().on("change", function() {
   
    var markers = editor.getSession().getMarkers(false);
    for (var id in markers) {
        if (markers[id].clazz === "ace_error_marker") {
            editor.getSession().removeMarker(id);
        }
    }
});


   reloadtemplate($("#language").val()); 
   function autoSave(){
        var mark = OJ_SUBMIT_EDITOR_CFG.isContest ? 'cid' : 'problem_id';
        var problem_id=$("#"+mark).val();
	if(!!localStorage){
		 let key = OJ_SUBMIT_EDITOR_CFG.userId + "source:" + location.href;
		if(typeof(editor) != "undefined")
			$("#hide_source").val(editor.getValue());
		localStorage.setItem(key,$("#hide_source").val());
		//console.log("autosaving "+key+"..."+new Date());
	}
   }
   $(document).ready(function(){
   	$("#source").css("height",window.innerHeight-180);  
	if($("#vcode")!=undefined) $("#vcode").click();
	$("#Encoded").bind("click",encoded_submit);
	if(!!localStorage){
		let key = OJ_SUBMIT_EDITOR_CFG.userId + "source:" + location.href;
		let saved=localStorage.getItem(key);
		   if(saved!=null&&saved!=""&&saved.length>editor.getValue().length){
                        //let load=confirm("发现自动保存的源码，是否加载？（仅有一次机会）");
                        //if(load){
                                console.log("loading "+saved.length);
                                if(typeof(editor) != "undefined")
                                        editor.setValue(saved);
                        //}
                }

	}
	if(typeof(editor) != "undefined") editor.resize();
	window.setInterval('autoSave();',5000);
	$("body").dblclick(function(){
                 if (event.ctrlKey==1) formatCode();
        }).attr("title","Ctrl+双击鼠标,自动整理缩进");
   });
