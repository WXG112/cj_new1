const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// 批处理脚本路径（同目录下的 proxy-toggle.bat）
const batPath = path.join(__dirname, 'proxy-toggle.bat');

// 新增：日志文件路径（方便排查参数接收问题）
const logFilePath = path.join(__dirname, 'proxy-server-log.txt');
// 写入日志的工具函数
function writeLog(content) {
  const logContent = `[${new Date().toLocaleString()}] ${content}\n`;
  fs.appendFileSync(logFilePath, logContent, 'utf8');
}

// 监听Chrome插件发来的消息
process.stdin.on('data', (data) => {
  try {
    // 新增：打印原始二进制数据（排查格式问题）
    writeLog(`接收到原始数据：${data.toString('hex')} | 原始字符串：${data.toString().trim()}`);
    
    const msg = JSON.parse(data.toString().trim());
    // 新增：打印解析后的完整参数
    writeLog(`解析后的插件指令：${JSON.stringify(msg)}`);
    console.log('【Native Host】收到插件指令:', msg);

    // 新增：参数合法性校验
    const validActions = ['enableProxy', 'disableProxy'];
    if (!validActions.includes(msg.action)) {
      throw new Error(`无效的action：${msg.action}，仅支持 ${validActions.join('/')}`);
    }
    if (msg.action === 'enableProxy' && (!msg.host || !msg.port)) {
      throw new Error(`开启代理时缺少必要参数：host=${msg.host}，port=${msg.port}`);
    }

    const action = msg.action === 'enableProxy' ? 'enable' : 'disable';
    const host = msg.host || '127.0.0.1';
    const port = msg.port || '8080';

    // 新增：打印转换后的批处理参数
    writeLog(`转换后批处理参数：action=${action}，host=${host}，port=${port}`);

    // 检查批处理文件是否存在
    if (!fs.existsSync(batPath)) {
      const errMsg = `批处理文件不存在：${batPath}`;
      writeLog(errMsg);
      throw new Error(errMsg);
    }

    // 执行批处理（静默无弹窗）
    const child = spawn('cmd.exe', [
      '/c', batPath,
      action,
      host,
      port
    ], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    });

    // 返回执行结果给插件
    child.on('exit', (code) => {
      const result = {
        success: code === 0,
        msg: code === 0 ? `代理${action === 'enable' ? '开启' : '关闭'}成功` : `操作失败，退出码：${code}`
      };
      writeLog(`批处理执行结果：${JSON.stringify(result)}`);
      process.stdout.write(JSON.stringify(result) + '\n');
      console.log('【Native Host】操作结果:', result);
    });

    child.on('error', (err) => {
      const result = { success: false, msg: `执行失败：${err.message}` };
      writeLog(`批处理执行错误：${err.message}`);
      process.stdout.write(JSON.stringify(result) + '\n');
      console.error('【Native Host】执行错误:', err);
    });

  } catch (err) {
    const result = { success: false, msg: `解析指令失败：${err.message}` };
    writeLog(`解析/执行异常：${err.message}`);
    process.stdout.write(JSON.stringify(result) + '\n');
    console.error('【Native Host】解析错误:', err);
  }
});

// 新增：监听进程错误
process.on('error', (err) => {
  writeLog(`进程错误：${err.message}`);
  console.error('【Native Host】进程错误:', err);
});

// 新增：监听进程退出
process.on('exit', (code) => {
  writeLog(`进程退出，退出码：${code}`);
  console.log('【Native Host】服务已停止，退出码：', code);
});

// 保持服务运行
process.stdin.resume();
writeLog('Windows系统代理服务已启动，等待插件指令...');
console.log('【Native Host】Windows系统代理服务已启动，等待插件指令...');

// 优雅退出
process.on('SIGINT', () => {
  writeLog('接收到退出信号，服务停止');
  console.log('【Native Host】服务已停止');
  process.exit(0);
});