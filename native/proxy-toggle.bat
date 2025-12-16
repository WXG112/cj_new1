@echo off
setlocal enabledelayedexpansion

:: ==============================================
:: 1. 静默提升管理员权限（无弹窗）
:: ==============================================
fltmc >nul 2>&1 || (
  powershell -Command "Start-Process cmd.exe -ArgumentList '/c ""%~f0"" %*' -Verb RunAs -WindowStyle Hidden" >nul 2>&1
  exit /b
)

:: ==============================================
:: 2. 读取Chrome插件发来的JSON消息（Native Messaging 标准输入）
:: ==============================================
set "input="
for /f "delims=" %%a in ('more') do set "input=!input!%%a"

:: ==============================================
:: 3. 解析JSON参数（提取action/host/port）
:: ==============================================
:: 移除JSON首尾空格/引号
set "input=!input:"=!"
set "input=!input: =!"
:: 提取action
for /f "tokens=2 delims=:" %%a in ("!input:*action=!") do set "action=%%a"
set "action=!action:~0,-14!"  // 截取到host前（适配JSON格式）
:: 提取host
for /f "tokens=2 delims=:" %%a in ("!input:*host=!") do set "host=%%a"
set "host=!host:~0,-7!"   // 截取到port前
:: 提取port
for /f "tokens=2 delims=:" %%a in ("!input:*port=!") do set "port=%%a"
set "port=!port:~0,-1!"   // 移除末尾大括号

:: ==============================================
:: 4. 修改Windows系统代理注册表
:: ==============================================
if "!action!"=="enableProxy" (
  :: 开启代理
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyEnable /t REG_DWORD /d 1 /f >nul 2>&1
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyServer /t REG_SZ /d "!host!:!port!" /f >nul 2>&1
  :: 返回成功结果给插件（Native Messaging 标准输出）
  echo {"success":true,"msg":"代理已开启：!host!:!port!"}
) else if "!action!"=="disableProxy" (
  :: 关闭代理
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyEnable /t REG_DWORD /d 0 /f >nul 2>&1
  :: 返回成功结果给插件
  echo {"success":true,"msg":"代理已关闭"}
) else (
  :: 返回错误结果
  echo {"success":false,"msg":"未知指令：!action!"}
)

:: ==============================================
:: 5. 刷新代理设置 & 退出
:: ==============================================
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyOverride /t REG_SZ /d "<local>" /f >nul 2>&1
exit /b 0