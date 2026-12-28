/**
 * submit-ai.js
 * 提交页 AI 补全与倒计时限制：auto_submit() / removeCodeBlockMarkers() /
 * ai_gen() / fill_data() / pull_result()。
 * 用法：先在模板中设置 window.OJ_SUBMIT_AI = {
 *   countDown: <比赛剩余秒数>, msgLeftTime, msgSeconds, aiApiUrl, problemId
 * }，再引用本文件。
 */
var OJ_SUBMIT_AI_CFG = window.OJ_SUBMIT_AI || {};
function auto_submit(){
        if(countDown>0){
                countDown--;
                $("#countDown").text((OJ_SUBMIT_AI_CFG.msgLeftTime || "") + countDown + (OJ_SUBMIT_AI_CFG.msgSeconds || ""));
        }

}
var countDown = parseInt(OJ_SUBMIT_AI_CFG.countDown || 0, 10);
if (countDown > 0) setInterval(auto_submit, 1000);

function removeCodeBlockMarkers(str) {
    // 如果字符串为空，直接返回
    if (!str || typeof str !== 'string') {
        return str || '';
    }
    // 将字符串按行分割
    const lines = str.split('\n');
    const resultLines = [];
    // 遍历每一行
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmedLine = line.trim();
        // 如果是第一行且包含```Python，跳过不添加到结果中
        if (i === 0 && (trimmedLine === '```Python' || trimmedLine.startsWith('```'))) {
            continue; // 跳过首行标记
        }
        // 如果是最后一行且是```，跳过不添加到结果中
        if (i === lines.length - 1 && trimmedLine === '```') {
            continue; // 跳过末尾标记
        }
        // 否则将行添加到结果中
        resultLines.push(line);
    }
    // 重新组合字符串
    const result = resultLines.join('\n');
    // 如果移除标记后结果为空，返回空字符串
    return result;
}
	function ai_gen(filename){
		    let oldval=$('#ai_bt').val();
		    $('#ai_bt').val('AI思考中...请稍候...');
		    $('#ai_bt').prop('disabled', true);
		    $.ajax({
		    	url: OJ_SUBMIT_AI_CFG.aiApiUrl || '', 
				type: 'GET',
				data: { pid: OJ_SUBMIT_AI_CFG.problemId, filename: filename },
				success: function(data) {
					if(parseInt(data)>0)
						window.setTimeout('pull_result('+data+')',1000);
					else{
						fill_data(data);		
					}
				},
				error: function() {
				    $('#ai_bt').val('获取数据失败');
					$('#ai_bt').prop('disabled', false);
				}
		    });
	}
function fill_data(data){
        data=data.replace(/<think>[\s\S]*?<\/think>/g, '');
        if(typeof(editor) != "undefined")
                editor.setValue(removeCodeBlockMarkers(data.trim())); // 假设 #file_data 是 div
        else
                $("#source").val(data.trim());
        $('#ai_bt').prop('disabled', false);
        $('#ai_bt').val("再来一次");
}
function pull_result(id){
	console.log(id);
    $.ajax({
	url: '../aiapi/ajax.php', 
	type: 'GET',
	data: { id: id },
	success: function(data) {
		if(data=='waiting'){
			window.setTimeout('pull_result('+id+')',1000);
		}else{
			fill_data(data);
		    $('#ai_bt').val('再来一次');
		    $('#ai_bt').prop('disabled', false);
		}
	},
	error: function() {
	    $('#ai_bt').val('获取数据失败');
	    $('#ai_bt').prop('disabled', false);
	}
    });
}
