#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
测试Python Native Host的脚本
"""

import json
import struct
import subprocess
import time
import os

def test_native_host():
    """测试Native Host功能"""
    print("=== 测试Python Native Host ===")
    
    # 获取Native Host路径
    native_host_path = os.path.join(os.path.dirname(__file__), 'proxy-control-native.py')
    
    if not os.path.exists(native_host_path):
        print(f"错误: 找不到Native Host脚本: {native_host_path}")
        return False
    
    print(f"Native Host路径: {native_host_path}")
    
    # 测试1: 启动Native Host
    print("\n测试1: 启动Native Host...")
    process = subprocess.Popen(
        ['python', native_host_path],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=False
    )
    
    try:
        # 等待进程启动
        time.sleep(1)
        
        if process.poll() is not None:
            print(f"错误: Native Host启动失败，退出码: {process.returncode}")
            stderr = process.stderr.read().decode('utf-8')
            print(f"错误输出: {stderr}")
            return False
        
        print("✓ Native Host启动成功")
        
        # 测试2: 发送启用代理指令
        print("\n测试2: 发送启用代理指令...")
        enable_message = {
            "action": "enableProxy",
            "host": "127.0.0.1",
            "port": "8080"
        }
        
        send_message(process, enable_message)
        response = receive_response(process)
        
        if response is None:
            print("错误: 未收到响应")
            return False
        
        print(f"响应: {response}")
        if response.get('success'):
            print("✓ 启用代理指令执行成功")
        else:
            print(f"✗ 启用代理指令执行失败: {response.get('msg')}")
        
        # 测试3: 发送禁用代理指令
        print("\n测试3: 发送禁用代理指令...")
        disable_message = {
            "action": "disableProxy"
        }
        
        send_message(process, disable_message)
        response = receive_response(process)
        
        if response is None:
            print("错误: 未收到响应")
            return False
        
        print(f"响应: {response}")
        if response.get('success'):
            print("✓ 禁用代理指令执行成功")
        else:
            print(f"✗ 禁用代理指令执行失败: {response.get('msg')}")
        
        return True
        
    finally:
        # 关闭进程
        process.stdin.close()
        process.stdout.close()
        process.stderr.close()
        process.wait()
        
        print("\n=== 测试完成 ===")

def send_message(process, message):
    """发送消息给Native Host"""
    # 转换为JSON
    message_json = json.dumps(message, ensure_ascii=False, separators=(',', ':'))
    message_bytes = message_json.encode('utf-8')
    
    # 创建4字节长度前缀
    length_bytes = struct.pack('<I', len(message_bytes))
    
    print(f"发送: {message_json}")
    
    # 发送消息
    process.stdin.write(length_bytes)
    process.stdin.write(message_bytes)
    process.stdin.flush()

def receive_response(process):
    """从Native Host接收响应"""
    try:
        # 读取4字节长度前缀
        length_bytes = process.stdout.read(4)
        if not length_bytes:
            return None
        
        # 转换为整数
        length = struct.unpack('<I', length_bytes)[0]
        
        # 读取响应内容
        response_bytes = process.stdout.read(length)
        if not response_bytes:
            return None
        
        # 解码
        response_json = response_bytes.decode('utf-8')
        response = json.loads(response_json)
        
        return response
        
    except Exception as e:
        print(f"接收响应失败: {e}")
        return None

if __name__ == '__main__':
    success = test_native_host()
    if success:
        print("\n🎉 所有测试通过！")
    else:
        print("\n❌ 测试失败！")
