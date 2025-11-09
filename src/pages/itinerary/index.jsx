import { useState, useEffect } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'

// 1. 引入你的所有子组件
import ItineraryForm from '../../components/ItineraryForm/index.alipay'
import ItineraryCard from '../../components/ItineraryCard'

// 2. 引入这个页面的样式
import './index.scss'

// 3. 准备一份假的行程列表数据 (用于后端接入前的测试)
const MOCK_DATA = [
  {
    id: 1,
    name: '国庆黄山徒步',
    returnTime: '2025/11/08 16:00', //
    hasCheckedIn: false,
    remarks: '备注1'
  },
  {
    id: 2,
    name: '九月份马里亚纳海沟海钓',
    returnTime: '2025/09/05 18:00', //
    hasCheckedIn: true, // 这个是“已结束”状态
    remarks: '备注2'
  },
  {
    id: 3,
    name: '测试超时',
    returnTime: '2025/11/06 10:00', // (假设这是个过去的时间)
    hasCheckedIn: false, // 这个是“已超时”状态
    remarks: '备注3'
  }
]


export default function ItineraryListPage() {
  
  // --- 4. 页面核心状态 ---
  const [itineraryList, setItineraryList] = useState([]) // 行程列表
  const [isFormOpen, setIsFormOpen] = useState(false) // 浮层“开关”
  const [editingData, setEditingData] = useState(null) // 正在编辑的数据

  // --- ❗ 后端交互点 #1: 页面加载 ---
  useEffect(() => {
    // TODO: 替换成 Taro.request 从你的 API 获取数据
    console.log('TODO: 从后端 GET /api/itinerary 获取行程列表...')
    // ---------------------------------------------
    // (在后端完成前，我们先用假数据)
    setItineraryList(MOCK_DATA) 
    
    // 监听 "自定义Tab Bar" 的 "加号" 按钮的点击
    Taro.eventCenter.on('showNewItineraryModal', handleOpenNewForm)
    
    // 页面卸载时，清除监听
    return () => {
      Taro.eventCenter.off('showNewItineraryModal', handleOpenNewForm)
    }
  }, []) // 空数组 [] 确保只在页面加载时执行一次

  // (可选) 监听浮层开关，自动隐藏/显示 Tab Bar
  useEffect(() => {
    if (isFormOpen) {
      Taro.hideTabBar({ animation: true })
    } else {
      Taro.showTabBar({ animation: true })
    }
  }, [isFormOpen])
  
  // --- ❗ 后端交互点 #2: 确认打卡 (最关键！) ---
  // (这个函数会通过 props 传递给 ItineraryCard，再传递给 CheckInButton)
  const handleCheckIn = (id) => {
    // ---------------------------------------------
    console.log(`TODO: 发送 PATCH 请求到 /api/itinerary/${id}/checkin`)
    console.log('告诉后端：这个人已经安全打卡了！')
    // ---------------------------------------------
    
    // (模拟前端更新)
    setItineraryList(prevList => 
      prevList.map(item => 
        item.id === id ? { ...item, hasCheckedIn: true } : item
      )
    )
  }
  
  // --- ❗ 后端交互点 #3: 保存 (新建或修改) ---
  const handleSave = (formData) => {
    if (editingData) {
      // 修改模式
      // ---------------------------------------------
      console.log(`TODO: 发送 PATCH/PUT 请求到 /api/itinerary/${editingData.id}`, formData)
      // ---------------------------------------------
      // (模拟)
      setItineraryList(prevList => 
        prevList.map(item => 
          item.id === editingData.id ? { ...item, ...formData } : item
        )
      )
    } else {
      // 新建模式
      // ---------------------------------------------
      console.log('TODO: 发送 POST 请求到 /api/itinerary', formData)
      // ---------------------------------------------
      // (模拟)
      const newItem = { ...formData, id: Date.now(), hasCheckedIn: false }
      setItineraryList(prevList => [newItem, ...prevList]) // 新的放最上面
    }
    setIsFormOpen(false) // 关闭浮层
    setEditingData(null)
  }

  // --- ❗ 后端交互点 #4: 删除 ---
  const handleDelete = () => {
    if (!editingData) return
    // ---------------------------------------------
    console.log(`TODO: 发送 DELETE 请求到 /api/itinerary/${editingData.id}`)
    // ---------------------------------------------
    // (模拟)
    setItineraryList(prevList => 
      prevList.filter(item => item.id !== editingData.id)
    )
    setIsFormOpen(false) // 关闭浮层
    setEditingData(null)
  }

  // --- 浮层控制函数 (这部分不涉及后端) ---
  
  // A. 打开“新建”浮层 (由 Tab Bar 的 "加号" 触发)
  const handleOpenNewForm = () => {
    setEditingData(null) // 传入 null 代表“新建”
    setIsFormOpen(true)
  }
  
  // B. 打开“修改”浮层 (由卡片的“编辑”按钮触发)
  const handleOpenEditForm = (itinerary) => {
    setEditingData(itinerary) // 传入行程数据代表“修改”
    setIsFormOpen(true)
  }

  // C. 关闭浮层
  const handleCloseForm = () => {
    setIsFormOpen(false)
    setEditingData(null) // 清空正在编辑的数据
  }


  return (
    <View className='page-container'>
      {/* --- 5. 渲染卡片列表 --- */}
      <View className='card-list'>
        {itineraryList.map(item => (
          <ItineraryCard
            key={item.id}
            itinerary={item}
            // "编辑"按钮的回调：
            onEdit={() => handleOpenEditForm(item)}
            // "打卡"按钮的回调：
            onCheckIn={() => handleCheckIn(item.id)}
          />
        ))}
      </View>

      {/* --- 6. 渲染浮层 (它默认是隐藏的) --- */}
      <ItineraryForm
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        onSave={handleSave}
        onDelete={handleDelete}
        initialData={editingData} 
      />
      
      {/* --- ❗ 后端核心逻辑 (来自 image_313708.png) ---
        *
        * 你图片中的“紧急联系人逻辑” (发短信、AI打电话)
        * 100% 是【后端】的工作！
        *
        * 你的 App (前端) 唯一要做的，就是“打卡” (交互点 #2)。
        *
        * 后端需要一个“定时任务”(Cron Job)，每分钟检查数据库：
        * "SELECT * FROM itineraries 
        * WHERE returnTime < (NOW() - 10 minutes)  // "行程结束后10分钟内"
        * AND hasCheckedIn = false"
        *
        * 如果后端查到了这样的行程，【后端】就会开始执行
        * “逻辑1、2、3”（打电话、发短信）。
        *
        * 你的 `handleCheckIn` 就是在告诉后端：“不要对我执行这个任务！”
      --- */}
    </View>
  )
}