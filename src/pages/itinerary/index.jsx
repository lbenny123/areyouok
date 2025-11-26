// src/pages/itinerary/index.jsx



import { useState, useEffect } from 'react' 
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

import ItineraryForm from '../../components/ItineraryForm/index.alipay'
import ItineraryCard from '../../components/ItineraryCard'
import CheckInOverlay from '../../components/CheckInOverlay'    
import './index.scss'

// 存储 KEY
const STORAGE_KEY_PEACE_CHECKIN = 'peaceCheckinEnabled'
const STORAGE_KEY_LAST_CHECKIN_TIME = 'lastCheckInTime'
// 测试数据
const MOCK_DATA = [
  { id: 1, name: '国庆黄山徒步', returnTime: '2025/11/08 16:00', hasCheckedIn: false, remarks: '备注1' },
  { id: 2, name: '九月份马里亚纳海沟海钓', returnTime: '2025/09/05 18:00', hasCheckedIn: true, remarks: '备注2' },
  { id: 3, name: '测试超时', returnTime: '2025/11/06 10:00', hasCheckedIn: false, remarks: '备注3' }
]

export default function ItineraryListPage() {
  
  const checkOpenFormSignal = () => {
    console.log('ItineraryPage: 检查“+”号暗号...');
    const shouldOpenModal = Taro.getStorageSync('openItineraryModal');
    
    if (shouldOpenModal === true) {
      console.log('ItineraryPage: 发现“+”号暗号，打开行程浮层');
      handleOpenNewForm(); // 打开表单
      Taro.removeStorageSync('openItineraryModal'); // (关键) 用完即焚
    }
  }
  // 页面状态
  const [itineraryList, setItineraryList] = useState([]) 
  const [isFormOpen, setIsFormOpen] = useState(false) 
  const [editingData, setEditingData] = useState(null) 
  const [showOverlay, setShowOverlay] = useState(false)
  const [showCheckedInBanner, setShowCheckedInBanner] = useState(false)

  // 页面加载：获取行程列表
  useEffect(() => {
    console.log('加载行程列表...')
    setItineraryList(MOCK_DATA) 
    
    Taro.eventCenter.on('showNewItineraryModal', handleOpenNewForm)
    return () => {
      Taro.eventCenter.off('showNewItineraryModal', handleOpenNewForm)
    }
  }, [])

  // 页面显示：处理平安打卡逻辑

  useDidShow(() => {
    
    // --- 【调试开关】 ---
    // 改成 'animation' 来强制看动画
    // 改成 'banner'    来强制看 Banner
    // 改成 'none'      来使用“生产环境”逻辑
    const DEBUG_MODE = 'none';
    
    if (DEBUG_MODE === 'animation') {
      console.log('【调试模式】：强制显示打卡浮层！');
      setShowOverlay(true);
      setShowCheckedInBanner(false);
      return; // 调试动画时，直接退出
    }
    
    if (DEBUG_MODE === 'banner') {
      console.log('【调试模式】：强制显示“已打卡”Banner！');
      setShowOverlay(false);
      setShowCheckedInBanner(true);
      return; // 调试 Banner 时，直接退出
    }
    
    // --- 【生产环境逻辑】 (当 DEBUG_MODE = 'none') ---

    // 1. 检查“平安打卡”总开关
    const peaceCheckinEnabled = Taro.getStorageSync(STORAGE_KEY_PEACE_CHECKIN) || false
    const lastCheckInTime = Taro.getStorageSync(STORAGE_KEY_LAST_CHECKIN_TIME) || 0

    if (!peaceCheckinEnabled) {
      // 总开关没开
      setShowCheckedInBanner(false)
      
      // (关键) 既然不需要平安打卡，我们就去检查“+”号暗号
      checkOpenFormSignal();
      return // 退出
    }
    
    // 2. 检查“平安打卡”时间
    const now = Date.now()
    let lastBoundary = new Date()
    if (lastBoundary.getHours() < 21) {
      lastBoundary.setDate(lastBoundary.getDate() - 1)
    }
    lastBoundary.setHours(21, 0, 0, 0)
    
    if (lastCheckInTime < lastBoundary.getTime()) {
      // --- 3. (高优先级) 需要“平安打卡” ---
      console.log('useDidShow: 触发平安打卡浮层');
      setShowOverlay(true)
      setShowCheckedInBanner(false)
      // (注意：我们在这里 *不* 检查“+”号暗号，等待动画结束后再检查)
      
    } else {
      // --- 4. (低优先级) 今天已打卡 ---
      console.log('useDidShow: 今天已打卡');
      setShowOverlay(false)
      setShowCheckedInBanner(true)
      
      // (关键) 既然不需要平安打卡，我们就去检查“+”号暗号
      checkOpenFormSignal();
    }
  })
  
  
  // 平安打卡完成
  const handleCheckInFinish = () => {
    setShowOverlay(false)
    console.log('确认打卡...')
    Taro.setStorageSync(STORAGE_KEY_LAST_CHECKIN_TIME, Date.now())
    setShowCheckedInBanner(true)
  }

  // 行程打卡
  const handleCheckIn = (id) => {
    console.log(`行程 ${id} 打卡...`)
    setItineraryList(prevList => 
      prevList.map(item => 
        item.id === id ? { ...item, hasCheckedIn: true } : item
      )
    )
  }
  
  // 保存行程
  const handleSave = (formData) => {
    if (editingData) {
      console.log(`编辑行程 ${editingData.id}...`)
      setItineraryList(prevList => 
        prevList.map(item => 
          item.id === editingData.id ? { ...item, ...formData } : item
        )
      )
    } else {
      console.log('新增行程...')
      const newItem = { ...formData, id: Date.now(), hasCheckedIn: false }
      setItineraryList(prevList => [newItem, ...prevList])
    }
    handleCloseForm()
  }

  // 删除行程
  const handleDelete = () => {
    if (!editingData) return
    console.log(`删除行程 ${editingData.id}...`)
    setItineraryList(prevList => 
      prevList.filter(item => item.id !== editingData.id)
    )
    handleCloseForm()
  }

  // 浮层控制
  const handleOpenNewForm = () => {
    Taro.eventCenter.trigger('tabBarStatus', { hide: true })
    setEditingData(null)
    setIsFormOpen(true)
  }

  const handleOpenEditForm = (itinerary) => {
    Taro.eventCenter.trigger('tabBarStatus', { hide: true })
    setEditingData(itinerary)
    setIsFormOpen(true)
  }

  const handleCloseForm = () => {
    Taro.eventCenter.trigger('tabBarStatus', { hide: false })
    setIsFormOpen(false)
    setEditingData(null)
  }

  return (
    <View className='page-container'>
      
      {showCheckedInBanner && (
        <View className='peace-checkin-banner'>
          <Text className='iconfont icon-damuzhi' />
          <Text className='text'>今天已经平安打卡</Text>
        </View>
      )}

      <View className='card-list'>
        {itineraryList.map(item => (
          <ItineraryCard
            key={item.id}
            itinerary={item}
            onEdit={() => handleOpenEditForm(item)}
            onCheckIn={() => handleCheckIn(item.id)}
          />
        ))}
      </View>

      <ItineraryForm
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        onSave={handleSave}
        onDelete={handleDelete}
        initialData={editingData}
      />
      
      {showOverlay && (
        <CheckInOverlay onClose={handleCheckInFinish} />
      )}
      
    </View>
  )
}