import { useState, useEffect, useRef, useCallback } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss'

// ... (formatRemainingTime 函数不变，你的是对的) ...
const formatRemainingTime = (ms) => {
  // ... (代码同上)
  if (ms <= 0) return '0分钟'
  const totalSeconds = Math.floor(ms / 1000)
  const days = Math.floor(totalSeconds / (3600 * 24))
  const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  if (days > 0) {
    const parts = []
    parts.push(`${days}天`)
    if (hours > 0) parts.push(`${hours}小时`)
    return parts.join('')
  }
  if (hours > 0) {
    const parts = []
    parts.push(`${hours}小时`)
    if (minutes > 0) parts.push(`${minutes}分钟`)
    return parts.join('')
  }
  if (minutes > 0) return `${minutes}分钟`
  if (totalSeconds > 0) return '1分钟'
  return '0分钟'
}


export default function CheckInButton({ returnTime, hasCheckedIn, onCheckIn }) {
  
  const [remainingMs, setRemainingMs] = useState(0)
  const [isLongPressing, setIsLongPressing] = useState(false)
  
  const [celebrated, setCelebrated] = useState(false)

  const timerRef = useRef(null)
  const longPressTriggered = useRef(false)

  // 倒计时 Effect
  useEffect(() => {
    const targetTime = new Date(returnTime.replace(/-/g, '/')).getTime()
    
    const updateRemaining = () => {
      const diff = targetTime - Date.now()
      setRemainingMs(diff)

      if (diff <= 0) {
        clearInterval(timer)
      }
    }
    
    updateRemaining() 

    const timer = setInterval(updateRemaining, 1000) 
    
    return () => {
      clearInterval(timer)
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [returnTime])

  const isCompleted = hasCheckedIn 
  const isPending = remainingMs > 0 && !isCompleted 
  const isOverdue = remainingMs <= 0 && !isCompleted 

  const clearPressTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  // 按下时：开始蓄力动画，并启动计时器
  const handleTouchStart = () => {
    if (isCompleted) return
    
    longPressTriggered.current = false
    setIsLongPressing(true)
    clearPressTimer()
    
    timerRef.current = setTimeout(() => {
      longPressTriggered.current = true 
      setIsLongPressing(false)
      
      Taro.vibrateShort()
      onCheckIn() 
    //   Taro.showToast({ title: '打卡成功！', icon: 'success', duration: 1500 })
      
      setCelebrated(true)
      
    }, 800)
  }
  
  // ... (handleTouchEnd 和 handleTouchMove 不变) ...
  const handleTouchEnd = () => {
    if (isCompleted) return
    clearPressTimer()
    setIsLongPressing(false)
    if (longPressTriggered.current === false) {
      if (isPending || isOverdue) {
        Taro.showToast({ title: '请长按进行打卡', icon: 'none' })
      }
    }
  }
  const handleTouchMove = () => {
    if (isCompleted) return
    clearPressTimer()
    setIsLongPressing(false)
  }
  

  // ... (动态计算 UI 逻辑) ...
  let buttonText = '加载中...'
  let buttonClass = 'checkin-button'
  
  if (isCompleted) {
    buttonText = '已完成'
    buttonClass += ' completed'
  } else if (isOverdue) {
    buttonText = '归来打卡 (已超时)'
    buttonClass += ' overdue'
  } else if (isPending) {
    buttonText = `归来打卡 (剩余 ${formatRemainingTime(remainingMs)})`
    buttonClass += ' pending'
  }

  if (isLongPressing) {
    buttonClass += ' longpressing'
  }

  // ‼️ 关键 3: (加回来了) 应用庆祝动画的类
  // (当父组件也确认“已完成”时，才播放动画)
  if (hasCheckedIn && celebrated) {
    buttonClass += ' is-celebrating'
  }

  // --- 5. 渲染 ---
  return (
    <View
      className={buttonClass}
      
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onTouchMove={handleTouchMove}
      
      hoverClass='none'
      hoverStayTime={800}   
    >
      <Text>{buttonText}</Text>
    </View>
  )
}