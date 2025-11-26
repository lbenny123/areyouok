// src/pages/check-in/index.jsx

import React, { useState, useEffect } from 'react'
import { View, Text, Lottie } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss'

// 1. 替换成你的“打卡成功”Lottie JSON
// 提醒：这个域名 'lottie.host' 必须加入你的服务器白名单！
const LOTTIE_SUCCESS_PATH = 'https://lottie.host/2b210db2-883b-43fe-a294-115ac7760b4e/slzUXWGmMh.json'

// 2. 动画播放完毕后，等待 2 秒 (2000 毫秒)
const REDIRECT_WAIT_TIME = 2000 

// 3. 最终跳转的页面
const REDIRECT_PAGE = '/pages/itinerary/index' 
const TEXT_APPEAR_DELAY = 500
export default function CheckInPage() {
  
  // 状态： 'checking' (打卡中) | 'success' (打卡成功)
  // (已从 .tsx 转换为 .jsx: 去掉了 TypeScript 类型)
  const [status, setStatus] = useState('checking')
  const [showText, setShowText] = useState(false)

  // 4. 'useEffect' 会在页面加载时自动运行一次
  useEffect(() => {
    
    // --- 模拟“自动打卡”API ---
    console.log('开始自动打卡...')
    // (在这里写你真实的 Taro.request 打卡 API)
    // 我们用 setTimeout 模拟 1.5 秒的网络请求
    const checkInTimer = setTimeout(() => {
      console.log('打卡 API 成功！')
      
      // 5. 当 API 成功后，更新状态
      setStatus('success') 
      
    }, 1500); // 模拟 1.5 秒的打卡时间
    
    return () => {
      clearTimeout(checkInTimer);
    }
  }, []) 
  useEffect(() => {
    let textTimer = null;
    
    if (status === 'success') {
      textTimer = setTimeout(() => {
        console.log('显示打卡成功文字');
        setShowText(true);
      }, TEXT_APPEAR_DELAY); // 0.5 秒后
    }
    
    return () => {
      // 清除定时器
      if (textTimer) {
        clearTimeout(textTimer);
      }
    }
  }, [status])

  // 6. Lottie 动画播放结束时，Taro 会调用这个函数
  const handleAnimationEnd = () => {
    console.log('Lottie 动画播放完毕。')
    
    // 7. 开始“停留几秒”的等待
    setTimeout(() => {
      console.log('等待结束，跳转到行程报备页...')
    
      Taro.redirectTo({
            url: '/pages/itinerary/index'
          })
      
    }, REDIRECT_WAIT_TIME); // 等待 2 秒
  }

  return (
    // 'check-in-page' 样式会把所有内容居中并偏上
    <View className='check-in-page'>
      
      {/* 状态一：打卡中... */}
      {status === 'checking' && (
        <Text className='status-text'>打卡中...</Text>
      )}
      
      {/* 状态二：打卡成功 */}
      {status === 'success' && (
        <>
          <Lottie
            className='success-lottie'
            path={LOTTIE_SUCCESS_PATH}
            autoplay={true}      // 自动播放
            repeatCount={0}      // 0 = 只播放一次
            onAnimationEnd={handleAnimationEnd} // 播放完毕时调用函数
            speed={1.5}
          />
          
          {/* “打卡成功”的文字，会和 Lottie 一起出现 */}
          {/* 'success-text' 样式会给它一个淡入动画 */}
          <Text className={showText ? 'success-text visible' : 'success-text'}>
            平安打卡成功!
          </Text>
        </>
      )}
      
    </View>
  )
}