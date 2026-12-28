/**
 * share-code-editor.js
 * 代码分享页（sharecodepage.php）：ACE 编辑器初始化、语言切换、提交与作者删除代码。
 * 用法：先在模板中设置 window.OJ_SHARE_CFG = {
 *   readOnly: <bool>, isOwner: <bool>, sid: <编号>, language: "<语言>"
 * }，再引用本文件。
 */
var OJ_SHARE_CFG = window.OJ_SHARE_CFG || {};

        $("#language").on("change",changeLanguage);
        //初始化对象
        editor = ace.edit("code");

        //设置风格和语言（更多风格和语言，请到github上相应目录查看）
        theme = "clouds"
        language = "c_cpp"
        editor.setTheme("ace/theme/" + theme);
        editor.session.setMode("ace/mode/" + language);

        //字体大小
        editor.setFontSize(18);

        //设置只读（true时只读，用于展示代码）
        editor.setReadOnly(OJ_SHARE_CFG.readOnly);

        //自动换行,设置为off关闭
        editor.setOption("wrap", "free")

        //启用提示菜单
        ace.require("ace/ext/language_tools");
        editor.setOptions({
            enableBasicAutocompletion: true,
            enableSnippets: true,
            enableLiveAutocompletion: true
        });
        function changeLanguage(){
            var lan = $("#language").val();
            editor.session.setMode("ace/mode/" + lan);
        }

        if (!OJ_SHARE_CFG.readOnly) {
        window.submitCode = function submitCode() {
            var code = editor.getValue();
            var title=$("#title").val().trim();
            var vcode = $("#vcode").val().trim();
            var language = $("#language").val();
            if(vcode.length===0){
                alert("请输入验证码！");
                return;
            }
            if(code.length===0){
                alert("请输入代码！");
                return;
            }
            console.log(code);
            $.ajax({
                type: "POST",
                url: "./sharecodepage.php",
                data: {
                    "sid": OJ_SHARE_CFG.sid,
                    "title":title,
                    "code": code,
                    "vcode": vcode,
                    "language": language
                },
                success: function(data){
                    console.log(data);
                    if(data.status=="success"){
                        window.location.href = "./sharecodepage.php?sid="+data.data.sid;
                    }else {
                        $("#vcode").val('')
                        $("#vimg").click();
                        alert(data.msg);
                    }
                }
            });
        };
        }
        if (OJ_SHARE_CFG.isOwner) {
        //如果是作者本人浏览代码，会显示选择语言的selector 这个时候就要初始化一下selector了
        editor.session.setMode("ace/mode/" + OJ_SHARE_CFG.language);
        $("#language").val(OJ_SHARE_CFG.language);
        window.deleteCode = function deleteCode(sid) {
            if(isNaN(sid)){
                return;
            }
            if(!confirm("您确定要删除此代码？")){
                return;
            }
            $.ajax({
                type: "POST",
                url: "./sharecodepage.php",
                data: {
                    "delete": sid,
                },
                success: function(data){
                    console.log(data);
                    alert(data.msg);
                    if(data.status=="success"){
                        window.location.href = "./sharecodelist.php";
                    }
                }
            });
        };
        }
