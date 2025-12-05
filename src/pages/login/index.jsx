import React, { useState } from 'react'
import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
// 【修改点1】引入获取用户状态的接口 (需你在 api.js 中定义此接口)
// 假设 getUserStatus 对应 GET /v1/users/me/status
import { getUserStatus } from '../../services/api' 
import './index.scss'

export default function LoginPage() {
  
  const [isLoading, setIsLoading] = useState(false)

  // 跳转协议页
  const goToAgreement = () => {
    //点击隐私协议次数埋点
    if (Taro.uma) {
       Taro.uma.trackEvent('click_privacy_policy');
    }
    Taro.navigateTo({ url: '/pages/agreement/index?source=login' })
  }

  const handleLogin = async () => {
    if (Taro.uma) {
       Taro.uma.trackEvent('login_auth_click');
    }
    setIsLoading(true)
  
    try {
      // ---------------------------------------------------------
      // Step 1: 获取支付宝静默授权码 (auth_code)
      // ---------------------------------------------------------
      const authResult = await new Promise((resolve, reject) => {
        if (Taro.getEnv() === Taro.ENV_TYPE.ALIPAY) {
          my.getAuthCode({
            scopes: ['auth_base'],
            success: (res) => resolve(res),
            fail: (err) => reject(err)
          })
        } else {
          Taro.login({
            success: (res) => resolve(res),
            fail: (err) => reject(err)
          })
        }
      })

      const code = authResult.authCode || authResult.code
      if (!code) {
        throw new Error('未获取到授权码')
      }

      // ---------------------------------------------------------
      // Step 2: 【修改点】不传给后端登录，而是存储在本地
      // ---------------------------------------------------------
      console.log('获取到的 Auth Code:', code)
      Taro.setStorageSync('tempAuthCode', code) // 按照需求，存在本地

      // ---------------------------------------------------------
      // Step 3: 【修改点】调用用户状态接口 (参考图片逻辑)
      // ---------------------------------------------------------
      // 注意：通常调用 /users/me/status 需要 Header 里带 Token。
      // 如果此时没有 Token，请确认后端该接口是否允许未登录调用，
      // 或者你是否依赖之前的旧 Token。
      const res = await getUserStatus() 
      
      console.log('Status API Response:', res)
      
      // 解析图片中的数据结构: { data: { status: "...", phone_verified: true, ... } }
      // 兼容 res.data.data 或 res.data 结构
      const userData = res.data.data || res.data 
      
      if (!userData || !userData.status) {
        throw new Error('无法获取用户状态')
      }

      // ---------------------------------------------------------
      // Step 4: 根据状态跳转
      // ---------------------------------------------------------
      handleRedirect(userData)

    } catch (error) {
      console.error('Login Process Error:', error)
      const errorMsg = error.errorMessage || error.message || '操作失败'
      
      if (Taro.uma) {
         Taro.uma.trackEvent('login_result', { 
           status: 'fail',
           fail_reason: errorMsg 
         });
      }
      
      if (!error.statusCode) { 
        Taro.showToast({ title: errorMsg, icon: 'none' })
      }
    } finally {
      setIsLoading(false)
    }
  }

  // 路由分发逻辑 [根据图片中的 状态说明 更新]
  const handleRedirect = (userData) => {
    const { status, phone_verified, has_contacts } = userData
    console.log('Redirecting based on:', status, phone_verified, has_contacts)
    
    switch (status) {
      case 'waitlisted':
        // 内测排队中 -> 排队页
        Taro.redirectTo({ url: '/pages/queue/index' })
        break
        
      case 'onboarding':
        // 引导中：根据图片逻辑细分
        if (!phone_verified) {
           // 1. 未验证手机 -> 去绑定手机
           Taro.redirectTo({ url: '/pages/register-contact/index' })
        } else if (!has_contacts) {
           // 2. 已验证手机 但 无联系人 -> 去填联系人
           Taro.redirectTo({ url: '/pages/contacts/index' })
        } else {
           // 3. 异常情况(引导中但资料都全了)，可以直接去首页或联系人页
           Taro.redirectTo({ url: '/pages/itinerary/index' })
        }
        break
        
      case 'active':
        // 正常使用 -> 首页
        Taro.redirectTo({ url: '/pages/itinerary/index' })
        break
      
      case 'suspended':
        // 已暂停
        Taro.showModal({ title: '提示', content: '账号已暂停', showCancel: false })
        break

      default:
        // 兜底 -> 首页
        Taro.switchTab({ url: '/pages/home/index' })
    }
  }

  return (
    <View className='login-container'>
      <View className='content-wrapper'>
        <Text className='logo-text'>安否</Text>
        <Text className='slogan-text'>一让每一天都有交代一</Text>
      </View>

      <View className='footer-wrapper'>
        <View className='agreement-text'>
          <Text>这是一款用于平安打卡和行程报备的小程序。点击按钮即表示同意</Text>
          <Text className='agreement-link' onClick={goToAgreement}>《隐私和用户服务协议》</Text>
        </View>
        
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