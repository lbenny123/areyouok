import { useState, useEffect } from 'react' 
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

// 1. 引入所有需要的 API 接口
import { 
  getJourneys, createJourney, updateJourney, deleteJourney, completeJourney, // 行程相关
  getTodayCheckInStatus, completeTodayCheckIn, getUserProfile // 🆕 平安打卡相关
} from '../../services/api';

import ItineraryForm from '../../components/ItineraryForm/index.alipay'
import ItineraryCard from '../../components/ItineraryCard'
import CheckInOverlay from '../../components/CheckInOverlay'    
import CustomTabBar from '../../customize-tab-bar'
import './index.scss'

const STORAGE_KEY_LAST_CHECKIN_TIME = 'lastCheckInTime';

export default function ItineraryListPage() {
  
  // 页面状态
  const [itineraryList, setItineraryList] = useState([]) 
  const [isFormOpen, setIsFormOpen] = useState(false) 
  const [editingData, setEditingData] = useState(null) 
  const [showOverlay, setShowOverlay] = useState(false)
  const [showCheckedInBanner, setShowCheckedInBanner] = useState(false)
  const [checkInStatus, setCheckInStatus] = useState('checking');

  // ==========================================
  // 1. 行程列表数据加载
  // ==========================================
  const loadData = async () => {
    try {
      // 顶部显示加载转圈，不干扰用户操作
      Taro.showNavigationBarLoading();
      
      const res = await getJourneys();
      // 兼容处理数据结构
      const list = res.data?.data ? res.data.data : (res.data || []);
      
      const formattedList = list.map(item => ({
        id: item.id,
        name: item.title, 
        // 时间格式处理: 2025-11-08T16:00... -> 2025-11-08 16:00
        returnTime: item.expected_return_time ? item.expected_return_time.replace('T', ' ').substring(0, 16) : '',
        hasCheckedIn: item.status === 'ended', 
        remarks: item.note
      }));
      
      setItineraryList(formattedList);
      Taro.hideNavigationBarLoading();
    } catch (e) {
      console.error('加载失败', e);
      Taro.hideNavigationBarLoading();
    }
  };

  useEffect(() => {
    loadData(); // 初始化加载
    
    // 监听 TabBar 加号事件
    Taro.eventCenter.on('showNewItineraryModal', handleOpenNewForm)
    return () => {
      Taro.eventCenter.off('showNewItineraryModal', handleOpenNewForm)
    }
  }, [])

 // ==========================================
  // 2. 平安打卡核心逻辑 (简化版)
  // ==========================================
  
  const checkOpenFormSignal = () => {
    const shouldOpenModal = Taro.getStorageSync('openItineraryModal');
    if (shouldOpenModal === true) {
      handleOpenNewForm(); 
      Taro.removeStorageSync('openItineraryModal'); 
    }
  }

  // 🆕 这里的逻辑变简单了：只负责“检查”，不负责“执行”
  const checkPeaceStatus = async () => {
    try {
      const profileRes = await getUserProfile();
      const settings = profileRes.data?.data?.settings || profileRes.data?.settings || {};
      
      if (!settings.daily_check_in_enabled) {
        checkOpenFormSignal(); 
        return;
      }

      const res = await getTodayCheckInStatus();
      const statusData = res.data?.data || res.data || {};

      if (statusData.status === 'pending') {
        // ⚡️ 核心：发现没打卡，直接显示浮层
        // 浮层组件挂载后，会自动触发它内部的 useEffect 去打卡
        setShowOverlay(true);
        setShowCheckedInBanner(false);
      } else if (statusData.status === 'done') {
        setShowOverlay(false);
        setShowCheckedInBanner(true);
        checkOpenFormSignal(); 
      } else {
        checkOpenFormSignal();
      }

    } catch (e) {
      console.error('查询状态失败', e);
      checkOpenFormSignal();
    }
  };

  useDidShow(() => {
    checkPeaceStatus();
  })

  // 🆕 当浮层动画播放完毕，通知父组件“结束了”
  const handleOverlayClose = () => {
    console.log('收到组件关闭信号');
    setShowOverlay(false);          // 1. 卸载浮层
    setShowCheckedInBanner(true);   // 2. 显示顶部横幅
    
    // 3. 记录一下本地时间 (可选)
    Taro.setStorageSync(STORAGE_KEY_LAST_CHECKIN_TIME, Date.now());
    
    checkOpenFormSignal();          // 4. 继续检查加号
  }
  // ==========================================
  // 3. 行程报备操作 (增删改查)
  // ==========================================

  // 行程归来打卡
  const handleCheckIn = async (id) => { 
    try {
      Taro.showLoading({ title: '打卡中...' });
      await completeJourney(id); 
      Taro.hideLoading();
      Taro.showToast({ title: '打卡成功', icon: 'success' });
      loadData(); 
    } catch (e) {
      Taro.hideLoading();
      Taro.showToast({ title: '打卡失败', icon: 'none' });
    }
  }
  
  // 保存行程 (新增/修改)
  const handleSave = async (formData) => { 
    try {
      Taro.showLoading({ title: '保存中...' });
      
      // 格式化时间为 ISO8601
      let isoTime = formData.returnTime;
      if (isoTime && isoTime.includes(' ') && !isoTime.includes('T')) {
          isoTime = isoTime.replace(' ', 'T') + ':00+08:00'; 
      }

      const payload = {
        title: formData.name,
        expected_return_time: isoTime, 
        note: formData.remarks
      };

      if (editingData) {
        await updateJourney(editingData.id, payload); 
      } else {
        await createJourney(payload); 
      }
      
      Taro.hideLoading();
      Taro.showToast({ title: '保存成功', icon: 'success' });
      
      handleCloseForm();
      loadData(); 
    } catch (e) {
      Taro.hideLoading();
      Taro.showToast({ title: '保存失败', icon: 'none' });
    }
  }

  // 删除行程
  const handleDelete = async () => { 
    if (!editingData) return
    try {
      Taro.showLoading({ title: '删除中...' });
      await deleteJourney(editingData.id); 
      Taro.hideLoading();
      Taro.showToast({ title: '已删除', icon: 'success' });
      
      handleCloseForm();
      loadData(); 
    } catch (e) {
      Taro.hideLoading();
      Taro.showToast({ title: '删除失败', icon: 'none' });
    }
  }

  // ==========================================
  // 4. UI 控制 (浮层开关)
  // ==========================================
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
      {/* 如果你之前写了 <CustomNavbar />，记得加在这里 */}
      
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
        <CheckInOverlay onClose={handleOverlayClose} />
      )}

      <CustomTabBar />
    </View>
  )
}