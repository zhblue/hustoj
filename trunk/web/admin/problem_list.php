<?php
//ini_set("display_errors", "On");  //set this to "On" for debugging  ,especially when no reason blank shows up.
require("admin-header.php");
require_once("../include/set_get_key.php");
require_once('../include/const.inc.php');

if(!(isset($_SESSION[$OJ_NAME.'_'.'administrator'])
        || isset($_SESSION[$OJ_NAME.'_'.'problem_editor'])
        || isset($_SESSION[$OJ_NAME.'_'.'contest_creator'])
        )){
  exit(1);
}

// 批量删除是不可逆操作，只允许管理员发起。
$can_batch_delete = isset($_SESSION[$OJ_NAME.'_'.'administrator']);


if(isset($OJ_LANG)){
  require_once("../lang/$OJ_LANG.php");
}
?>

<title>Problem List</title>
<hr>
<center><h3><?php echo $MSG_PROBLEM."-".$MSG_LIST?></h3></center>

<div class='container'>

<?php
$sql = "SELECT COUNT('problem_id') AS ids FROM `problem`";
$result = pdo_query($sql);
$row = $result[0];

$ids = intval($row['ids']);

$idsperpage = 50;
$pages = intval(ceil($ids/$idsperpage));

if(isset($_GET['page'])){ $page = intval($_GET['page']);}
else{ $page = 1;}

$pagesperframe = 25;
$frame = intval(ceil($page/$pagesperframe));

$spage = ($frame-1)*$pagesperframe+1;
$epage = min($spage+$pagesperframe-1, $pages);

$sid = ($page-1)*$idsperpage;

$sql = "";
if(isset($_GET['keyword']) && $_GET['keyword']!=""){
  $keyword = $_GET['keyword'];
  $keyword = "%$keyword%";
  $sql = "SELECT `problem_id`,`title`,`accepted`,`in_date`,`defunct`,`source`,`remote_oj`,`remote_id`,`coin`  FROM `problem` WHERE (problem_id LIKE ?) OR (title LIKE ?) OR (description LIKE ?) OR (source LIKE ?) OR (hint LIKE ?) ORDER BY `problem_id` ASC";
  $result = pdo_query($sql,$keyword,$keyword,$keyword,$keyword,$keyword);
}else{
  $sql = "SELECT `problem_id`,`title`,`accepted`,`in_date`,`defunct`,`source`,`remote_oj`,`remote_id`,`coin`  FROM `problem` ORDER BY `problem_id` DESC LIMIT $sid, $idsperpage";
  $result = pdo_query($sql);
}
?>

<center>
<form action=problem_list.php class="form-search form-inline">
  <input type="text" name=keyword value="<?php if(isset($_GET['keyword']))echo htmlentities($_GET['keyword'],ENT_QUOTES,"utf-8")?>" class="form-control search-query" placeholder="<?php echo $MSG_PROBLEM_ID.', '.$MSG_TITLE.', '.$MSG_Description.', '.$MSG_SOURCE?>">
  <button type="submit" class="form-control"><?php echo $MSG_SEARCH?></button>
</form>

<?php
if(!(isset($_GET['keyword']) && $_GET['keyword']!=""))
{
  echo "<div style='display:inline;'>";
  echo "<nav class='center'>";
  echo "<ul class='pagination pagination-sm'>";
  echo "<li class='page-item'><a href='problem_list.php?page=".(strval(1))."'>&lt;&lt;</a></li>";
  echo "<li class='page-item'><a href='problem_list.php?page=".($page==1?strval(1):strval($page-1))."'>&lt;</a></li>";
  for($i=$spage; $i<=$epage; $i++){
    echo "<li class='".($page==$i?"active ":"")."page-item'><a title='go to page' href='problem_list.php?page=".$i."'>".$i."</a></li>";
  }
  echo "<li class='page-item'><a href='problem_list.php?page=".($page==$pages?strval($page):strval($page+1))."'>&gt;</a></li>";
  echo "<li class='page-item'><a href='problem_list.php?page=".(strval($pages))."'>&gt;&gt;</a></li>";
  echo "</ul>";
  echo "</nav>";
  echo "</div>";
}
?>

</center>

<?php
/*
echo "<select class='input-mini' onchange=\"location.href='problem_list.php?page='+this.value;\">";
for ($i=1;$i<=$cnt;$i++){
        if ($i>1) echo '&nbsp;';
        if ($i==$page) echo "<option value='$i' selected>";
        else  echo "<option value='$i'>";
        echo $i+9;
        echo "**</option>";
}
echo "</select>";
*/
?>

<center>
<table width=100% border=1 style="text-align:center;">
  <form id='pform' method=post action=contest_add.php >
<input type="hidden" name=keyword value="<?php if(isset($_GET['keyword']))echo htmlentities($_GET['keyword'],ENT_QUOTES,"utf-8")?>">
<input type="hidden" name=hlist value="" >
<?php require_once("../include/set_post_key.php"); ?>
    <tr>
      <td width=60px><?php echo $MSG_PROBLEM_ID?><input type=checkbox style='vertical-align:2px;' onchange='$("input[type=checkbox]").prop("checked", this.checked)'></td>
      <td><?php echo $MSG_TITLE?></td>
      <td><?php echo $MSG_AC?></td>	 
      <td><?php echo $MSG_SAVED_DATE?></td>
	   <td><?php echo $MSG_SOURCE ?></td><!--分类-->
      <?php
      if(isset($_SESSION[$OJ_NAME.'_'.'administrator']) ||isset($_SESSION[$OJ_NAME.'_'.'problem_editor'])){
        if(isset($_SESSION[$OJ_NAME.'_'.'administrator']) ||isset($_SESSION[$OJ_NAME.'_'.'problem_editor']))
          echo "<td>$MSG_PROBLEM_STATUS</td>  <td>$MSG_COIN</td>  <td>$MSG_DELETE</td>";
          echo "<td>$MSG_EDIT</td><td>$MSG_TESTDATA</td>";
      }
      ?>
    </tr>
        <tr>
        <td colspan=2 style="height:40px;"><?php echo "$MSG_CHECK_TO"?></td>
      <td colspan=7>
      <input type=submit name='problem2contest' value='<?php echo $MSG_NEW_CONTEST?>'>
      <input type=submit name='enable' value='<?php echo $MSG_AVAILABLE ?>' onclick='$("form").attr("action","problem_df_change.php")'>
      <input type=submit name='disable' value='<?php echo $MSG_RESERVED ?>' onclick='$("form").attr("action","problem_df_change.php")'>
      <input type=submit name='plist' value='<?php echo $MSG_NEW_PROBLEM_LIST?>' onclick='$("form").attr("action","news_add_page.php")'>
      <?php if ($can_batch_delete) { ?>
      <input type=submit name='batch_delete' value='<?php echo $MSG_DELETE?>' class='btn btn-danger' onclick='return submitBatchDelete(this.form);'>
      <?php } ?>
      <?php if (isset($_SESSION[$OJ_NAME."_administrator"])) { ?><span class='btn btn-primary' onclick='$(".ai.label.label-primary").click();'>AI-category</span> <?php } ?>
      </td>
    </tr>
    <?php    
	
    foreach($result as $row){
		$view = "";
        echo "<tr>";
        echo "<td>".$row['problem_id']." <input type=checkbox style='vertical-align:2px;' name='pid[]' value='".$row['problem_id']."'></td>";
        echo "<td><a href='../problem.php?id=".$row['problem_id']."'>".htmlspecialchars($row['title'], ENT_QUOTES, 'UTF-8', false)."</a>";
               if(!empty($row['remote_oj'])){
                   $remote_url = trim($row['source']);
                   $remote_label = htmlspecialchars($row['remote_oj'].$row['remote_id'], ENT_QUOTES, 'UTF-8');
                   if(preg_match('#^https?://#i', $remote_url)) echo "&nbsp;<a href='".htmlspecialchars($remote_url, ENT_QUOTES, 'UTF-8')."' target=_blank rel='noopener noreferrer'>  ".$remote_label."</a>";
                   else echo "&nbsp;".$remote_label;
               }
        echo "</td>";
        echo "<td>".$row['accepted']."</td>";
        echo "<td>".$row['in_date']."</td>";
		echo "<td onDblClick='modify_source(".$row['problem_id'].")' style='cursor: pointer;' >";//分类
		
		$category = array();
	    $cate = explode(" ",$row['source']);
	    foreach($cate as $cat){
                        $cat=trim($cat);
                        if(mb_ereg("^http",$cat)){
                                echo "<a class='label' style='display: inline-block;' href=\"".htmlentities($cat,ENT_QUOTES,'utf-8').'" target="_blank">Remote</a>' ;
                        }
		        else array_push($category,trim($cat));
        }
		foreach ($category as $cat) {
			if(trim($cat)==""||trim($cat)=="&nbsp")
				continue;

			$hash_num = hexdec(substr(md5($cat),0,7));
			$label_theme = $color_theme[$hash_num%count($color_theme)];

			if ($label_theme=="") $label_theme = "default";
			$view .= "<a title='".htmlentities($cat,ENT_QUOTES,'UTF-8')."' class='label label-$label_theme' style='display: inline-block;' href='problem_list.php?keyword=".htmlentities(urlencode($cat),ENT_QUOTES,'UTF-8')."'>".htmlentities(mb_substr($cat,0,10,'utf8'), ENT_QUOTES, 'UTF-8')."</a>&nbsp;";
		}
		echo "<div id='source_".$row['problem_id']."' class=\"show_tag_controled\" style=\"float: right; \">";		
    	echo $view;		
	if(count(array_filter(array_map('trim', $cate))) < 3) echo "<span class='ai label label-primary' onclick=ai_gen(this,".$row['problem_id'].") > AI+ </span>";
		echo "</div></td>";
		
        if(isset($_SESSION[$OJ_NAME.'_'.'administrator'])||isset($_SESSION[$OJ_NAME.'_'.'problem_editor'])){
          if(isset($_SESSION[$OJ_NAME.'_'.'administrator']) || isset($_SESSION[$OJ_NAME.'_'.'problem_editor'])){
            echo "<td><a href=problem_df_change.php?id=".$row['problem_id']."&getkey=".htmlentities($_SESSION[$OJ_NAME.'_'.'getkey'], ENT_QUOTES, 'UTF-8').">".($row['defunct']=="N"?"<span titlc='click to reserve it' class=green>$MSG_AVAILABLE</span>":"<span class=red title='click to be available'>$MSG_RESERVED</span>")."</a></td>";
          echo "<td><span fd='coin' problem_id='" . $row['problem_id'] . "'>" . intval($row['coin']) . "</span></td>";
		    if(isset($_SESSION[$OJ_NAME.'_'.'administrator']) || isset($_SESSION[$OJ_NAME.'_'."p".$row['problem_id']]) ){
			    ?>
			           <td>  <a href=# onclick='javascript:if(confirm(<?php echo json_encode($MSG_DELETE."[".htmlentities($row['title'],ENT_QUOTES,"UTF-8")."]?")?>)) 
					     location.href="problem_del.php?id=<?php echo $row['problem_id']?>&getkey=<?php echo htmlentities($_SESSION[$OJ_NAME.'_'.'getkey'], ENT_QUOTES, 'UTF-8')?>"'>
						<?php echo $MSG_DELETE ?>
			              </a> </td>
			        <?php
		    }
          }
      if(isset($_SESSION[$OJ_NAME.'_'.'administrator']) || isset($_SESSION[$OJ_NAME.'_'."p".$row['problem_id']]) ){
        echo "<td><a href=problem_edit.php?id=".$row['problem_id']."&getkey=".htmlentities($_SESSION[$OJ_NAME.'_'.'getkey'], ENT_QUOTES, 'UTF-8').">$MSG_EDIT</a>";
        echo "<td><a href='javascript:phpfm(".$row['problem_id'].");'>$MSG_TEST_DATA</a>";
      }
    }
    echo "</tr>";
  }
?>
    <tr>
      <td colspan=2 style="height:40px;"><?php echo "$MSG_CHECK_TO"?></td>
      <td colspan=7>
      <input type=submit name='problem2contest' value='<?php echo $MSG_NEW_CONTEST?>'>
      <input type=submit name='enable' value='<?php echo $MSG_AVAILABLE ?>' onclick='$("form").attr("action","problem_df_change.php")'>
      <input type=submit name='disable' value='<?php echo $MSG_RESERVED ?>' onclick='$("form").attr("action","problem_df_change.php")'>
      <input type=submit name='plist' value='<?php echo $MSG_NEW_PROBLEM_LIST?>' onclick='$("form").attr("action","news_add_page.php")'>
      <?php if ($can_batch_delete) { ?>
      <input type=submit name='batch_delete' value='<?php echo $MSG_DELETE?>' class='btn btn-danger' onclick='return submitBatchDelete(this.form);'>
      <?php } ?>
      </td>
    </tr>

  </form>
</table>
</center>

<script src='../template/bs3/jquery.min.js' ></script>

<script>
function phpfm(pid){
  //alert(pid);
  $.post("phpfm.php",{'frame':3,'pid':pid,'pass':''},function(data,status){
    if(status=="success"){
      document.location.href="phpfm.php?frame=3&pid="+pid;
    }
  });
}
function submitBatchDelete(form){
  var ids = [];
  var selected = $(form).find("input[name='pid[]']:checked");
  selected.each(function(){
    var id = parseInt($(this).val(), 10);
    if (id > 0 && ids.indexOf(id) < 0) ids.push(id);
  });
  var remembered = sessionStorage.getItem('plist') || '';
  if (remembered) {
    remembered.split(',').forEach(function(rawId){
      var id = parseInt(rawId, 10);
      if (id > 0 && ids.indexOf(id) < 0) ids.push(id);
    });
  }
  ids.sort(function(a, b){ return a - b; });
  // 后端单次最多处理 200 道题目，确认框显示与实际处理一致的编号。
  ids = ids.slice(0, 200);
  if (ids.length === 0) {
    alert(<?php echo json_encode($MSG_BATCH_DELETE_EMPTY); ?>);
    return false;
  }
  var confirmText = <?php echo json_encode($MSG_BATCH_DELETE_CONFIRM); ?>.replace('{count}', ids.length)
    + "\n" + <?php echo json_encode($MSG_BATCH_DELETE_IDS); ?> + ids.join(", ")
    + "\n\n" + <?php echo json_encode($MSG_BATCH_DELETE_WARNING); ?>;
  if (!confirm(confirmText)) {
    return false;
  }
  form.action = "problem_batch_delete.php";
  if (window.sessionStorage) sessionStorage.removeItem('plist');
  return true;
}
function delPid(pid){

		let plist=sessionStorage.getItem('plist');
		if(typeof(plist)=='undefined'||plist==null) plist="";
		let oldArray=plist.split(',');
		oldArray=oldArray.filter(onlyUnique);
		let index=oldArray.indexOf(pid);
		//	console.log("remove:"+pid+" index:"+index);
			if(index>-1){
				oldArray.splice(index,1);
			}
			plist=oldArray.join();
		if(!!sessionStorage){
		        sessionStorage.setItem('plist',plist);
			$("input[name=hlist]").attr("value",plist);
		//	console.log(plist);
		}
}
function onlyUnique(value, index, array) {
  return array.indexOf(value) === index;
}
function addPid(pid){

		let plist=sessionStorage.getItem('plist');
		if(typeof(plist)=='undefined'||plist==null) plist="";
		let oldArray=plist.split(',');
		//oldArray=oldArray.filter(onlyUnique);
		let index=oldArray.indexOf(pid);
		//	console.log("add:"+pid);
			plist=oldArray.join();
			if(index<0){
				plist+=","+pid;
			}
		if(!!sessionStorage){
		        sessionStorage.setItem('plist',plist);
			$("input[name=hlist]").attr("value",plist);
		
		//	console.log(plist);
		}
}
$(document).ready(function(){
	let plist=sessionStorage.getItem('plist');
	if(typeof(plist)=="undefined" || plist == null) plist="";
	let oldArray=plist.split(',');
	oldArray=oldArray.filter(onlyUnique);
	for(let i=0;i<oldArray.length;i++){
		if(oldArray[i]!="")
			$('input[value='+oldArray[i]+']').prop("checked",true);
	}
	$("input[name=hlist]").val(plist);

	$('input[type=checkbox]').change(function(){
		
		let plist=sessionStorage.getItem('plist');
		if(typeof(plist)=='undefined'||plist==null) plist="";
		let oldArray=plist.split(',');
		oldArray=oldArray.filter(onlyUnique);
		let pid=$(this).attr('value');
		let index=oldArray.indexOf(pid);
//		console.log("pid:"+pid);
//	console.log("before:"+plist);
		if(typeof(pid)=='undefiend'||pid==null ){
//			console.log("all");
			$('input[type=checkbox]').each(function(){
				let pid=parseInt($(this).val());
				if(pid>0){
					if($(this).prop('checked')){
						addPid(""+pid);
					}else{
						delPid(""+pid);
					}
				}
			});
			return;
		}else{
			if($(this).prop('checked')){
				addPid(""+pid);
			}else{
				delPid(""+pid);
			}
		}
//	console.log("after:"+plist);
//		console.log(plist);

	
	});

});
function removeAIEnd(str) {
  // 先去掉前后空格
  str = str.trim();

  // 检查是否以"AI+"结尾
  if (str.endsWith("AI+")) {
    // 删除结尾的"AI+"
    str = str.slice(0, -3);
  }

  // 再次去掉前后空格（因为删除后可能留下空格）
  return str.trim();
}
function modify_source(pid){
	//alert(pid);
	let view=$("#source_"+pid);
	let old=removeAIEnd(view.text());
	let html="<input id='new_source_"+pid+"' type=text value='"+old+"' >";
	view.html(html);
	$('#new_source_'+pid).on("blur change",function (){
		let ns=($(this).val());
		    $.ajax({
		    	url: 'ajax.php', 
			type: 'POST',
			data: { m:'problem_set_source' , pid:pid , ns:ns},
			success: function(data) {
				$("#source_"+pid).html("<span class='label label-info'>"+ns+"</span>");		
			},
			error: function() {
				console.log("分类添加失败");
			}
		    });
	});
}
	function fill_data(pid,data){
		if(data.indexOf('请求过于频繁')>-1){
			$("#source_"+pid).text(data);		
			return ;
		}
		console.log(pid+":"+data);	
		    let ns=data;
		    $.ajax({
		    	url: 'ajax.php', 
			type: 'POST',
			data: { m:'problem_add_source' , pid:pid , ns:ns},
			success: function(data) {
				console.log(data);
				if(parseInt(data)>=0){
					$("#source_"+pid).html("<span class='label label-info'>"+ns+"</span>");		
				}
			},
			error: function() {
				console.log("分类添加失败");
			}
		    });
		
	}
	var sleep=10;
	function pull_result(pid,id){
		console.log(id);
	    $.ajax({
		url: '../aiapi/ajax.php', 
		type: 'GET',
		data: { id: id },
		success: function(data) {
			if(data=="waiting"){
				window.setTimeout('pull_result('+pid+','+id+')',1000*Math.sqrt(sleep++));
			}else{
				fill_data(pid,data);
				sleep=1;
			}
		},
		error: function() {
		    	    console.log('获取数据失败');
		}
	    });
	}
	function ai_gen(btn,pid){
		    let oldval=$(btn).text();
		    $(btn).text('AI思考中...请稍候...');
		    $.ajax({
		    	url: '../<?php echo $OJ_AI_API_URL?>', 
			type: 'GET',
			data: { pid : pid },
			success: function(data) {
				if(parseInt(data)>0)
					window.setTimeout('pull_result('+pid+','+data+')',1000*Math.sqrt(sleep++));
			},
			error: function() {
		    	    $(btn).text('获取数据失败');
			}
		    });
	}


        $("span[fd=coin]").each(function(){
                let sp=$(this);
                let problem_id=$(this).attr("problem_id");
                $(this).dblclick(function(){
                        let val=sp.text();
                        sp.html("<form onsubmit='return false;'><input type=hidden name='m' value='problem_update_coin'><input type=hidden name='problem_id' value='"+problem_id+"'><input type='number' name='coin' value='"+val+"' selected='true' class='input-mini' size=6 ></form>");
                        let ipt=sp.find("input[name=coin]");
                        ipt.focus();
                        ipt[0].select();
                        sp.find("input").change(function(){
                                let newval=sp.find("input[name=coin]").val();
                                $.post("ajax.php",sp.find("form").serialize()).done(function(){
                                        console.log("new coin:"+newval);
                                        sp.html(newval);
                                });

                        });
                });
        });

</script>
</div>

<?php
if(!(isset($_GET['keyword']) && $_GET['keyword']!=""))
{
  echo "<div style='display:inline;'>";
  echo "<nav class='center'>";
  echo "<ul class='pagination pagination-sm'>";
  echo "<li class='page-item'><a href='problem_list.php?page=".(strval(1))."'>&lt;&lt;</a></li>";
  echo "<li class='page-item'><a href='problem_list.php?page=".($page==1?strval(1):strval($page-1))."'>&lt;</a></li>";
  for($i=$spage; $i<=$epage; $i++){
    echo "<li class='".($page==$i?"active ":"")."page-item'><a title='go to page' href='problem_list.php?page=".$i."'>".$i."</a></li>";
  }
  echo "<li class='page-item'><a href='problem_list.php?page=".($page==$pages?strval($page):strval($page+1))."'>&gt;</a></li>";
  echo "<li class='page-item'><a href='problem_list.php?page=".(strval($pages))."'>&gt;&gt;</a></li>";
  echo "</ul>";
  echo "</nav>";
  echo "</div>";
}
?>

</div>
