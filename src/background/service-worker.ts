console.log('this is service worker file--')
import { MyStorageKey } from "@/utils/actionEnums.js";



chrome.runtime.onStartup.addListener(async function() {
    let startUpUrl = await chrome.storage.sync.get(MyStorageKey.startUpUrl)
    if(startUpUrl.startUpUrl==undefined || startUpUrl.startUpUrl==true){
        chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
            // 更新当前标签页的 URL
            chrome.tabs.update(tabs[0].id, { url: "https://hwdevweb.zhanliujiang.com/test-platform/"});
        });
         chrome.tabs.create({ url: "http://zd.jxfkedu.com/zentao" });
    }
   
  });

// 系统代理设置

// 向Native主机发送代理控制指令
function sendProxyCommand(action: string, host: string, port: string) {
  try {
    // 连接Native主机（直接调用批处理）
    const port = chrome.runtime.connectNative('com.example.proxycontrol');
    
    // 发送JSON消息（与批处理解析逻辑匹配）
    port.postMessage({
      action: action,
      host: host,
      port: port
    });
    
    // 接收批处理返回结果
    port.onMessage.addListener((response) => {
      console.log('代理操作结果:', response);
    });
    
// 正确代码（替换为控制台日志）
port.onDisconnect.addListener(() => {
  if (chrome.runtime.lastError) {
    console.error('Native通信失败:', chrome.runtime.lastError);
    // 可选：向插件弹窗发送错误消息（通过 chrome.runtime.sendMessage）
    chrome.runtime.sendMessage({ 
      type: 'error', 
      msg: 'Native通信失败：请检查Native清单注册和批处理路径' 
    });
  }
});
    return true;
  } catch (err) {
    console.error('发送指令失败:', err);
    return false;
  }
}

// 监听插件内消息（开关点击）
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'enableProxy' || message.action === 'disableProxy') {
    const success = sendProxyCommand(
      message.action,
      message.host || '127.0.0.1',
      message.port || '8080'
    );
    sendResponse({ success: success });
  }
  return true;
});

// 插件启动时恢复代理状态
chrome.runtime.onStartup.addListener(async () => {
  const proxyConfig = await chrome.storage.sync.get([
    MyStorageKey.proxyHost,
    MyStorageKey.proxyPort,
    MyStorageKey.proxyEnabled
  ]);
  
  if (proxyConfig[MyStorageKey.proxyEnabled]) {
    sendProxyCommand('enableProxy', proxyConfig.proxyHost, proxyConfig.proxyPort);
  }
});
