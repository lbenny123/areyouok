import { useState } from 'react'
import { View, Text, Button, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss'

// (可选) 导入你的 Logo 图片
// import AppLogo from '../../assets/images/logo.png' 

export default function LoginPage() {
  
  // (可选) 状态：用于控制按钮的 loading
  const [isLoading, setIsLoading] = useState(false)

  // --- 1. 事件：跳转到“用户协议”页 ---
  const goToAgreement = () => {
    // 【架构层：框架 (Taro/React)】
    // 跳转时，我们传入“暗号” source=login
    // 这样“协议页”就知道按钮该显示“返回首页”
    Taro.navigateTo({
      url: '/pages/agreement/index?source=login'
    })
  }

  // --- 2. 事件：点击“授权登陆” ---
  const handleLogin = () => {
    setIsLoading(true) // 显示 Loading
    
    // 【架构层：小程序 (API)】
    // 步骤 A: 唤起支付宝授权弹窗
    Taro.getAuthCode({
      scopes: ['auth_user'], // 'auth_user' 是获取用户基本信息
      success: (res) => {
        const authCode = res.authCode
        
        // --- ❗ 后端交互点 #1: 登录 ---
        // TODO: (后端) 把 authCode 发送到你的后端 API (例如 POST /v1/login)
        console.log('TODO: 向后端发送 authCode:', authCode)
        
        // --- Mock Start (模拟后端返回) ---
        // 假设后端说：“登录成功，这是个新用户，有名额”
        const mockBackendResponse = {
          isNewUser: true,
          isWaitlisted: false // (没有在排队)
        }
        
        // (模拟成功后)
        handleLoginSuccess(mockBackendResponse)
        // --- Mock End ---
        
        /* // (真实的后端请求)
        Taro.request({
          url: 'https://api.yourdomain.com/v1/login',
          method: 'POST',
          data: { auth_code: authCode },
          success: (apiRes) => {
            const data = apiRes.data.data
            // (TODO) 把 Token 存起来：Taro.setStorageSync('userToken', data.token)
            handleLoginSuccess(data)
          },
          fail: () => {
            setIsLoading(false)
            Taro.showToast({ title: '登录失败', icon: 'none' })
          }
        })
        */

      },
      fail: (err) => {
        // 用户点击了“拒绝”
        setIsLoading(false)
        Taro.showToast({ title: '授权被拒绝', icon: 'none' })
      }
    })
  }
  
  // --- 3. 辅助：处理登录成功后的“路由分发” ---
  const handleLoginSuccess = (response) => {
    // 【架构层：框架 (Taro/React)】
    if (response.isNewUser) {
      if (response.isWaitlisted) {
        // 新用户 & 满员 ➔ 排队页
        Taro.redirectTo({ url: '/pages/queue/index' })
      } else {
        // 新用户 & 有名额 ➔ 手机验证页
        Taro.redirectTo({ url: '/pages/phoneVerify/index' })
      }
    } else {
      // 老用户 ➔ 首页
      Taro.switchTab({ url: '/pages/itinerary/index' })
    }
  }

  return (
    <View className='login-container'>
      <View className='content-wrapper'>
        {/* Logo (你可以换成 <Image> 标签) */}
        <Text className='logo-text'>安否</Text>
        
        {/* Slogan */}
        <Text className='slogan-text'>一让每一天都有交代一</Text>
      </View>

      <View className='footer-wrapper'>
        {/* 协议文本 */}
        <View className='agreement-text'>
          <Text>
            这是一款用于平安打卡和行程报备的小程序，帮助您在无法主动发起联系时，通知您的紧急联系人。 点击「授权登陆」按钮表示您同意我们的
          </Text>
          {/* (关键) <Text> 组件可以嵌套，实现“行内链接” */}
          <Text className='agreement-link' onClick={goToAgreement}>
            《隐私和用户服务协议》
          </Text>
          <Text>。</Text>
        </View>
        
        {/* 授权按钮 */}
        <Button 
          className='login-button' 
          type='primary'
          onClick={handleLogin}
          loading={isLoading}
        >
          授权登陆
        </Button>
      </View>
    </View>
  )
}