@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion
title HUSTOJ Windows WSL2 安装程序

rem ===========================================================================
rem  HUSTOJ Windows installer via WSL2 (Ubuntu 24.04)
rem  Tested flow: Windows 10 2004 (19041)+ / Windows 11, WSL2 with systemd.
rem  Optional environment variables:
rem    HUSTOJ_DISTRO=HUSTOJ          WSL distro name (no spaces)
rem    HUSTOJ_WSL_DIR=D:\WSL\HUSTOJ  target directory for the distro VHDX
rem    HUSTOJ_ROOTFS_URL=...         custom Ubuntu rootfs.tar.gz URL
rem    HUSTOJ_WSL_INSTALL_URL=...    custom install-wsl.sh URL (standalone use)
rem    HUSTOJ_KEEP_ROOTFS=1          keep downloaded rootfs.tar.gz
rem    HUSTOJ_NO_PAUSE=1             do not pause at the end
rem ===========================================================================

rem ---- Check Windows version before asking for elevation --------------------
set "WIN_BUILD=0"
for /f "tokens=6 delims=[]. " %%i in ('ver') do set "WIN_BUILD=%%i"
if not defined WIN_BUILD set "WIN_BUILD=0"
if %WIN_BUILD% LSS 19041 goto :too_old
goto :check_admin

:too_old
echo.
echo [错误] 当前 Windows 版本过旧（Build %WIN_BUILD%）。
echo.
echo WSL2 完整功能（含 systemd 与 Docker 引擎）需要：
echo    - Windows 10 2004 及以上（Build 19041+），推荐 Windows 10 22H2 或 Windows 11
echo    - 64 位 Windows，CPU 虚拟化已在 BIOS/UEFI 中开启
echo.
echo 请先升级 Windows 后，再以管理员身份重新运行本脚本。
echo.
if not defined HUSTOJ_NO_PAUSE pause
exit /b 1

:check_admin
net session >nul 2>&1
if not errorlevel 1 goto :elevated
echo [信息] 需要管理员权限，正在请求 UAC 提权...
echo        请使用当前登录的管理员账号完成提权，否则 WSL 发行版会注册到其它用户下。
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
if errorlevel 1 (
    echo [错误] 无法自动提权，请右键此脚本并选择“以管理员身份运行”。
    if not defined HUSTOJ_NO_PAUSE pause
    exit /b 1
)
exit /b 0

:elevated
set "SCRIPT_DIR=%~dp0"
if not defined ProgramData set "ProgramData=C:\ProgramData"
set "BASE_DIR=%ProgramData%\HUSTOJ"
if not exist "%BASE_DIR%" mkdir "%BASE_DIR%"

if not defined HUSTOJ_DISTRO set "HUSTOJ_DISTRO=HUSTOJ"
set "DISTRO=%HUSTOJ_DISTRO%"
if defined HUSTOJ_WSL_DIR (
    set "WSL_DIR=%HUSTOJ_WSL_DIR%"
) else (
    set "WSL_DIR=%BASE_DIR%\WSL\%DISTRO%"
)

if /i "%PROCESSOR_ARCHITECTURE%"=="AMD64" set "ARCH=amd64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "ARCH=arm64"
if not defined ARCH (
    echo [错误] 不支持的 CPU 架构: %PROCESSOR_ARCHITECTURE%（仅支持 AMD64 / ARM64）。
    goto :fail
)

set "ROOTFS_FILE=%BASE_DIR%\ubuntu-noble-wsl-%ARCH%-wsl.rootfs.tar.gz"
if not defined HUSTOJ_ROOTFS_URL set "HUSTOJ_ROOTFS_URL=https://cloud-images.ubuntu.com/wsl/releases/noble/current/ubuntu-noble-wsl-%ARCH%-wsl.rootfs.tar.gz"

echo ===========================================================================
echo  HUSTOJ Windows WSL2 安装程序
echo  Windows Build : %WIN_BUILD%
echo  发行版名称     : %DISTRO%
echo  安装目录       : %WSL_DIR%
echo ===========================================================================
echo.

rem ---- Check CPU virtualization support -------------------------------------
set "VIRT_OK=0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $cs=Get-CimInstance Win32_ComputerSystem; if ($cs.HypervisorPresent) { exit 0 }; $p=Get-CimInstance Win32_Processor | Select-Object -First 1; if ($p.VirtualizationFirmwareEnabled -ne $false -or $p.VMMonitorModeExtensions -eq $true) { exit 0 }; exit 1 } catch { exit 0 }" >nul 2>&1
if not errorlevel 1 set "VIRT_OK=1"
if "%VIRT_OK%"=="0" (
    echo [错误] BIOS/UEFI 中 CPU 虚拟化（Intel VT-x / AMD-V）未开启，WSL2 无法运行。
    echo         请进入 BIOS/UEFI 开启虚拟化（SVM / VT-x）后重试。
    goto :fail
)

rem ---- Enable WSL2 Windows features -----------------------------------------
echo [1/6] 启用 WSL2 所需的 Windows 功能...
set "NEED_REBOOT=0"
call :enable_feature Microsoft-Windows-Subsystem-Linux
if errorlevel 1 goto :fail
call :enable_feature VirtualMachinePlatform
if errorlevel 1 goto :fail
if "%NEED_REBOOT%"=="1" goto :reboot_prompt

where wsl.exe >nul 2>&1
if errorlevel 1 (
    echo [错误] 未找到 wsl.exe，请重启 Windows 后重新运行本脚本。
    goto :fail
)

echo [2/6] 更新 WSL 组件...
wsl.exe --update --web-download >nul 2>&1
if errorlevel 1 wsl.exe --update >nul 2>&1
wsl.exe --set-default-version 2 >nul 2>&1
if errorlevel 1 echo [警告] 设置 WSL 默认版本为 2 失败，稍后将显式指定 --version 2。

rem ---- Check / import Ubuntu 24.04 distro ------------------------------------
set "DISTRO_EXISTS=0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss'; $n='%DISTRO%'; $ok=$false; if (Test-Path $p) { Get-ChildItem $p | ForEach-Object { if ((Get-ItemProperty $_.PSPath).DistributionName -eq $n) { $ok=$true } } }; if ($ok) { exit 0 } else { exit 1 }" >nul 2>&1
if not errorlevel 1 set "DISTRO_EXISTS=1"

if "%DISTRO_EXISTS%"=="1" (
    echo [3/6] 复用已存在的 WSL 发行版 %DISTRO%
    goto :configure_wsl
)

echo [3/6] 准备 Ubuntu 24.04 WSL 基础镜像...
set "ROOTFS_SIZE=0"
if exist "%ROOTFS_FILE%" for %%F in ("%ROOTFS_FILE%") do set "ROOTFS_SIZE=%%~zF"
if %ROOTFS_SIZE% GEQ 100000000 goto :have_rootfs
echo 正在下载 %HUSTOJ_ROOTFS_URL%
echo 文件较大（约 340MB），请耐心等待...
call :download_file "%HUSTOJ_ROOTFS_URL%" "%ROOTFS_FILE%"
if errorlevel 1 (
    echo [错误] 下载 Ubuntu WSL 镜像失败，请检查网络，或通过 HUSTOJ_ROOTFS_URL 指定镜像地址。
    goto :fail
)
set "ROOTFS_SIZE=0"
if exist "%ROOTFS_FILE%" for %%F in ("%ROOTFS_FILE%") do set "ROOTFS_SIZE=%%~zF"
if %ROOTFS_SIZE% LSS 100000000 (
    echo [错误] 下载的镜像文件大小异常: %ROOTFS_FILE%
    goto :fail
)

:have_rootfs
if not exist "%WSL_DIR%" mkdir "%WSL_DIR%"
echo 正在导入 WSL2 发行版 %DISTRO%（解压镜像，可能需要 1-3 分钟）...
wsl.exe --import "%DISTRO%" "%WSL_DIR%" "%ROOTFS_FILE%" --version 2
if errorlevel 1 (
    echo [错误] WSL 导入失败。
    echo         请确认 BIOS/UEFI 已开启 CPU 虚拟化，且 Windows 功能已重启生效。
    echo         可先执行 wsl --status 检查 WSL 状态。
    goto :fail
)

:configure_wsl
echo [4/6] 配置 WSL2 systemd 与用户设置...
wsl.exe -d %DISTRO% -u root -- sh -c "printf '[boot]\nsystemd=true\n\n[user]\ndefault=root\n\n[interop]\nenabled=true\nappendWindowsPath=false\n\n[network]\ngenerateHosts=true\ngenerateResolvConf=true\n' > /etc/wsl.conf"
if errorlevel 1 (
    echo [错误] 无法写入 /etc/wsl.conf。
    goto :fail
)
wsl.exe --terminate %DISTRO% >nul 2>&1
rem 首次重启后等待 systemd 就绪
for /l %%N in (1,1,10) do (
    wsl.exe -d %DISTRO% -u root -- test -d /run/systemd/system >nul 2>&1
    if not errorlevel 1 goto :systemd_ok
    wsl.exe --terminate %DISTRO% >nul 2>&1
    timeout /t 1 /nobreak >nul
)
echo [错误] WSL 内 systemd 未启动。
echo         请确保已安装最新版 WSL（wsl --update --web-download）；
echo         若仍失败，请将 Windows 10 升级到 22H2 或使用 Windows 11 后重试。
goto :fail

:systemd_ok
echo systemd 已就绪。

rem ---- Locate install-wsl.sh and optional local source tree -------------------
echo [5/6] 准备 HUSTOJ 安装脚本与源码...
set "LOCAL_INSTALLER=%SCRIPT_DIR%install-wsl.sh"
if exist "%LOCAL_INSTALLER%" goto :have_installer
set "LOCAL_INSTALLER=%BASE_DIR%\install-wsl.sh"
if not defined HUSTOJ_WSL_INSTALL_URL set "HUSTOJ_WSL_INSTALL_URL=https://raw.githubusercontent.com/zhblue/hustoj/master/trunk/install/install-wsl.sh"
echo 未找到本地 install-wsl.sh，正在下载...
call :download_file "%HUSTOJ_WSL_INSTALL_URL%" "%LOCAL_INSTALLER%"
if errorlevel 1 (
    echo [错误] 下载 install-wsl.sh 失败，请检查网络后重试。
    goto :fail
)

:have_installer
set "INSTALLER_WSL="
call :to_wsl_path "%LOCAL_INSTALLER%" INSTALLER_WSL
if errorlevel 1 (
    echo [错误] 无法转换安装脚本路径。
    goto :fail
)

set "LOCAL_TRUNK="
for %%I in ("%SCRIPT_DIR%..") do set "CANDIDATE_TRUNK=%%~fI"
if exist "%CANDIDATE_TRUNK%\web\include\db_info.inc.php" if exist "%CANDIDATE_TRUNK%\core\make.sh" set "LOCAL_TRUNK=%CANDIDATE_TRUNK%"
set "SRC_WSL="
if defined LOCAL_TRUNK (
    call :to_wsl_path "%LOCAL_TRUNK%" SRC_WSL
    if errorlevel 1 (
        echo [警告] 无法转换本地源码路径，将使用在线 hustoj.tar.gz。
        set "SRC_WSL="
    )
)

echo 开始执行 WSL 内安装（首次安装需下载软件包，可能耗时 10-30 分钟）...
wsl.exe -d %DISTRO% -u root -- bash -c "tr -d '\r' < '%INSTALLER_WSL%' > /tmp/hustoj-install-wsl.sh && bash /tmp/hustoj-install-wsl.sh '%SRC_WSL%' '%DISTRO%'"
if errorlevel 1 (
    echo.
    echo [错误] WSL 内安装失败。可执行以下命令查看日志：
    echo        wsl -d %DISTRO% -u root -- tail -n 100 /var/log/hustoj-install.log
    goto :fail
)

rem ---- Post install checks and info ------------------------------------------
echo [6/6] 验证安装并生成安装信息...
wsl.exe -d %DISTRO% -u root -- cat /home/judge/install-info.txt > "%BASE_DIR%\install-info.txt" 2>nul
if errorlevel 1 echo [警告] 无法读取 /home/judge/install-info.txt

set "WEB_OK=0"
call :check_web_curl
if "%WEB_OK%"=="1" goto :web_ok
call :check_web_ps
if "%WEB_OK%"=="1" goto :web_ok
echo [警告] Windows 侧访问 http://localhost/ 检查失败，请稍后手动打开浏览器确认。
goto :web_done
:web_ok
echo [成功] Web 服务可访问: http://localhost/
:web_done

rem 注册登录自启动任务：WSL 发行版需要被唤醒后 systemd 才会启动 nginx/judged
schtasks /Create /F /SC ONLOGON /TN "HUSTOJ WSL AutoStart" /TR "wsl.exe -d %DISTRO% -u root -- /bin/true" >nul 2>&1
if errorlevel 1 (
    echo [警告] 未能注册登录自启动任务，可在任务计划中手动添加:
    echo        wsl -d %DISTRO% -u root -- /bin/true
) else (
    echo [成功] 已注册登录自启动任务: HUSTOJ WSL AutoStart
)

if not defined HUSTOJ_KEEP_ROOTFS if exist "%ROOTFS_FILE%" del /f /q "%ROOTFS_FILE%" >nul 2>&1

echo.
echo ===========================================================================
echo  HUSTOJ 安装完成！
echo ===========================================================================
echo.
echo  浏览器访问 : http://localhost/
echo  管理员账号 : 注册用户名为 admin 的账号，自动获得管理员权限
echo  WSL 发行版 : %DISTRO%
echo  进入 WSL   : wsl -d %DISTRO%
echo  安装信息   : %BASE_DIR%\install-info.txt
echo.
if exist "%BASE_DIR%\install-info.txt" type "%BASE_DIR%\install-info.txt"
echo.
echo  提示：服务运行在 WSL2 内部，Windows 重启后请打开一次 WSL 或等待登录自启动任务唤醒。
echo  如需局域网访问，请在 Windows 管理员命令行配置 netsh portproxy 并放行防火墙 80 端口。
echo ===========================================================================
echo.
if not defined HUSTOJ_NO_PAUSE pause
exit /b 0

rem ===========================================================================
rem  Subroutines
rem ===========================================================================
:reboot_prompt
echo.
echo [信息] 已启用 WSL2 所需 Windows 功能，必须重启后才能继续安装。
choice /C YN /N /M "是否现在重启计算机？[Y=立即重启 / N=稍后手动重启]: "
if errorlevel 2 goto :reboot_later
echo [信息] 10 秒后重启，重启完成后请重新运行本脚本。
shutdown /r /t 10 /c "HUSTOJ 安装程序：重启后请重新运行 install_windows.bat"
exit /b 0
:reboot_later
echo 请重启 Windows 后重新运行本脚本以继续安装。
if not defined HUSTOJ_NO_PAUSE pause
exit /b 3010

:enable_feature
dism.exe /online /enable-feature /featurename:%~1 /all /norestart >nul 2>&1
set "FEATURE_RC=%ERRORLEVEL%"
if "%FEATURE_RC%"=="0" exit /b 0
if "%FEATURE_RC%"=="3010" set "NEED_REBOOT=1"
if "%FEATURE_RC%"=="3010" exit /b 0
echo [错误] 启用 Windows 功能 %~1 失败（DISM 返回码 %FEATURE_RC%）。
exit /b 1

:download_file
rem %1 = URL, %2 = output file
if exist "%~2" del /f /q "%~2" >nul 2>&1
where curl.exe >nul 2>&1
if errorlevel 1 goto :download_file_ps
curl.exe -fL --retry 3 --retry-delay 3 --ssl-no-revoke -o "%~2" "%~1"
if not errorlevel 1 exit /b 0
echo [警告] curl 下载失败，尝试使用 PowerShell 下载...
:download_file_ps
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; try { [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri '%~1' -OutFile '%~2' } catch { Write-Host $_.Exception.Message; exit 1 }"
exit /b %ERRORLEVEL%

:to_wsl_path
rem %1 = Windows path, %2 = output variable name
set "%~2="
for /f "usebackq delims=" %%i in (`wsl.exe -d %DISTRO% -u root -- wslpath -a -u "%~1"`) do set "%~2=%%i"
if not defined %~2 exit /b 1
exit /b 0

:check_web_curl
where curl.exe >nul 2>&1
if errorlevel 1 exit /b 0
curl.exe -fsS --noproxy "*" -m 15 -o nul http://127.0.0.1/ >nul 2>&1
if not errorlevel 1 set "WEB_OK=1"
exit /b 0

:check_web_ps
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1/' -TimeoutSec 15; if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if not errorlevel 1 set "WEB_OK=1"
exit /b 0

:fail
echo.
echo [失败] 安装未能完成，请根据上方错误信息处理后重新运行本脚本。
echo        查看 WSL 安装日志:
echo          wsl -d %DISTRO% -u root -- tail -n 100 /var/log/hustoj-install.log
if not defined HUSTOJ_NO_PAUSE pause
exit /b 1
