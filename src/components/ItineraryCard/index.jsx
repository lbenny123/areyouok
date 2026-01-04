import { View, Text } from '@tarojs/components'
import './index.scss'
import CheckInButton from '../CheckInButton'

export default function ItineraryCard({ 
  itinerary, 
  onEdit, 
  onCheckIn,
  isLoading // 接收父组件的 loading
}) {
  const { name, returnTime, hasCheckedIn } = itinerary

  return (
    <View className='itinerary-card'>
      <View className='card-header'>
        <Text className='card-name'>{name}</Text>
         <View className='edit-button-wrapper' onClick={onEdit}>
          <View className='iconfont icon-edit' />
        </View>
      </View>
      <Text className='card-time'>归来时间：{returnTime}</Text>
       
      <View className='card-bottom-section'>
        {/* 透传 props */}
        <CheckInButton
          returnTime={returnTime}
          hasCheckedIn={hasCheckedIn}
          onCheckIn={onCheckIn}
          loading={isLoading} 
        />
      </View>
    </View>
  )
}