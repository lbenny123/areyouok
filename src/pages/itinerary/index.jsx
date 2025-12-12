import { useState, useEffect } from 'react' 
import { View, Text,Image } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

// 1. 引入所有需要的 API 接口
import { 
  getJourneys, createJourney, updateJourney, deleteJourney, completeJourney, // 行程相关
  getTodayCheckInStatus, completeTodayCheckIn, getUserProfile // 🆕 平安打卡相关
} from '../../services/api';

import ItineraryForm from '../../components/ItineraryForm/index.alipay'
import ItineraryCard from '../../components/ItineraryCard'
import CheckInOverlay from '../../components/CheckInOverlay'    
import CustomTabBar from '../../customize-tab-bar/index'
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
      // ✅ 埋点：行程列表加载成功
      if (Taro.uma) Taro.uma.trackEvent('trip_list_load', { status: 'success',item_count: list.length });


   
      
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
      
      // ✅ 埋点：行程列表加载失败
      if (Taro.uma) Taro.uma.trackEvent('trip_list_load', { status: 'fail' });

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
      
      
      // ✅ 埋点：检查平安打卡开关状态
      const isEnabled = !!settings.daily_check_in_enabled;
      if (Taro.uma) Taro.uma.trackEvent('safety_check_status_view', { status: isEnabled ? 'enabled' : 'disabled' });


      if (!settings.daily_check_in_enabled) {
        checkOpenFormSignal(); 
        return;
      }

      const res = await getTodayCheckInStatus();
      const statusData = res.data?.data || res.data || {};

      if (statusData.status === 'pending') {
        // ⚡️ 核心：发现没打卡，直接显示浮层
        // 浮层组件挂载后，会自动触发它内部的 useEffect 去打卡

        // ✅ 埋点：自动触发打卡浮层
        if (Taro.uma) Taro.uma.trackEvent('safety_check_overlay_trigger', { reason: 'auto_prompt' });
        setShowOverlay(true);
        setShowCheckedInBanner(false);
      } else if (statusData.status === 'done') {

        //✅ 埋点：展示已打卡横幅
        if (Taro.uma) Taro.uma.trackEvent('view_incentive_banner_show', {});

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

    // ✅ 埋点：被动平安打卡成功
    if (Taro.uma) Taro.uma.trackEvent('safety_checkin_complete', { type: 'auto_complete' });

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
    // ✅ 埋点：用户点击行程报备打卡按钮
    if (Taro.uma) Taro.uma.trackEvent('trip_checkin_click', { trip_id: id });
    try {
      Taro.showLoading({ title: '打卡中...' });
      await completeJourney(id); 
      Taro.hideLoading();
      // ✅ 埋点：归来打卡成功
      if (Taro.uma) Taro.uma.trackEvent('trip_checkin_result', { status: 'success', trip_id: id });
      Taro.showToast({ title: '打卡成功', icon: 'success' });
      loadData(); 
    } catch (e) {
      Taro.hideLoading();
      // ✅ 埋点：归来打卡失败
      const errorMsg = e.data?.error?.message || '打卡失败';
      if (Taro.uma) Taro.uma.trackEvent('trip_checkin_result', { status: 'fail', trip_id: id, error_msg: errorMsg });
      Taro.showToast({ title: '打卡失败', icon: 'none' });
    }
  }
  
  // 保存行程 (新增/修改)
  // 保存行程 (新增/修改)
  const handleSave = async (formData) => { 

    const actionType = editingData ? 'edit' : 'create';
    
    // ✅ 埋点：提交意图 (作为分母)
    if (Taro.uma) {
      Taro.uma.trackEvent('trip_submit_attempt', { type: actionType });
    }
    let newTripId = editingData ? editingData.id : 'unknown_before_api'; // 初始化一个临时 ID
    let apiRes = null; // 用于存储 API 响应
    try {
      Taro.showLoading({ title: '保存中...' });
      
      let isoTime = formData.returnTime;
      
      // 🛠️ 关键修复：处理日期格式
      if (isoTime) {
          // 1. 将所有斜杠 / 替换为短横线 - (解决后端 500 报错的核心)
          isoTime = isoTime.replace(/\//g, '-');
          
          // 2. 补全 ISO 格式 (例如: "2025-12-05 12:00" -> "2025-12-05T12:00:00+08:00")
          if (isoTime.includes(' ') && !isoTime.includes('T')) {
              isoTime = isoTime.replace(' ', 'T') + ':00+08:00'; 
          }
      }

      const payload = {
        title: formData.name,
        expected_return_time: isoTime, 
        note: formData.remarks
      };

      if (editingData) {
        apiRes = await updateJourney(editingData.id, payload);
        console.log('Updated journey:', editingData.id);
      } else {
        apiRes = await createJourney(payload);
        newTripId = apiRes.data?.data?.id || apiRes.data?.id || 'id_not_found_in_res';
        console.log('Created new journey');
      }
      
      Taro.hideLoading();

      // ✅ 埋点：提交成功
      if (Taro.uma) {
        Taro.uma.trackEvent('trip_submit_result', { 
          status: 'success', 
          type: actionType,
          trip_id: newTripId, 
          has_remark: formData.remarks ? 'yes' : 'no' // ✅ 这是字符型 // 追踪是否填写了备注
        });
      }
      Taro.showToast({ title: '保存成功', icon: 'success' });
      
      handleCloseForm();
      loadData(); 
    } catch (e) {
      Taro.hideLoading();

      // ✅ 埋点：提交失败
      if (Taro.uma) {
        Taro.uma.trackEvent('trip_submit_result', { 
          status: 'fail', 
          type: actionType,
          error_msg: e.data?.error?.message || 'unknown_error',
        });
      }

      // ✅ 打印详细错误，方便调试
      console.error('保存报错详情:', e); 
      if (e.data) console.error('后端返回的错误信息:', e.data);

      const errorMsg = e.data?.error?.message || '保存失败';
      Taro.showToast({ title: errorMsg, icon: 'none' });
    }
  }

  // 删除行程
  const handleDelete = async () => { 
    if (!editingData) return
    try {
      Taro.showLoading({ title: '删除中...' });
      await deleteJourney(editingData.id); 

      // ✅ 埋点：删除成功
      if (Taro.uma) Taro.uma.trackEvent('trip_delete_result', { status: 'success', trip_id: editingData.id });
      Taro.hideLoading();
      Taro.showToast({ title: '已删除', icon: 'success' });
      
      handleCloseForm();
      loadData(); 
    } catch (e) {
      Taro.hideLoading();

      // ✅ 埋点：删除失败
      const errorMsg = e.data?.error?.message || '删除失败';
      if (Taro.uma) Taro.uma.trackEvent('trip_delete_result', { status: 'fail', trip_id: editingData.id, error_msg: errorMsg });
      console.error('删除失败详情:', e); // ✅ 加上日志，防止删除失败也找不到原因
      Taro.showToast({ title: '删除失败', icon: 'none' });
    }
  }


  // ==========================================
  // 4. UI 控制 (浮层开关)
  // ==========================================
  const handleOpenNewForm = () => {
    // ✅ 埋点：打开新建行程浮层
    if (Taro.uma) Taro.uma.trackEvent('trip_create_float_open', { type: 'create' });

    Taro.eventCenter.trigger('tabBarStatus', { hide: true })
    setEditingData(null)
    setIsFormOpen(true)
  }

  const handleOpenEditForm = (itinerary) => {
    // ✅ 埋点：打开编辑行程浮层 (从卡片进入)
    if (Taro.uma) Taro.uma.trackEvent('trip_create_float_open', { type: 'edit', trip_id: itinerary.id });

    Taro.eventCenter.trigger('tabBarStatus', { hide: true })
    setEditingData(itinerary)
    setIsFormOpen(true)
  }

  const handleCloseForm = () => {
    // ✅ 埋点：关闭浮层 (作为弃用统计)
    if (Taro.uma) Taro.uma.trackEvent('trip_form_close', { action: 'cancel' });

    Taro.eventCenter.trigger('tabBarStatus', { hide: false })
    setIsFormOpen(false)
    setEditingData(null)
  }
  const isEmpty = itineraryList.length === 2;

  return (
    <View className={`page-container ${isEmpty ? 'is-empty-page' : ''}`}>
      {/* 如果你之前写了 <CustomNavbar />，记得加在这里 */}
      
      {showCheckedInBanner && (
        <View className='peace-checkin-banner'>
          <Text className='iconfont icon-damuzhi' />
          <Text className='text'>今天已经平安打卡</Text>
        </View>
      )}

     {/* --- 核心修改：条件渲染 --- */}
      {isEmpty ? (
        // A. 如果没有行程，显示【青鸟引导页】
        <View className='empty-state-container'>
          {/* 1. 一个大图标/插画 */}
          <View className='empty-icon-wrapper'>
            <Image 
              src={require('../../assets/map.png')} 
              className='empty-logo' 
              mode='aspectFit'
            />
          </View>
          
          {/* 2. 温馨的文字提示 */}
          <Text className='empty-title'>开启您的第一次报备</Text>
          <Text className='empty-desc'>
            还没有行程报备哦~ {'\n'}
            点击下方 <Text className='highlight'>“+”号按钮</Text> 立即创建
          </Text>

          {/* 3. 一个跳动的箭头，指向底部的加号 */}
          <View className='guide-arrow-wrapper'>
             
             <Text>点这里</Text>
             <View className='iconfont icon-arrdown' />
          </View>
        </View>

      ) : (
        // B. 如果有行程，显示【卡片列表】(保持不变)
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
      )}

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