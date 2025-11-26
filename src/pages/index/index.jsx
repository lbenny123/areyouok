import React, { useState } from 'react';
import { View, Button } from '@tarojs/components';
import Taro from '@tarojs/taro';
// 确保这个路径是对的
import SliderCaptcha from '../../components/SliderCaptcha/index'; 

const TestPage = () => {
  const [showCaptcha, setShowCaptcha] = useState(false);

  // 1. 打开弹窗
  const openCaptcha = () => {
    setShowCaptcha(true);
  };

  // 2. 验证成功的回调
  const handleSuccess = (token) => {
    console.log('验证成功，Token:', token);
    Taro.showToast({ title: '验证通过！', icon: 'success' });
    // 关闭弹窗
    setShowCaptcha(false);
  };

  // 3. 关闭回调
  const handleClose = () => {
    setShowCaptcha(false);
  };

  return (
    <View style={{ padding: '50px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      
      <View style={{ marginBottom: '20px', fontSize: '18px', color: '#333' }}>
        滑块组件调试页
      </View>

      {/* 触发按钮 */}
      <Button 
        type="primary" 
        onClick={openCaptcha}
        style={{ width: '100%' }}
      >
        点击弹出验证码
      </Button>

      {/* 核心修改：使用 && 运算符进行条件渲染 
         这样只有 showCaptcha 为 true 时，组件才会被挂载
         可以有效避免 Taro 的 "Expected static flag was missing" 报错
      */}
      {showCaptcha && (
        <SliderCaptcha 
          isVisible={true} 
          onClose={handleClose} 
          onSuccess={handleSuccess} 
        />
      )}
      
    </View>
  );
};

export default TestPage;