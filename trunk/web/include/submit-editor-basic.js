/**
 * submit-editor-basic.js
 * 精简版提交页 ACE 编辑器初始化（bshark / sweet / mdui 等模板）。
 * 用法：先在模板中设置
 *   window.OJ_SUBMIT_EDITOR_BASIC = {
 *     lastlang: <语言编号>, theme, fontSize, liveAutocompletion,
 *     autoSave: <bool>, isContest: <bool>, userId: "<用户名>", draftDialog: "swal"
 *   }
 * 再引用本文件。
 */
(function () {
	var OJ_SUBMIT_EDITOR_BASIC_CFG = window.OJ_SUBMIT_EDITOR_BASIC || {};

	// ACE 未加载成功（离线/CDN 被拦截）时直接跳过初始化，避免页面报错。
	if (!window.ace) {
		return;
	}

	ace.require("ace/ext/language_tools");
	var editor = ace.edit("source");
	window.editor = editor;
	editor.setTheme(OJ_SUBMIT_EDITOR_BASIC_CFG.theme || "ace/theme/chrome");
	if (typeof switchLang === "function") {
		switchLang(OJ_SUBMIT_EDITOR_BASIC_CFG.lastlang);
	}
	editor.setOptions({
		enableBasicAutocompletion: true,
		enableSnippets: true,
		enableLiveAutocompletion: OJ_SUBMIT_EDITOR_BASIC_CFG.liveAutocompletion === true,
		fontFamily: "Consolas",
		fontSize: OJ_SUBMIT_EDITOR_BASIC_CFG.fontSize || "20px"
	});
	if (typeof reloadtemplate === "function") {
		reloadtemplate($("#language").val());
	}

	if (OJ_SUBMIT_EDITOR_BASIC_CFG.autoSave) {
		var autoSave = function () {
			var mark = OJ_SUBMIT_EDITOR_BASIC_CFG.isContest ? 'cid' : 'problem_id';
			var problem_id = $("#" + mark).val();
			if (!!localStorage) {
				let key = OJ_SUBMIT_EDITOR_BASIC_CFG.userId + "source:" + location.href;
				if (typeof (editor) != "undefined")
					$("#hide_source").val(editor.getValue());
				localStorage.setItem(key, $("#hide_source").val());
				//console.log("autosaving "+key+"..."+new Date());
			}
		};
		$(document).ready(function () {
			if (!!localStorage) {
				let key = OJ_SUBMIT_EDITOR_BASIC_CFG.userId + "source:" + location.href;
				let saved = localStorage.getItem(key);
				if (saved != null && saved != "" && saved != editor.getValue()) {
					if (OJ_SUBMIT_EDITOR_BASIC_CFG.draftDialog === "swal" && window.Swal && typeof Swal.fire === "function") {
						Swal.fire({
							text: "发现自动保存的源码，是否加载？（仅有一次机会）",
							icon: 'info',
							showCancelButton: true,
							confirmButtonColor: '#2180db',
							cancelButtonColor: '#aaa'
						}).then((result) => {
							if (result.isConfirmed) {
								if (typeof (editor) != "undefined")
									editor.setValue(saved);
							}
						});
					} else {
						if (typeof (editor) != "undefined")
							editor.setValue(saved);
					}
				}
			}
		});
		window.setInterval(autoSave, 5000);
	}
})();
