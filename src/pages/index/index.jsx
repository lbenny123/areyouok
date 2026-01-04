import { useState } from 'react';
import { View, Button, Text, ScrollView } from '@tarojs/components';
import Taro from '@tarojs/taro';
// ⚠️ 请确保这里的路径指向你真实的 request.js 文件
import { request } from '../../utils/request.js'; 

export default function RefreshTokenTest() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  // 辅助日志函数
  const appendLog = (msg, type = 'info') => {
    const time = new Date().toTimeString().split(' ')[0];
    let icon = 'ℹ️';
    let color = '#333';

    if (type === 'success') { icon = '✅'; color = 'green'; }
    if (type === 'error') { icon = '❌'; color = 'red'; }
    if (type === 'warn') { icon = '⚠️'; color = 'orange'; }
    if (type === 'action') { icon = '😈'; color = 'blue'; }

    const newLog = { id: Date.now(), text: `[${time}] ${icon} ${msg}`, color };
    setLogs(prev => [...prev, newLog]);
  };

  const handleTest = async () => {
    if (loading) return;
    setLoading(true);
    setLogs([]); // 清空旧日志

    try {
      appendLog('开始 Refresh Token 自动化测试...', 'info');

      // 1. 检查环境
      const originalRefreshToken = Taro.getStorageSync('refresh_token');
      if (!originalRefreshToken) {
        throw new Error('本地无 refresh_token，请先去登录页正常登录一次');
      }
      appendLog(`检测到 Refresh Token: ${originalRefreshToken.substring(0, 10)}...`, 'success');

      // 2. 搞破坏：篡改 Access Token
      const FAKE_TOKEN = 'TEST_INVALID_TOKEN_' + Date.now();
      Taro.setStorageSync('access_token', FAKE_TOKEN);
      appendLog(`已将 Access Token 篡改为无效值: ${FAKE_TOKEN}`, 'action');
      appendLog('准备发起请求，预期流程：401 -> 刷新 -> 200', 'info');

      // 3. 发起真实请求 (必须是受保护的接口，例如获取用户信息)
      // ⚠️ 如果你的后端获取用户信息路径不同，请修改这里，比如 /v1/users/profile
      const res = await request('/v1/users/me', 'GET');

      // 4. 验证结果
      // 如果代码能走到这里，说明 request.js 内部已经处理了错误并重试成功了
      appendLog('请求返回成功！(拦截器工作正常)', 'success');
      
      const newAccessToken = Taro.getStorageSync('access_token');
      
      if (newAccessToken && newAccessToken !== FAKE_TOKEN) {
        appendLog(`测试通过！Token 已自动更新为: ${newAccessToken.substring(0, 10)}...`, 'success');
        Taro.showToast({ title: '刷新机制正常', icon: 'success' });
      } else {
        appendLog('警告：请求虽然成功，但本地 Token 未变化（后端可能未开启 Token 轮转）', 'warn');
      }

      console.log('测试接口返回的数据:', res);

    } catch (error) {
      console.error('测试失败详情:', error);
      
      // 分析失败原因
      let errorMsg = error.message || '未知错误';
      if (errorMsg.includes('登录失效') || errorMsg.includes('会话已过期')) {
         appendLog('❌ 刷新失败：Refresh Token 可能也过期了，或者 Refresh 接口被后端 401 拦截了。', 'error');
         appendLog('💡 提示：请打开调试器 Network，查看 /token/refresh 接口是否报了 401', 'warn');
      } else {
         appendLog(`❌ 测试失败: ${errorMsg}`, 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ padding: '20px', background: '#f5f5f5', marginTop: '20px', borderRadius: '8px' }}>
      <View style={{ marginBottom: '10px', fontWeight: 'bold', fontSize: '16px' }}>
        🛠️ 刷新 Token 诊断工具
      </View>
      
      <Button 
        type="primary" 
        onClick={handleTest} 
        disabled={loading}
        style={{ marginBottom: '10px' }}
      >
        {loading ? '测试中...' : '点击开始测试'}
      </Button>

      <ScrollView 
        scrollY 
        style={{ 
          height: '200px', 
          background: '#fff', 
          padding: '10px', 
          borderRadius: '4px',
          border: '1px solid #ddd' 
        }}
      >
        {logs.length === 0 ? (
          <Text style={{ color: '#999', fontSize: '12px' }}>点击按钮开始测试，日志将显示在这里...</Text>
        ) : (
          logs.map(log => (
            <View key={log.id} style={{ marginBottom: '5px', fontSize: '12px', color: log.color }}>
              {log.text}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}