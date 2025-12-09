import React, { useState,useEffect,useRef} from 'react'
import { View, Text, Button, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
// 假设 checkWaitlistStatus 对应 POST /v1/users/waitlist
import { checkWaitlistStatus } from '../../services/api'
import logoImg from '../../assets/logo2.png'
import './index.scss'

export default function LoginPage() {
  
  const [isLoading, setIsLoading] = useState(false)
  const loginStartTime = useRef(0)

  // 📊 [新增埋点 1] 页面曝光
  useEffect(() => {
    if (Taro.uma) {
      Taro.uma.trackEvent('view_login_page');
    }
  }, [])

  const goToAgreement = () => {
    if (Taro.uma) {
       Taro.uma.trackEvent('click_privacy_policy');
    }
    Taro.navigateTo({ url: '/pages/agreement/index?source=login' })
  }

  const handleLogin = async () => {

    // 📊 [埋点] 用户点击授权登录
    if (Taro.uma) {
       Taro.uma.trackEvent('click_login_auth');
    }
    setIsLoading(true)
    let failStep = 'init';
  
    try {
      // ---------------------------------------------------------
      // Step 1: 获取支付宝静默授权码 (auth_code)
      // ---------------------------------------------------------
      const authResult = await new Promise((resolve, reject) => {
        if (Taro.getEnv() === Taro.ENV_TYPE.ALIPAY) {
          // 注意：scopes 为 auth_base 即可，只是为了换取 open_id
          my.getAuthCode({
            scopes: ['auth_base'],
            success: (res) => resolve(res),
            fail: (err) => reject(err)
          })
        } else {
          // 兼容其他环境，或者直接抛错
          reject(new Error('非支付宝环境'))
        }
      })

      const code = authResult.authCode
      if (!code) {
        throw new Error('未获取到授权码')
      }

      // ---------------------------------------------------------
      // Step 2: 调用后端接口 /v1/users/waitlist
      // ---------------------------------------------------------
      // 【修改点】参数名需严格对应文档：auth_code
      console.log('获取授权码', code)
      failStep = 'api_request';
      const res = await checkWaitlistStatus({ 
        auth_code: code 
      })

      // 处理网络层面的数据解包 (根据你项目的 axios/request 封装调整)
      const responseData = res.data || res; 
      
      // 检查 HTTP 状态码 (如果有)
      if (res.statusCode === 429) {
        throw new Error('请求太频繁，请稍后重试')
      }

      // ---------------------------------------------------------
      // Step 3: 根据 next_step 进行分发
      // ---------------------------------------------------------
     if (responseData && responseData.next_step) {
        
        // 📊 埋点] 登录成功：记录去向
        if (Taro.uma) {
          Taro.uma.trackEvent('auth_result', { 
            status: 'success',
            next_step: responseData.next_step, // 关键：用户去了哪
            user_type: responseData.is_new_user ? 'new' : 'old',
          });
        }
        handleRedirect(responseData)
      } else {
        failStep = 'data_parse';
        throw new Error('服务器响应异常: 缺少 next_step')
      }

    } catch (error) {
      console.error('Login Process Error:', error)
      const errorMsg = error.errorMessage || error.message || '操作失败'
      
      if (Taro.uma) {
         Taro.uma.trackEvent('login_result', { 
           status: 'fail',
           fail_step: failStep, // 是支付宝挂了还是API挂了
           fail_reason: errorMsg 
         });
      }
      Taro.showToast({ title: errorMsg, icon: 'none' })
    } finally {
      setIsLoading(false)
    }
  }

  // 【核心】路由分发逻辑
  const handleRedirect = (userData) => {
    const { next_step } = userData
    console.log('Backend Response:', userData)

    switch (next_step) {
      case 'bind_phone':
        // [关键路径]：状态 onboarding，需要去注册页绑定手机号
        // 只有在这个页面 (/pages/register-contact/index) 才调用 my.getPhoneNumber
        Taro.redirectTo({ url: '/pages/register-contact/index' })
        break
        
      case 'waitlist':
        // 状态 waitlisted，去排队页
        Taro.redirectTo({ url: '/pages/queue/index' })
        break
        
      case 'fill_contacts':
        // 状态 contact，已绑手机但未填紧急联系人
        // 注意：此时通常应该有 token 了，如果后端在这个接口没返回 token，
        // 可能需要确认是否需要重新静默登录或复用之前的 token逻辑
        Taro.redirectTo({ url: '/pages/contacts/index' })
        break
        
      case 'home':
        // 状态 active，老用户
        Taro.reLaunch({ url: '/pages/itinerary/index' })
        break
        
      default:
        Taro.switchTab({ url: '/pages/home/index' })
    }
  }

  return (
    <View className='login-container'>
      
      {/* 上半部分：品牌展示 */}
      <View className='content-wrapper'>
        {/* 🟢 新增：大 Logo 图片 */}
        <Image 
          className='hero-logo' 
          src={logoImg} 
          mode='aspectFit' 
        />

        {/* 🟢 优化：加入 font-title 类(蒙字体) */}
        <Text className='logo-text font-title'>安否</Text>
        
        {/* 🟢 优化：加入 font-slogan 类(得意黑)，并去掉了破折号，让字体本身说话 */}
        <Text className='slogan-text font-slogan'>-让每一天都有交代-</Text>
      </View>

      {/* 下半部分：操作区域 */}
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