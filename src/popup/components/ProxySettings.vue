<template>
  <el-card>
    <el-row>
      <el-col :span="24">
        <el-text type="primary">系统代理设置</el-text>
      </el-col>
    </el-row>
    
    <el-row :gutter="10" style="margin-top: 10px;">
      <el-col :span="16">
        <el-input v-model="proxyHost" placeholder="代理服务器地址" />
      </el-col>
      <el-col :span="8">
        <el-input v-model="proxyPort" placeholder="端口号" />
      </el-col>
    </el-row>
    
    <el-row style="margin-top: 10px;">
      <el-col :span="24">
        <el-switch 
          v-model="proxyEnabled" 
          active-text="代理已开启" 
          inactive-text="代理已关闭"
          @change="toggleProxy"
        />
      </el-col>
    </el-row>
  </el-card>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { MyStorageKey } from '@/utils/actionEnums.js'

const proxyHost = ref('127.0.0.1')
const proxyPort = ref('8080')
const proxyEnabled = ref(false)

// 从存储加载配置
onMounted(async () => {
  const proxyConfig = await chrome.storage.sync.get([
    MyStorageKey.proxyHost,
    MyStorageKey.proxyPort,
    MyStorageKey.proxyEnabled
  ])
  
  if (proxyConfig[MyStorageKey.proxyHost]) {
    proxyHost.value = proxyConfig[MyStorageKey.proxyHost]
  }
  if (proxyConfig[MyStorageKey.proxyPort]) {
    proxyPort.value = proxyConfig[MyStorageKey.proxyPort]
  }
  if (proxyConfig[MyStorageKey.proxyEnabled] !== undefined) {
    proxyEnabled.value = proxyConfig[MyStorageKey.proxyEnabled]
  }
})

// 切换代理状态
const toggleProxy = async () => {
  // 保存配置
  await chrome.storage.sync.set({
    [MyStorageKey.proxyHost]: proxyHost.value,
    [MyStorageKey.proxyPort]: proxyPort.value,
    [MyStorageKey.proxyEnabled]: proxyEnabled.value
  })
  
  // 发送消息到background处理代理切换
  chrome.runtime.sendMessage({
    action: proxyEnabled.value ? 'enableProxy' : 'disableProxy',
    host: proxyHost.value,
    port: proxyPort.value
  })
}
</script>