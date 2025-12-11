import { useState, useEffect, useRef } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss' // 确保引用了下面的 CSS

// 倒计时格式化函数 (保持不变)
const formatRemainingTime = (ms) => {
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
  
  // 状态 1: 用户手指是否按在屏幕上
  const [isLongPressing, setIsLongPressing] = useState(false)
  // 状态 2: 🆕 是否正在请求接口 (防止蓄力条回退的关键)
  const [isProcessing, setIsProcessing] = useState(false)
  // 状态 3: 是否触发了庆祝动画
  const [celebrated, setCelebrated] = useState(false)

  const timerRef = useRef(null)
  const longPressTriggered = useRef(false)

  // 1. 倒计时 Effect (保持不变)
  useEffect(() => {
    if (!returnTime) return;
    const targetTime = new Date(returnTime.replace(/-/g, '/')).getTime()
    
    const updateRemaining = () => {
      const diff = targetTime - Date.now()
      setRemainingMs(diff)
    }
    
    updateRemaining() 
    const timer = setInterval(updateRemaining, 1000) 
    
    return () => {
      clearInterval(timer)
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [returnTime])

  // 2. 监听完成状态，重置 processing
  useEffect(() => {
    if (hasCheckedIn) {
      setIsProcessing(false) // API 成功返回，解除锁定，转为 completed 状态
    }
  }, [hasCheckedIn])

  const isCompleted = hasCheckedIn 
  const isPending = remainingMs > 0 && !isCompleted 
  const isOverdue = remainingMs <= 0 && !isCompleted 

  const clearPressTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  // --- 触摸事件逻辑 ---

  const handleTouchStart = () => {
    if (isCompleted || isProcessing) return // 如果已完成或正在处理，忽略点击
    
    longPressTriggered.current = false
    setIsLongPressing(true) // 开始动画
    clearPressTimer()
    
    timerRef.current = setTimeout(() => {
      // ⏱️ 800ms 到了！
      longPressTriggered.current = true 
      
      // 🛠️ 关键修复：
      // 设置 processing 为 true，这样即使下面 setIsLongPressing(false) 了，
      // 只要 processing 是 true，CSS 依然会保持蓄力条满格。
      setIsProcessing(true) 
      setIsLongPressing(false)
      
      Taro.vibrateShort()
      onCheckIn() // 调用父组件 API
      setCelebrated(true) // 准备播放庆祝动画
      
    }, 800)
  }
  
  const handleTouchEnd = () => {
    if (isCompleted) return
    clearPressTimer()
    setIsLongPressing(false) // 手指松开，取消按压状态
    
    // 如果没有触发长按 (且不是在处理中)，提示用户
    if (longPressTriggered.current === false && !isProcessing) {
      if (isPending || isOverdue) {
        Taro.showToast({ title: '请长按进行打卡', icon: 'none' })
      }
    }
  }

  const handleTouchMove = () => {
    if (isCompleted || isProcessing) return
    clearPressTimer()
    setIsLongPressing(false)
  }
  
  // --- 动态计算 UI ---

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

  // 🛠️ 关键逻辑：
  // 只要 (正在按) 或者 (正在请求API)，都加上 longpressing 类
  // 这保证了 API 请求期间，蓄力条保持 100% 不回退
  if (isLongPressing || isProcessing) {
    buttonClass += ' longpressing'
  }

  // 播放庆祝动画
  if (hasCheckedIn && celebrated) {
    buttonClass += ' is-celebrating'
  }

  return (
    <View
      className={buttonClass}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onTouchMove={handleTouchMove}
      hoverClass='none' // 我们自己管理样式，禁用默认 hover
    >
      <Text>{buttonText}</Text>
    </View>
  )
}