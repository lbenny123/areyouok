// src/components/CheckInOverlay/index.jsx
import React, { useState, useEffect, useRef } from 'react'
import { View, Text, Lottie, Canvas } from '@tarojs/components'
import Taro from '@tarojs/taro'
import successAnimationData from '../../assets/lottie/success.json'
import { completeTodayCheckIn } from '../../services/api'
import './index.scss'

export default function CheckInOverlay(props) {
  // 初始为加载状态，等待后端响应
  const [status, setStatus] = useState('loading') 
  const [showText, setShowText] = useState(false)
  const [isFadingOut, setIsFadingOut] = useState(false)

  const lottieInstance = useRef(null)

  const initWeappLottie = async () => {
    if (process.env.TARO_ENV !== 'weapp') return;

    try {
      // 动态导入微信版本的 lottie
      const lottie = await import('lottie-miniprogram');

      const { pixelRatio } = Taro.getSystemInfoSync();

      Taro.createSelectorQuery()
        .select('#lottie-canvas')
        .fields({ node: true, size: true })
        .exec((res) => {
          const canvas = res[0].node;
          const width = res[0].width;
          const height = res[0].height;
          const context = canvas.getContext('2d');

          canvas.width = width * pixelRatio;
          canvas.height = height * pixelRatio;
          context.scale(pixelRatio, pixelRatio);

          lottieInstance.current = lottie.default.loadAnimation({
            loop: false,
            autoplay: true,
            animationData: successAnimationData,
            rendererSettings: {
              context,
            },
            canvas: canvas,
          });

          lottieInstance.current.addEventListener('complete', () => {
            handleAnimationEnd();
          });
        });
    } catch (e) {
      console.error('Lottie 初始化失败:', e);
      handleAnimationEnd(); // 降级处理
    }
  };

  // 封装打卡请求逻辑，方便重试
  const doCheckIn = async () => {
    try {
      await completeTodayCheckIn(); 
      console.log('打卡 API 成功！');
      
      if (process.env.TARO_ENV === 'weapp') {
        setTimeout(() => initWeappLottie(), 100);
      }
      setStatus('success');
    } catch (e) {
      console.error('打卡失败', e);
      // 失败时提示用户
      Taro.showModal({
        title: '打卡同步失败',
        content: '网络连接异常，为了确保安全，建议您重试。',
        confirmText: '重试',
        cancelText: '直接关闭',
        success: (res) => {
          if (res.confirm) {
            doCheckIn(); // 用户点击重试，递归调用自身
          } else {
            // 用户选择关闭，通知父组件销毁浮层
            if (props.onClose) props.onClose();
          }
        }
      });
    }
  };

  useEffect(() => {
    doCheckIn(); // 组件挂载立即执行打卡
  }, []);

  // 同步文字显示逻辑 (保持不变)
  useEffect(() => {
    let textTimer = null;
    if (status === 'success') {
      textTimer = setTimeout(() => {
        setShowText(true);
      }, 200); 
    }
    return () => { if (textTimer) clearTimeout(textTimer); }
  }, [status]) 

  // 动画结束处理
  const handleAnimationEnd = () => {
    console.log('Lottie 动画播放完毕。')
    
    // 动画播完后停留一段时间，然后淡出关闭
    // 停留时间（毫秒）：600ms快 | 800ms中等 | 1000ms慢 | 1200ms很慢
    const stayTime = 500;  // ← 改这里调整停留时间
    
    setTimeout(() => {
      setIsFadingOut(true); 
      setTimeout(() => {
        if (props.onClose) props.onClose();
      }, 300); 
    }, stayTime);
  }

  const overlayClassName = `check-in-overlay ${isFadingOut ? 'fading-out' : ''}`

  return (
    <View className={overlayClassName}>
      {status === 'loading' && (
        <Text className='status-text'>
          平安打卡中...
        </Text>
      )}
      {status === 'success' && (
  <>
    {/* 如果是支付宝，用原有的 Lottie */}
    {process.env.TARO_ENV === 'alipay' && (
      <Lottie
        className='success-lottie'
        path="/assets/lottie/success.json"
        autoplay={true}
        repeatCount={0}
        onAnimationEnd={handleAnimationEnd}
        speed={2}
      />
    )}

    {/* 如果是微信，用新的 Canvas */}
    {process.env.TARO_ENV === 'weapp' && (
      <Canvas
        id='lottie-canvas'
        type='2d'
        className='success-lottie' 
      />
    )}

    <Text className={showText ? 'success-text visible' : 'success-text'}>
      平安打卡成功!
    </Text>
  </> 
)}
    </View>
  )
}