// src/pages/index/index.jsx
import { useState, useEffect } from 'react' // 引入 useEffect
import { View, Text, Button } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import './index.scss' // 引入页面的布局样式
import ShakeInput from '../../components/ShakeInput'

// 手机号正则校验规则
const PHONE_REGEX = /^1[3-9]\d{9}$/
// 验证码倒计时总秒数
const COUNTDOWN_SECONDS = 60

export default function IndexPage() {
  // 手机号输入框的值
  const [phone, setPhone] = useState('')
  // 手机号输入错误标记（控制红色和晃动）
  const [isError, setIsError] = useState(false)
  // 验证码输入框的值
  const [code, setCode] = useState('')
  // 验证码输入错误标记
  const [codeError, setCodeError] = useState(false)
  // mock生成的验证码（本地校验，无后端）
  const [mockCode, setMockCode] = useState('')
  // 验证码倒计时结束时间（时间戳）
  const [endTime, setEndTime] = useState(0)
  // 当前倒计时剩余秒数
  const [displaySeconds, setDisplaySeconds] = useState(0)

  // 管理验证码倒计时，自动刷新剩余秒数
  useEffect(() => {
    if (endTime === 0) {
      setDisplaySeconds(0)
      return
    }
    // 每秒刷新倒计时
    const timer = setInterval(() => {
      const remaining = endTime - Date.now()
      if (remaining <= 0) {
        clearInterval(timer)
        setDisplaySeconds(0)
        setEndTime(0)
      } else {
        setDisplaySeconds(Math.ceil(remaining / 1000))
      }
    }, 1000)
    // 页面卸载或倒计时变化时清理定时器
    return () => clearInterval(timer)
  }, [endTime])

  // App切回前台时校准倒计时，保证体验一致
  useDidShow(() => {
    if (endTime > 0) {
      const remaining = endTime - Date.now()
      if (remaining <= 0) {
        setDisplaySeconds(0)
        setEndTime(0)
      } else {
        setDisplaySeconds(Math.ceil(remaining / 1000))
      }
    }
  })

  // 获取验证码按钮点击逻辑
  const handleGetCode = () => {
    // 倒计时期间禁止重复获取
    if (endTime > 0) return
    // 校验手机号格式
    if (!PHONE_REGEX.test(phone.trim())) {
      setIsError(true)
      Taro.showToast({ title: '请先输入正确手机号', icon: 'none', position: 'top' })
      setTimeout(() => setIsError(false), 500)
      return
    }

    // 假设的后端获取验证码接口
    // try {
    //   // 真正的请求逻辑
    //   // await Taro.request({ url: 'YOUR_API_ENDPOINT/send-code', method: 'POST', data: { phone } });

    //   // TODO: 替换为后端返回的真实验证码，或者直接忽略此步，由后端在短信中发送

    //   // 启动倒计时
    //   setEndTime(Date.now() + COUNTDOWN_SECONDS * 1000)

    // } catch (e) {
    //   Taro.showToast({ title: '获取验证码失败', icon: 'none' })
    // }


    // mock生成6位验证码并弹窗提示
    const newCode = String(Math.floor(100000 + Math.random() * 900000))
    setMockCode(newCode)
    Taro.showToast({ title: `验证码: ${newCode}`, icon: 'none', position: 'top' })
    // 启动倒计时
    setEndTime(Date.now() + COUNTDOWN_SECONDS * 1000)
  }

  // 下一步按钮点击逻辑，校验手机号和验证码
  const handleSubmit = () => {
    const trimmedPhone = phone.trim()
    const trimmedCode = code.trim()
    // 校验手机号格式
    if (!PHONE_REGEX.test(trimmedPhone)) {
      setIsError(true)
      Taro.showToast({ title: '手机号格式错误', icon: 'none', position: 'top' })
      setTimeout(() => setIsError(false), 500)
      return
    }

    // --- 真正的登录请求逻辑 ---
    // try {
    //   const res = await Taro.request({ 
    //     url: 'YOUR_API_ENDPOINT/login', 
    //     method: 'POST', 
    //     data: { phone: trimmedPhone, code: trimmedCode } 
    //   });
    //
    //   // if (res.data.success) {
    //   //   Taro.showToast({ title: '验证成功', icon: 'success' })
    //   //   // TODO: 跳转页面或保存 token
    //   // } else {
    //   //   setCodeError(true)
    //   //   Taro.showToast({ title: res.data.msg || '验证码错误', icon: 'none' })
    //   //   setTimeout(() => setCodeError(false), 500)
    //   // }

    // } catch (e) {
    //   Taro.showToast({ title: '网络请求失败', icon: 'none' })
    // }
    // -----------------------


    // 校验验证码是否正确（Mock版）
    if (!mockCode || trimmedCode !== mockCode) {
      setCodeError(true)
      Taro.showToast({ title: '验证码错误', icon: 'none', position: 'top' })
      setTimeout(() => setCodeError(false), 500)
      return
    }
    // 校验通过，重置错误状态
    setIsError(false)
    setCodeError(false)
    Taro.showToast({ title: '验证成功', icon: 'success', position: 'top' })
  }

  // 派生状态：验证码按钮禁用与文本
  const isBtnDisabled = displaySeconds > 0
  const btnText = isBtnDisabled ? `${displaySeconds}s后重试` : '获取验证码'

  // 页面结构
  return (
    <View className='index-contaiåner'>
      {/* 顶部说明文字 */}
      <Text className='page-title'>为了使用安否的功能，请填写一些基本信息：</Text>
      {/* 手机号输入区域 */}
      <View className='form-item'>
        <Text className='form-title'>绑定手机号</Text>
        <ShakeInput
          placeholder='请输入手机号'
          type='number'
          value={phone}
          isError={isError}
          onInput={e => {
            setPhone(e.detail.value)
            if (isError) setIsError(false)
          }}
        />
      </View>
      {/* 验证码输入区域和获取验证码按钮 */}
      <View className='form-item'>
        <Text className='form-title'>验证码</Text>
        <ShakeInput
          placeholder='请输入验证码'
          type='number'
          value={code}
          isError={codeError}
          onInput={e => {
            setCode(e.detail.value)
            if (codeError) setCodeError(false)
          }}
        />
        {/* 验证码按钮，倒计时期间禁用 */}
        <Button
          className='get-code-btn'
          plain
          disabled={isBtnDisabled}
          onClick={handleGetCode}
        >{btnText}</Button>
      </View>
      {/* 下一步按钮 */}
      <Button
        type='primary'
        className='submit-button'
        onClick={handleSubmit}
      >
        下一步
      </Button>
      {/* 分隔符文字 */}
      <Text className='divider-text'>- 或者 -</Text>
      {/* 支付宝授权按钮 */}
      <Button
        className='submit-button auth-btn'
        onClick={() => Taro.showToast({title: '模拟授权', icon: 'none', position: 'top'})}
      >
        点击授权支付宝关联手机号
      </Button>
    </View>
  )
}