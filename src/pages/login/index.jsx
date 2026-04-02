import React, { useState, useEffect, useRef } from 'react'
import { View, Text, Button, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { wechatLogin,checkWaitlistStatus } from '../../services/api'
import logoImg from '../../assets/images/logo2.png'
import './index.scss'


// 🛠️ 修复后的辅助函数：直接使用 Taro.uma，带 Console 兜底
const track = (eventId, params = {}) => {
  if (Taro.uma && typeof Taro.uma.trackEvent === 'function') {
    Taro.uma.trackEvent(eventId, params);
  } else {
     console.log('recode failed: ', { eventId, params });
  };
};

const isAlipay = process.env.TARO_ENV === 'alipay';
const isWeapp = process.env.TARO_ENV === 'weapp';

export default function LoginPage() {
  // 🔄 修改点：改名为 isAuthLoading，避免混淆
  // 默认 true，这样一进来只显示 Logo，不显示按钮
  const [isAuthLoading, setIsAuthLoading] = useState(true)
  
  // 控制登录按钮区域的显示
  const [showLoginArea, setShowLoginArea] = useState(false)
  
  const isLoginProcessing = useRef(false)

  useEffect(() => {
    // 🟢 修复埋点调用
    track('view_login_page');
    checkAndAutoLogin();
  }, [])

  const checkAndAutoLogin = async () => {
    try {
      // const hasLoggedInBefore = Taro.getStorageSync('has_logged_in');
      const hasLoggedInBefore = 0;

      if (hasLoggedInBefore) {
        console.log('检测到老用户标记，开始静默自动跳转...');
        // 老用户：isAuthLoading 保持 true，静默登录
        await performLogin(true);
      } else {
        console.log('检测到新用户，显示授权按钮');
        // 新用户：取消 loading，显示按钮
        setIsAuthLoading(false);
        setShowLoginArea(true);
      }
    } catch (e) {
      // 出错兜底：取消 loading，显示按钮
      setIsAuthLoading(false);
      setShowLoginArea(true);
    }
  }

  const goToAgreement = () => {
    // 🟢 修复埋点调用
    track('click_privacy_policy');
    Taro.navigateTo({ url: '/pages/agreement/index?source=login' })
  }

 // ✅ 修改后的通用授权函数
const getPlatformAuthCode = () => {
  return new Promise((resolve, reject) => {
    if (isAlipay) {
      my.getAuthCode({
        scopes: ['auth_base'],
        success: (res) => resolve(res.authCode),
        fail: (err) => reject(err)
      })
    } else if (isWeapp) {
      Taro.login({
        success: (res) => res.code ? resolve(res.code) : reject(new Error('微信登录失败')),
        fail: (err) => reject(err)
      })
    } else {
      reject(new Error('unsupported platform'));
    }
  })
}

  /**
   * 统一登录逻辑
   * @param {boolean} isSilent - 是否为静默模式
   */
  const performLogin = async (isSilent) => {
    if (isLoginProcessing.current) return;
    isLoginProcessing.current = true;

    if (!isSilent) {
      // 🟢 修复埋点调用
      track('click_login_auth');
      // 手动点击时，开启 loading
      setIsAuthLoading(true);
    }

    let failStep = 'init';

    try {
      const code = await getPlatformAuthCode();
      if (!code) throw new Error('未获取到授权码');

      failStep = 'api_request';
      let res;
      if (isWeapp) {
        // 调用微信专属接口
        res = await wechatLogin({ 
          code: code // 注意：按照他目前的文档，这里传的 key 是 code
        });
      } else {
        // 调用原来的支付宝接口
        res = await checkWaitlistStatus({ 
          auth_code: code,
          // platform: 'alipay'
        });
      }
      const responseData = res.data || res;

      if (res.statusCode === 429) throw new Error('请求太频繁，请稍后重试');

      if (responseData && responseData.status) {
     const userId = responseData.id || responseData.openid;

     if (Taro.uma && userId) {
       Taro.uma.setUserid(userId, process.env.TARO_ENV);
     }
        // 🟢 修复埋点调用
        track('auth_result', { 
          status: 'success',
          response_status: responseData.status,
          login_type: isSilent ? 'auto' : 'manual'
        });

        Taro.setStorageSync('has_logged_in', true);
        console.log('登录成功，用户状态：', responseData);
        handleRedirect(responseData.status);
      } else {
        failStep = 'data_parse';
        throw new Error('服务器响应异常: 缺少 status');
      }

    } catch (error) {
      console.error('Login Error:', error);
      const errorMsg = error.errorMessage || error.message || '操作失败';
      
      // 🟢 修复埋点调用
      track('login_result', { 
         status: 'fail', fail_step: failStep, fail_reason: errorMsg 
      });

      if (isSilent) {
        console.log('静默登录失败，降级为手动模式');
        setIsAuthLoading(false); // 停止 loading
        setShowLoginArea(true);  // 显示按钮
      } else {
        Taro.showToast({ title: '登录失败，请重试', icon: 'none' });
        setIsAuthLoading(false); // 停止 loading
      }
    } finally {
      isLoginProcessing.current = false;
    }
  }

  const handleRedirect = (userData) => {
    console.log('处理跳转，用户数据：', userData);
    switch (userData) {
      case 'active':
        Taro.switchTab({ url: '/pages/itinerary/index' })
        break;
      case 'waitlisted':
        Taro.redirectTo({ url: '/pages/queue/index' })
        break;
      case 'onboarding':
        Taro.redirectTo({ url: '/pages/register-contact/index' })
        break;
      case 'contact':
        Taro.redirectTo({ url: '/pages/contacts/index' })
        break;
      case 'checkin_guide':
        Taro.redirectTo({ url: '/pages/handleskip/index' })
        break;
      default:
        Taro.redirectTo({ url: '/pages/register-contact/index' })
    }
  }

  return (
    <View className='login-container'>
       <View className='content-wrapper'>
        <Image className='hero-logo' src={logoImg} mode='aspectFit' />
        <Text className='logo-text font-title'>安否</Text>
        <Text className='slogan-text font-slogan'>-让每一天都有交代-</Text>
      </View>
      {/* 🔄 修改点：绑定新变量名 */}
        {isAuthLoading && !showLoginArea && (
        <Text  className="loadtext"style={{ fontSize: '18px', color: '#999', marginTop: '0px' }}>正在进入...</Text>
        )}
      <View className='footer-wrapper'>
        {showLoginArea && (
          <View className='fade-in-area'>
            <View className='agreement-text'>
              <Text>这是一款用于平安打卡和行程报备的小程序。点击按钮即表示同意</Text>
              <Text className='agreement-link' onClick={goToAgreement}>《隐私和用户服务协议》</Text>
            </View>
            
            <Button 
              className='login-button' 
              type='primary'
              onClick={() => performLogin(false)}
              // 🔄 修改点：绑定新变量名
              loading={isAuthLoading}
            >
              授权登陆
            </Button>
          </View>
        )}
        
       
      </View>
    </View>
  )
}