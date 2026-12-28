<?php
require_once ("admin-header.php");
require_once("../include/check_post_key.php");

if (!(isset($_SESSION[$OJ_NAME.'_'.'administrator'])||isset($_SESSION[$OJ_NAME.'_problem_importer'])  )) {
  exit(1);
}

if (isset($OJ_LANG)) {
  require_once("../lang/$OJ_LANG.php");
}

require_once ("../include/const.inc.php");
require_once ("../include/problem.php");
?>

<?php
?>

<hr>
&nbsp;&nbsp;- Import Problem ... <br>
&nbsp;&nbsp;- 如果导入失败，请参考 <a href="https://github.com/zhblue/hustoj/blob/master/wiki/FAQ.md#%E5%90%8E%E5%8F%B0%E5%AF%BC%E5%85%A5%E9%97%AE%E9%A2%98%E5%A4%B1%E8%B4%A5" target="_blank">FAQ</a>。
<br><br>

<?php
function strip($Node, $TagName) {
  $len=mb_strlen($TagName);
  $i=mb_strpos($Node,"<".$TagName.">");
  $j=mb_strpos($Node,"</".$TagName.">");

  return mb_substr($Node,$i+$len+2,$j-($i+$len+2));
}

function getAttribute($Node, $TagName,$attribute) {
  return $Node->children()->$TagName->attributes()->$attribute;
}

function hasProblem($title) {
  //return false;	
  $md5 = md5($title);
  $sql = "SELECT 1 FROM problem WHERE md5(title)=?";  
  $result = pdo_query($sql, $md5);
  $rows_cnt = count($result);		
  //echo "row->$rows_cnt";			
  return ($rows_cnt>0);
}

function mkpta($pid,$prepends,$node) {
  $language_ext = $GLOBALS['language_ext'];
  $OJ_DATA = $GLOBALS['OJ_DATA'];

  foreach ($prepends as $prepend) {
    $language = $prepend->attributes()->language;
    $lang = getLang($language);
    $file_ext = $language_ext[$lang];
    $basedir = "$OJ_DATA/$pid";
    $file_name = "$basedir/$node.$file_ext";
    file_put_contents($file_name,$prepend);
  }
}

function get_extension($file) {
  $info = pathinfo($file);
  return $info['extension'];
}

function import_json($json) {
  global $OJ_DATA,$OJ_REDIS,$OJ_REDISSERVER,$OJ_REDISPORT,$OJ_REDISQNAME,$domain,$DOMAIN;
  $qduoj_problem=json_decode($json)->{'problem'};
   echo( "<br> ".$qduoj_problem->{'problemId'});
   echo( $qduoj_problem->{'title'})."<br>";

    $title = $qduoj_problem->{'title'};

    $time_limit = floatval($qduoj_problem->{'timeLimit'});
    $unit = "ms";
    //echo $unit;
   
    $time_limit /= 1000;

    $memory_limit =  floatval($qduoj_problem->{'memoryLimit'});
    $unit = "M";

    if ($unit=='kb')
      $memory_limit /= 1024;

    $description = "[md]\n".$qduoj_problem->{'description'}."\n[/md]";
    $input = "[md]\n".$qduoj_problem->{'input'}."\n[/md]";
    $output = "[md]\n".$qduoj_problem->{'output'}."\n[/md]";
    $examples=$qduoj_problem->{'examples'};
    $sample_input = strip($examples,"input");
    $sample_output = strip($examples,"output");;
   // echo "sin:".$sample_input."<br>";
   // echo "sout:".$sample_output."<br>";
    $hint = "[md]\n".$qduoj_problem->{'hint'}."\n[/md]";
    $source ="";
   // echo json_decode($json)->{'tags'}->{'value'};				
    $spj=0;
    
  //  echo "($title, $time_limit, $memory_limit, $description, $input, $output, $sample_input, $sample_output, $hint, $source, $spj  )";
    $pid = addproblem($title, $time_limit, $memory_limit, $description, $input, $output, $sample_input, $sample_output, $hint, $source, $spj, $OJ_DATA);
    return $pid;
}


if ($_FILES ["fps"] ["error"] > 0) {
  echo "&nbsp;&nbsp;- Error: ".$_FILES ["fps"] ["error"]."File size is too big, change in PHP.ini<br />";
}
else {
  $tempdir = sys_get_temp_dir()."/import_hoj".time();	
  echo  $tempdir ;
  if (!is_dir($tempdir)) mkdir($tempdir, 0777, true);
  $tempfile = $_FILES ["fps"] ["tmp_name"];
  if (get_extension( $_FILES ["fps"] ["name"])=="zip") {
    echo "&nbsp;&nbsp;- zip file, only HOJ exported file is supported";
    $pending = array();
    $resource = new ZipArchive;
    if ($resource->open($tempfile) === TRUE) {
        for ($i = 0; $i < $resource->numFiles; $i++) {
            $file_name = $resource->getNameIndex($i);
            try { $file_name = getSafeZipPath($tempdir,$file_name); } catch (Exception $e) { continue; }
            $file_path = substr($file_name,0,strrpos($file_name, "/"));
            if(substr($file_name, -1) != "/") {
                $file_content = $resource->getFromIndex($i);
		$ext=get_extension($file_name);
                if($ext=="json") {
                    // import_json($file_content);
                } else if($ext=="in"||$ext=="out") {
			$subdir = dirname($file_name); if(!is_dir($subdir)) {
				mkdir($subdir,0777,true);
			//	echo "mkdir ->".$tempdir."/".basename(dirname($file_name))."<br>\n";
			}
			file_put_contents($file_name,$file_content);
		//	echo "put_contents:".$file_name."<br>\n";
			if(get_extension($file_name)=="out") {
				$infile=dirname($file_name)."/".basename($file_name,".out").".in";
				if(!file_exists($infile)) {
					touch($infile);
					echo "make empty infile<br>";
				}
			}

                }
            } else {
                echo "skip1:".$file_name."<br>\n";
            }
        }
        $pending = array();
        for ($i = 0; $i < $resource->numFiles; $i++) {
            $file_name = $resource->getNameIndex($i);
            try { $file_name = getSafeZipPath($tempdir,$file_name); } catch (Exception $e) { continue; }
            if (substr($file_name, -1) != "/") {
                $file_content = $resource->getFromIndex($i);
                if(get_extension($file_name)=="json") {
                    $pid=import_json($file_content);
                    mkdir("$OJ_DATA/$pid");
                    $data_dir=basename($file_name,".json");
                    $pending[] = array('pid' => $pid, 'dir' => $tempdir . "/" . $data_dir);
                    echo "mv $tempdir/$data_dir/* $OJ_DATA/$pid/"."<br>\n";
                }
            } else {
                echo "skip2:$file_name<br>\n";
            }
        }
        $resource->close();
    }
    unlink ( $_FILES ["fps"] ["tmp_name"] );
    foreach($pending as $p){
        $dir = $p['dir'];
        if (!is_dir($dir)) continue;
        foreach (glob($dir . '/*') as $item) {
            if (is_dir($item)) {
                foreach (glob($item . '/*') as $sub) {
                    @rename($sub, "$OJ_DATA/{$p['pid']}/" . basename($sub));
                }
                @rmdir($item);
            } else {
                @rename($item, "$OJ_DATA/{$p['pid']}/" . basename($item));
            }
        }
        @rmdir($dir);
    }
    if (is_dir($tempdir)) {
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tempdir, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
        foreach ($it as $f) { $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname()); }
        @rmdir($tempdir);
    }
  }
  else {
  echo ($tempfile);
  }
 
}
 

?>
