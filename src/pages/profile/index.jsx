import { useState } from 'react'
import { View, Text, Switch } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss'

import CustomModal from '../../components/CustomModal'
import CustomTabBar from '../../customize-tab-bar'


export default function ProfilePage() {
  
  // --- 1. 页面状态 ---
  // 平安打卡开关的状态
  const [peaceCheckIn, setPeaceCheckIn] = useState(false) 
  // TODO: (未来) 这些值应该从全局状态或 Taro.storage 获取
  const userName = '用户名用户名'
  const remainingCalls = 10
  const version = 'V0.0.1'

// --- ⬇️ 2. (新增) 弹窗的“开关”状态 ---
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isContactModalOpen, setIsContactModalOpen] = useState(false)
  
  // --- 2. 事件处理器 ---
  
  // --- 2. 事件处理器 ---

  // A. 跳转到“紧急联系人设置”页
  const goToContacts = () => {
    Taro.navigateTo({
      url: '/pages/contacts/index?mode=edit' // 复用“联系人设置页”
    })
  }
  
  // B. 跳转到“用户协议”页
  const goToAgreement = () => {
    // TODO: 你需要创建一个 /pages/agreement/index 页面
    Taro.navigateTo({
      url: '/pages/agreement/index'
    })
  }

  // C. 弹出“剩余次数”提示
  const showRemainingCallsInfo = () => {
    Taro.showModal({
      title: '次数消耗说明',
      content: '每次通知短信消耗0.1次紧急联系次数，每次紧急外呼电话消耗1次外呼次数。内测版暂不支持增加外呼次数，请及时打卡或者仅在必要时使用本产品功能，避免额外的次数浪费。',
      showCancel: false,
      confirmText: '知道了'
    })
  }
  
  // D. 弹出“删除账号”确认
  const showDeleteAccountModal = () => {
    setIsDeleteModalOpen(true) // 而是打开我们自己的组件
  
    // Taro.showModal({
    //   title: '确认删除',
    //   content: '这个操作将清除您的所有用户数据、退出登陆并且无法恢复，您确认要删除您的账号吗？', // (来自你的 MVP 文档)
    //   success: (res) => {
    //     if (res.confirm) {
    //       console.log('TODO: 用户确认删除，调用后端 API...')
    //       // TODO: 调用后端删除 API
    //       // TODO: 删除成功后，Taro.reLaunch 到登录页
    //     }
    //   }
    // })
  }
  const handleConfirmDelete = () => {
    // 架构层：【小程序层 (API)】 (模拟后端)
    console.log('TODO: 用户已长按确认，调用后端 API...')
    
    setIsDeleteModalOpen(false) // 关闭弹窗
    Taro.showToast({ title: '感谢您的使用', icon: 'none' }) //
  }

  // E. 弹出“联系我们”
  const showContactModal = () => {
   
    setIsContactModalOpen(true)
    
  }
  
  // F. 弹出“平安打卡”提示
  const showPeaceCheckInInfo = () => {
    Taro.showModal({
      title: '平安打卡',
      content: '开启平安打卡后，如果您在当天20:00前未打卡，系统会发送短信提醒您在21:00前完成打卡', 
      showCancel: false,
      confirmText: '知道了'
    })
  }

  return (
    <View className='profile-container'>
      {/* --- 用户信息 --- */}
      <View className='user-info-card'>
        <View className='avatar'>
          {/* 你需要一个 icon-profile 或 icon-user 图标 */}
          <View className='iconfont icon-yonghu1' /> 
        </View>
        <Text className='username'>{userName}</Text>
      </View>

      {/* --- 功能列表 (第1组) --- */}
      <View className='options-group'>
        {/* 平安打卡 */}
        <View className='option-item'>
          <View className='option-left'>
          <Text className='option-label'>平安打卡</Text>
  
            {/* 提示图标 */}
            <View className='iconfont icon-info' onClick={showPeaceCheckInInfo} />
            </View>
            {/* 开关 */}
            <Switch 
              className='option-switch'
              checked={peaceCheckIn} 
              onChange={(e) => setPeaceCheckIn(e.detail.value)} 
              color='#007AFF'
            />
        </View>

        {/* 紧急联系人设置 */}
        <View className='option-item' onClick={goToContacts}>
          <Text className='option-label'>紧急联系人设置</Text>
            <View className='iconfont icon-arrow-right' />
        </View>

        {/* 剩余次数 */}
        <View className='option-item'>
          <Text className='option-label'>剩余紧急联系次数: {remainingCalls}</Text>
          <View className='option-right'>
            <View className='iconfont icon-info' onClick={showRemainingCallsInfo} />
          </View>
        </View>
        {/* 隐私协议 */}
        <View className='option-item' onClick={goToAgreement}>
          <Text className='option-label'>隐私和用户服务协议</Text>

        </View>

        {/* 删除账号 */}
        <View className='option-item' onClick={showDeleteAccountModal}>
          <Text className='option-label delete-text'>删除账号并清空数据</Text>
        </View>

      {/* --- 功能列表 (第3组) --- */}
        {/* 当前版本 */}
        <View className='option-item'>
          <Text className='option-label'>当前版本: {version}</Text>
        </View>

        {/* 联系我们 */}
        <View className='option-item' onClick={showContactModal}>
          <Text className='option-label'>联系我们</Text>
        </View>
      </View>
      <CustomModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)} // 点击取消
        title=""
        content={"这个操作将清除您的所有用\n户数据、退出登陆并且无法\n恢复，您确认要删除您的账号吗？"}
        confirmText="确认"
        cancelText="取消"
        confirmType="danger" // 红色按钮
        confirmMode="longpress" // 必须长按
        onConfirm={handleConfirmDelete}
      />
      
      {/* 联系方式弹窗 */}
      <CustomModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        title="" // (设计图上没有标题)
        content={"我们的邮箱是: areyouok@deepalgo.cn\n欢迎联系,我们会定期查看和\n回复邮件"}
        confirmText="确认"
        confirmType="primary" // 蓝色按钮
        confirmMode="click" // (这个是普通点击)
        onConfirm={() => setIsContactModalOpen(false)} // 点击确认只关闭弹窗
      />
      <CustomTabBar />
    </View>
  )
}