import { useState } from 'react';
import { View, Button, Text, ScrollView, Input } from '@tarojs/components';
import Taro from '@tarojs/taro';

// 🧪 本地测试服务器地址（Tailscale IP）
const TEST_BASE_URL = 'http://100.72.218.19:8080';

export default function UpdateJourneyTest() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // PATCH 更新行程测试的状态
  const [journeyId, setJourneyId] = useState('2008391031333424848');
  const [title, setTitle] = useState('行不');
  const [returnTime, setReturnTime] = useState('2026-02-06T11:25:00+08:00');
  const [note, setNote] = useState('行码');

  // 辅助日志函数
  const appendLog = (msg, type = 'info') => {
    const time = new Date().toTimeString().split(' ')[0];
    let icon = 'ℹ️';
    let color = '#333';

    if (type === 'success') { icon = '✅'; color = 'green'; }
    if (type === 'error') { icon = '❌'; color = 'red'; }
    if (type === 'warn') { icon = '⚠️'; color = 'orange'; }
    if (type === 'action') { icon = '🚀'; color = 'blue'; }
    if (type === 'request') { icon = '📤'; color = '#666'; }

    const newLog = { id: Date.now(), text: `[${time}] ${icon} ${msg}`, color };
    setLogs(prev => [...prev, newLog]);
  };

  // ==================== PATCH 更新行程测试 ====================
  const handleUpdateJourneyTest = async () => {
    if (loading) return;
    setLoading(true);
    setLogs([]); // 清空旧日志

    try {
      appendLog('开始发送 PATCH 更新行程请求...', 'action');
      appendLog(`目标服务器: ${TEST_BASE_URL}`, 'info');
      appendLog(`Journey ID: ${journeyId}`, 'info');

      // 构造 payload（按照 UpdateJourneyRequest 结构体）
      const payload = {
        title: title,                          // *string (required)
        expected_return_time: returnTime,      // *time.Time (required) - RFC3339 格式
        note: note                             // *string (optional)
      };

      appendLog('📝 构造的 Payload 数据:', 'request');
      appendLog(JSON.stringify(payload, null, 2), 'request');

      // 打印请求信息
      appendLog(`发送方法: PATCH`, 'request');
      appendLog(`请求路径: /v1/journeys/${journeyId}`, 'request');
      appendLog(`请求体: ${JSON.stringify(payload)}`, 'request');

      // 获取 token
      const token = Taro.getStorageSync('access_token');
      const header = {
        "Content-Type": "application/json; charset=utf-8",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      appendLog(`使用 Token: ${token ? token.substring(0, 20) + '...' : '(无)'}`, 'info');
      appendLog(`完整请求 URL: ${TEST_BASE_URL}/v1/journeys/${journeyId}`, 'action');
      
      // 🔧 打印发送的请求内容
      console.log('📤 [发送] 完整请求信息:');
      console.log(`URL: ${TEST_BASE_URL}/v1/journeys/${journeyId}`);
      console.log('Method: PATCH');
      console.log('Headers:', header);
      console.log('Payload:', payload);
      
      // 直接使用 Taro.request 发送到测试服务器
      const res = await Taro.request({
        url: `${TEST_BASE_URL}/v1/journeys/${journeyId}`,
        method: 'PATCH',
        data: payload,
        timeout: 100000,
        header,
      });

      appendLog(`HTTP 状态码: ${res.statusCode}`, 'info');
      
      // 🔧 打印接收到的响应内容
      console.log('📩 [接收] 完整响应信息:');
      console.log('Status Code:', res.statusCode);
      console.log('Headers:', res.header);
      console.log('Data:', res.data);

      // 检查响应状态
      if (res.statusCode < 200 || res.statusCode >= 300) {
        appendLog(`❌ 请求失败 (HTTP ${res.statusCode})`, 'error');
        appendLog(`错误信息: ${res.data?.error?.message || JSON.stringify(res.data)}`, 'error');
        Taro.showToast({ title: `请求失败 (${res.statusCode})`, icon: 'none' });
        return;
      }

      // 验证结果
      appendLog('✅ 请求返回成功！', 'success');
      appendLog('📩 响应数据:', 'success');
      appendLog(JSON.stringify(res.data, null, 2), 'success');

      if (res?.data?.data) {
        const updatedData = res.data.data;
        appendLog(`更新后的标题: ${updatedData.title}`, 'success');
        appendLog(`更新后的返回时间: ${updatedData.expected_return_time}`, 'success');
        appendLog(`更新后的备注: ${updatedData.note}`, 'success');
      }

      Taro.showToast({ title: '请求成功', icon: 'success' });

    } catch (error) {
      console.error('请求失败详情:', error);
      
      appendLog(`❌ 请求失败: ${error.message || error.errMsg || '未知错误'}`, 'error');
      
      if (error.statusCode) {
        appendLog(`HTTP 状态码: ${error.statusCode}`, 'error');
      }
      
      if (error.data) {
        appendLog(`错误详情: ${JSON.stringify(error.data)}`, 'error');
      }

      Taro.showToast({ title: '请求失败', icon: 'none' });
    } finally {
      setLoading(false);
    }
  };

  const handleClearLogs = () => {
    setLogs([]);
  };

  return (
    <View style={{ padding: '20px', background: '#f5f5f5', minHeight: '100vh' }}>
      <View style={{ marginBottom: '20px', fontWeight: 'bold', fontSize: '18px', color: '#333' }}>
        🧪 PATCH 更新行程测试
      </View>

      {/* 输入框 */}
      <View style={{ background: '#fff', padding: '15px', borderRadius: '8px', marginBottom: '15px' }}>
        <View style={{ marginBottom: '15px' }}>
          <Text style={{ display: 'block', marginBottom: '8px', fontSize: '13px', color: '#333', fontWeight: 'bold' }}>
            Journey ID (required)
          </Text>
          <Input
            value={journeyId}
            onChange={(e) => setJourneyId(e.detail.value)}
            placeholder="输入 Journey ID"
            style={{ 
              border: '1px solid #ddd', 
              padding: '12px', 
              borderRadius: '4px', 
              width: '100%', 
              boxSizing: 'border-box',
              fontSize: '14px',
              minHeight: '40px'
            }}
          />
        </View>

        <View style={{ marginBottom: '15px' }}>
          <Text style={{ display: 'block', marginBottom: '8px', fontSize: '13px', color: '#333', fontWeight: 'bold' }}>
            Title (required)
          </Text>
          <Input
            value={title}
            onChange={(e) => setTitle(e.detail.value)}
            placeholder="输入标题"
            style={{ 
              border: '1px solid #ddd', 
              padding: '12px', 
              borderRadius: '4px', 
              width: '100%', 
              boxSizing: 'border-box',
              fontSize: '14px',
              minHeight: '40px'
            }}
          />
        </View>

        <View style={{ marginBottom: '15px' }}>
          <Text style={{ display: 'block', marginBottom: '8px', fontSize: '13px', color: '#333', fontWeight: 'bold' }}>
            Expected Return Time (required, RFC3339 format)
          </Text>
          <Input
            value={returnTime}
            onChange={(e) => setReturnTime(e.detail.value)}
            placeholder="2026-02-06T11:25:00+08:00"
            style={{ 
              border: '1px solid #ddd', 
              padding: '12px', 
              borderRadius: '4px', 
              width: '100%', 
              boxSizing: 'border-box',
              fontSize: '14px',
              minHeight: '40px'
            }}
          />
        </View>

        <View>
          <Text style={{ display: 'block', marginBottom: '8px', fontSize: '13px', color: '#333', fontWeight: 'bold' }}>
            Note (optional)
          </Text>
          <Input
            value={note}
            onChange={(e) => setNote(e.detail.value)}
            placeholder="输入备注"
            style={{ 
              border: '1px solid #ddd', 
              padding: '12px', 
              borderRadius: '4px', 
              width: '100%', 
              boxSizing: 'border-box',
              fontSize: '14px',
              minHeight: '40px'
            }}
          />
        </View>
      </View>

      {/* 按钮 */}
      <View style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
        <Button 
          type="primary" 
          onClick={handleUpdateJourneyTest} 
          disabled={loading}
          style={{ flex: 1 }}
        >
          {loading ? '请求中...' : '发送 PATCH 请求'}
        </Button>
        <Button 
          type="default" 
          onClick={handleClearLogs}
          style={{ flex: 1 }}
        >
          清除日志
        </Button>
      </View>

      {/* 请求信息提示 */}
      <View style={{ 
        background: '#e3f2fd', 
        padding: '10px', 
        borderRadius: '4px', 
        marginBottom: '15px',
        fontSize: '12px',
        color: '#1976d2',
        border: '1px solid #bbdefb'
      }}>
        <Text>
          📌 目标服务器: {TEST_BASE_URL}{'\n'}
          📌 请求方法: PATCH{'\n'}
          📌 请求路径: /v1/journeys/{'{journeyId}'}{'\n'}
          📌 Content-Type: application/json
        </Text>
      </View>

      {/* 日志输出 */}
      <View style={{ marginBottom: '10px', fontWeight: 'bold', fontSize: '14px' }}>
        📋 请求日志 (实时输出)
      </View>
      
      <ScrollView 
        scrollY 
        style={{ 
          height: '400px', 
          background: '#fff', 
          padding: '10px', 
          borderRadius: '4px',
          border: '1px solid #ddd',
          fontFamily: 'monospace',
          fontSize: '12px'
        }}
      >
        {logs.length === 0 ? (
          <Text style={{ color: '#999' }}>
            点击 "发送 PATCH 请求" 按钮，日志将显示在这里...
          </Text>
        ) : (
          logs.map(log => (
            <View 
              key={log.id} 
              style={{ 
                marginBottom: '8px', 
                color: log.color,
                lineHeight: '1.4',
                wordBreak: 'break-all'
              }}
            >
              {log.text}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}