console.log('this is service worker file--');
// 统一存储Key（删除重复定义，避免混乱）
const STORAGE_KEYS = {
  startUpUrl: "startUpUrl",
  proxyHost: "proxyHost",
  proxyPort: "proxyPort",
  proxyEnabled: "proxyEnabled",
  enableProxy: "enableProxy",
  disableProxy: "disableProxy"
};

// 浏览器启动加载指定链接（核心修复）
chrome.runtime.onStartup.addListener(async function() {
  try {
    // 1. 严谨获取存储值（处理未存储/值异常情况）
    const storageRes = await chrome.storage.sync.get(STORAGE_KEYS.startUpUrl);
    const startUpUrl = storageRes[STORAGE_KEYS.startUpUrl];
    // 兼容：未存储、值为true、值为null 都执行链接加载
    if (startUpUrl === undefined || startUpUrl === null || startUpUrl === true) {
      // 2. 容错处理：无活跃标签页时，先创建新标签页再操作
      chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
        if (tabs.length > 0 && tabs[0].id) {
          // 有活跃标签页：更新当前标签页URL
          chrome.tabs.update(tabs[0].id, { 
            url: "https://hwdevweb.zhanliujiang.com/test-platform/" 
          }).catch(err => console.error("更新标签页失败:", err));
        } else {
          // 无活跃标签页：直接创建第一个链接
          chrome.tabs.create({ 
            url: "https://hwdevweb.zhanliujiang.com/test-platform/" 
          });
        }
      });
      // 3. 独立创建第二个链接（不受第一个标签页影响）
      chrome.tabs.create({ url: "http://zd.jxfkedu.com/zentao" })
        .catch(err => console.error("创建禅道标签页失败:", err));
    }
  } catch (err) {
    console.error("启动加载链接失败:", err);
  }
});

// 系统代理设置（移除TS语法，改为纯JS）
function sendProxyCommand(action, proxyHost, proxyPort) {
  try {
    const nativePort = chrome.runtime.connectNative("com.example.proxycontrol");
    nativePort.postMessage({ 
      action: action, 
      host: proxyHost, 
      port: proxyPort 
    });

    nativePort.onMessage.addListener((response) => {
      console.log("代理操作结果:", response);
    });

    nativePort.onDisconnect.addListener(() => {
      if (chrome.runtime.lastError) {
        console.error("Native通信失败:", chrome.runtime.lastError);
        chrome.runtime.sendMessage({
          type: "error",
          msg: `Native通信失败：${chrome.runtime.lastError.message}`
        });
      }
    });
    return true;
  } catch (err) {
    console.error("发送指令失败:", err);
    return false;
  }
}

// 监听插件内消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "enableProxy" || message.action === "disableProxy") {
    const success = sendProxyCommand(
      message.action,
      message.host || "127.0.0.1",
      message.port || "8080"
    );
    sendResponse({ success: success });
  }
  return true; // 保持消息通道开放
});

// 浏览器启动时恢复代理
chrome.runtime.onStartup.addListener(async () => {
  try {
    const { proxyHost, proxyPort, proxyEnabled } = await chrome.storage.sync.get([
      STORAGE_KEYS.proxyHost,
      STORAGE_KEYS.proxyPort,
      STORAGE_KEYS.proxyEnabled
    ]);
    if (proxyEnabled) {
      sendProxyCommand("enableProxy", proxyHost, proxyPort);
    }
  } catch (err) {
    console.error("启动恢复代理失败:", err);
  }
});