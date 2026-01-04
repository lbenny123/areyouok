import { useState, useEffect, useRef } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss' 

const formatRemainingTime = (ms) => {
  if (ms <= 0) return '0分钟'
  const totalSeconds = Math.floor(ms / 1000)
  const days = Math.floor(totalSeconds / (3600 * 24))
  const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  if (days > 0) return `${days}天...` 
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

export default function CheckInButton({ returnTime, hasCheckedIn, onCheckIn, loading }) {
  
  const [remainingMs, setRemainingMs] = useState(0)
  // 1. 手指是否按下
  const [isLongPressing, setIsLongPressing] = useState(false)
  // 2. 本地是否已蓄满 (填补 API 响应前的缝隙，实现无缝过渡)
  const [isCharged, setIsCharged] = useState(false)
  // 3. 是否庆祝过 (防止重复播放动画)
  const [celebrated, setCelebrated] = useState(false)

  const timerRef = useRef(null)
  const longPressTriggered = useRef(false)

  // 监听成功状态，重置所有锁
  useEffect(() => {
    if (hasCheckedIn) {
      setIsCharged(false) 
      setIsLongPressing(false)
    }
  }, [hasCheckedIn])

  // 倒计时逻辑
  useEffect(() => {
    if (!returnTime) return;
    const targetTime = new Date(returnTime.replace(/-/g, '/')).getTime()
    const updateRemaining = () => {
      setRemainingMs(targetTime - Date.now())
    }
    updateRemaining() 
    const timer = setInterval(updateRemaining, 1000) 
    return () => clearInterval(timer)
  }, [returnTime])

  const isCompleted = hasCheckedIn 
  const isPending = remainingMs > 0 && !isCompleted 
  const isOverdue = remainingMs <= 0 && !isCompleted 

  const handleTouchStart = () => {
    // 🔒 锁：已完成、正在请求、或者本地已蓄满等待中，都不许点
    if (isCompleted || loading || isCharged) return 
    
    longPressTriggered.current = false
    setIsLongPressing(true) 
    
    if (timerRef.current) clearTimeout(timerRef.current)
    
    timerRef.current = setTimeout(() => {
      longPressTriggered.current = true 
      
      // ⚡️ 蓄力完成！
      setIsCharged(true)      // 1. 本地立即锁死状态
      setIsLongPressing(false)// 2. 交给 isCharged 接管样式

      Taro.vibrateShort()
      onCheckIn() // 3. 发起请求
      setCelebrated(true) 
      
    }, 800)
  }
  
  const handleTouchEnd = () => {
    if (isCompleted || isCharged) return // 如果已蓄满，松手无效，等待 API 结果
    
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    
    setIsLongPressing(false)
    
    if (longPressTriggered.current === false && !loading && !isCharged) {
      if (isPending || isOverdue) {
        Taro.showToast({ title: '请长按进行打卡', icon: 'none' })
      }
    }
  }

  // ⚡️ 关键优化：手指滑动不中断逻辑
  const handleTouchMove = () => {
    // 空函数：允许用户按住后随意滑动手指，只要不松开就不中断
  }
  
  // --- UI 计算 ---
  let buttonText = '加载中...'
  let buttonClass = 'checkin-button'
  
  if (isCompleted) {
    buttonText = '已完成'
    buttonClass += ' completed'
  } else if (loading || isCharged) { 
    // 只要 API 在请求 OR 本地蓄满，都显示打卡中
    buttonText = '正在打卡...'
  } else if (isOverdue) {
    buttonText = '归来打卡 (已超时)'
    buttonClass += ' overdue'
  } else if (isPending) {
    buttonText = `归来打卡 (剩余 ${formatRemainingTime(remainingMs)})`
    buttonClass += ' pending'
  }

  // 样式状态锁：只要满足任一条件，保持蓄满样式
  if (isLongPressing || loading || isCharged) {
    buttonClass += ' longpressing'
  }
  
  // 呼吸动画：等待网络时显示
  if (isCharged || loading) {
    buttonClass += ' processing-pulse' 
  }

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
      hoverClass='none' 
    >
      <Text>{buttonText}</Text>
    </View>
  )
}