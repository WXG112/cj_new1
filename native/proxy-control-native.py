#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Chrome扩展的Native Host程序
用于控制系统代理设置
"""

import sys
import json
import struct
import subprocess
import os
import logging
from datetime import datetime

# 配置日志
LOG_FILE = os.path.expanduser("~\proxy-native-python.log")
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(LOG_FILE, encoding='utf-8'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

class ProxyController:
    """代理控制器"""
    
    @staticmethod
    def enable_proxy(host: str, port: str) -> dict:
        """启用代理"""
        logger.info(f"启用代理: {host}:{port}")
        
        try:
            # 使用PowerShell命令修改注册表设置系统代理
            powershell_cmd = f'''
            # 修改系统代理设置
            Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings" -Name ProxyEnable -Value 1
            Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings" -Name ProxyServer -Value "{host}:{port}"
            
            # 刷新系统代理设置
            $signature = '[DllImport("wininet.dll")]public static extern bool InternetSetOption(IntPtr h,int d,IntPtr b,int l);'
            Add-Type -MemberDefinition $signature -Name a -Namespace b
            [b.a]::InternetSetOption(0, 39, 0, 0)
            [b.a]::InternetSetOption(0, 37, 0, 0)
            
            Write-Output "代理已启用: {host}:{port}"
            '''
            
            result = subprocess.run(
                ['powershell', '-ExecutionPolicy', 'Bypass', '-Command', powershell_cmd],
                capture_output=True,
                universal_newlines=True
            )
            
            logger.info(f"启用代理命令结果: {result.returncode}, 输出: {result.stdout}, 错误: {result.stderr}")
            
            if result.returncode == 0:
                return {
                    "success": True,
                    "msg": f"代理已启用: {host}:{port}"
                }
            else:
                return {
                    "success": False,
                    "msg": f"启用代理失败: {result.stderr or '未知错误'}"
                }
                
        except Exception as e:
            logger.error(f"启用代理异常: {e}", exc_info=True)
            return {
                "success": False,
                "msg": f"启用代理异常: {str(e)}"
            }
    
    @staticmethod
    def disable_proxy() -> dict:
        """禁用代理"""
        logger.info("禁用代理")
        
        try:
            # 使用PowerShell命令修改注册表禁用系统代理
            powershell_cmd = f'''
            # 禁用系统代理
            Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings" -Name ProxyEnable -Value 0
            
            # 刷新系统代理设置
            $signature = '[DllImport("wininet.dll")]public static extern bool InternetSetOption(IntPtr h,int d,IntPtr b,int l);'
            Add-Type -MemberDefinition $signature -Name a -Namespace b
            [b.a]::InternetSetOption(0, 39, 0, 0)
            [b.a]::InternetSetOption(0, 37, 0, 0)
            
            Write-Output "代理已禁用"
            '''
            
            result = subprocess.run(
                ['powershell', '-ExecutionPolicy', 'Bypass', '-Command', powershell_cmd],
                capture_output=True,
                universal_newlines=True
            )
            
            logger.info(f"禁用代理命令结果: {result.returncode}, 输出: {result.stdout}, 错误: {result.stderr}")
            
            if result.returncode == 0:
                return {
                    "success": True,
                    "msg": "代理已禁用"
                }
            else:
                return {
                    "success": False,
                    "msg": f"禁用代理失败: {result.stderr or '未知错误'}"
                }
                
        except Exception as e:
            logger.error(f"禁用代理异常: {e}", exc_info=True)
            return {
                "success": False,
                "msg": f"禁用代理异常: {str(e)}"
            }

def read_message() -> dict:
    """从Chrome扩展读取消息"""
    try:
        # 读取4字节的长度前缀
        length_bytes = sys.stdin.buffer.read(4)
        if not length_bytes:
            logger.info("未收到长度前缀，退出")
            return None
            
        # 转换为整数长度
        message_length = struct.unpack('<I', length_bytes)[0]
        logger.debug(f"消息长度: {message_length}")
        
        # 读取消息内容
        message_bytes = sys.stdin.buffer.read(message_length)
        if len(message_bytes) != message_length:
            logger.error(f"消息内容长度不匹配: 预期 {message_length} 字节，实际 {len(message_bytes)} 字节")
            return None
            
        # 解码消息
        message_str = message_bytes.decode('utf-8')
        logger.info(f"收到消息: {message_str}")
        
        # 解析JSON
        message = json.loads(message_str)
        return message
        
    except Exception as e:
        logger.error(f"读取消息失败: {e}", exc_info=True)
        return None

def send_response(response: dict):
    """发送响应给Chrome扩展"""
    try:
        # 转换为JSON
        response_json = json.dumps(response, ensure_ascii=False, separators=(',', ':'))
        logger.info(f"发送响应: {response_json}")
        
        # 编码为字节
        response_bytes = response_json.encode('utf-8')
        
        # 创建4字节的长度前缀
        length_bytes = struct.pack('<I', len(response_bytes))
        
        # 发送长度和响应内容
        sys.stdout.buffer.write(length_bytes)
        sys.stdout.buffer.write(response_bytes)
        sys.stdout.buffer.flush()
        
    except Exception as e:
        logger.error(f"发送响应失败: {e}", exc_info=True)

def main():
    """主函数"""
    logger.info("Python Native Host 启动")
    
    proxy_controller = ProxyController()
    
    try:
        while True:
            # 读取消息
            message = read_message()
            if message is None:
                break
                
            # 处理消息
            action = message.get('action')
            
            if action == 'enableProxy':
                host = message.get('host', '127.0.0.1')
                port = message.get('port', '8080')
                response = proxy_controller.enable_proxy(host, port)
                
            elif action == 'disableProxy':
                response = proxy_controller.disable_proxy()
                
            else:
                response = {
                    "success": False,
                    "msg": f"未知指令: {action}"
                }
            
            # 发送响应
            send_response(response)
            
    except KeyboardInterrupt:
        logger.info("收到中断信号，退出")
    except Exception as e:
        logger.error(f"程序异常: {e}", exc_info=True)
    finally:
        logger.info("Python Native Host 退出")

if __name__ == '__main__':
    main()
