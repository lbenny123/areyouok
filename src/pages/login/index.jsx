import React, { useState } from 'react'
import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
// 【修改点1】引入获取用户状态的接口 (需你在 api.js 中定义此接口)
// 假设 getUserStatus 对应 GET /v1/users/me/status
import { checkWaitlistStatus } from '../../services/api'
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
      const res = await checkWaitlistStatus({ 
        // 建议跟后端商量，这里直接传 code，由后端去换 open_id
        code: code, 
        // 如果必须传 open_id，你需要在这里填入真实的 open_id
        // open_id: '用户真实的OpenID' 
      })
      const data = res.data.data || res.data;
      // 检查 HTTP 状态码或业务错误
      if (res.statusCode === 429) {
        throw new Error('请求太频繁，请稍后重试')
      }
      if (!data || !data.next_step) {
        throw new Error('服务器响应格式错误')
      }

      // 【改动 3】路由分发：完全根据 next_step 走
      handleRedirect(data)
      // ---------------------------------------------------------
      // Step 2: 【修改点】不传给后端登录，而是存储在本地
    c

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
  // 新的路由逻辑
  const handleRedirect = (userData) => {
    const { next_step, is_new_user } = userData
    console.log('Next Step:', next_step)

    // 如果是新用户，埋点
    if (is_new_user && Taro.uma) {
      Taro.uma.trackEvent('new_user_registration');
    }

    switch (next_step) {
      case 'waitlist':
        // 状态：waitlisted -> 去排队页
        Taro.redirectTo({ url: '/pages/queue/index' })
        break
        
      case 'bind_phone':
        // 状态：onboarding/contact 但未验证手机 -> 去绑手机
        Taro.redirectTo({ url: '/pages/register-contact/index' })
        break
        
      case 'fill_contacts':
        // 状态：onboarding/contact 已验证手机 -> 去填资料
        Taro.redirectTo({ url: '/pages/contacts/index' })
        break
        
      case 'home':
        // 状态：active -> 去首页
        Taro.reLaunch({ url: '/pages/itinerary/index' })
        break
        
      default:
        // 兜底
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