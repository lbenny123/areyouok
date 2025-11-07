import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import CheckInButton from '../../components/CheckInButton'
import './index.scss'

/**
 * 格式化 Date 对象为 'YYYY/MM/DD HH:MM' 字符串
 * @param {Date} date - Date 对象
 * @returns {string}
 */
const formatLocalDate = (date) => {
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  const hour = date.getHours().toString().padStart(2, '0')
  const minute = date.getMinutes().toString().padStart(2, '0')
  
  // 关键：使用 YYYY/MM/DD HH:MM 格式
  // 这会被 new Date() 正确解析为本地时间
  return `${year}/${month}/${day} ${hour}:${minute}`
}

/**
 * CheckInButton 简单测试页面 (已修复 Bug)
 */
export default function CheckinTestPage() {
  
  // --- 1. 准备 3 种状态 (使用新的 formatLocalDate) ---
  
  // 状态 A: “未结束” (Pending)
  // 模拟一个 1 小时后的本地时间
  const futureDate = new Date(2025, 10, 7, 2, 0, 0)
  const futureTime = formatLocalDate(futureDate)
  
  const [isCheckedInA, setIsCheckedInA] = useState(false)

  // 状态 B: “已超时” (Overdue)
  // 模拟一个 1 小时前的本地时间
  const pastDate = new Date(Date.now() - 3600 * 1000)
  const pastTime = formatLocalDate(pastDate)
  
  const [isCheckedInB, setIsCheckedInB] = useState(false)
  
  // 状态 C: “已结束” (Completed)
  // (使用 pastTime，并设置 hasCheckedIn={true})


  return (
    <View className='test-container'>
      <Text className='header'>CheckInButton 状态测试</Text>

      {/* --- 1. 测试“未结束”状态 --- */}
      <View className='test-case'>
        <Text className='case-label'>状态 1：未结束 (可长按)</Text>
        <CheckInButton
          returnTime={futureTime} // 传入 "2025/11/06 02:41" (本地)
          hasCheckedIn={isCheckedInA}
          onCheckIn={() => setIsCheckedInA(true)} 
        />
      </View>
      
      {/* --- 2. 测试“已超时”状态 --- */}
      <View className='test-case'>
        <Text className='case-label'>状态 2：已超时 (可长按)</Text>
        <CheckInButton
          returnTime={pastTime} // 传入 "2025/11/06 00:41" (本地)
          hasCheckedIn={isCheckedInB}
          onCheckIn={() => setIsCheckedInB(true)} 
        />
      </View>
      
      {/* --- 3. 测试“已结束”状态 --- */}
      <View className='test-case'>
        <Text className='case-label'>状态 3：已结束 (不可点)</Text>
        <CheckInButton
          returnTime={pastTime}
          hasCheckedIn={true} // 关键：写死为 true
          onCheckIn={() => {}} 
        />
      </View>

      <Text className='info-text'>*长按 0.5s 触发打卡*</Text>
    </View>
  )
}