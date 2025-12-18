@echo off
:: 强制UTF8编码
chcp 65001 >nul 2>&1
setlocal enabledelayedexpansion

:: 唯一日志文件（避免多进程争抢）
set "LOG_FILE=%USERPROFILE%\proxy-log-%random%.txt"
echo [%date% %time%] 代理脚本启动，参数：%* >> !LOG_FILE! 2>&1

:: 检查管理员权限（无WMIC无效查询）
fltmc >nul 2>&1 || (
  echo [%date% %time%] 正在提升管理员权限... >> !LOG_FILE! 2>&1
  :: 以管理员身份重新执行，等待完成
  powershell -ExecutionPolicy Bypass -Command "Start-Process cmd.exe -ArgumentList '/c ""%~f0"" %*' -Verb RunAs -WindowStyle Hidden -Wait" >nul 2>&1
  exit /b
)

:: 解析入参
set "action=%1"
set "host=%2"
set "port=%3"
echo [%date% %time%] 执行操作：!action!，代理地址：!host!:!port! >> !LOG_FILE! 2>&1

:: ========== 核心：修改系统代理注册表 ==========
if "!action!"=="enableProxy" (
  :: 1. 关闭自动检测代理
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v AutoDetect /t REG_DWORD /d 0 /f >> !LOG_FILE! 2>&1
  :: 2. 启用手动代理
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyEnable /t REG_DWORD /d 1 /f >> !LOG_FILE! 2>&1
  :: 3. 设置代理地址和端口
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyServer /t REG_SZ /d "!host!:!port!" /f >> !LOG_FILE! 2>&1
  :: 4. 设置本地地址绕过代理
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyOverride /t REG_SZ /d "<local>" /f >> !LOG_FILE! 2>&1
  
  :: 调用独立PS1刷新代理（避免嵌套语法错误）
  if exist "%~dp0refresh-proxy.ps1" (
    powershell -ExecutionPolicy Bypass -File "%~dp0refresh-proxy.ps1" >> !LOG_FILE! 2>&1
  ) else (
    :: 备用刷新逻辑（无PS1文件时）
    powershell -ExecutionPolicy Bypass -Command "$signature='[DllImport("wininet.dll")]public static extern bool InternetSetOption(IntPtr h,int d,IntPtr b,int l);';Add-Type -MemberDefinition $signature -Name a -Namespace b;[b.a]::InternetSetOption(0,39,0,0);[b.a]::InternetSetOption(0,37,0,0)" >> !LOG_FILE! 2>&1
  )

  echo {"success":true,"msg":"代理已开启：!host!:!port!"}
  echo [%date% %time%] 代理开启成功，注册表已刷新 >> !LOG_FILE! 2>&1

) else if "!action!"=="disableProxy" (
  :: 关闭手动代理
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyEnable /t REG_DWORD /d 0 /f >> !LOG_FILE! 2>&1
  
  :: 刷新代理设置
  if exist "%~dp0refresh-proxy.ps1" (
    powershell -ExecutionPolicy Bypass -File "%~dp0refresh-proxy.ps1" >> !LOG_FILE! 2>&1
  ) else (
    powershell -ExecutionPolicy Bypass -Command "$signature='[DllImport("wininet.dll")]public static extern bool InternetSetOption(IntPtr h,int d,IntPtr b,int l);';Add-Type -MemberDefinition $signature -Name a -Namespace b;[b.a]::InternetSetOption(0,39,0,0);[b.a]::InternetSetOption(0,37,0,0)" >> !LOG_FILE! 2>&1
  )

  echo {"success":true,"msg":"代理已关闭"}
  echo [%date% %time%] 代理关闭成功，注册表已刷新 >> !LOG_FILE! 2>&1

) else (
  echo {"success":false,"msg":"未知指令：!action!"}
  echo [%date% %time%] 错误：接收到未知指令 "!action!" >> !LOG_FILE! 2>&1
)

:: 保留日志（如需清理可取消注释）
:: del /f /q !LOG_FILE! >nul 2>&1
exit /b 0