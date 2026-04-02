import { View, Text, Image, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import logoImg from '../../assets/images/logo2.png' // 请根据你的实际路径调整
import {updateSettings}from "../../services/api";

import './index.scss' // 引入样式文件

export default function FeatureGuide() {
  const [isSubmitting, setIsSubmitting] = useState(false)

  // 🔴 交互逻辑 1：点击“不需要”按钮
  const handleSkip = () => {
    // [TODO: 业务逻辑预留]
    // 1. 如果有需要，可以调用后端接口或更新本地存储，标记该用户已完成“初次引导”流程。
    // 2. 默认保持“平安打卡”功能为关闭状态。
    
    // 跳转逻辑：进入首页
    // 注：如果首页是 tabBar 页面，请使用 Taro.switchTab；如果是普通页面请用 Taro.redirectTo
    Taro.switchTab({ url: '/pages/itinerary/index' }) 
  }

  // 🔴 交互逻辑 2：点击“打开平安打卡”按钮
  const handleEnableCheckIn = async () => {
    setIsSubmitting(true)
    try {
      // [TODO: 后端交互与状态管理预留]
      // 1. 调用后端接口：将当前用户的“平安打卡”状态更新为已开启。
      //    例如：await api.updateCheckInStatus({ enable: true })
      // 2. 更新本地全局状态（Redux/Zustand等）：标记平安打卡为 true。
      // 3. 标记该用户已完成“初次引导”流程。
      await updateSettings({ daily_check_in_enabled: true });
      Taro.switchTab({ 
        url: '/pages/itinerary/index' 
      })
    } catch (error) {
      Taro.showToast({ title: '开启失败，请重试', icon: 'none' })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <View className='guide-container'>
      {/* 上半部分：Logo与功能说明区 */}
      <View className='content-wrapper'>
        {/* <Image className='hero-logo' src={logoImg} mode='aspectFit' /> */}
        <Text className='logo-text font-title'>安否</Text>
        <Text className='slogan-text font-slogan'>-让每一天都有交代-</Text>

        {/* 📚 新增：二期产品说明文案区 */}
        <View className='intro-text-area'>
          <Text className='intro-paragraph'>   欢迎使用安否，这是一款用于在您无法主动联系他人的情况下，发起被动紧急联系的小程序，我们为您提供以下服务：</Text>
          <Text className='intro-list-item'>1.行程报备：由用户自行设置出行信息与归来时间，如果没有按照设置的时间归来打卡，则会将设置的出行信息发送给紧急联系人。</Text>
          <Text className='intro-list-item'>2.平安打卡：每天固定时间之前打开安否，自动进行平安打卡。如果某天没有打卡，会联系紧急联系人。</Text>
          
          <Text className='intro-highlight'>紧急联系将会以短信的形式进行，短信额度有限。</Text>
          {/* 强调邮件不消耗额度<Text className='intro-question'>现在，是否打开平安打卡功能？（您之后可以在个人页选择开启或者关闭平安打卡功能）</Text> */}
        </View>
      </View>

      {/* 下半部分：操作按钮组 */}
      <View className='footer-wrapper'>
        <View className='cta-area'>
          <Text className='cta-question'>现在，是否打开平安打卡功能？</Text>
          <Text className='cta-hint'>之后可在个人页随时开启或关闭。</Text>
        </View>
        <View className='button-group'>
          <Button 
            className='btn-secondary' 
            onClick={handleSkip}
            disabled={isSubmitting}
          >
            不需要
          </Button>
          <Button 
            className='btn-primary' 
            onClick={handleEnableCheckIn}
            loading={isSubmitting}
          >
            打开平安打卡
          </Button>
        </View>
      </View>
    </View>
  )
}