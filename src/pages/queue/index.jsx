import { View, Text, Button } from '@tarojs/components'
import Taro, { usePullDownRefresh, useDidShow } from '@tarojs/taro'
import { useState, useRef } from 'react'
import './index.scss'
// 引入新的 POST 接口
import { checkWaitlistStatus } from '../../services/api' 

export default function QueuePage() {
  const [userRank, setUserRank] = useState(null)
  const [loading, setLoading] = useState(true)
  
  // 请求锁，防止下拉刷新时重复触发
  const isFetching = useRef(false)

  // 1. 获取支付宝 AuthCode (备用方案)
  const getAlipayAuthCode = () => {
    return new Promise((resolve, reject) => {
      if (Taro.getEnv() === Taro.ENV_TYPE.ALIPAY) {
        my.getAuthCode({
          scopes: ['auth_base'],
          success: (res) => resolve(res.authCode),
          fail: (err) => reject(err)
        })
      } else {
        reject(new Error('非支付宝环境'))
      }
    })
  }

  // 2. 核心数据获取逻辑
  const fetchData = async (isRefresh = false) => {
    if (isFetching.current) return
    isFetching.current = true

    try {
      // 仅在非下拉刷新且 loading 为 true 时显示全屏 loading
      if (loading && !isRefresh) Taro.showLoading({ title: '查询排名中...' })

      // --- 智能参数策略 ---
      let params = {}
      const cachedOpenId = Taro.getStorageSync('alipay_open_id')

      if (cachedOpenId) {
        // 策略 A: 优先使用缓存 OpenID (速度快)
        console.log('使用缓存 OpenID 查询')
        params = { alipay_open_id: cachedOpenId }
      } else {
        // 策略 B: 无缓存，降级使用 AuthCode (稳健)
        console.log('缓存缺失，重新获取 AuthCode')
        const code = await getAlipayAuthCode()
        params = { auth_code: code }
      }

      // --- 发起请求 ---
      const res = await checkWaitlistStatus(params)
      const userData = res.data || res // 兼容不同的 request 封装返回结构

      console.log('排队页刷新数据:', userData)

      // --- 更新缓存 ---
      // 如果接口返回了新的 OpenID，更新本地缓存，方便下次极速加载
      if (userData.alipay_open_id && userData.alipay_open_id !== cachedOpenId) {
        Taro.setStorageSync('alipay_open_id', userData.alipay_open_id)
      }

      // --- 状态判断与跳转 ---
      // 如果状态不再是 waitlisted，说明排到了，直接跳转
      if (userData.status && userData.status !== 'waitlisted') {
        Taro.showToast({ title: '恭喜！您已获得资格', icon: 'success', duration: 2000 })
        setTimeout(() => {
          handleRedirect(userData.status)
        }, 1500)
        return // 终止后续逻辑
      }

      // --- 更新排名显示 ---
      // 仅当 status 为 waitlisted 时，API 才会返回 waitlist_position
      if (userData.waitlist_position !== undefined) {
        setUserRank(userData.waitlist_position)
      }

    } catch (err) {
      console.error('获取排队数据失败', err)
      
      // 如果是 OpenID 失效导致的报错，可以考虑在这里清除缓存: 
      // Taro.removeStorageSync('alipay_open_id')

      Taro.showToast({ title: '网络抖动，请下拉刷新', icon: 'none' })
    } finally {
      Taro.hideLoading()
      Taro.stopPullDownRefresh() // 停止下拉刷新动画
      setLoading(false)
      isFetching.current = false
    }
  }

  // 3. 跳转逻辑 (与 Login 页保持一致)
  const handleRedirect = (status) => {
    switch (status) {
      case 'active':
        Taro.switchTab({ url: '/pages/itinerary/index' }) // 如果是主页用 switchTab
        break
      case 'onboarding':
        Taro.redirectTo({ url: '/pages/register-contact/index' })
        break
      case 'contact':
        Taro.redirectTo({ url: '/pages/contacts/index' })
        break
      default:
        Taro.redirectTo({ url: '/pages/register-contact/index' })
    }
  }

  // 使用 useDidShow 替代 useEffect
  // 确保每次切回小程序都能看到最新排名
  useDidShow(() => {
    fetchData()
  })

  // 启用下拉刷新
  usePullDownRefresh(() => {
    fetchData(true)
  })

  // --- 以下 UI 交互逻辑保持原有不变 ---

  // 复制文本功能
  const handleCopy = (data, label) => {
    Taro.setClipboardData({
      data: data,
      success: () => {
        Taro.showToast({ title: `已复制${label}`, icon: 'success' })
      }
    })
  }

  const handleExit = () => {
    Taro.exitMiniProgram({
      fail: () => Taro.showToast({ title: '请在真机上操作', icon: 'none' })
    })
  }

  return (
    <View className='queue-container'>
      
      <View className='top-section'>
        <Text className='logo-text'>安否</Text>
        <Text className='slogan-text'>— 让每一天都有交代 —</Text>
      </View>

      <View className='middle-section'>
        <View className='status-card'>
          <View className='rank-section'>
            <Text className='rank-label'>当前排队顺位</Text>
            <Text className='rank-number'>
              {/* 根据 userRank 是否有值显示 */}
              {userRank !== null ? `No. ${userRank.toLocaleString()}` : '查询中...'}
            </Text>
          </View>

          <View className='divider' />

          <View className='info-list'>
            <View className='info-item'>
              <View className='title-row'>
                <View className='blue-bar' />
                <Text className='info-title'>内测限制说明</Text>
              </View>
              <Text className='info-desc'>
                「安否」正处于内测阶段，目前仅接受前1000名用户自动注册。
              </Text>
            </View>
            
            <View className='info-item'>
              <View className='title-row'>
                <View className='blue-bar' />
                <Text className='info-title'>名额通知</Text>
              </View>
              <View className='info-desc'>
                开放新名额时您将被优先通知。亦可关注官网动态：
                {/* 增加点击复制交互 */}
                <Text 
                  className='highlight-link' 
                  onClick={() => handleCopy('www.deepalgo.cn/areyouok', '官网链接')}
                >
                  www.deepalgo.cn/areyouok (点击复制)
                </Text>
              </View>
            </View>

            <View className='info-item'>
              <View className='title-row'>
                <View className='blue-bar' />
                <Text className='info-title'>紧急通道</Text>
              </View>
              <View className='info-desc'>
                若有特别急需的需求，请邮件说明情况：
                <Text 
                  className='highlight-link'
                  onClick={() => handleCopy('info@deepalgo.cn', '邮箱')}
                >
                  info@deepalgo.cn
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      <View className='bottom-section'>
        <Button 
          className='exit-button' 
          hoverClass='exit-button-hover' 
          onClick={handleExit}
        >
          关闭小程序
        </Button>
      </View>
    </View>
  )
}