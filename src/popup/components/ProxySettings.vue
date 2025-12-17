<template>
  <div class="proxy-settings">
    <div class="form-item">
      <label>代理地址：</label>
      <input v-model="proxyHost" type="text" placeholder="如 127.0.0.1" />
    </div>
    <div class="form-item">
      <label>代理端口：</label>
      <input v-model="proxyPort" type="text" placeholder="如 8080" />
    </div>
    <div class="form-item">
      <button @click="toggleProxy" :disabled="loading">
        {{ proxyEnabled ? '关闭代理' : '开启代理' }}
        {{ loading ? '处理中...' : '' }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue';

// 状态定义
const proxyHost = ref('127.0.0.1');
const proxyPort = ref('8080');
const proxyEnabled = ref(false);
const loading = ref(false);

// 初始化：从Chrome存储加载配置
onMounted(async () => {
  // 加载保存的配置
  const config = await chrome.storage.sync.get([
    'proxyHost',
    'proxyPort',
    'proxyEnabled'
  ]);
  if (config.proxyHost) proxyHost.value = config.proxyHost;
  if (config.proxyPort) proxyPort.value = config.proxyPort;
  if (config.proxyEnabled) proxyEnabled.value = config.proxyEnabled;

  // 监听后台发来的错误消息
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'error') {
      alert(message.msg); // 弹窗环境支持alert，语法正确
    }
  });
});

// 监听配置变化，自动保存到Chrome存储
watch([proxyHost, proxyPort, proxyEnabled], async () => {
  await chrome.storage.sync.set({
    proxyHost: proxyHost.value,
    proxyPort: proxyPort.value,
    proxyEnabled: proxyEnabled.value
  });
});

// 切换代理状态
const toggleProxy = async () => {
  loading.value = true;
  try {
    const action = proxyEnabled.value ? 'disableProxy' : 'enableProxy';
    // 向后台发送指令
    const response = await chrome.runtime.sendMessage({
      action: action,
      host: proxyHost.value,
      port: proxyPort.value
    });
    if (response.success) {
      proxyEnabled.value = !proxyEnabled.value;
      alert(`代理${proxyEnabled.value ? '开启' : '关闭'}成功`);
    } else {
      alert(`操作失败：${response.msg || '未知错误'}`);
    }
  } catch (err) {
    alert(`请求失败：${err.message}`);
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
.proxy-settings {
  padding: 20px;
  min-width: 300px;
}
.form-item {
  margin-bottom: 15px;
  display: flex;
  align-items: center;
}
.form-item label {
  width: 80px;
  margin-right: 10px;
}
.form-item input {
  flex: 1;
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
}
button {
  width: 100%;
  padding: 8px 0;
  background: #409eff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
button:disabled {
  background: #999;
  cursor: not-allowed;
}
</style>