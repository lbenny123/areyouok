import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss'

// 1. 引入你昨天刚完成的按钮组件！
import CheckInButton from '../CheckInButton'

/**
 * ItineraryCard 组件 (行程报备卡片)
 * * @param {object} itinerary - (必须) 行程数据对象
 * (e.g., { id: 1, name: '国庆黄山徒步', returnTime: '2025/10/03 16:00', hasCheckedIn: false })
 * @param {() => void} onEdit - (必须) 点击“编辑”按钮时的回调
 * @param {() => void} onCheckIn - (必须) 打卡成功时的回调 (会传递给 CheckInButton)
 */
export default function ItineraryCard({ itinerary, onEdit, onCheckIn }) {
  
  // 2. 从 prop 中解构出行程数据
  const { name, returnTime, hasCheckedIn } = itinerary

  return (
    // 3. 卡片根容器
    <View className='itinerary-card'>
      
      {/* 4. 卡片上半部分：文字 + 编辑按钮 */}
      <View className='card-header'>
        {/* 文字内容 */}
        <Text className='card-name'>{name}</Text>
         <View className='edit-button-wrapper' onClick={onEdit}>
          <View className='iconfont icon-edit' />
        </View>
         </View>
         <Text className='card-time'>归来时间：{returnTime}</Text>
       
     
      
      {/* 5. 卡片下半部分：打卡按钮 */}
      <View className='card-bottom-section'>
        {/*
         * 在这里“装上”你昨天写的按钮！
         * 我们把父组件传来的 onCheckIn “透传”给它
        */}
        <CheckInButton
          returnTime={returnTime}
          hasCheckedIn={hasCheckedIn}
          onCheckIn={onCheckIn}
        />
      </View>
    </View>
  )
}