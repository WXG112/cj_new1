@echo off
setlocal enabledelayedexpansion

:: 日志文件路径（确保当前用户有写入权限，建议使用用户目录目录）
set "LOG_FILE=%USERPROFILE%\proxy-log1.txt"

:: 记录脚本启动时间和是否以管理员权限运行
echo [%date% %time%] 脚本启动，开始执行 >> !LOG_FILE!
fltmc >nul 2>&1 && (echo [%date% %time%] 已获取管理员权限 >> !LOG_FILE!) || (echo [%date% %time%] 未获取管理员权限 >> !LOG_FILE!)

:: ==============================================
:: 1. 静默提升管理员权限（无弹窗）
:: ==============================================
fltmc >nul 2>&1 || (
  echo [%date% %time%] 尝试提升管理员权限 >> !LOG_FILE!
  powershell -Command "Start-Process cmd.exe -ArgumentList '/c ""%~f0"" %*' -Verb RunAs -WindowStyle Hidden" >nul 2>&1
  echo [%date% %time%] 权限提升命令已执行，退出当前进程 >> !LOG_FILE!
  exit /b
)

:: ==============================================
:: 2. 从命令行参数获取代理配置（替换原JSON解析部分）
:: ==============================================
set "action=%1"   :: 第1个参数：enableProxy/disableProxy（来自插件）
set "host=%2"     :: 第2个参数：代理地址
set "port=%3"     :: 第3个参数：代理端口

:: 日志输出验证参数
echo [%date% %time%] 接收到的参数：action=!action!, host=!host!, port=!port! >> !LOG_FILE!

:: ==============================================
:: 3. 修改Windows系统代理注册表
:: ==============================================
if "!action!"=="enableProxy" (
  :: 开启代理
  echo [%date% %time%] 执行开启代理操作，host=!host!, port=!port! >> !LOG_FILE!
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyEnable /t REG_DWORD /d 1 /f >> !LOG_FILE! 2>&1
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyServer /t REG_SZ /d "!host!:!port!" /f >> !LOG_FILE! 2>&1
  :: 返回成功结果给插件（Native Messaging 标准输出）
  echo {"success":true,"msg":"代理已开启：!host!:!port!"}
  echo [%date% %time%] 开启代理操作完成 >> !LOG_FILE!
) else if "!action!"=="disableProxy" (
  :: 关闭代理
  echo [%date% %time%] 执行关闭代理操作 >> !LOG_FILE!
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyEnable /t REG_DWORD /d 0 /f >> !LOG_FILE! 2>&1
  :: 返回成功结果给插件
  echo {"success":true,"msg":"代理已关闭"}
  echo [%date% %time%] 关闭代理操作完成 >> !LOG_FILE!
) else (
  :: 返回错误结果
  echo {"success":false,"msg":"未知指令：!action!"}
  echo [%date% %time%] 错误：未知指令 "!action!" >> !LOG_FILE!
)

:: ==============================================
:: 4. 刷新代理设置 & 退出
:: ==============================================
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyOverride /t REG_SZ /d "<local>" /f >> !LOG_FILE! 2>&1
echo [%date% %time%] 刷新代理设置完成，脚本退出 >> !LOG_FILE!
exit /b 0