<?php
// PHP 8.5 弃用了 PDO::MYSQL_ATTR_*（值不变，迁移到 Pdo\Mysql::ATTR_*），加版本守卫兼容 8.0-8.4
if (class_exists('Pdo\Mysql')) {
    define('OJ_MYSQL_ATTR_INIT_COMMAND', Pdo\Mysql::ATTR_INIT_COMMAND);
} else {
    define('OJ_MYSQL_ATTR_INIT_COMMAND', PDO::MYSQL_ATTR_INIT_COMMAND);
}
function rdo_sql_is_readonly($sql){
    if (!is_string($sql)) return false;
    $sql = trim($sql);
    if ($sql === '' || strpos($sql, "\0") !== false) return false;
    // 仅允许单条只读语句：去掉末尾分号后不允许再出现分号
    $body = rtrim($sql, " \t\r\n;");
    if ($body === '' || strpos($body, ';') !== false) return false;
    // 语句首关键字白名单
    if (!preg_match('/^(select|show|describe|desc|explain|with)\b/i', $body)) return false;
    // 拒绝注释，防止 /*!...*/、-- 等绕过关键字检查
    if (strpos($body, '/*') !== false || strpos($body, '*/') !== false || preg_match('/(^|\s)--/', $body) || strpos($body, '#') !== false) return false;
    // 拒绝写操作、文件读写、锁、延迟函数、系统库与敏感列
    $blocked = '/(\binsert\s+into\b|\bupdate\b|\bdelete\b|\breplace\s+into\b|\balter\b|\bdrop\b|\bcreate\b|\btruncate\b|\bgrant\b|\brevoke\b|\brename\s+table\b|\bcall\b|\bdo\b|\bhandler\b|\bload\s+(data|xml)\b|\bload_file\s*\(|\binto\s+(outfile|dumpfile)\b|\bfor\s+update\b|\block\s+in\s+share\s+mode\b|\bsleep\s*\(|\bbenchmark\s*\(|\bget_lock\s*\(|\bmysql\s*\.|\bpassword\b|\bpasswd\b|\bauthentication_string\b)/i';
    if (preg_match($blocked, $body)) return false;
    return true;
}
function rdo_query($sql){
    if (!rdo_sql_is_readonly($sql)) return -1; // 只允许只读查询，拒绝写操作/敏感字段/多语句
    $query_start_time=microtime(true);
    $num_args = func_num_args();
    $args = func_get_args();       //获得传入的所有参数的数组
    $args = array_slice($args,1,--$num_args);
    if(isset($args[0])&&is_array($args[0])) $args=$args[0]; 
    global $DB_RO_HOST,$DB_RO_NAME,$DB_RO_USER,$DB_RO_PASS,$db_ro_h,$OJ_TEMPLATE,$DB_HOST,$DB_NAME,$DB_USER,$DB_PASS;
    $DB_RO_HOST=$DB_RO_HOST??$DB_HOST; 
    $DB_RO_NAME=$DB_RO_NAME??$DB_NAME;
    $DB_RO_USER=$DB_RO_USER??$DB_USER;
    $DB_RO_PASS=$DB_RO_PASS??$DB_PASS;
    try{
$pdoOptionsRo = array(
    PDO::ATTR_EMULATE_PREPARES => false,
    OJ_MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4",
);

		if (!$db_ro_h || stripos($sql, "create") === 0 || stripos($sql, "drop") === 0 || stripos($sql, "grant") === 0) {
		
		    if (stripos($sql, "create") === 0 || stripos($sql, "drop") === 0|| stripos($sql, "update") === 0 || stripos($sql, "grant") === 0|| stripos($sql, "insert") === 0) {
		        return -1; // readonly
		    } else {
		        $db_ro_h = new PDO(
		            "mysql:host=" . $DB_RO_HOST . ";dbname=" . $DB_RO_NAME . ";charset=utf8mb4",
		            $DB_RO_USER,
		            $DB_RO_PASS,
		            array_merge($pdoOptionsRo, array(
		                PDO::ATTR_PERSISTENT => true,
		                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
		            ))
		        );
		        // echo "$DB_NAME SQL";
		    }
		}
	    $db_ro_h->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION );
	    $sth = $db_ro_h->prepare($sql);
	    $sth->execute($args);
	    $result=array();
	    if(stripos($sql,"select") === 0){
		$result=$sth->fetchAll(PDO::FETCH_ASSOC);
	    }else if(stripos($sql,"insert") === 0){
		$result=$db_ro_h->lastInsertId();
	    }else{
		$result=$sth->rowCount();
	    }
	    //print($sql);
	    $sth->closeCursor();
        $query_used_time=microtime(true)-$query_start_time;
        if($query_used_time>3) {
            global $logger;
            $logger->warn("slow SQL of [$query_used_time] sec : $sql \n
                    in page [".$_SERVER['REQUEST_URI']."]");
        }
	    return $result;
    }catch(PDOException $e){
//	    echo "<span class=red>".$e->getMessage()."</span>";    // open this line to debug SQL fail problems 
//	$view_errors="SQL:".$sql."\n".$e->getMessage();
//	echo htmlentities($view_errors."\n\n");
	GLOBAL $MSG_UPDATE_DATABASE,$MSG_HELP_UPDATE_DATABASE;
        GLOBAL $POP_UPED,$OJ_NAME, $skpre,$_SESSION;
        if(php_sapi_name ()=='cli'||(!$POP_UPED&&isset($_SESSION[$skpre.'_administrator']))){
                echo " $MSG_HELP_UPDATE_DATABASE <a href='/admin/update_db.php'>$MSG_UPDATE_DATABASE</a>。";
		$view_errors="SQL:".$sql."\n".$e->getMessage();
		echo htmlentities($view_errors."\n\n");
                $POP_UPED=true;
        }

	if(stripos($sql,"create") === 0||stripos($sql,"drop") === 0) echo "continue\n";
	//else exit(0);
	// 关键设计：查询类 SQL 失败返回空数组，避免调用方 foreach/count 收到 -1 抛 TypeError 白屏
	if(preg_match('/^\s*(select|show|describe|explain)\b/i',$sql)) return array();
	return -1;
    }
}
function pdo_query($sql){
    $query_start_time=microtime(true);
    $num_args = func_num_args();
    $args = func_get_args();       //获得传入的所有参数的数组
    $args = array_slice($args,1,--$num_args);
    if(isset($args[0])&&is_array($args[0])) $args=$args[0]; 
    global $DB_HOST,$DB_NAME,$DB_USER,$DB_PASS,$dbh,$OJ_TEMPLATE;
    try{
		$pdoOptions = array(
		    PDO::ATTR_EMULATE_PREPARES => false,
		    OJ_MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4",
		);

		if (!$dbh || stripos($sql, "create") === 0 || stripos($sql, "drop") === 0 || stripos($sql, "grant") === 0) {
		
		    if (stripos($sql, "create") === 0 || stripos($sql, "drop") === 0 || stripos($sql, "grant") === 0) {
		        $dbh = new PDO(
		            "mysql:host=" . $DB_HOST . ";charset=utf8mb4",
		            $DB_USER,
		            $DB_PASS,
		            $pdoOptions
		        );
		        // echo "General SQL";
		        $sql = "use $DB_NAME; " . $sql;
		    } else {
		        $dbh = new PDO(
		            "mysql:host=" . $DB_HOST . ";dbname=" . $DB_NAME . ";charset=utf8mb4",
		            $DB_USER,
		            $DB_PASS,
		            array_merge($pdoOptions, array(PDO::ATTR_PERSISTENT => true))
		        );
		        // echo "$DB_NAME SQL";
		    }
		}
	    $dbh->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
	    $sth = $dbh->prepare($sql);
	    $sth->execute($args);
	    $result=array();
	    if(stripos($sql,"select") === 0){
		$result=$sth->fetchAll();
	    }else if(stripos($sql,"insert") === 0){
		$result=$dbh->lastInsertId();
	    }else{
		$result=$sth->rowCount();
	    }
	    //print($sql);
	    $sth->closeCursor();
        $query_used_time=microtime(true)-$query_start_time;
        if($query_used_time>3) {
            global $logger;
            $logger->warn("slow SQL of [$query_used_time] sec : $sql \n
                    in page [".$_SERVER['REQUEST_URI']."]");
        }
	    return $result;
    }catch(PDOException $e){
//	    echo "<span class=red>".$e->getMessage()."</span>";    // open this line to debug SQL fail problems 
//	$view_errors="SQL:".$sql."\n".$e->getMessage();
//	echo htmlentities($view_errors."\n\n");
	GLOBAL $MSG_UPDATE_DATABASE,$MSG_HELP_UPDATE_DATABASE;
        GLOBAL $POP_UPED,$OJ_NAME, $skpre,$_SESSION;
        if(php_sapi_name ()=='cli'||(!$POP_UPED&&isset($_SESSION[$skpre.'_administrator']))){
                echo " $MSG_HELP_UPDATE_DATABASE <a href='/admin/update_db.php'>$MSG_UPDATE_DATABASE</a>。";
		$view_errors="SQL:".$sql."\n".$e->getMessage();
		echo htmlentities($view_errors."\n\n");
                $POP_UPED=true;
        }

	if(stripos($sql,"create") === 0||stripos($sql,"drop") === 0) echo "continue\n";
	//else exit(0);
	// 关键设计：查询类 SQL 失败返回空数组，避免调用方 foreach/count 收到 -1 抛 TypeError 白屏
	if(preg_match('/^\s*(select|show|describe|explain)\b/i',$sql)) return array();
	return -1;
    }
}
