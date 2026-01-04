// src/components/CheckInOverlay/index.jsx
import React, { useState, useEffect, useRef } from 'react'
import { View, Text, Lottie } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { completeTodayCheckIn } from '../../services/api'; 
import './index.scss'

export default function CheckInOverlay(props) {
  // 1. 初始即为成功状态，让激励动画瞬间播放 [cite: 184, 185]
  const [status, setStatus] = useState('success') 
  const [showText, setShowText] = useState(false)
  const [isFadingOut, setIsFadingOut] = useState(false)

  // 记录请求状态，防止在未成功时自动关闭
  const isApiDone = useRef(false)

  // 封装打卡请求逻辑，方便重试
  const doCheckIn = async () => {
    try {
      await completeTodayCheckIn(); 
      isApiDone.current = true;
      console.log('打卡 API 成功！');
    } catch (e) {
      console.error('打卡失败', e);
      // 失败时提示用户 [cite: 100]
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
    doCheckIn(); // 组件挂载立即执行打卡 [cite: 10]
  }, []);

  // 同步文字显示逻辑 (保持不变)
  useEffect(() => {
    let textTimer = null;
    if (status === 'success') {
      textTimer = setTimeout(() => {
        setShowText(true);
      }, 500); 
    }
    return () => { if (textTimer) clearTimeout(textTimer); }
  }, [status]) 

  // 动画结束处理
  const handleAnimationEnd = () => {
    console.log('Lottie 动画播放完毕。')
    
    // 只有当 API 成功返回后，才启动“停留并淡出”的销毁逻辑
    // 这样可以防止请求还没结果或者请求失败时，浮层就自己消失了
    const checkAndClose = () => {
      if (isApiDone.current) {
        setTimeout(() => {
          setIsFadingOut(true); 
          setTimeout(() => {
            if (props.onClose) props.onClose();
          }, 300); 
        }, 800); 
      } else {
        // 如果动画播完请求还没好，每隔 500ms 轮询一次状态
        setTimeout(checkAndClose, 300);
      }
    };

    checkAndClose();
  }

  const overlayClassName = `check-in-overlay ${isFadingOut ? 'fading-out' : ''}`

  return (
    <View className={overlayClassName}>
      {status === 'success' && (
        <>
          <Lottie
            className='success-lottie'
            path="/assets/lottie/success.json"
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