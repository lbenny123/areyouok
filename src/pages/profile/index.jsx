import { useState } from 'react'
import { View, Text, Switch } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import './index.scss'

import CustomModal from '../../components/CustomModal'
import CustomTabBar from '../../customize-tab-bar'
import CheckInOverlay from '../../components/CheckInOverlay'

// 1. 引入 API 接口
import { 
  getUserProfile, 
  updateSettings, // 注意：确保你在 api.js 导出了这个名字，对应 PUT /v1/users/me/settings
  deleteUser 
} from '../../services/api'

export default function ProfilePage() {
  
  // --- 1. 页面状态 ---
  
  // 用户信息状态
  const [userInfo, setUserInfo] = useState({
    nickname: '加载中...', // 初始占位符
    phone: ''
  })

  // 剩余次数状态
  const [remainingCalls, setRemainingCalls] = useState(0)

  // 平安打卡开关的状态
  const [peaceCheckIn, setPeaceCheckIn] = useState(false) 
  
  // 版本号 (静态)
  const version = 'V0.0.1'

  // --- 弹窗状态 ---
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isContactModalOpen, setIsContactModalOpen] = useState(false)

  //平安打卡浮层状态
  const [isSafetyLayerOpen, setIsSafetyLayerOpen] = useState(false)
  
  // --- 2. 数据加载逻辑 ---

  // 每次页面显示时获取最新数据
  useDidShow(() => {
    loadProfileData()
  })

  const loadProfileData = async () => {
    try {
      const res = await getUserProfile()
      // 根据之前的文档截图，数据结构应该是 res.data.data
      const data = res.data.data || {}
      
      // A. 设置用户信息 (优先显示昵称，没有则显示脱敏手机号)
      setUserInfo({
        nickname: data.nickname || data.phone?.number_masked || '用户',
        phone: data.phone?.number_masked
      })

      // B. 设置剩余次数 (取 voice_balance)
      if (data.quotas) {
        setRemainingCalls(data.quotas.sms_balance )
      }

      // C. 设置平安打卡开关
      if (data.settings) {
        setPeaceCheckIn(data.settings.daily_check_in_enabled)
      }
      
      // 📊 [埋点] 页面曝光，带上剩余次数作为用户标签
     if (Taro.uma) {
        Taro.uma.trackEvent('view_profile_page', { 
            calls_left: data.quotas?.voice_balance || 0,
            is_safety_on: data.settings?.daily_check_in_enabled ? 'on' : 'off' 
        });
      }
    } catch (error) {
      console.error('加载用户信息失败', error)
      // 可以选择是否提示用户，或者静默失败
    }
  }
  
  // --- 3. 事件处理器 ---

  // A. 切换平安打卡开关 (带乐观更新)
  const handleTogglePeace = async (e) => {
    const newValue = e.detail.value
    
    if (Taro.uma) {
      Taro.uma.trackEvent('safety_switch_toggle', { 
          action: newValue ? 'on' : 'off' 
      });
    }

    // 1. 乐观更新
    setPeaceCheckIn(newValue)

    // 👇 [新增] 核心逻辑：如果是开启操作 (true)，则显示浮层
    if (newValue === true) {
      setIsSafetyLayerOpen(true)
    }

    try {
      await updateSettings({
        daily_check_in_enabled: newValue
      })
    } catch (error) {
      if (Taro.uma) Taro.uma.trackEvent('safety_switch_fail');
      Taro.showToast({ title: '设置失败，请重试', icon: 'none' })
      
      // 失败回滚
      setPeaceCheckIn(!newValue)
      // 👇 [新增] 如果失败了，顺便把浮层关掉（防止卡在页面上）
      setIsSafetyLayerOpen(false) 
    }
  }

  // B. 确认删除账号 (真实逻辑)
  const handleConfirmDelete = async () => {
    try {
      Taro.showLoading({ title: '正在注销...' })
      console.log('Deleting user account...')
      
      // 1. 调用后端接口
      await deleteUser()

      // 📊 [埋点] 用户真的走了
      if (Taro.uma) Taro.uma.trackEvent('account_delete_confirm');

      console.log('User account deleted successfully.')
      Taro.hideLoading()
      setIsDeleteModalOpen(false) // 关闭弹窗

      // 2. 清除本地缓存 (Token 等)
      Taro.clearStorageSync()

      // 3. 提示并跳转
      Taro.showToast({ title: '感谢您的使用', icon: 'none', duration: 1500 })
      
      setTimeout(() => {
        // reLaunch 关闭所有页面，跳转到登录页，防止用户按返回键回来
        Taro.reLaunch({ url: '/pages/login/index' }) 
      }, 1500)

    } catch (error) {
      Taro.hideLoading()
      console.error('注销失败', error)
      Taro.showToast({ title: '操作失败，请联系客服', icon: 'none' })
    }
  }

  // --- 纯前端跳转/展示逻辑 ---

  const goToContacts = () => {

    // 📊 [新增埋点] 点击联系人设置
    if (Taro.uma) Taro.uma.trackEvent('profile_click_contacts');
    Taro.navigateTo({
      url: '/pages/contacts/index?mode=edit' 
    })
  }
  
  const goToAgreement = () => {

    // 📊 [新增埋点] 点击隐私协议
    if (Taro.uma) Taro.uma.trackEvent('profile_click_privacy');
    Taro.navigateTo({
      url: '/pages/agreement/index'
    })
  }

  const showRemainingCallsInfo = () => {

    // 📊 [埋点] 对额度感兴趣 (潜在付费用户)
    if (Taro.uma) Taro.uma.trackEvent('quota_tip_click');

    Taro.showModal({
      title: '次数消耗说明',
      content: '每次通知短信消耗0.1次紧急联系次数，每次紧急外呼电话消耗1次外呼次数。内测版暂不支持增加外呼次数，请及时打卡或者仅在必要时使用本产品功能，避免额外的次数浪费。',
      showCancel: false,
      confirmText: '知道了'
    })
  }
  
  const showPeaceCheckInInfo = () => {

    // 📊 [新增埋点] 点击平安打卡说明
    if (Taro.uma) Taro.uma.trackEvent('profile_click_safety_info');
    
    Taro.showModal({
      title: '平安打卡',
      content: '开启平安打卡后，如果您在当天20:00前未打卡，系统会发送短信提醒您在21:00前完成打卡', 
      showCancel: false,
      confirmText: '知道了'
    })
  }

  return (
  <View className='profile-container'>
    
    {/* 1. 用户信息卡片 (独立的卡片) */}
    <View className='user-card-island'>
      {/* 背景用你的青鸟渐变 */}
      <View className='user-card-bg' /> 
      
      <View className='user-content'>
        <View className='avatar'>
          <View className='iconfont icon-yonghu1' /> 
        </View>
        <View className='text-info'>
          <Text className='username'>{userInfo.nickname || '未登录'}</Text>
          <Text className='subtitle'>开启你的平安守护</Text>
        </View>
      </View>
    </View>

    {/* 2. 功能列表卡片 (保持不变，只是位置变了) */}
    <View className='options-card'>
        {/* --- 第一组：重要功能 --- */}
        <View className='option-item'>
          <View className='option-left'>
            <View className='icon-wrapper'>
              <View className='iconfont icon-info' onClick={showPeaceCheckInInfo} />
            </View>
            <Text className='option-label'>平安打卡</Text>
          </View>
          <Switch 
            className='option-switch'
            checked={peaceCheckIn} 
            onChange={handleTogglePeace} 
            color="#0EA5E9" // 青鸟蓝
          />
        </View>

        <View className='option-item' onClick={goToContacts}>
           <View className='option-left'>
            <Text className='option-label'>紧急联系人设置</Text>
          </View>
          <View className='iconfont icon-arrow-right' />
        </View>

        <View className='option-item'>
           <View className='option-left'>
              <Text className='option-label'>剩余紧急联系次数</Text>
           </View>
           <View className='option-right-content'>
              <Text className='info-text'>{remainingCalls}</Text>
              <View className='iconfont icon-info' onClick={showRemainingCallsInfo} />
           </View>
        </View>
        
        {/* --- 分割线 (视觉留白) --- */}
        <View className='divider-space' />

        {/* --- 第二组：通用功能 --- */}
        <View className='option-item' onClick={goToAgreement}>
          <Text className='option-label'>隐私协议</Text>
          <View className='iconfont icon-arrow-right' />
        </View>

        <View className='option-item' onClick={() => setIsContactModalOpen(true)}>
          <Text className='option-label'>联系我们</Text>
          <View className='iconfont icon-arrow-right' />
        </View>
        
        <View className='option-item'>
          <Text className='option-label'>当前版本</Text>
          <Text className='info-text'>{version}</Text>
        </View>

         {/* 删除账号 (红色) */}
         <View className='option-item delete-item' onClick={() => setIsDeleteModalOpen(true)}>
          <Text className='option-label delete-text'>删除账号</Text>
        </View>

      </View>
      {/* 删除确认弹窗 */}
      <CustomModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          // 📊 [埋点] 取消删除账号
          if (Taro.uma) Taro.uma.trackEvent('account_delete_cancel');
           setIsDeleteModalOpen(false)} 
          }
        title=""
        content={"这个操作将清除您的所有用\n户数据、退出登陆并且无法\n恢复，您确认要删除您的账号吗？"}
        confirmText="确认"
        cancelText="取消"
        confirmType="danger" 
        confirmMode="longpress" 
        onConfirm={handleConfirmDelete} // 绑定了真实的删除逻辑
        onConfirmClick={() => {
          // 📊 [埋点] 用户误操作，点击了短按确认删除
           if (Taro.uma) Taro.uma.trackEvent('account_delete_click_short');
        }}
      />
      
      {/* 联系方式弹窗 */}
      <CustomModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        title="" 
        content={"我们的邮箱是: areyouok@deepalgo.cn\n欢迎联系,我们会定期查看和\n回复邮件"}
        confirmText="确认"
        confirmType="primary" 
        confirmMode="click" 
        onConfirm={() => setIsContactModalOpen(false)} 
      />
      
      <CustomTabBar />
    </View>
  )
}