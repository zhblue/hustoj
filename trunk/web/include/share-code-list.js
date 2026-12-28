/**
 * share-code-list.js
 * 代码分享列表页（sharecodelist.php）：删除分享代码（deleteCode）与查看（seeCode）。
 */

        function deleteCode(sid) {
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
                        window.location.reload();
                    }
                }
            });
        }
        function seeCode(sid) {
            window.location.href="./sharecodepage.php?sid="+sid;
        }
