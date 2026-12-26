/*
 * Copyright 2008 sempr <iamsempr@gmail.com>
 *
 * Refacted and modified by zhblue<newsclan@gmail.com> 
 * Bug report email newsclan@gmail.com
 * 
 * This file is part of HUSTOJ.
 *
 * HUSTOJ is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * HUSTOJ is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with HUSTOJ. if not, see <http://www.gnu.org/licenses/>.
 */
#include <time.h>
#include <stdio.h>
#include <string.h>
#include <ctype.h>
#include <stdlib.h>
#include <unistd.h>
#include <dirent.h>
#include <syslog.h>
#include <errno.h>
#include <fcntl.h>
#include <stdarg.h>
#include <sys/wait.h>
#include <sys/stat.h>
#include <signal.h>
#include <sys/resource.h>
#include <sys/types.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#ifdef OJ_USE_MYSQL
	#include <mysql.h>
#endif

#define BUFFER_SIZE 1024
#define LOCKFILE "/var/run/judged.pid"
#define LOCKMODE (S_IRUSR|S_IWUSR|S_IRGRP|S_IROTH)
#define STD_MB 1048576LL
#define OJ_VERSION "26.10.26"		// shown by "-v", keep in sync with judge_client.cc

#define OJ_WT0 0
#define OJ_WT1 1
#define OJ_CI 2
#define OJ_RI 3
#define OJ_AC 4
#define OJ_PE 5
#define OJ_WA 6
#define OJ_TL 7
#define OJ_ML 8
#define OJ_OL 9
#define OJ_RE 10
#define OJ_CE 11
#define OJ_CO 12
static char judged_lock_file[BUFFER_SIZE+32]=LOCKFILE;
static char php_lock_file[BUFFER_SIZE+32]=LOCKFILE;
static char host_name[BUFFER_SIZE];
static char user_name[BUFFER_SIZE];
static char password[BUFFER_SIZE];
static char db_name[BUFFER_SIZE];
static char oj_home[BUFFER_SIZE];
static char oj_lang_set[BUFFER_SIZE];
static int port_number;
static int max_running;
static int sleep_time;
static int sleep_tmp;
static int oj_tot;
static int oj_mod;
static int http_judge = 0;
static char http_baseurl[BUFFER_SIZE];
static char http_apipath[BUFFER_SIZE];
static char http_loginpath[BUFFER_SIZE];
static char http_username[BUFFER_SIZE];
static char http_password[BUFFER_SIZE];
static int prefetch=80;

static int  oj_udp = 0;
static char oj_udpserver[BUFFER_SIZE];
static int  oj_udpport=1536;
static int  oj_udp_fd;

static int  oj_redis = 0;
static char oj_redisserver[BUFFER_SIZE];
static int  oj_redisport;
static char oj_redisauth[BUFFER_SIZE];
static char oj_redisqname[BUFFER_SIZE];
static int turbo_mode = 0;
static int use_docker = 0;
static char docker_path[BUFFER_SIZE];
static char php_path[BUFFER_SIZE];
static int internal_client = 1;
static int oj_dedicated=0;
static int www_uid= 33;
static uid_t judge_uid=1536;

static bool STOP = false;
static int DEBUG = 0;
static int ONCE = 0;
#ifdef _mysql_h
static MYSQL *conn;
static MYSQL_RES *res;
static MYSQL_ROW row;
//static FILE *fp_log;
static char query[BUFFER_SIZE*4];
#endif
int wait_udp_msg(int fd)
{
    char buf[BUFFER_SIZE];  //......1024..
    socklen_t len;
    int count;
    struct sockaddr_in clent_addr;  //clent_addr............
        memset(buf, 0, BUFFER_SIZE);
        len = sizeof(clent_addr);
        count = recvfrom(fd, buf, BUFFER_SIZE, 0, (struct sockaddr*)&clent_addr, &len);  //recvfrom...............
        if(count == -1)
        {
            printf("recieve data fail!\n");
            return 0;
        }
        printf("udp client:%s\n",buf);  //..client......
        memset(buf, 0, BUFFER_SIZE);
//        sprintf(buf, "I have recieved %d bytes data!\n", count);  //..client
//        printf("server:%s\n",buf);  //..........
//        sendto(fd, buf, BUFF_LEN, 0, (struct sockaddr*)&clent_addr, len);  //.....client......clent_addr.....
	return count;
}

void call_for_exit(int s) {
	if(DEBUG){
		STOP = true;
		printf("Stopping judged...\n");
	}else{
		printf("HUSTOJ Refusing to stop...\n Please use kill -9 !\n");
	}
}

void write_log(const char *fmt, ...) {
	va_list ap;
	char buffer[4096];
//	time_t          t = time(NULL);
//	int             l;
	sprintf(buffer, "%s/log/client.log", oj_home);
	FILE *fp = fopen(buffer, "ae+");
	if (fp == NULL) {
		fprintf(stderr, "openfile error!\n");
		system("pwd");
	}
	va_start(ap, fmt);
	vsprintf(buffer, fmt, ap);
	fprintf(fp, "%s\n", buffer);
	if (DEBUG)
		printf("%s\n", buffer);
	va_end(ap);
	fclose(fp);

}

int after_equal(char * c) {
	int i = 0;
	for (; c[i] != '\0' && c[i] != '='; i++)
		;
	return ++i;
}
void trim(char * c) {
	char buf[BUFFER_SIZE];
	char * start, *end;
	strcpy(buf, c);
	start = buf;
	while (isspace(*start))
		start++;
	end = start;
	while (!isspace(*end))
		end++;
	*end = '\0';
	strcpy(c, start);
}
bool read_buf(char * buf, const char * key, char * value, size_t size) {
	if (strncmp(buf, key, strlen(key)) == 0) {
		const char * v = buf + after_equal(buf);
		size_t len = strlen(v);
		if (len > size - 1)
			len = size - 1;
		memcpy(value, v, len);
		value[len] = '\0';
		trim(value);
		if (DEBUG)
			printf("%s\n", value);
		return 1;
	}
	return 0;
}
void read_int(char * buf, const char * key, int * value) {
	char buf2[BUFFER_SIZE];
	if (read_buf(buf, key, buf2, sizeof(buf2)))
		sscanf(buf2, "%d", value);

}
// read the configue file
void init_judge_conf() {
	FILE *fp = NULL;
	char buf[BUFFER_SIZE];
	host_name[0] = 0;
	user_name[0] = 0;
	password[0] = 0;
	db_name[0] = 0;
	port_number = 3306;
	max_running = 3;
	sleep_time = 1;
	oj_tot = 1;
	oj_mod = 0;
	strcpy(oj_lang_set, "0,1,3,6");
	strcpy(oj_udpserver, "127.0.0.1");
	strcpy(docker_path, "/usr/bin/docker");
	strcpy(php_path, "src/web");
	fp = fopen("./etc/judge.conf", "r");
	if (fp != NULL) {
		while (fgets(buf, BUFFER_SIZE - 1, fp)) {
			read_buf(buf, "OJ_HOST_NAME", host_name, sizeof(host_name));
			read_buf(buf, "OJ_USER_NAME", user_name, sizeof(user_name));
			read_buf(buf, "OJ_PASSWORD", password, sizeof(password));
			read_buf(buf, "OJ_DB_NAME", db_name, sizeof(db_name));
			read_int(buf, "OJ_PORT_NUMBER", &port_number);
			read_int(buf, "OJ_RUNNING", &max_running);
			read_int(buf, "OJ_SLEEP_TIME", &sleep_time);
			read_int(buf, "OJ_TOTAL", &oj_tot);
			read_int(buf, "OJ_DEDICATED", &oj_dedicated);
			
			read_int(buf, "OJ_MOD", &oj_mod);

			read_int(buf, "OJ_HTTP_JUDGE", &http_judge);
			read_buf(buf, "OJ_HTTP_BASEURL", http_baseurl, sizeof(http_baseurl));
			read_buf(buf, "OJ_HTTP_APIPATH", http_apipath, sizeof(http_apipath));
			read_buf(buf, "OJ_HTTP_LOGINPATH", http_loginpath, sizeof(http_loginpath));
			read_buf(buf, "OJ_HTTP_USERNAME", http_username, sizeof(http_username));
			read_buf(buf, "OJ_HTTP_PASSWORD", http_password, sizeof(http_password));
			read_buf(buf, "OJ_LANG_SET", oj_lang_set, sizeof(oj_lang_set));
			
			
			read_int(buf, "OJ_UDP_ENABLE", &oj_udp);
                        read_buf(buf, "OJ_UDP_SERVER", oj_udpserver, sizeof(oj_udpserver));
                        read_int(buf, "OJ_UDP_PORT", &oj_udpport);

			read_int(buf, "OJ_REDISENABLE", &oj_redis);
                        read_buf(buf, "OJ_REDISSERVER", oj_redisserver, sizeof(oj_redisserver));
                        read_int(buf, "OJ_REDISPORT", &oj_redisport);
                        read_buf(buf, "OJ_REDISAUTH", oj_redisauth, sizeof(oj_redisauth));
                        read_buf(buf, "OJ_REDISQNAME", oj_redisqname, sizeof(oj_redisqname));
                        read_int(buf, "OJ_TURBO_MODE", &turbo_mode);
                        read_int(buf, "OJ_USE_DOCKER", &use_docker);
                        read_int(buf, "OJ_INTERNAL_CLIENT", &internal_client);
			
                        read_buf(buf, "OJ_DOCKER_PATH", docker_path, sizeof(docker_path));
                        read_buf(buf, "OJ_PHP_PATH", php_path, sizeof(php_path));

			read_int(buf, "OJ_WWW_UID",&www_uid);


		}
#ifdef _mysql_h
		if (oj_tot==1){
		sprintf(query,
			"SELECT solution_id FROM solution WHERE language in (%s) and result<2 ORDER BY result, solution_id  limit %d",
			oj_lang_set,  prefetch * max_running );
		}else{
		sprintf(query,
				"SELECT solution_id FROM solution WHERE language in (%s) and result<2 and MOD(solution_id,%d)=%d ORDER BY result, solution_id ASC limit %d",
				oj_lang_set, oj_tot, oj_mod, prefetch * max_running );
		}
#endif
		sleep_tmp = sleep_time;
			fclose(fp);
	}
}
char * follow_link(char * path,char * buffer,int max_size){
    struct stat info;
    if (stat(path, &info) == -1) {
        perror("stat");
        return path;
    }

        ssize_t len = readlink(path, buffer, max_size);
        if (len == -1) {
            perror("readlink");
            printf("Path is not a soft link !\n");
            return path;
        }
        buffer[len] = '\0';
        printf("Path is a soft link to: %s\n", buffer);
    return buffer;

}
int lockfile(int fd) {
	struct flock fl;
	fl.l_type = F_WRLCK;
	fl.l_start = 0;
	fl.l_whence = SEEK_SET;
	fl.l_len = 0;
	return (fcntl(fd, F_SETLK, &fl));
}

int already_running(char * lock_file) {
	int fd;
	char buf[16];
	fd = open(lock_file, O_RDWR | O_CREAT, LOCKMODE);
	if (fd < 0) {
		syslog(LOG_ERR | LOG_DAEMON, "can't open %s: %s", LOCKFILE,
				strerror(errno));
		exit(1);
	}
	if (lockfile(fd) < 0) {
		if (errno == EACCES || errno == EAGAIN) {
			close(fd);
			return 1;
		}
		syslog(LOG_ERR | LOG_DAEMON, "can't lock %s: %s", LOCKFILE,
				strerror(errno));
		exit(1);
	}
	ftruncate(fd, 0);
	sprintf(buf, "%d", getpid());
	write(fd, buf, strlen(buf) + 1);
	return (0);
}
pid_t pidApp =-1 ;
void run_php_cron(char * work_dir){
	int mem_lmt=256;
	pidApp = fork();
	int once=0;
	if (pidApp == 0){
		sprintf(php_lock_file,"%s/cron.pid",work_dir);
		if(already_running(php_lock_file)){
			printf("already_running %s",work_dir);
		       	exit(-4);
		}
		if(chdir(work_dir)){
			printf("fail to chdir %s",work_dir);
		       	exit(-3);
		}
		while (setgid(www_uid) != 0)
			sleep(1);
		while (setuid(www_uid) != 0)
			sleep(1);
		while (setresuid(www_uid, www_uid, www_uid) != 0)
			sleep(1);
		struct rlimit LIM; // time limit, file limit& memory limit
		// time limit
		LIM.rlim_max = LIM.rlim_cur = 120 ;
		//if(DEBUG) printf("LIM_CPU=%d",(int)(LIM.rlim_cur));
		setrlimit(RLIMIT_CPU, &LIM);
		// file limit
		LIM.rlim_cur = LIM.rlim_max = STD_MB *256 ;
		setrlimit(RLIMIT_FSIZE, &LIM);
		// proc limit
		LIM.rlim_cur = LIM.rlim_max = 60;
		setrlimit(RLIMIT_NPROC, &LIM);

		// set the stack
		LIM.rlim_cur = STD_MB << 3;
		LIM.rlim_max = STD_MB << 4;
		setrlimit(RLIMIT_STACK, &LIM);
		// set the memory
		LIM.rlim_cur = STD_MB * mem_lmt / 2 * 3;
		LIM.rlim_max = STD_MB * mem_lmt * 2;
		setrlimit(RLIMIT_AS, &LIM);
		execl("/usr/bin/php", "/usr/bin/php","cron.php", (char *) NULL);
	}else{
		once=waitpid(pidApp, NULL, WNOHANG);     // wait 4 one child exit
		if(once==pidApp) pidApp=0;
	}
}
/* The child execs judge_client, which opens its own database connection; nothing
 * of ours must travel along, whatever the MySQL client library happens to expose. */
void close_inherited_fds() {
	DIR *fds = opendir("/proc/self/fd");
	if (fds != NULL) {
		int keep = dirfd(fds);
		struct dirent *ent;
		while ((ent = readdir(fds)) != NULL) {
			int fd = atoi(ent->d_name);
			if (fd > STDERR_FILENO && fd != keep)
				close(fd);
		}
		closedir(fds);
		return;
	}
	long limit = sysconf(_SC_OPEN_MAX);
	if (limit < STDERR_FILENO + 2 || limit > 65536)
		limit = 65536;
	for (int fd = STDERR_FILENO + 1; fd < (int)limit; fd++)
		close(fd);
}
void run_client(int runid, int clientid) {
	char buf[BUFFER_SIZE], runidstr[BUFFER_SIZE];
	struct rlimit LIM;
	printf("-------------use docker %d------",use_docker);	
	LIM.rlim_max = 800;
	LIM.rlim_cur = 800;
	setrlimit(RLIMIT_CPU, &LIM);

	LIM.rlim_max = 1024 * STD_MB;
	LIM.rlim_cur = 1024 * STD_MB;
	setrlimit(RLIMIT_FSIZE, &LIM);
#ifdef __mips__
	LIM.rlim_max = STD_MB << 12;
	LIM.rlim_cur = STD_MB << 12;
#endif
#ifdef __arm__
	LIM.rlim_max = STD_MB << 11;
	LIM.rlim_cur = STD_MB << 11;
#endif
#ifdef __aarch64__
	LIM.rlim_max = STD_MB << 15;
	LIM.rlim_cur = STD_MB << 15;
#endif
#ifdef __i386
	LIM.rlim_max = STD_MB << 11;
	LIM.rlim_cur = STD_MB << 11;
#endif
#ifdef __x86_64__
	LIM.rlim_max = STD_MB << 15;
	LIM.rlim_cur = STD_MB << 15;
#endif
	setrlimit(RLIMIT_AS, &LIM);

	LIM.rlim_cur = LIM.rlim_max = 800* max_running;
	setrlimit(RLIMIT_NPROC, &LIM);

	//buf[0]=clientid+'0'; buf[1]=0;
	sprintf(runidstr, "%d", runid);
	sprintf(buf, "%d", clientid);

	//write_log("sid=%s\tclient=%s\toj_home=%s\n",runidstr,buf,oj_home);
	//sprintf(err,"%s/run%d/error.out",oj_home,clientid);
	//freopen(err,"a+",stderr);
//	char * const envp[]={(char * const )"PYTHONIOENCODING=utf-8",
//			     (char * const )"LANG=zh_CN.UTF-8",
//			     (char * const )"LANGUAGE=zh_CN.UTF-8",
//			     (char * const )"LC_ALL=zh_CN.UTF-8",NULL};
	//if (!DEBUG)
	if(use_docker){
		char etc_v[BUFFER_SIZE*3];
		char core_v[BUFFER_SIZE*3];
		char data_v[BUFFER_SIZE*3];
		char log_v[BUFFER_SIZE*3];
		//char client_path[BUFFER_SIZE];
		char data_path[BUFFER_SIZE*2];
		char real_data_path[BUFFER_SIZE*2];
		const int MAX=32;
		char *argv[MAX];
		int i=0;
		for(i=0;i<MAX;i++)argv[i]=(char *)malloc(BUFFER_SIZE);
		i=0;
		printf("-------------%s-----------\n",docker_path);	
		sprintf(argv[i++],"%s",docker_path);
		sprintf(argv[i++],"container");
		sprintf(argv[i++],"run");
		sprintf(argv[i++],"--security-opt=no-new-privileges:true");
		sprintf(argv[i++],"--pids-limit");
		sprintf(argv[i++],"100");
		sprintf(argv[i++],"--rm");
		sprintf(argv[i++],"--cap-add");
		sprintf(argv[i++],"SYS_PTRACE");
		// judge_client calls unshare(CLONE_NEWNET) in the sandboxed child.
		// Without CAP_SYS_ADMIN inside the container that call fails with EPERM
		// and the submission runs in the host network namespace (GHSA-95r5-9f5x-r3vq).
		sprintf(argv[i++],"--cap-add");
		sprintf(argv[i++],"SYS_ADMIN");
		sprintf(argv[i++],"--net=host");
		sprintf(log_v,"%s/log:/home/judge/log",oj_home);
		sprintf(argv[i++],"-v");
		sprintf(argv[i++],"%s",log_v);
		sprintf(etc_v,"%s/etc:/home/judge/etc",oj_home);
		sprintf(argv[i++],"-v");
		sprintf(argv[i++],"%s",etc_v);
		sprintf(core_v,"%s/src/core:/home/judge/src/core",oj_home);
		sprintf(argv[i++],"-v");
		sprintf(argv[i++],"%s",core_v);
		sprintf(argv[i++],"-v");
	        
		for(int j=0;j<i;j++) write_log("%s ",argv[j]);
		sprintf(data_path,"%s/data2",oj_home);
		char *follow=follow_link(data_path,real_data_path,sizeof(real_data_path)-1);
		if(follow!=data_path) {
			sprintf(data_v,"%s:/home/judge/data",follow);
		}else{
			sprintf(data_v,"%s/data:/home/judge/data",oj_home);
		}
		sprintf(argv[i++],"%s",data_v);

		sprintf(argv[i++],"hustoj");
		
		if(internal_client)
				sprintf(argv[i++],"/usr/bin/judge_client");
		else
				sprintf(argv[i++],"/home/judge/src/core/judge_client/judge_client");
		sprintf(argv[i++],"%d",runid);
		sprintf(argv[i++],"%d",clientid);
		argv[i++]=NULL;
		if(DEBUG){
			int l=i;
			write_log("--------[%d]----------\n",l);
			for(i=0;i<l;i++) write_log("%s ",argv[i]);
		}
		close_inherited_fds();
		execv(argv[0],argv);
		perror("docker fail:");
	}else{
		close_inherited_fds();
		execl("/usr/bin/judge_client", "/usr/bin/judge_client", runidstr, buf,
				oj_home, (char *) NULL);
	}
	//else
	//	execl("/usr/bin/judge_client", "/usr/bin/judge_client", runidstr, buf,
	//			oj_home, "debug", (char *) NULL);
	if(use_docker){
	
		printf("DOCKER IS DOWN!\n");
	}
	//exit(0);
}
#ifdef _mysql_h
int executesql(const char * sql) {

	if (mysql_real_query(conn, sql, strlen(sql))) {
		if (DEBUG)
			write_log("%s", mysql_error(conn));
		sleep(2);
		mysql_close(conn);
		conn = NULL;
		return 1;
	} else
		return 0;
}
#endif

#ifdef _mysql_h
/* Judging children are forked from this process and exec() without closing the
 * descriptors they inherit, so the authenticated MySQL socket has to carry
 * FD_CLOEXEC or the submitted program can talk to the database on our fd.
 * MariaDB Connector/C does not declare mysql_get_fd(), and MySQL's version is
 * only an accessor for this member, so read the socket off the handle. */
void mark_db_fd_cloexec() {
	if (conn == NULL)
		return;
	int fd = (int)conn->net.fd;
	if (fd < 0)
		return;
	int flags = fcntl(fd, F_GETFD);
	if (flags != -1 && fcntl(fd, F_SETFD, flags | FD_CLOEXEC) == -1)
		write_log("fcntl FD_CLOEXEC on db fd %d failed: %s", fd, strerror(errno));
}
int init_mysql() {
	if (conn == NULL) {
		conn = mysql_init(NULL);		// init the database connection
		/* connect the database */
		const char timeout = 30;
		mysql_options(conn, MYSQL_OPT_CONNECT_TIMEOUT, &timeout);

		if (!mysql_real_connect(conn, host_name, user_name, password, db_name,
				port_number, 0, 0)) {
			if (DEBUG)
				write_log("%s", mysql_error(conn));
			sleep(2);
			return 1;
		} else {
			mark_db_fd_cloexec();
			return executesql("set names utf8mb4");
		}
	} else {
			return executesql("commit");
	}
}
#endif
FILE * read_cmd_output(const char * fmt, ...) {
	char cmd[BUFFER_SIZE*2];

	FILE * ret = NULL;
	va_list ap;

	va_start(ap, fmt);
	vsprintf(cmd, fmt, ap);
	va_end(ap);
	//if(DEBUG) printf("%s\n",cmd);
	ret = popen(cmd, "r");

	return ret;
}
int read_int_http(FILE * f) {
	char buf[BUFFER_SIZE];
	fgets(buf, BUFFER_SIZE - 1, f);
	return atoi(buf);
}
bool check_login() {
	const char * cmd =
			"wget --post-data=\"checklogin=1\" --load-cookies=cookie --save-cookies=cookie --keep-session-cookies -q -O - \"%s%s\"";
	int ret = 0;

	FILE * fjobs = read_cmd_output(cmd, http_baseurl, http_apipath);
	ret = read_int_http(fjobs);
	pclose(fjobs);

	return ret > 0;
}
void login() {
	if (!check_login()) {
		char cmd[BUFFER_SIZE*5];
		sprintf(cmd,
				"wget --post-data=\"user_id=%s&password=%s\" --load-cookies=cookie --save-cookies=cookie --keep-session-cookies -q -O - \"%s%s\"",
				http_username, http_password, http_baseurl, http_loginpath);
		system(cmd);
	}

}
int _get_jobs_http(int * jobs) {
	login();
	int ret = 0;
	int i = 0;
	char buf[BUFFER_SIZE];
	const char * cmd =
			"wget --post-data=\"getpending=1&oj_lang_set=%s&max_running=%d\" --load-cookies=cookie --save-cookies=cookie --keep-session-cookies -q -O - \"%s%s\"";
	FILE * fjobs = read_cmd_output(cmd, oj_lang_set, max_running, http_baseurl, http_apipath);
	while (fscanf(fjobs, "%s", buf) != EOF) {
		//puts(buf);
		int sid = atoi(buf);
		if (sid > 0)
			jobs[i++] = sid;
		//i++;
	}
	pclose(fjobs);
	ret = i;
	while (i <= max_running * prefetch)
		jobs[i++] = 0;
	return ret;
}
#ifdef _mysql_h
int _get_jobs_mysql(int * jobs) {
	if (mysql_real_query(conn, query, strlen(query))) {
		if (DEBUG)
			write_log("%s", mysql_error(conn));
		sleep(2);
		return 0;
	}
	res = mysql_store_result(conn);
	int i = 0;
	int ret = 0;
	while (res!=NULL && (row = mysql_fetch_row(res)) != NULL) {
		jobs[i++] = atoi(row[0]);
	}

	if(res!=NULL&&!executesql("commit")){
		mysql_free_result(res);                         // free the memory
		res=NULL;
	}                        
	else i=0;
	ret = i;
	while (i <= max_running * prefetch )
		jobs[i++] = 0;
	return ret;
}
#endif
int _get_jobs_redis(int * jobs){
        int ret=0;
        const char * cmd="redis-cli -h %s -p %d -a %s --raw rpop %s";
        while(ret<=max_running){
                FILE * fjobs = read_cmd_output(cmd,oj_redisserver,oj_redisport,oj_redisauth,oj_redisqname);
                if(fscanf(fjobs,"%d",&jobs[ret])==1){
                        ret++;
                        pclose(fjobs);
                }else{
                        pclose(fjobs);
                        break;
                }

        }
        int i=ret;
        while (i <= max_running * prefetch )
                jobs[i++] = 0;
        if(DEBUG) printf("redis return %d jobs",ret);
        return ret;
}

int get_jobs(int * jobs) {
	if (http_judge) {
		return _get_jobs_http(jobs);
	} else {		
		if(oj_redis){
                        return _get_jobs_redis(jobs);
                }else{
#ifdef _mysql_h
                        return _get_jobs_mysql(jobs);
#else
			return 0;
#endif
                }
	}
}

#ifdef _mysql_h
bool _check_out_mysql(int solution_id, int result) {
	char sql[BUFFER_SIZE];
	sprintf(sql,
			"UPDATE solution SET result=%d,time=0,memory=0,judgetime=NOW() WHERE solution_id=%d and result<2 LIMIT 1",
			result, solution_id);
	if (mysql_real_query(conn, sql, strlen(sql))) {
		syslog(LOG_ERR | LOG_DAEMON, "%s", mysql_error(conn));
		return false;
	} else {
		if (conn!=NULL&&mysql_affected_rows(conn) > 0ul)
			return true;
		else
			return false;
	}

}
#endif

bool _check_out_http(int solution_id, int result) {
	login();
	const char * cmd =
			"wget --post-data=\"checkout=1&sid=%d&result=%d\" --load-cookies=cookie --save-cookies=cookie --keep-session-cookies -q -O - \"%s%s\"";
	int ret = 0;
	FILE * fjobs = read_cmd_output(cmd, solution_id, result, http_baseurl, http_apipath);
	fscanf(fjobs, "%d", &ret);
	pclose(fjobs);

	return ret;
}
bool check_out(int solution_id, int result) {
        if(oj_redis||oj_tot>1) return true;
	if (http_judge) {
		return _check_out_http(solution_id, result);
	} else{
#ifdef _mysql_h
		return _check_out_mysql(solution_id, result);
#else
		return 0;
#endif
	}

}
	static int workcnt = 0;
int work() {
//      char buf[1024];
	static int error=0;   // 出错计数器
	int retcnt = 0;
	int i = 0;
	static pid_t ID[100];
	int runid = 0;
	int jobs[max_running * prefetch + 1];
	pid_t tmp_pid = 0;

	//for(i=0;i<max_running;i++){
	//      ID[i]=0;
	//}
	for(i=0;i<max_running *prefetch +1 ;i++)
		jobs[i]=0;

	//sleep_time=sleep_tmp;
	/* get the database info */
	if (!get_jobs(jobs)){
		return 0;
	}
	/* exec the submit */
	for (int j = 0; jobs[j] > 0; j++) {
		runid = jobs[j];
		if (runid % oj_tot != oj_mod)
			continue;
		if (workcnt >= max_running) {           // if no more client can running
			tmp_pid = waitpid(-1, NULL, WNOHANG);     // wait 4 one child exit
		        if(tmp_pid==pidApp){
			       	pidApp=0;
				continue;
			}
			if (DEBUG) printf("try get one tmp_pid=%d\n",tmp_pid);
			for (i = 0; i < max_running; i++){     // get the client id
				if (ID[i] == tmp_pid){
					workcnt--;
					retcnt++;
					ID[i] = 0;
					break; // got the client id
				}
			}
			 if(use_docker && (i==max_running || ID[i]!=0)) error++; else error=0;  // check if docker service is hanged up

		} else {                                             // have free client

			for (i = 0; i < max_running; i++)     // find the client id
				if (ID[i] == 0){
					break;    // got the client id
				}
		}
		if(i<max_running){
			if (workcnt < max_running && check_out(runid, OJ_CI)) {
				workcnt++;
				ID[i] = fork();                                   // start to fork
				if (ID[i] == 0) {

					if (DEBUG){
						write_log("Judging solution %d", runid);
						write_log("<<=sid=%d===clientid=%d==>>\n", runid, i);
					}
					write_log("-------------use docker %d------",use_docker);	
					run_client(runid, i);    // if the process is the son, run it
					workcnt--;
					exit(0);
				}

			} else {
			//	ID[i] = 0;
				if(DEBUG){
					if(workcnt<max_running)
						printf("check out failure ! runid:%d pid:%d \n",i,ID[i]);
					else
						printf("workcnt:%d max_running:%d ! \n",workcnt,max_running);
						
				}
				usleep(5000);
			}
		}
		if(DEBUG)
			  printf("workcnt:%d max_running:%d ! \n",workcnt,max_running);
                if(use_docker && (error>= max_running*prefetch )){ // reboot docker

                        if(DEBUG) printf("---------------------------------------------restarting--------------------------------------\n");
                        //system("/usr/sbin/service docker restart");
#ifdef _mysql_h
			executesql("update solution set result=1 where result >1 and result <4 ");
#endif
			sleep(1);
                        error=0;
                }

	}
	while ((tmp_pid = waitpid(-1, NULL, (oj_dedicated||pidApp>0) ? WNOHANG:0 )) > 0 ) {       // if run dedicated judge using WNOHANG
		if(tmp_pid==pidApp){
			pidApp=0;
			continue;
		}
		for (i = 0; i < max_running; i++){     // get the client id
			if (ID[i] == tmp_pid){
				workcnt--;
				retcnt++;
				ID[i] = 0;
				break; // got the client id
			}
		}
		printf("tmp_pid = %d\n", tmp_pid);
	}

	if (!http_judge) {
#ifdef _mysql_h
		if(res!=NULL) {
			mysql_free_result(res);                         // free the memory
			res=NULL;
		}
		executesql("commit");
#endif
	}
	if (DEBUG && retcnt)
		write_log("<<%ddone!>>", retcnt);
	//free(ID);
	//free(jobs);
	return retcnt;
}

int daemon_init(void)

{
	pid_t pid;

	if ((pid = fork()) < 0)
		return (-1);

	else if (pid != 0)
		exit(0); /* parent exit */

	/* child continues */

	setsid(); /* become session leader */

	chdir(oj_home); /* change working directory */

	umask(0); /* clear file mode creation mask */

	close(0); /* close stdin */
	close(1); /* close stdout */
	
	close(2); /* close stderr */
	
	int fd = open( "/dev/null", O_RDWR );
	dup2( fd, 0 );
	dup2( fd, 1 );
	dup2( fd, 2 );
	if ( fd > 2 ){
		close( fd );
	}

	return (0);
}
void turbo_mode2(){
#ifdef _mysql_h
	if(turbo_mode==2){
			char sql[BUFFER_SIZE];
			sprintf(sql," CALL `sync_result`();");
			if (mysql_real_query(conn, sql, strlen(sql)));
	}
#endif

}
int main(int argc, char** argv) {
	int oj_udp_ret=0;
	char php_cron[BUFFER_SIZE*3];
	if (argc == 2 && strcmp(argv[1], "-v") == 0) {
		printf("HUSTOJ judged ver %s\n", OJ_VERSION);
		return 0;
	}
	DEBUG = (argc > 2);
	ONCE = (argc > 3);
	if (argc > 1)
		strcpy(oj_home, argv[1]);
	else
		strcpy(oj_home, "/home/judge");
	chdir(oj_home);    // change the dir
	if(chown(oj_home,judge_uid,www_uid)) printf("Warning check your home ownership :%s\n ",oj_home);
	sprintf(judged_lock_file,"%s/etc/judge.pid",oj_home);
	if (!DEBUG)
		daemon_init();
	if ( already_running(judged_lock_file)) {
		syslog(LOG_ERR | LOG_DAEMON,
				"This daemon program is already running!\n");
		printf("%s already has one judged on it!\n",oj_home);
		return 1;
	}
	if(!DEBUG){
		// Block both IPv4 and IPv6 egress from the judge uid, so a sandboxed
		// submission cannot reach loopback-only services (e.g. Redis sessions).
		// -C first keeps repeated judged restarts from piling up duplicate rules.
		system("/sbin/iptables -C OUTPUT -m owner --uid-owner judge -j DROP 2>/dev/null || /sbin/iptables -A OUTPUT -m owner --uid-owner judge -j DROP");
		system("/sbin/ip6tables -C OUTPUT -m owner --uid-owner judge -j DROP 2>/dev/null || /sbin/ip6tables -A OUTPUT -m owner --uid-owner judge -j DROP");
	}
//	struct timespec final_sleep;
//	final_sleep.tv_sec=0;
//	final_sleep.tv_nsec=500000000;
	init_judge_conf();	// set the database info
	sprintf(php_cron,"%s/%s/cron.php",oj_home,php_path);
	if(oj_udp){
		oj_udp_fd = socket(AF_INET, SOCK_DGRAM, 0);
		if(oj_udp_fd<0) 
			printf("udp fd open failed! \n");		
		struct sockaddr_in ser_addr;
		memset(&ser_addr, 0, sizeof(ser_addr));
		ser_addr.sin_family = AF_INET;
		ser_addr.sin_addr.s_addr = inet_addr(oj_udpserver);
		ser_addr.sin_port = htons(oj_udpport);
		struct timeval timeOut;
		timeOut.tv_sec = sleep_time;                 //..5s..
		timeOut.tv_usec = 0;
		if (setsockopt(oj_udp_fd, SOL_SOCKET, SO_RCVTIMEO, &timeOut, sizeof(timeOut)) < 0)
		{
			printf("time out setting failed\n");
		}
		oj_udp_ret=bind(oj_udp_fd, (struct sockaddr*)&ser_addr, sizeof(ser_addr));
		if(oj_udp_ret<0) 
			printf("udp fd open failed! \n");
	}
	signal(SIGQUIT, call_for_exit);
	signal(SIGINT, call_for_exit);
	signal(SIGTERM, call_for_exit);
	int j = 1;
	int n = 0;
	while (!STOP) {			// start to run until call for exit
		n=0;
		while (j && (http_judge
#ifdef _mysql_h
			 || !init_mysql()
#endif
		)) {

			j = work();
			n+=j;
			if(turbo_mode==2&&(n>max_running*10||j<max_running)){
				turbo_mode2();
				n=0;
			}
	

			if(ONCE && j==0) break;
		}
		turbo_mode2();
		
		if (ONCE && access(php_cron, R_OK ) != -1){
			if(DEBUG) printf("Run PHP Cron job: %s\n", php_cron);
			run_php_cron(php_path);
		}
		if(ONCE && j==0) break;
                if(n==0){
			printf("workcnt:%d\n",workcnt);
			if(oj_udp&&oj_udp_ret==0){
				if(STOP) return 1;
				if(wait_udp_msg(oj_udp_fd)){
					if (access(php_cron, R_OK ) != -1){
						if(DEBUG) printf("Run PHP Cron job: %s\n", php_cron);
						if(pidApp>0) waitpid(pidApp, NULL, WNOHANG);     // wait last defunct
						run_php_cron(php_path);
					}
				}
                if(DEBUG) printf("udp job ... \n");
			}else{
                        	sleep(sleep_time);
                        	if(DEBUG) printf("sleeping ... %ds \n",sleep_time);
			}
                }
		j = 1;
	}
#ifdef _mysql_h
	mysql_close(conn);
#endif
	return 0;
}
