<?php
require_once("admin-header.php");

if(!(isset($_SESSION[$skpre.'_'.'administrator']) || isset($_SESSION[$skpre.'_'.'problem_editor']))){
  exit(1);
}
require_once("../include/audit_log.inc.php");

if($_SERVER['REQUEST_METHOD']=="POST"){
  //require_once("../include/check_post_key.php");
}else{
  require_once("../include/check_get_key.php");
}
?>

<?php
$plist = "";
if(isset($_POST['pid'])&&!empty($_POST['pid'])) {
        sort($_POST['pid']);
        foreach($_POST['pid'] as $i){
          if($plist)
            $plist.=','.intval($i);
          else
            $plist = intval($i);
        }
}

//echo "===".$plist;
  if(isset($_POST['hlist'])){
    $plist = trim($_POST['hlist']);
    $pieces = explode(",", $plist);
    $pieces = array_unique($pieces);
    if (isset($pieces[0]) && $pieces[0] === "") unset($pieces[0]);
    // 安全修复：每个ID元素强制intval，并过滤掉非正整数，防止SQL注入及意外的0
    $intPieces = array_map('intval', $pieces);
    $intPieces = array_filter($intPieces, function ($v) { return $v > 0; });
    $intPieces = array_values($intPieces);
    $plist = $intPieces ? implode(",", $intPieces) : "";
  }

if(isset($_POST['enable'])&&$plist){
  $sql = "UPDATE `problem` SET defunct='N' WHERE `problem_id` IN ($plist)";           
  pdo_query($sql);
  audit_log('problem.defunct', $plist, array('defunct' => 'N'));
}else if(isset($_POST['disable'])&&$plist){
  $sql = "UPDATE `problem` SET defunct='Y' WHERE `problem_id` IN ($plist)";           
  pdo_query($sql);
  audit_log('problem.defunct', $plist, array('defunct' => 'Y'));
}else{
  $id = intval($_GET['id']);
  $sql = "SELECT `defunct` FROM `problem` WHERE `problem_id`=?";
  $result = pdo_query($sql,$id);

  $row = $result[0];
  $defunct = $row[0];
  echo $defunct;

  if($defunct=='Y') $sql = "UPDATE `problem` SET `defunct`='N' WHERE `problem_id`=?";
  else $sql = "UPDATE `problem` SET `defunct`='Y' WHERE `problem_id`=?";
   if(isset($_SESSION[$skpre.'_'.'administrator']) || isset($_SESSION[$skpre.'_'."p".$id]) ){
        pdo_query($sql,$id) ;
        audit_log('problem.defunct', $id, array('defunct' => $defunct === 'Y' ? 'N' : 'Y'));
   }
}
?>

<script language=javascript>history.go(-1);</script>

