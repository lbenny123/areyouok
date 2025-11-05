// src/pages/index/index.jsx
import { useState, useEffect } from 'react'; 
import { View, Text, Button } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import './index.scss'; 
import ShakeInput from '../../components/ShakeInput';

// 手机号正则校验规则
const PHONE_REGEX = /^1[3-9]\d{9}$/;
// 验证码倒计时总秒数
const COUNTDOWN_SECONDS = 60;

export default function IndexPage() {
  // 手机号输入框的值
  const [phone, setPhone] = useState('');
  const [isError, setIsError] = useState(false);
  // 验证码
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);
  // mock生成的验证码（本地校验，无后端）
  const [mockCode, setMockCode] = useState('');
  // 验证码倒计时结束时间（时间戳）
  const [endTime, setEndTime] = useState(0);
  // 当前倒计时剩余秒数
  const [displaySeconds, setDisplaySeconds] = useState(0);

  //     ---验证码倒计时---
  
  // 管理验证码倒计时，自动刷新剩余秒数，根据endTime触发
  useEffect(() => {
    if (endTime === 0) {
      setDisplaySeconds(0);
      return;
    }
    // 每秒刷新倒计时
    const timer = setInterval(() => {
      const remaining = endTime - Date.now();
      if (remaining <= 0) {
        clearInterval(timer);
        setDisplaySeconds(0);
        setEndTime(0);
      } else {
        setDisplaySeconds(Math.ceil(remaining / 1000));
      }
    }, 1000);
    // 页面卸载或倒计时变化时清理定时器
    return () => clearInterval(timer);
  }, [endTime]);

  // App切回前台时校准倒计时，保证体验一致
  useDidShow(() => {
    if (endTime > 0) {
      const remaining = endTime - Date.now();
      if (remaining <= 0) {
        setDisplaySeconds(0);
        setEndTime(0);
      } else {
        setDisplaySeconds(Math.ceil(remaining / 1000));
      }
    }
  });


  // 获取验证码按钮点击逻辑
  const handleGetCode = () => {
    // 倒计时期间禁止重复获取
    if (endTime > 0) return;
    // 校验手机号格式
    if (!PHONE_REGEX.test(phone.trim())) {
      setIsError(true);
      Taro.showToast({
        title: '请先输入正确手机号',
        icon: 'none',
        position: 'top',
      });
      //错误效果持续0.5s后消失
      setTimeout(() => setIsError(false), 500);
      return;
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
    const newCode = String(Math.floor(100000 + Math.random() * 900000));
    setMockCode(newCode);
    Taro.showToast({
      title: `验证码: ${newCode}`,
      icon: 'none',
      position: 'top',
    });
    // 启动倒计时
    setEndTime(Date.now() + COUNTDOWN_SECONDS * 1000);
  };
    // 验证码按钮禁用与显示文本
  const isBtnDisabled = displaySeconds > 0;
  const btnText = isBtnDisabled ? `${displaySeconds}s后重试` : '获取验证码';



  // ---下一步按钮点击逻辑，校验手机号和验证码---
  const handleSubmit = () => {
    const trimmedPhone = phone.trim();
    const trimmedCode = code.trim();
    // 校验手机号格式
    if (!PHONE_REGEX.test(trimmedPhone)) {
      setIsError(true);
      Taro.showToast({
        title: '手机号格式错误',
        icon: 'none',
        position: 'top',
      });
      setTimeout(() => setIsError(false), 500);
      return;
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
      setCodeError(true);
      Taro.showToast({ title: '验证码错误', icon: 'none', position: 'top' });
      setTimeout(() => setCodeError(false), 500);
      return;
    }
    // 校验通过，重置错误状态
    setIsError(false);
    setCodeError(false);
    Taro.showToast({ title: '验证成功', icon: 'success', position: 'top' });
    Taro.navigateTo({
        url: '/pages/index/index', // 假设下一页是这个
      })
  };


// --- (新增) 支付宝隐私协议授权回调 ---
  const handlePrivacyAuth = (e) => {
    console.log('触发了隐私协议事件', e);

    // 弹出一个Modal让用户确认
    // 【重要】这里的 content 需要替换成你自己在支付宝后台配置的隐私协议的简要内容
    Taro.showModal({
      title: '隐私保护指引',
      content: '请您仔细阅读并同意我们的《xxx隐私协议》...（请替换为你的协议内容）',
      success: (res) => {
        if (res.confirm) {
          // 用户点击了“同意”
          // 必须调用 resolve()，授权流程才能继续
          console.log('用户同意隐私协议');
          e.detail.resolve();
        } else {
          // 用户点击了“取消”
          // 必须调用 reject()，终止授权流程
          console.log('用户拒绝隐私协议');
          e.detail.reject();
        }
      },
      fail: () => {
         // 弹窗失败，也算拒绝
         e.detail.reject();
      }
    });
  };


  // --- 支付宝授权回调函数 ---
  const handleAuthGetPhone = (e) => {
    // e.detail 就包含了支付宝返回的所有信息
    console.log('支付宝授权回调:', e.detail)

    // --- A. 检查用户是否“拒绝”授权 ---
    // (如果用户点了“拒绝”，e.detail.encryptedData 就会不存在)
    // 【注意】隐私协议被拒绝，或者获取手机号被拒绝，都会走到这里
    if (!e.detail.encryptedData) {
      Taro.showToast({
        title: '您取消了授权',
        icon: 'none',
        position: 'top',
      })
      return // 提前退出
    }

    // --- B. 用户点击了“允许”！ ---
    // e.detail.encryptedData 就是那个“加密数据包”
    // e.detail.iv 是“加密向量”
    
    // (在真实项目中，你会把 e.detail 发给后端)
    // const encryptedData = e.detail.encryptedData
    // const iv = e.detail.iv
    // Taro.request({ url: '你的后端API', data: { encryptedData, iv }, ... })
    

    // --- C. (Mock 逻辑) 我们“假装”后端解密成功了 ---
    
    console.log('【Mock】拿到了加密数据包，假装发给后端解密...')
    
    // 1. 显示“加载中”
    Taro.showLoading({ title: '正在授权...' })

    // 2. 假装有 1.5 秒的网络延迟
    setTimeout(() => {
      // 3. 关掉“加载中”
      Taro.hideLoading()
      
      // 4. 提示 Mock 成功
      Taro.showToast({
        title: '授权成功！(Mock)',
        icon: 'success',
        position: 'top',
      })
      
      // 5. (重要) 授权成功 = 登录成功，跳转到下一页！
      // (和 handleSubmit 里成功后去的地方一样)
      Taro.navigateTo({
        url: '/pages/index/index', // 假设下一页是这个
      })

    }, 1500) // 1.5 秒
  }



  // 页面结构
  return (
    <View className='index-container'>
      <Text className='page-title'>为了使用安否的功能，请填写一些基本信息</Text>

    {/*  ------ 表单区域 ------ */}
      <View className='form'>
        {/* --- 手机号输入区域 --- */}
        <View className='form-item vertical'>
          <Text className='form-label'>绑定手机号</Text>
          <View className='input-with-btn'> 
            <ShakeInput
              className='full-input'
              placeholder='请输入手机号'
              type='number'
              value={phone}
              isError={isError}
              onInput={(e) => {
                setPhone(e.detail.value);
                if (isError) setIsError(false);
              }}
            />
            </View>
        </View>

        {/* --- 验证码输入区域 --- */}
        <View className='form-item vertical'>
          <Text className='form-label'>验证码</Text>
          <View className='input-with-btn'>
            <ShakeInput
              className='full-input'
              placeholder='请输入验证码'
              type='number'
              value={code}
              isError={codeError}
              onInput={(e) => {
                setCode(e.detail.value);
                if (codeError) setCodeError(false);
              }}
            />
            <Button
              className={`get-code-btn-inside ${isBtnDisabled ? 'manually-disabled' : ''}`}
              plain
              onClick={handleGetCode}
            >
              {btnText}
            </Button>
            </View>
        </View>
      </View>

        {/* ------- 按钮区域 ------- */}
      <View className='button-group'>
        {/* 下一步按钮 */}
        <Button type='primary' className='submit-button' onClick={handleSubmit}>
          下一步
        </Button>
        {/* 分隔符文字 */}
        <Text className='divider-text'>- 或者 -</Text>
        {/* 支付宝授权按钮 */}
         {/* <Button
          className='submit-button auth-btn'
          open-type='getPhoneNumber'
          onGetPhoneNumber={handleAuthGetPhone}
          // --- (修改) 新增此行 ---
          onAgreePrivacyAuthorization={handlePrivacyAuth}
        >
          点击授权支付宝关联手机号
        </Button> */}
        {/* --- 这是你的“Mock 专用”按钮 --- */}
        <Button
          className='submit-button auth-btn'
          
          // 1. (重要) 把 open-type 和 onGetPhoneNumber 注释掉！
          // open-type='getPhoneNumber'
          // onGetPhoneNumber={handleAuthGetPhone}

          // 2. (重要) 换回我们最熟悉的 onClick
          onClick={() => {
            
            // 3. (Mock 核心) 我们“假装”支付宝返回了一个“允许”的事件
            //    我们“伪造”一个包含 encryptedData 的 e.detail 对象
            const fakeEvent = {
              detail: {
                encryptedData: 'This-is-a-fake-encrypted-data-string'
                // (我们只需要让 e.detail.encryptedData 存在即可)
              }
            }
            
            // 4. 手动调用你的回调函数，并把“假事件”传给它
            handleAuthGetPhone(fakeEvent)
          }}
        >
          (Mock 模式) 点击授权支付宝
        </Button>
      </View>
    </View>
  );
}
