import { useState, useEffect } from 'react' 
import { View, Text, Image } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro' 

import { 
  getJourneys, createJourney, updateJourney, deleteJourney, completeJourney, 
  getTodayCheckInStatus, getUserProfile 
} from '../../services/api';

import ItineraryForm from '../../components/ItineraryForm/index.alipay'
import ItineraryCard from '../../components/ItineraryCard'
import CheckInOverlay from '../../components/CheckInOverlay'    
import CustomTabBar from '../../customize-tab-bar/index'
import './index.scss'

const STORAGE_KEY_LAST_CHECKIN_TIME = 'lastCheckInTime';

// 🛠️ 辅助函数：安全调用友盟埋点
// 防止本地开发或其他情况下 uma 不存在导致报错
const track = (eventId, params = {}) => {
  if (Taro.uma && typeof Taro.uma.trackEvent === 'function') {
    Taro.uma.trackEvent(eventId, params);
  } else {
     console.log('recode failed: ', { eventId, params });
  };
};

/**
 * 行程列表页面
 * 展示用户的行程列表，提供新建、编辑、删除行程的功能
 * 同时处理每日平安打卡的逻辑
 */
export default function ItineraryListPage() {
  
  // --- 1. 页面状态 ---
  const [itineraryList, setItineraryList] = useState([]) // 行程列表数据
  const [isFormOpen, setIsFormOpen] = useState(false) // 是否打开行程表单浮层
  const [editingData, setEditingData] = useState(null) // 当前编辑的行程数据（null表示新建）
  const [showOverlay, setShowOverlay] = useState(false) // 是否显示平安打卡浮层
  const [showCheckedInBanner, setShowCheckedInBanner] = useState(false) // 是否显示已打卡横幅
  const [isFirstLoad, setIsFirstLoad] = useState(true) // 是否首次加载

  // 状态拆分：防止重复提交和加载状态
  const [isFormSubmitting, setIsFormSubmitting] = useState(false)
  const [loadingCardId, setLoadingCardId] = useState(null)

  /**
   * 加载行程列表数据
   * @param {boolean} showLoadingToast 是否显示加载 Toast
   */
  const loadData = async (showLoadingToast = false) => {
    try {
      if (showLoadingToast) {
        Taro.showLoading({ title: '加载行程...' })
      } else {
        Taro.showNavigationBarLoading()
      }

      // 调用 API 获取行程列表
      const res = await getJourneys();
      
      const list = res.data?.data ? res.data.data : (res.data || []);

      // 🟢 埋点优化: 行程列表加载 - 成功
      // 增加: 加载到的条目数量，判断是否为空列表
      track('trip_list_load', { 
        status: 'success', 
        item_count: list.length,
        is_empty: list.length === 0
      });
      
      // 格式化数据以适配 UI 组件
      const formattedList = list.map(item => ({
        id: item.id,
        name: item.title, 
        returnTime: item.expected_return_time ? item.expected_return_time.replace('T', ' ').substring(0, 16) : '',
        hasCheckedIn: item.status === 'ended', 
        remarks: item.note
      }));
      setItineraryList(formattedList);
    } catch (e) {
      console.error('加载失败', e);
      
      // 🟢 埋点优化: 行程列表加载 - 失败
      track('trip_list_load', { 
        status: 'fail',
        error_msg: e.message || 'network_error'
      });

      Taro.showToast({ title: '刷新失败', icon: 'none' })
    } finally {
      setIsFirstLoad(false); 
      Taro.hideLoading();
      Taro.hideNavigationBarLoading();
      Taro.stopPullDownRefresh(); 
    }
  };

  // --- 2. 生命周期与副作用 ---

  useEffect(() => {
    loadData(true);
    // 监听来自 TabBar 的新建行程事件
    Taro.eventCenter.on('showNewItineraryModal', handleOpenNewForm)
    return () => Taro.eventCenter.off('showNewItineraryModal', handleOpenNewForm)
  }, [])

  // 下拉刷新
  usePullDownRefresh(() => {
    loadData(false);
  })

  // --- 3. 平安打卡逻辑 ---

  /**
   * 检查是否有打开新建行程表单的信号
   * (通常用于从其他页面跳转过来直接打开新建表单)
   */
  const checkOpenFormSignal = () => {
    const shouldOpenModal = Taro.getStorageSync('openItineraryModal');
    if (shouldOpenModal === true) {
      handleOpenNewForm(); 
      Taro.removeStorageSync('openItineraryModal'); 
    }
  }

  /**
   * 检查每日平安打卡状态
   * 决定是否显示打卡浮层或已打卡横幅
   */
 const checkPeaceStatus = async () => {
    try {
      // 1. 获取用户配置
      const profileRes = await getUserProfile();
      const settings = profileRes.data?.data?.settings || profileRes.data?.settings || {};
      
      // 2.【核心修改】总开关检查
      if (!settings.daily_check_in_enabled) {
        
        // 🟢 埋点优化: 检查平安打卡开关状态 (Disabled)
        // 增加: 检查发生的小时数 (0-23)，分析用户活跃时段
        track('safety_check_status_view', { 
            status: 'disabled',
            check_hour: new Date().getHours() 
        });

        setShowOverlay(false);       
        setShowCheckedInBanner(false); 
        checkOpenFormSignal(); 
        return; 
      }

      // 🟢 埋点优化: 检查平安打卡开关状态 (Enabled)
      track('safety_check_status_view', { 
          status: 'enabled',
          check_hour: new Date().getHours()
      });

      // 3. 只有开关为 true 时，才去请求今天的打卡状态
      const res = await getTodayCheckInStatus();
      const statusData = res.data?.data || res.data || {}
      console.log('今日平安打卡状态：', statusData);

      // 4. 根据状态分发显示逻辑
      if (statusData.status === 'pending' || statusData.status === 'timeout') {
        // 未打卡/超时 -> 显示打卡弹窗
        console.log('需要打卡');
        // 🟢 埋点优化: 自动触发打卡浮层
        // 增加: 触发的具体API状态
        track('safety_check_overlay_trigger', { 
            reason: 'auto_prompt',
            api_status: statusData.status 
        });

        setShowOverlay(true);
        setShowCheckedInBanner(false);
      } else if (statusData.status === 'done') {
        // 已打卡
        setShowOverlay(false);
        setShowCheckedInBanner(true);
        console.log('今天已打卡');
        // 🟢 埋点优化: 展示已打卡横幅
        // 增加: 页面来源
        track('view_incentive_banner_show', { page: 'itinerary_list' });
        
        checkOpenFormSignal(); 
      } else {
        setShowOverlay(false);
        checkOpenFormSignal();
        console.log('打卡状态不在预期范围内。。。');

      }
    } catch (e) {
      console.error('检查平安打卡状态失败', e);
      setShowOverlay(false);
      checkOpenFormSignal();
    }
  };
  useDidShow(() => { checkPeaceStatus(); })

  /**
   * 处理平安打卡浮层关闭
   * 记录打卡时间并显示已打卡横幅
   */
  const handleOverlayClose = () => {
    // 🟢 埋点优化: 被动平安打卡成功
    // 增加: 打卡时间文本、来源页面
    track('safety_checkin_complete', { 
        type: 'auto_complete',
        page_source: 'itinerary_list',
        complete_time: new Date().toLocaleString()
    });

    setShowOverlay(false); setShowCheckedInBanner(true);   
    Taro.setStorageSync(STORAGE_KEY_LAST_CHECKIN_TIME, Date.now());
    checkOpenFormSignal();          
  }

  // --- 4. 行程操作逻辑 ---

  /**
   * 处理行程归来打卡
   * @param {string} id 行程ID
   */
  const handleCheckIn = async (id) => { 
    // 🟢 埋点优化: 点击归来打卡按钮
    // 增加: 点击时间
    track('trip_checkin_click', { 
        trip_id: id,
        click_time: new Date().toLocaleString()
    });

    setLoadingCardId(id);
    // 乐观更新：先在 UI 上标记为已打卡
    setItineraryList(prev => prev.map(item => 
      item.id === id ? { ...item, hasCheckedIn: true } : item
    ));

    try {
      await completeJourney(id);
      
      // 🟢 埋点优化: 归来打卡结果 - 成功
      track('trip_checkin_result', { status: 'success', trip_id: id });

      loadData(false); 
    } catch (e) {
      const errorMsg = e.message || 'unknown error';

      // 🟢 埋点优化: 归来打卡结果 - 失败
      track('trip_checkin_result', { status: 'fail', trip_id: id, error_msg: errorMsg });

      // 失败回滚
      setItineraryList(prev => prev.map(item => 
        item.id === id ? { ...item, hasCheckedIn: false } : item
      ));
      Taro.showToast({ title: '打卡失败，请重试', icon: 'none' });
    } finally {
      setLoadingCardId(null);
    }
  }
  
  /**
   * 保存行程（新建或编辑）
   * @param {object} formData 表单数据
   */
  const handleSave = async (formData) => { 
    if (isFormSubmitting) return;

    // 确定是新建还是编辑
    const actionType = editingData ? 'edit' : 'create';

    // 🟢 埋点优化: 提交行程意图
    // 增加: 是否填写了备注、是否填写了返回时间
    track('trip_submit_attempt', { 
        type: actionType,
        has_remark: !!formData.remarks,
        has_return_time: !!formData.returnTime
    });

    setIsFormSubmitting(true);
    
    try {
      Taro.showLoading({ title: '保存中...', mask: true });
      
      // 格式化时间为 ISO 格式
      let isoTime = formData.returnTime || '';
      if (isoTime) {
          isoTime = isoTime.replace(/\//g, '-');
          if (isoTime.includes(' ') && !isoTime.includes('T')) {
              isoTime = isoTime.replace(' ', 'T') + ':00+08:00'; 
          }
      }
      const payload = { title: formData.name, expected_return_time: isoTime, note: formData.remarks };
      
      let newId = null; // 用于埋点记录新建时的ID

      if (editingData) {
        // --- 编辑逻辑 ---
        await updateJourney(editingData.id, payload);
        
        // 乐观更新列表
        setItineraryList(prevList => prevList.map(item => {
          if (item.id === editingData.id) {
            return {
              ...item, 
              name: formData.name, 
              returnTime: formData.returnTime || item.returnTime, 
              remarks: formData.remarks 
            }
          }
          return item;
        }));

      } else {
        // --- 新建逻辑 ---
        const res = await createJourney(payload); 
        newId = res.data?.data?.id || res.data?.id; 
      }
      
      // 🟢 埋点优化: 提交行程结果 - 成功
      // 增加: 最终的ID、是否有备注
      track('trip_submit_result', { 
        status: 'success', 
        type: actionType,
        trip_id: editingData ? editingData.id : (newId || 'unknown'),
        has_remark: !!formData.remarks,

      });

      Taro.showToast({ title: '保存成功', icon: 'success' });
      handleCloseForm();
      
      loadData(false); 

    } catch (e) {
      Taro.hideLoading();
      const errorMsg = e.data?.error?.message || '保存失败';
      
      // 🟢 埋点优化: 提交行程结果 - 失败
      track('trip_submit_result', { 
        status: 'fail', 
        type: actionType,
        error_msg: errorMsg
      });

      console.log('保存失败详情:', errorMsg);
    } finally {
      setIsFormSubmitting(false);
    }
  }

  /**
   * 删除行程
   */
  const handleDelete = async () => { 
    if (!editingData || isFormSubmitting) return
    setIsFormSubmitting(true);
    
    const deletingId = editingData.id; // 暂存 ID 用于埋点

    try {
      Taro.showLoading({ title: '删除中...', mask: true });
      await deleteJourney(deletingId); 
      
      // 🟢 埋点优化: 删除行程结果 - 成功
      // 增加: 时间戳
      track('trip_delete_result', { 
          status: 'success', 
          trip_id: deletingId,
          timestamp: Date.now() 
      });

      // 乐观更新：从列表中移除
      setItineraryList(prev => prev.filter(item => item.id !== deletingId));

      Taro.showToast({ title: '已删除', icon: 'success' });
      handleCloseForm();
      loadData(false); 
    } catch (e) {
      const errorMsg = e.message || 'delete failed';
      
      // 🟢 埋点优化: 删除行程结果 - 失败
      track('trip_delete_result', { status: 'fail', trip_id: deletingId, error_msg: errorMsg });

      Taro.hideLoading();
      Taro.showToast({ title: '删除失败', icon: 'none' });
    } finally {
      setIsFormSubmitting(false);
    }
  }

  // --- 5. 弹窗控制逻辑 ---

  const handleOpenNewForm = () => {
    // 🟢 埋点优化: 打开新建浮层
    // 增加: 当前已有的行程数量 (判断是否在已有行程基础上继续添加)
    track('trip_create_float_open', { 
        type: 'create',
        current_list_size: itineraryList.length 
    });

    // 隐藏 TabBar 以便全屏显示浮层
    Taro.eventCenter.trigger('tabBarStatus', { hide: true })
    setEditingData(null); setIsFormOpen(true);
  }

  const handleOpenEditForm = (itinerary) => {
    // 🟢 埋点优化: 打开编辑浮层
    track('trip_create_float_open', { 
        type: 'edit', 
        trip_id: itinerary.id 
    });

    Taro.eventCenter.trigger('tabBarStatus', { hide: true })
    setEditingData(itinerary); setIsFormOpen(true);
  }

  const handleCloseForm = () => {
    // 🟢 埋点优化: 关闭行程浮层
    // 仅在表单开启状态下记录
    if (isFormOpen) { 
        track('trip_form_close', { action: 'cancel', page_source: 'itinerary_list' });
    }

    // 恢复 TabBar 显示
    Taro.eventCenter.trigger('tabBarStatus', { hide: false })
    setIsFormOpen(false); setEditingData(null);
  }
  
  const isEmpty = itineraryList.length === 0;

  if (isFirstLoad) {
    return <View className='page-container' />
  }

  return (
    <View className={`page-container ${isEmpty ? 'is-empty-page' : ''}`}>
      
      {/* 已打卡横幅 */}
      {showCheckedInBanner && (
        <View className='peace-checkin-banner'>
          <Text className='iconfont icon-damuzhi' />
          <Text className='text'>今天已经平安打卡</Text>
        </View>
      )}

      {/* 空状态展示 */}
      {isEmpty ? (
        <View className='empty-state-container'>
          <View className='empty-icon-wrapper'>
            <Image src={require('../../assets/images/map.png')} className='empty-logo' mode='aspectFit' />
          </View>
          <Text className='empty-title'>开启您的第一次报备</Text>
          <Text className='empty-desc'>还没有行程报备哦~ {'\n'} 点击下方 <Text className='highlight'>“+”号按钮</Text> 立即创建</Text>
          <View className='guide-arrow-wrapper'>
             <Text>点这里</Text>
             <View className='iconfont icon-arrdown' />
          </View>
        </View>
      ) : (
        /* 行程列表 */
        <View className='card-list'>
          {itineraryList.map(item => (
            <ItineraryCard
              key={item.id}
              itinerary={item}
              onEdit={() => handleOpenEditForm(item)}
              onCheckIn={() => handleCheckIn(item.id)}
              isLoading={loadingCardId === item.id} 
            />
          ))}
        </View>
      )}

      {/* 行程表单浮层（新建/编辑） */}
      <ItineraryForm
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        onSave={handleSave}
        onDelete={handleDelete}
        initialData={editingData}
        isLoading={isFormSubmitting} 
      />
      
     {/* 平安打卡浮层 */}
     {showOverlay && <CheckInOverlay onClose={handleOverlayClose} />}
     <CustomTabBar />
    </View>
  )
}