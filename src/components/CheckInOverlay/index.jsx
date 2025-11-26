// src/pages/check-in/index.jsx
import React, { useState, useEffect } from 'react'
import { View, Text, Lottie } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss' // 导入组件自己的 scss
  
// src/components/CheckInOverlay/index.jsx
import { completeTodayCheckIn } from '../../services/api'; // 1. 引入接口

// --- (所有常量保持不变) ---
const LOTTIE_SUCCESS_PATH = 'https://lottie.host/2b210db2-883b-43fe-a294-115ac7760b4e/slzUXWGmMh.json'
const REDIRECT_WAIT_TIME = 2000 // 停留 2 秒
const FADE_OUT_TIME = 500       // 淡出 0.5 秒
const TEXT_APPEAR_DELAY = 500 // 文字延迟 0.5 秒

// 1. (关键) 接收一个 onClose prop
export default function CheckInOverlay(props) {
  
  // --- (所有 state 保持不变) ---
  const [status, setStatus] = useState('checking')
  const [showText, setShowText] = useState(false)
  const [isFadingOut, setIsFadingOut] = useState(false)

  // --- (所有 useEffect 保持不变) ---


// ...

  // 模拟自动打卡 -> 改为 -> 真实自动打卡
  useEffect(() => {
    // 定义一个异步函数
    const doCheckIn = async () => {
      try {
        // 2. 调用真实后端接口
        await completeTodayCheckIn(); 
        console.log('打卡 API 成功！');
        
        // 3. 成功后切换状态，播放动画
        setStatus('success'); 
      } catch (e) {
        console.error('打卡失败', e);
        // 如果失败了，建议直接关闭，或者显示失败状态
        if (props.onClose) props.onClose(); 
      }
    };

    // 执行
    doCheckIn();

    // 注意：删除了之前的 setTimeout，现在靠 API 响应速度决定快慢
  }, []);

  // 同步文字
  useEffect(() => {
    let textTimer = null;
    if (status === 'success') {
      textTimer = setTimeout(() => {
        console.log('显示打卡成功文字');
        setShowText(true);
      }, TEXT_APPEAR_DELAY);
    }
    return () => {
      if (textTimer) clearTimeout(textTimer);
    }
  }, [status]) 

  // --- (handleAnimationEnd 已修改) ---
  const handleAnimationEnd = () => {
    console.log('Lottie 动画播放完毕。')
    
    // 停留
    setTimeout(() => {
      console.log('停留结束，开始淡出...')
      setIsFadingOut(true) // 触发 .fading-out 样式
      
      // 在淡出动画结束后 (FADE_OUT_TIME)，调用 onClose
      setTimeout(() => {
        console.log('淡出完毕，通知父组件关闭我');
        
        // 2. (关键) 不再跳转, 而是调用父组件传来的函数
        if (props.onClose) {
          props.onClose();
        }
        
      }, FADE_OUT_TIME); 
      
    }, REDIRECT_WAIT_TIME);
  }

 const overlayClassName = `check-in-overlay ${isFadingOut ? 'fading-out' : ''}`

  return (
    <View className={overlayClassName}>
      
      {status === 'checking' && (
        <Text className='status-text'>打卡中...</Text>
      )}
      
      {status === 'success' && (
        <>
          <Lottie
            className='success-lottie'
            path={LOTTIE_SUCCESS_PATH}
            autoplay={true}
            repeatCount={0}
            onAnimationEnd={handleAnimationEnd}
            speed={2}
          />
          <Text className={showText ? 'success-text visible' : 'success-text'}>
            平安打卡成功!
          </Text>
        </>
      )}
      
    </View>
  )
}