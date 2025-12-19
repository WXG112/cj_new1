# Chrome代理控制插件

## 功能简介

这是一个Chrome浏览器扩展，用于方便地控制Windows系统的代理设置。用户可以通过扩展界面设置代理地址和端口，并一键开启/关闭系统代理。

## 安装方法

### 1. 准备工作

- 确保已安装Python 3.6或更高版本
- 确保已安装Chrome浏览器

### 2. 安装步骤

1. 下载扩展的dist目录
2. 双击运行dist目录下的`install_native_host.bat`文件，按照提示完成Native Messaging主机的安装
3. 打开Chrome浏览器，进入扩展管理页面（chrome://extensions/）
4. 开启开发者模式
5. 点击"加载已解压的扩展程序"，选择下载的dist目录
6. 安装完成后，在浏览器右上角可以看到插件图标

## 使用方法

1. 点击浏览器右上角的插件图标，打开代理设置界面
2. 在代理设置界面中，输入代理服务器地址和端口
3. 点击"开启代理"按钮，系统代理将自动设置并启用
4. 点击"关闭代理"按钮，系统代理将自动关闭

## 注意事项

- 首次使用代理功能时，系统会弹出UAC提示，需要点击"允许"以获取管理员权限
- 代理设置会自动保存，下次打开浏览器时会保持上次的设置
- 如果遇到问题，可以查看日志文件：`%USERPROFILE%\proxy-native-python.log`

## 技术说明

- 扩展使用Chrome Manifest V3开发
- 使用Vue 3框架构建用户界面
- 使用Native Messaging技术与Python脚本通信，实现系统代理控制
- Python脚本通过修改Windows注册表和调用系统API来控制系统代理

## 卸载方法

1. 在Chrome扩展管理页面中移除该扩展
2. 删除注册表中的Native Messaging主机项：`HKCU\Software\Google\Chrome\NativeMessagingHosts\com.example.proxycontrol`
3. 删除dist目录

