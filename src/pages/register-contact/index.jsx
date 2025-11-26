// src/pages/index/index.jsx
import { useState, useEffect } from "react";
import { View, Text, Button } from "@tarojs/components";
import Taro, { useDidShow } from "@tarojs/taro";
import "./index.scss";
import ShakeInput from "../../components/ShakeInput";
// 🆕 引入你封装的 API 和配置常量
import { sendCaptcha, verifyLogin, alipayLogin, verifySlider } from "../../services/api";
import { ALIYUN_SCENE_ID } from "../../config/index";

// ============ 常量配置 ============
const PHONE_REGEX = /^1[3-9]\d{9}$/; // 手机号正则
const COUNTDOWN_SECONDS = 60; // 验证码倒计时时长

// 跳转路径常量（根据 PRD 预设）
const PATH_CONTACT_SETUP = "/pages/contact/index"; // 假设紧急联系人设置页

const PATH_HOME = "/pages/itinerary/index"; // 假设首页

export default function IndexPage() {
  // ============ 状态管理 ============
  const [phone, setPhone] = useState(""); // 手机号
  const [isError, setIsError] = useState(false); // 手机号错误提示
  const [code, setCode] = useState(""); // 验证码
  const [codeError, setCodeError] = useState(false); // 验证码错误提示
  const [endTime, setEndTime] = useState(0); // 倒计时结束时间戳
  const [displaySeconds, setDisplaySeconds] = useState(0); // 显示倒计时秒数
  // 滑块验证成功后获得的 Token，用于二次请求验证码
  const [sliderVerificationToken, setSliderVerificationToken] = useState(null);

  // ============ 倒计时逻辑 ============
  // 监听 endTime 变化，启动倒计时定时器
  useEffect(() => {
    if (endTime === 0) {
      setDisplaySeconds(0);
      return;
    }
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
    return () => clearInterval(timer);
  }, [endTime]);

  // 页面回到前台时重新计算倒计时（防止切后台导致倒计时暂停）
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

  // ============ 页面路由处理函数 ============
  /**
   * 根据用户状态跳转不同页面
   * @param {string} status - 用户状态 (active, contact, onboarding 等)
   */
  // src/pages/index/index.jsx

  const navigateBasedOnStatus = (status) => {
    Taro.hideLoading();
    if (status === 'active') {
      Taro.showToast({ title: "欢迎回来", icon: "success" });
      Taro.switchTab({ url: PATH_HOME }); 
    } 
    else if (status === 'contact' || status === 'onboarding') {
      Taro.showToast({ title: "验证成功", icon: "success" });
      setTimeout(() => {
         Taro.redirectTo({ url: PATH_CONTACT_SETUP }); 
      }, 1500);
    } 
    else {
      // 异常兜底：虽然理论上不会进这里，但为了代码健壮性，保留一个错误提示
      console.warn('未预期的用户状态:', status);
      Taro.showToast({ title: "登录状态异常，请联系客服", icon: "none" });
    }
  };
  // ============ 滑块验证逻辑 ============

  /**
   * 步骤 3：处理滑块验证成功后，兑换 Token 并重试发送验证码
   * @param {string} captchaVerifyParam - WebView 传回来的阿里云原始凭证
   */
  const handleSliderSuccess = async (captchaVerifyParam) => {
    console.log("🎉 滑块验证成功，开始兑换 Token...");
    
    try {
      Taro.showLoading({ title: "兑换凭证中..." });

      // 调用后端接口，用阿里云凭证换取我们自己的 Token
      const res = await verifySlider({
        phone: phone.trim(),
        captcha_verify_param: captchaVerifyParam, 
        scene_id: ALIYUN_SCENE_ID 
      });
      
      console.log("📦 [调试] 兑换接口返回:", res);

      // 兼容处理：获取最终的 Token
      const responseBody = res.data || res; 
      const finalToken = responseBody.data?.slider_verification_token || responseBody.slider_verification_token;
      
      if (!finalToken) {
          throw new Error("Token 获取失败，字段为空");
      }

      console.log("🔑 [调试] 拿到的 Final Token:", finalToken);
      
      Taro.hideLoading();
      Taro.showToast({ title: "验证通过", icon: "success" });

      // 保存 Token 并自动重试发送验证码
      setSliderVerificationToken(finalToken);
      setTimeout(() => {
        handleGetCode(null, finalToken); 
      }, 1000);

    } catch (error) {
      Taro.hideLoading();
      console.error("兑换滑块凭证失败:", error);
      Taro.showToast({ 
        title: error.error?.message || "滑块验证凭证无效", 
        icon: "none" 
      });
    }
  };

  /**
   * 步骤 1：触发滑块验证页面 (WebView)
   * 跳转到一个全屏的 WebView 页面加载阿里云 H5
   */
  const triggerSliderVerification = () => {
    Taro.navigateTo({
      url: "/pages/captcha/index", 
      events: {
        // 监听 WebView 页面传回来的数据
        getCaptchaVerifyParam: (data) => handleSliderSuccess(data),
      },
    });
  };

  // ============ 验证码逻辑 (核心：负责触发风控和重试) ============
  /**
   * 获取验证码
   * @param {any} e 
   * @param {string | null} forceToken - 如果是滑块成功后的重试，会传入 finalToken
   */
  const handleGetCode = async (e, forceToken = null) => {
    if (endTime > 0) return; // 倒计时中禁止点击

    // 校验手机号格式
    if (!PHONE_REGEX.test(phone.trim())) {
      setIsError(true);
      Taro.showToast({ title: "请先输入正确手机号", icon: "none" });
      return;
    }

    try {
      Taro.showLoading({ title: "发送中..." });

      const tokenToSend = forceToken || sliderVerificationToken;
      
      // 调用发送验证码接口
      await sendCaptcha({
        phone: phone.trim(),
        scene_id: ALIYUN_SCENE_ID,
        captcha_verify_param: tokenToSend // 携带滑块 Token (如果有)
      });

      // 发送成功
      Taro.hideLoading();
      Taro.showToast({ title: "验证码已发送", icon: "none" });
      setEndTime(Date.now() + COUNTDOWN_SECONDS * 1000); // 开始倒计时
      setSliderVerificationToken(null); // 消耗掉 Token

    }catch (error) {
      Taro.hideLoading();
      console.error("发送验证码失败:", error);
      
      // 解析错误码
      const errorCode = error?.data?.error?.code || error?.error?.code;
      console.log('🔍 [调试] 解析出的错误码:', errorCode);

      // 1. 触发风控：需要滑块验证
      if (errorCode === "VERIFICATION_SLIDER_REQUIRED") { 
        console.log("⚠️ 触发风控，需要滑块验证");
        triggerSliderVerification();
      } 
      // 2. 频率限制：今日次数超限
      else if (errorCode === "CAPTCHA_RATE_LIMITED") { 
        Taro.showToast({ title: "今日获取次数超限，请明天再试", icon: "none" });
      } 
      // 3. 其他错误
      else {
        const msg = error?.data?.error?.message || error?.error?.message || "发送失败";
        Taro.showToast({ title: msg, icon: "none" });
      }
    }
  };

 
  // ============ 验证码登录逻辑 (核心：处理 JWT 和路由) ============
  /**
   * 提交验证码登录
   */
  const handleSubmit = async () => {
    const trimmedPhone = phone.trim();
    const trimmedCode = code.trim();

    // 基础校验
    if (!PHONE_REGEX.test(trimmedPhone)) { setIsError(true); return; }
    if (!trimmedCode) { setCodeError(true); return; }

    try {
      Taro.showLoading({ title: "登录中..." });
      
      // 调用登录接口
      const res = await verifyLogin({
        phone: trimmedPhone,
        verify_code: trimmedCode
      });
      
      Taro.hideLoading();
     
      // 1. 提取 Token 和 User 对象
     const responseBody = res.data || {};
      const businessData = responseBody.data || responseBody; 

      // 从正确的对象里拿 user
      const { access_token, user } = businessData; 

      console.log('📦 [调试] 登录返回的用户信息:', user); // 加个日志看一眼

      if (access_token) {
        Taro.setStorageSync('accessToken', access_token);
      }

      // 现在 user 应该有值了，user.status 也就不会是 undefined 了
      navigateBasedOnStatus(user?.status);
    } catch (error) {
      Taro.hideLoading();
      setCodeError(true); // 触发输入框摇晃动画

      // 1. 安全地提取后端返回的错误码 (兼容不同层级)
      const errorObj = error.error || error.data?.error || {};
      const errorCode = errorObj.code;
      const backendMsg = errorObj.message;

      let displayMsg = "验证码错误"; // 默认兜底文案

      // 2. 根据错误码定制文案
      if (errorCode === 'VERIFICATION_CODE_EXPIRED') {
        // 场景 A: 过期 
        displayMsg = "验证码已过期，请重新获取";
        // 体验优化：既然过期了，清空验证码框
        setCode(""); 
      } 
      else if (errorCode === 'VERIFICATION_CODE_INVALID') {
        // 场景 B: 输错 
        displayMsg = "验证码不正确，请重新输入";
        // 体验优化：通常不清空，方便用户只改一位数字，或者清空看产品喜好
      } 
      else {
        // 场景 C: 其他未知错误 (直接显示后端返回的信息，或者默认文案)
        displayMsg = backendMsg || "登录失败，请稍后重试";
      }

      // 3. 显示提示
      Taro.showToast({ title: displayMsg, icon: "none", duration: 2000 });
      
      // 4. 0.5秒后重置错误状态 (为了下次能再次触发摇晃动画)
      setTimeout(() => setCodeError(false), 500);
    }
  };

  // ============ 支付宝一键登录逻辑 ============
  /**
   * 获取设备信息 (用于风控)
   */
  const getDeviceInfo = () => {
    try {
      const info = Taro.getSystemInfoSync();
      return { 
        platform: info.platform, 
        model: info.model, 
        app_version: info.version 
      };
    } catch (e) {
      return { platform: 'unknown', model: 'unknown', app_version: 'unknown' };
    }
  };

  /**
   * 交换加密手机号为真实手机号
   * @param {string} alipayJsonString - 支付宝 SDK 返回的 JSON 字符串
   */
  const exchangePhoneNumber = async (alipayJsonString) => {
    try {
      Taro.showLoading({ title: '登录中...' });
      
      // 1. 解析支付宝数据
      const alipayData = JSON.parse(alipayJsonString);
      const requestData = {
        encrypted_data: alipayData.response, 
        device: getDeviceInfo()
      };

      console.log('📤 [调试] 准备发送给后端的数据:', requestData);

      // 2. 调用后端接口解密手机号并登录
      const res = await alipayLogin(requestData);
      
      Taro.hideLoading();
      console.log('🚀 [调试] 后端原始返回 res:', res);

      // 3. 提取业务数据
      const responseData = res.data || res; 
      console.log('📦 [调试] 提取后的业务数据 responseData:', responseData);

      // 4. 校验逻辑
      if (responseData.code === "10000") {
        const mobile = responseData.mobile || "无号码数据";
        console.log('✅ [调试] 获取到手机号:', mobile);

        Taro.showToast({ 
          title: `登录成功: ${mobile}`, 
          icon: 'success',
          duration: 2000 
        });
        
        // 保存 Token
        if (responseData.access_token) {
          Taro.setStorageSync('accessToken', responseData.access_token);
        }
        
        // 跳转
        navigateBasedOnStatus(responseData.user?.status || 'active'); 
      } else {
        console.error('❌ [调试] 业务逻辑失败:', responseData);
        throw new Error(responseData.msg || "后端返回错误");
      }

    } catch (error) {
      Taro.hideLoading();
      console.error('❌ [调试] 支付宝登录流程异常:', error);
      Taro.showToast({ title: error.message || '登录失败', icon: 'none' });
    }
  };

  /**
   * 支付宝一键授权处理 (点击按钮触发)
   */
  const handleAlipayAuthorize = () => {
    Taro.showLoading({ title: '授权中...' });

    // 调用支付宝原生 API 获取加密手机号
    my.getPhoneNumber({
      success: (res) => {
        console.log('✅ 获取加密数据成功');
        exchangePhoneNumber(res.response); 
      },
      fail: (res) => {
        Taro.hideLoading();
        console.log('⚠️ 获取手机号失败:', res);
        const errMsg = res.error ? `${res.error}: ${res.errorMessage}` : '用户取消授权';
        Taro.showToast({ title: errMsg, icon: 'none' });
      },
    });
  };

  /**
   * 用户拒绝授权的回调
   */
  const onAuthError = () => {
    console.log('❌ 用户拒绝授权');
    Taro.hideLoading();
    Taro.showToast({ title: '您取消了授权', icon: 'none' });
  };

  // ============ 按钮状态计算 ============
  const isBtnDisabled = displaySeconds > 0;
  const btnText = isBtnDisabled ? `${displaySeconds}s后重试` : "获取验证码";

  // ============ 页面 UI ============
  return (
    <View className="index-container">
      <Text className="page-title">为了使用安否的功能，请填写一些基本信息</Text>

      <View className="form">
        {/* 手机号输入 */}
        <View className="form-item vertical">
          <Text className="form-label">绑定手机号</Text>
          <View className="input-with-btn">
            <ShakeInput
              className="full-input"
              placeholder="请输入手机号"
              type="number"
              value={phone}
              isError={isError}
              onInput={(e) => {
                setPhone(e.detail.value);
                if (isError) setIsError(false);
              }}
            />
          </View>
        </View>

        {/* 验证码输入 */}
        <View className="form-item vertical">
          <Text className="form-label">验证码</Text>
          <View className="input-with-btn">
            <ShakeInput
              className="full-input"
              placeholder="请输入验证码"
              type="number"
              value={code}
              isError={codeError}
              onInput={(e) => {
                setCode(e.detail.value);
                if (codeError) setCodeError(false);
              }}
            />
            <Button
              className={`get-code-btn-inside ${
                isBtnDisabled ? "manually-disabled" : ""
              }`}
              plain
              onClick={(e) => handleGetCode(e)}
            >
              {btnText}
            </Button>
          </View>
        </View>
      </View>

      {/* 操作按钮 */}
      <View className="button-group">
        {/* 验证码登录 */}
        <Button type="primary" className="submit-button" onClick={handleSubmit}>
          下一步
        </Button>

        <Text className="divider-text">- 或者 -</Text>

        {/* 支付宝一键登录 */}
        <Button
          className='submit-button auth-btn'
          open-type="getAuthorize"
          scope="phoneNumber"
          onGetAuthorize={handleAlipayAuthorize}
          onError={onAuthError}
        >
          点击授权支付宝关联手机号
        </Button>
      </View>
    </View>
  );
}
