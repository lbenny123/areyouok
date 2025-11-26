import { useState, useEffect } from 'react'
import { View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss'

export default function CustomTabBar() {
  
  // 1. 状态：需要知道当前激活的是哪个 Tab
  const [activeTab, setActiveTab] = useState('itinerary')
  const [isHidden, setIsHidden] = useState(false);

  // 2. 监听路由变化，自动更新高亮状态
  useEffect(() => {
    Taro.eventCenter.on('tabBarStatus', (status) => {
      // status.hide 为 true 时，设置 isHidden 为 true
      setIsHidden(status.hide);
    });
    Taro.eventCenter.on('TaroRouterChange', (router) => {
      const path = router.path.replace('/', '') // 获取当前页面路径
      
      // 检查路径是否包含我们的 Tab 页面
      if (path.includes('itinerary')) {
        setActiveTab('itinerary')
      } else if (path.includes('profile')) {
        setActiveTab('profile')
      }
    })
    
    // (可选) 立即执行一次，获取初始状态
    try {
      const pages = Taro.getCurrentPages()
      const currentPage = pages[pages.length - 1]
      const path = currentPage.route
      if (path.includes('itinerary')) setActiveTab('itinerary')
      else if (path.includes('profile')) setActiveTab('profile')
    } catch (e) {}
   return () => {
      Taro.eventCenter.off('tabBarStatus');
    };

  }, [])


  // 3. 事件：切换 Tab 页面
  const handleSwitchTab = (pageUrl) => {
    Taro.switchTab({ url: pageUrl })
  }

  // 4. 事件：点击“+”按钮
  const handleOpenNewModal = () => {
  
    if (activeTab === 'itinerary') {
      Taro.eventCenter.trigger('showNewItineraryModal')
      
    } else {
      
      Taro.switchTab({ url: '/pages/itinerary/index' })
      Taro.setStorageSync('openItineraryModal', true)
    }
  }
  

  return (
    // 5. 渲染：(结构要和你图片一致)
    <View className={`tab-bar-container ${isHidden ? 'hidden' : ''}`}>
      <View className='tab-bar-wrapper'>
        {/* 按钮 1: 行程报备 */}
        <View 
          className={`tab-item ${activeTab === 'itinerary' ? 'active' : ''}`}
          onClick={() => handleSwitchTab('/pages/itinerary/index')}
        >
          {/* 你需要一个 icon-clock 图标 */}
          <View className='iconfont icon-checkin' />
        </View>

        {/* 按钮 2: 中间的“+”按钮 */}
        <View className='plus-button-wrapper'>
          <View className='plus-button' onClick={handleOpenNewModal}>
            {/* 你需要一个 icon-plus 图标 */}
            <View className='iconfont icon-add' />
          </View>
        </View>

        {/* 按钮 3: 我的 */}
        <View 
          className={`tab-item ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => handleSwitchTab('/pages/profile/index')}
        >
          {/* 你需要一个 icon-profile 图标 */}
          <View className='iconfont icon-yonghu1' />
        </View>
      </View>
    </View>
  )
}