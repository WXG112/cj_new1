console.log('this is service worker file-- (UTF8 enabled)');

// 显式导出常量，避免打包混淆
export const STORAGE_KEY_STARTUP_URL = "startUpUrl";

// 全局防抖锁：防止重复调用Native Host
let isProxyCommandRunning = false;

/**
 * 核心代理控制函数（整合Native Host调用+Chrome API兜底）
 * @param action enableProxy/disableProxy
 * @param proxyHost 代理主机
 * @param proxyPort 代理端口
 */
function sendProxyCommand(action: string, proxyHost: string, proxyPort: string) {
  // 防抖校验
  if (isProxyCommandRunning) {
    console.error("[Proxy] 代理操作正在执行中，请勿重复触发");
    chrome.runtime.sendMessage({
      type: "error",
      msg: "代理操作正在执行中，请勿重复点击！"
    });
    return false;
  }

  try {
    isProxyCommandRunning = true;
    // 提前提示用户准备授权管理员权限
    chrome.runtime.sendMessage({
      type: "info",
      msg: "正在请求系统管理员权限，请在弹出的UAC窗口中点击「允许」！"
    });

    // 连接Native Host
    const nativePort = chrome.runtime.connectNative("com.example.proxycontrol");
    const command = { 
      action: action, 
      host: proxyHost || "127.0.0.1", 
      port: proxyPort || "8080" 
    };
    
    console.log("[Proxy] 发送代理指令到Native Host:", command);
    nativePort.postMessage(command);

    /**
     * 验证并兜底设置代理（系统未生效时用Chrome API强制设置）
     */
    const verifyAndFixProxy = () => {
      chrome.proxy.settings.get({}, (config) => {
        console.log("[Proxy] 当前系统代理配置:", config);
        
        if (action === "enableProxy") {
          // 兼容Chrome代理配置的多格式
          const proxyRules = config.value.rules || {};
          const singleProxy = proxyRules.singleProxy || proxyRules.defaultProxy || {};
          const isProxyValid = config.value.mode === "fixed_servers" && 
            singleProxy.host === proxyHost && 
            singleProxy.port === parseInt(proxyPort);

          if (!isProxyValid) {
            console.warn("[Proxy] 系统代理未生效，通过Chrome API强制设置");
            // 强制设置代理
            chrome.proxy.settings.set({
              value: {
                mode: "fixed_servers",
                rules: {
                  singleProxy: {
                    scheme: "http",
                    host: proxyHost,
                    port: parseInt(proxyPort)
                  },
                  bypassList: ["<local>"] // 本地地址绕过代理
                }
              },
              scope: "regular"
            }, () => {
              if (chrome.runtime.lastError) {
                console.error("[Proxy] Chrome API设置代理失败:", chrome.runtime.lastError);
                chrome.runtime.sendMessage({
                  type: "error",
                  msg: "强制设置代理失败：" + chrome.runtime.lastError.message
                });
              } else {
                console.log("[Proxy] Chrome API强制设置代理成功");
                chrome.runtime.sendMessage({
                  type: "success",
                  msg: `代理已强制生效：${proxyHost}:${proxyPort}`
                });
              }
            });
          } else {
            chrome.runtime.sendMessage({
              type: "success",
              msg: `代理已正常生效：${proxyHost}:${proxyPort}`
            });
          }
        } else {
          // 关闭代理时强制重置为直连
          chrome.proxy.settings.set({
            value: { mode: "direct" },
            scope: "regular"
          }, () => {
            if (chrome.runtime.lastError) {
              console.error("[Proxy] Chrome API关闭代理失败:", chrome.runtime.lastError);
            } else {
              console.log("[Proxy] Chrome API强制关闭代理成功");
              chrome.runtime.sendMessage({
                type: "success",
                msg: "代理已成功关闭"
              });
            }
          });
        }
      });
    };

    /**
     * 处理Native Host响应（修复中文乱码）
     */
    nativePort.onMessage.addListener((response: { success: boolean; msg: string }) => {
      console.log("[Proxy] Native Host响应:", response);
      
      // 中文乱码修复
      const decodeChinese = (str: string) => {
        try {
          return decodeURIComponent(escape(str)).replace(/[\u0000-\u001F]/g, "");
        } catch {
          return str;
        }
      };

      if (response.success) {
        // 保存代理状态到本地存储
        chrome.storage.sync.set({
          proxyEnabled: action === "enableProxy",
          proxyHost: proxyHost,
          proxyPort: proxyPort
        }).catch(err => console.error("[Proxy] 存储代理状态失败:", err));
        
        // 延迟验证（等待系统刷新，延长至2秒）
        setTimeout(verifyAndFixProxy, 2000);
        
        // 发送成功提示
        chrome.runtime.sendMessage({
          type: "success",
          msg: decodeChinese(response.msg)
        });
      } else {
        // 发送失败提示
        chrome.runtime.sendMessage({
          type: "error",
          msg: decodeChinese(response.msg)
        });
      }
      
      // 释放防抖锁
      isProxyCommandRunning = false;
    });

    /**
     * 监听Native Host断开（详细错误分类）
     */
    nativePort.onDisconnect.addListener(() => {
      const lastError = chrome.runtime.lastError;
      if (lastError) {
        console.error("[Proxy] Native通信失败 - 完整错误:", lastError);
        
        // 错误分类提示，方便排查
        let errorMsg = "";
        if (lastError.message.includes("native messaging host")) {
          errorMsg = `Native Host配置错误！请检查：
1. com.example.proxycontrol.json路径是否正确
2. 注册表项 HKEY_CURRENT_USER\\Software\\Google\\Chrome\\NativeMessagingHosts\\com.example.proxycontrol 是否存在
3. proxy-host.bat 是否有执行权限`;
        } else if (lastError.message.includes("exit")) {
          errorMsg = `Native Host执行失败！请查看日志：
%USERPROFILE%\\proxy-native-host.log`;
        } else if (lastError.message.includes("access denied")) {
          errorMsg = "权限不足！请确保Chrome以管理员身份运行，或手动允许UAC授权";
        } else {
          errorMsg = "Native通信失败：" + lastError.message;
        }

        chrome.runtime.sendMessage({
          type: "error",
          msg: errorMsg
        });
      } else {
        console.log("[Proxy] Native Host连接正常断开");
      }
      
      // 释放防抖锁
      isProxyCommandRunning = false;
    });

    return true;
  } catch (err) {
    console.error("[Proxy] 发送代理指令失败:", err);
    chrome.runtime.sendMessage({
      type: "error",
      msg: "发送代理指令失败：" + (err as Error).message
    });
    
    // 释放防抖锁
    isProxyCommandRunning = false;
    return false;
  }
}

/**
 * 合并后的浏览器启动监听器（加载链接 + 恢复代理）
 */
chrome.runtime.onStartup.addListener(async () => {
  try {
    // 1. 启动加载指定链接
    const storageRes = await chrome.storage.sync.get(STORAGE_KEY_STARTUP_URL);
    const startUpUrl = storageRes[STORAGE_KEY_STARTUP_URL];
    
    if (startUpUrl === undefined || startUpUrl === null || startUpUrl === true) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length > 0 && tabs[0].id) {
          chrome.tabs.update(tabs[0].id, { url: "https://hwdevweb.zhanliujiang.com/test-platform/" })
            .catch(err => console.error("[Startup] 更新标签页失败:", err));
        } else {
          chrome.tabs.create({ url: "https://hwdevweb.zhanliujiang.com/test-platform/" });
        }
      });
      
      // 创建禅道标签页
      chrome.tabs.create({ url: "http://zd.jxfkedu.com/zentao" })
        .catch(err => console.error("[Startup] 创建禅道标签页失败:", err));
    }

    // 2. 启动恢复代理（带防抖）
    const { proxyHost, proxyPort, proxyEnabled } = await chrome.storage.sync.get([
      "proxyHost", "proxyPort", "proxyEnabled"
    ]);
    
    if (proxyEnabled && !isProxyCommandRunning) {
      sendProxyCommand("enableProxy", proxyHost || "127.0.0.1", proxyPort || "8080");
    }
  } catch (err) {
    console.error("[Startup] 启动逻辑执行失败:", err);
  }
});

/**
 * 监听插件内消息（处理代理开关指令）
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "enableProxy" || message.action === "disableProxy") {
    const success = sendProxyCommand(
      message.action,
      message.host || "127.0.0.1",
      message.port || "8080"
    );
    
    // 异步响应，避免消息通道提前关闭
    setTimeout(() => {
      sendResponse({ success: success });
    }, 100);
  }
  
  // 必须返回true，保持消息通道开放
  return true;
});