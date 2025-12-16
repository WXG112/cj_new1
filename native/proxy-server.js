// native/proxy-server.cjs（CommonJS 版本，无需改）
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// 批处理脚本路径（同目录下的 proxy-toggle.bat）
const batPath = path.join(__dirname, 'proxy-toggle.bat');

// 监听Chrome插件发来的消息
process.stdin.on('data', (data) => {
  try {
    const msg = JSON.parse(data.toString().trim());
    console.log('收到插件指令:', msg);

    const action = msg.action === 'enableProxy' ? 'enable' : 'disable';
    const host = msg.host || '127.0.0.1';
    const port = msg.port || '8080';

    // 检查批处理文件是否存在
    if (!fs.existsSync(batPath)) {
      throw new Error(`批处理文件不存在：${batPath}`);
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
      process.stdout.write(JSON.stringify(result) + '\n');
      console.log('操作结果:', result);
    });

    child.on('error', (err) => {
      const result = { success: false, msg: `执行失败：${err.message}` };
      process.stdout.write(JSON.stringify(result) + '\n');
      console.error('执行错误:', err);
    });

  } catch (err) {
    const result = { success: false, msg: `解析指令失败：${err.message}` };
    process.stdout.write(JSON.stringify(result) + '\n');
    console.error('解析错误:', err);
  }
});

// 保持服务运行
process.stdin.resume();
console.log('Windows系统代理服务已启动，等待插件指令...');

// 优雅退出
process.on('SIGINT', () => {
  console.log('服务已停止');
  process.exit(0);
});