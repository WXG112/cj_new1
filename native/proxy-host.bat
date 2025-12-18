@echo off
setlocal enabledelayedexpansion

:: 单进程锁
set "LOCK_FILE=%TEMP%\proxy-native-host.lock"
if exist "!LOCK_FILE!" (
  echo [%date% %time%] Native Host 已在运行，退出 >> "%USERPROFILE%\proxy-native-host.log" 2>&1
  exit /b 1
)
echo. > "!LOCK_FILE!"

set "LOG_FILE=%USERPROFILE%\proxy-native-host.log"
echo [%date% %time%] Native Host 启动 >> "%LOG_FILE%" 2>&1

:: ========== 关键：PowerShell 中等待批处理执行完成，并捕获输出 ==========
powershell -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; ^
try { ^
  $lengthBuffer = [Console]::In.ReadBytes(4); ^
  if ($lengthBuffer.Length -ne 4) { throw '未读取到完整的长度前缀' }; ^
  $length = [BitConverter]::ToUInt32($lengthBuffer, 0); ^
  $msgBuffer = [Console]::In.ReadBytes($length); ^
  $msgStr = [Text.Encoding]::UTF8.GetString($msgBuffer); ^
  Add-Content -Path '%LOG_FILE%' -Value ('[%date% %time%] 接收指令：' + $msgStr) -Encoding UTF8; ^
  $msg = ConvertFrom-Json $msgStr; ^
  $action = $msg.action; ^
  $host = if ($msg.host) { $msg.host } else { '127.0.0.1' }; ^
  $port = if ($msg.port) { $msg.port } else { '8080' }; ^
  $batPath = Join-Path -Path '%~dp0' -ChildPath 'proxy-toggle.bat'; ^
  if (-not (Test-Path $batPath)) { throw 'proxy-toggle.bat 不存在：' + $batPath }; ^
  :: 关键：-Wait 等待批处理执行，-NoNewWindow 保留上下文，-PassThru 获取执行结果
  if ($action -eq 'enableProxy') { ^
    $process = Start-Process -FilePath cmd.exe -ArgumentList '/c ""$batPath"" enableProxy $host $port' -Verb RunAs -WindowStyle Hidden -Wait -NoNewWindow -PassThru; ^
    if ($process.ExitCode -eq 0) { ^
      $response = @{ success = $true; msg = '代理已开启：' + $host + ':' + $port } | ConvertTo-Json -Compress; ^
    } else { ^
      $response = @{ success = false; msg = '批处理执行失败，退出码：' + $process.ExitCode } | ConvertTo-Json -Compress; ^
    } ^
  } elseif ($action -eq 'disableProxy') { ^
    $process = Start-Process -FilePath cmd.exe -ArgumentList '/c ""$batPath"" disableProxy' -Verb RunAs -WindowStyle Hidden -Wait -NoNewWindow -PassThru; ^
    if ($process.ExitCode -eq 0) { ^
      $response = @{ success = $true; msg = '代理已关闭' } | ConvertTo-Json -Compress; ^
    } else { ^
      $response = @{ success = false; msg = '批处理执行失败，退出码：' + $process.ExitCode } | ConvertTo-Json -Compress; ^
    } ^
  } else { ^
    $response = @{ success = $false; msg = '未知指令：' + $action } | ConvertTo-Json -Compress; ^
  } ^
  $responseBytes = [Text.Encoding]::UTF8.GetBytes($response); ^
  $lengthBytes = [BitConverter]::GetBytes([UInt32]$responseBytes.Length); ^
  [Console]::Out.Write($lengthBytes, 0, 4); ^
  [Console]::Out.Write($responseBytes, 0, $responseBytes.Length); ^
  [Console]::Out.Flush(); ^
  Add-Content -Path '%LOG_FILE%' -Value ('[%date% %time%] 发送响应：' + $response) -Encoding UTF8; ^
} catch { ^
  $errorMsg = $_.Exception.Message; ^
  Add-Content -Path '%LOG_FILE%' -Value ('[%date% %time%] 执行错误：' + $errorMsg) -Encoding UTF8; ^
  $response = @{ success = $false; msg = 'Native Host执行失败：' + $errorMsg } | ConvertTo-Json -Compress; ^
  $responseBytes = [Text.Encoding]::UTF8.GetBytes($response); ^
  $lengthBytes = [BitConverter]::GetBytes([UInt32]$responseBytes.Length); ^
  [Console]::Out.Write($lengthBytes, 0, 4); ^
  [Console]::Out.Write($responseBytes, 0, $responseBytes.Length); ^
  [Console]::Out.Flush(); ^
}"

:: 释放锁
del /f /q "!LOCK_FILE!" >nul 2>&1

echo [%date% %time%] Native Host 退出 >> "%LOG_FILE%" 2>&1
exit /b 0