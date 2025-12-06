// src/pages/register-contact/index.jsx
import { useState, useEffect, useRef } from "react"; 
import { View, Text, Button } from "@tarojs/components";
import Taro, { useDidShow, useDidHide } from "@tarojs/taro";

import "./index.scss";
import ShakeInput from "../../components/ShakeInput";
import SliderCaptcha from "../../components/SliderCaptcha"; // 自定义滑块组件

import { sendCaptcha, verifyLogin, alipayLogin } from "../../services/api";
import { ALIYUN_SCENE_ID } from "../../config/index";

// ==========================================
// 1. 常量与配置
// ==========================================
const PHONE_REGEX = /^1[3-9]\d{9}$/; // 手机号正则
const COUNTDOWN_SECONDS = 60;        // 验证码倒计时

const ROUTES = {
  CONTACT_SETUP: "/pages/contacts/index",
  HOME: "/pages/itinerary/index",
};

// 后端返回的错误码 (用于判断是否需要滑块)
const ERROR_CODES = {
  SLIDER_REQUIRED: "VERIFICATION_SLIDER_REQUIRED", // 需要滑块
  RATE_LIMITED: "CAPTCHA_RATE_LIMITED",            // 频率超限
  CODE_EXPIRED: "VERIFICATION_CODE_EXPIRED",       // 验证码过期
  CODE_INVALID: "VERIFICATION_CODE_INVALID",       // 验证码错误
};

export default function IndexPage() {
  // ==========================================
  // 2. 状态管理 (State)
  // ==========================================
  
  // 表单数据
  const [phone, setPhone] = useState(""); 
  const [code, setCode] = useState(""); 
  
  // UI 交互状态 (错误红框、倒计时)
  const [isError, setIsError] = useState(false);
  const [codeError, setCodeError] = useState(false);
  const [endTime, setEndTime] = useState(0);
  const [displaySeconds, setDisplaySeconds] = useState(0);
  
  // 滑块验证状态
  const [isSliderVisible, setIsSliderVisible] = useState(false); // 控制弹窗显示
  const [sliderVerificationToken, setSliderVerificationToken] = useState(null); // 滑块通过后的 Token

  // 埋点统计用的计时器
  const startTime = useRef(Date.now());

  // ==========================================
  // 3. 生命周期与埋点
  // ==========================================

  // 倒计时计时器逻辑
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
  
  // 页面显示：记录开始时间、恢复倒计时
  useDidShow(() => {
    startTime.current = Date.now();
    
    // 📊 [埋点] 页面曝光
    if (Taro.uma) Taro.uma.trackEvent('view_register_page');

    // 恢复倒计时显示 (防止切后台后时间不准)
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

  // 页面隐藏：计算停留时长并上报
  useDidHide(() => {
    const duration = Date.now() - startTime.current;
    
    // 📊 [埋点] 页面停留时长
    if (Taro.uma) {
        Taro.uma.trackEvent('page_stay_duration', { 
            duration_ms: duration,
            page: 'register_index'
        });
    }
  });

  // ==========================================
  // 4. 通用工具函数
  // ==========================================

  // 提取后端数据 (兼容 res.data 多层包裹的情况)
  const extractBusinessData = (res) => {
    const httpBody = res.data || res;
    return httpBody.data || httpBody;
  };

  // 根据用户状态跳转 (新用户去设置联系人，老用户去首页)
  const navigateBasedOnStatus = (status) => {
    Taro.hideLoading();
    if (status === 'active') {
      Taro.showToast({ title: "欢迎回来", icon: "success" });
      Taro.switchTab({ url: ROUTES.HOME }); 
    } 
    else if (status === 'contact' || status === 'onboarding') {
      Taro.showToast({ title: "验证成功", icon: "success" });
      Taro.redirectTo({ url: ROUTES.CONTACT_SETUP }); 
    } 
    else {
      Taro.showToast({ title: "登录状态异常", icon: "none" });
    }
  };

  // ==========================================
  // 5. 模块：滑块验证 (Risk Control)
  // ==========================================
 
  // 打开滑块弹窗
  const triggerSliderVerification = () => {
    console.log("🔄 触发风控，弹出滑块组件...");
    
    // 📊 [埋点] 触发滑块验证
    if (Taro.uma) Taro.uma.trackEvent('slider_trigger');
    
    setIsSliderVisible(true); 
  };

  // 关闭滑块弹窗
  const handleSliderClose = () => {
    // 📊 [埋点] 用户主动关闭滑块
    if (Taro.uma) Taro.uma.trackEvent('slider_abandon', { step: 'user_closed_modal' });
    
    setIsSliderVisible(false);
  };

  // 滑块验证通过 -> 拿到 Token -> 自动重试发送验证码
  const handleSliderSuccess = (token) => {
    console.log("🎉 滑块验证通过，Token:", token);
    //埋点 
    if (Taro.uma) Taro.uma.trackEvent('slider_pass', { step: 'success' });
    setIsSliderVisible(false);

    setSliderVerificationToken(token);

    // 延迟 500ms 自动重试发送验证码
    setTimeout(() => {
      handleGetCode(null, token); 
    }, 500);
  };
  
  // ==========================================
  // 6. 模块：发送验证码 (Send SMS)
  // ==========================================

  const handleGetCode = async (e, forceToken = null) => {
    // 倒计时中禁止点击
    if (endTime > 0) {
        // 📊 [埋点] 倒计时期间重复点击
        if (Taro.uma) Taro.uma.trackEvent('get_code_click_disabled');
        return; 
    }
    
    // 校验手机号
    if (!PHONE_REGEX.test(phone.trim())) {
      // 📊 [埋点] 手机号格式错误
      if (Taro.uma) Taro.uma.trackEvent('input_format_error', { field: 'phone', length: phone.length });
      
      setIsError(true);
      return;
    }

    try {
      Taro.showLoading({ title: "发送中..." });

      // 优先使用传入的 Token (滑块通过后)，否则用 State 里的
      const tokenToSend = forceToken || sliderVerificationToken;
      console.log("📤 发送验证码，Token:", tokenToSend || "无");
      
      await sendCaptcha({
        phone: phone.trim(),
        scene_id: ALIYUN_SCENE_ID,
        captcha_verify_param: tokenToSend, // 兼容旧接口
        verify_token: tokenToSend          // 兼容新接口
      });

      Taro.hideLoading();
      
      // 📊 [埋点] 验证码发送成功
      if (Taro.uma) Taro.uma.trackEvent('get_verify_code', { status: 'success' });
      
      Taro.showToast({ title: "验证码已发送", icon: "none" });
      setEndTime(Date.now() + COUNTDOWN_SECONDS * 1000); // 开始倒计时
      setSliderVerificationToken(null); // 消耗掉 Token

    } catch (error) {
      Taro.hideLoading();
      console.error("发送失败:", error);
      
      // 📊 [埋点] 验证码发送失败
      if (Taro.uma) Taro.uma.trackEvent('get_verify_code', { status: 'failed' });

      // 解析错误信息
      const responseData = error.data || error;
      const errorCode = responseData.code || (responseData.error && responseData.error.code);
      const errorMsg = responseData?.error?.message || "发送失败"; 

      console.log("错误代码:", errorCode);

      // --- 错误处理分支 ---
      
      // 情况 A: 需要滑块验证
      if (errorCode === ERROR_CODES.SLIDER_REQUIRED) { 
        // 如果已经带了 Token 还是报错，说明 Token 无效，停止死循环
        if (forceToken) {
           Taro.showToast({ title: "验证失效，请重试", icon: "none" });
           setSliderVerificationToken(null);
           return;
        }
        console.log("⚠️ 需要滑块验证");
        triggerSliderVerification(); // 👈 唤起弹窗
      } 
      // 情况 B: 频率限制
      else if (errorCode === ERROR_CODES.RATE_LIMITED) { 
        Taro.showToast({ title: "今日次数超限，请明天再试", icon: "none" });
      } 
      // 情况 C: 普通错误
      else {
        Taro.showToast({ title: errorMsg, icon: "none" });
      }
    }
  };

  // ==========================================
  // 7. 模块：手机号登录 (Login)
  // ==========================================

  const handleSubmit = async () => {
    // 📊 [埋点] 点击登录按钮
    if (Taro.uma) Taro.uma.trackEvent('login_auth_click', { method: 'sms' });
    
    const trimmedPhone = phone.trim();
    const trimmedCode = code.trim();

    // 校验输入
    if (!PHONE_REGEX.test(trimmedPhone)) { 
      setIsError(true);
      // 📊 [埋点] 提交时手机号格式错误
      if (Taro.uma) Taro.uma.trackEvent('submit_validate_fail', { reason: 'phone_format' });
      return;
    }
    if (!trimmedCode) { 
      setCodeError(true);
      // 📊 [埋点] 提交时验证码为空
      if (Taro.uma) Taro.uma.trackEvent('submit_validate_fail', { reason: 'code_empty' });
      return; 
    }

    try {
      Taro.showLoading({ title: "登录中..." });
      
      // 调用登录接口
      const res = await verifyLogin({
        phone: trimmedPhone,
        verify_code: trimmedCode
      });
      
      const { access_token, user } = extractBusinessData(res);

      if (access_token) {
        // 📊 [埋点] 登录成功
        if (Taro.uma) Taro.uma.trackEvent('login_result', { method: 'sms', status: 'success' });
        
        // 存储 Token 并跳转
        Taro.setStorageSync('accessToken', access_token);
        navigateBasedOnStatus(user?.status);
      }

    } catch (error) {
      Taro.hideLoading();
      setCodeError(true); // 触发输入框摇晃

      const errorObj = error.error || error.data?.error || {};
      const errorCode = errorObj.code;
      let displayMsg = "验证码错误";

      // 细分错误提示
      if (errorCode === ERROR_CODES.CODE_EXPIRED) {
        displayMsg = "验证码已过期，请重新获取";
        setCode("");
      } else if (errorCode === ERROR_CODES.CODE_INVALID) {
        displayMsg = "验证码不正确";
      } else {
        displayMsg = errorObj.message || "登录失败";
      }

      // 📊 [埋点] 登录失败
      if (Taro.uma) Taro.uma.trackEvent('login_result', {
        method: 'sms', 
        status: 'fail', 
        error_code: errorCode,
        fail_reason: displayMsg });
      
      Taro.showToast({ title: displayMsg, icon: "none" });
      setTimeout(() => setCodeError(false), 500);
    }
  };

  // ==========================================
  // 8. 模块：支付宝一键登录 (Alipay)
  // ==========================================

  // 步骤 2: 用加密数据换取 Token
  const exchangePhoneNumber = async (response) => {
  try {
    Taro.showLoading({ title: '登录中...' });
    
    let deviceInfo = { platform: 'unknown', model: 'unknown', app_version: '1.0.0' };
    try { 
      const sysInfo = Taro.getSystemInfoSync();
      deviceInfo = {
        platform: sysInfo.platform || 'unknown',
        model: sysInfo.model || 'unknown',
        app_version: sysInfo.version || '1.0.0'
      };
    } catch (e) {}
    response= JSON.parse(response);
    console.log("消息", response.response,response.sign, deviceInfo);
    const res = await alipayLogin({
      response: response.response,
      sign: response.sign,
      sign_type: 'RSA2',
      encrypt_type: 'AES',
      device: deviceInfo
    });
      
      Taro.hideLoading();
      const { access_token, user } = extractBusinessData(res);

      if (access_token) {
        Taro.setStorageSync('accessToken', access_token);
        
        // 📊 [埋点] 支付宝登录成功
        if (Taro.uma) Taro.uma.trackEvent('login_result', { method: 'alipay', status: 'success' });
        
        const successTip = user?.nickname ? `欢迎，${user.nickname}` : "登录成功";
        Taro.showToast({ title: successTip, icon: 'success' });
        navigateBasedOnStatus(user?.status); 
      } else {
        throw new Error("未获取到身份凭证");
      }

    } catch (error) {
      Taro.hideLoading();
      console.error('支付宝登录异常:', error);
     const errorCode = 
      error.data?.error?.code ||      // 尝试获取后端自定义的 code (结构一)
      error.data?.code ||             // 尝试获取后端自定义的 code (结构二)
      error.statusCode ||             // 尝试获取 HTTP 状态码 (如 400, 500)
      'UNKNOWN_ALIPAY_ERROR';         // 默认值，如果都找不到则标记为未知

    const msg = error.data?.error?.message || error.message || '登录失败';

    // 📊 [埋点] 支付宝登录失败，新增 error_code 字段
    if (Taro.uma) {
      Taro.uma.trackEvent('login_result', { 
        method: 'alipay', 
        status: 'fail',
        error_code: errorCode, // ✅ 新增字段
        fail_reason: msg 
      });
    }
      
      Taro.showToast({ title: msg, icon: 'none' });
    }
  };

  // 步骤 1: 唤起支付宝授权弹窗
  const handleAlipayAuthorize = () => {
    // 📊 [埋点] 点击支付宝授权按钮
    if (Taro.uma) Taro.uma.trackEvent('alipay_auth_start');
    Taro.showLoading({ title: '授权中...' });
    my.getPhoneNumber({
      success: (res) => {
        console.log("调用支付宝授权接口", res);
        exchangePhoneNumber(res.response ); 
      },
      fail: (res) => {
        Taro.hideLoading();
        
        // 📊 [埋点] 支付宝授权失败/取消
        if (Taro.uma) Taro.uma.trackEvent('alipay_auth_fail', { reason: res.errorMessage || 'user_cancel' });
        
        Taro.showToast({ title: '用户取消授权', icon: 'none' });
      },
    });
    
  };

  const onAuthError = () => {
    Taro.hideLoading();
    Taro.showToast({ title: '您取消了授权', icon: 'none' });
  };

  // ==========================================
  // 9. UI 渲染
  // ==========================================
  
  const isBtnDisabled = displaySeconds > 0;
  const btnText = isBtnDisabled ? `${displaySeconds}s后重试` : "获取验证码";

  return (
    <View className="index-container">
      <Text className="page-title">为了使用安否的功能，请填写一些基本信息</Text>

      <View className="form">
        {/* --- 手机号输入框 --- */}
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

        {/* --- 验证码输入框 --- */}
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
              className={`get-code-btn-inside ${isBtnDisabled ? "manually-disabled" : ""}`}
              plain
              onClick={(e) => handleGetCode(e)}
            >
              {btnText}
            </Button>
          </View>
        </View>
      </View>

      {/* --- 底部按钮组 --- */}
      <View className="button-group">
        <Button type="primary" className="submit-button" onClick={handleSubmit}>
          下一步
        </Button>

        <Text className="divider-text">- 或者 -</Text>

        <Button
          className='submit-button auth-btn'
          onClick={handleAlipayAuthorize}
          onError={onAuthError}
          open-type="getAuthorize" 
          scope="phoneNumber"
        >
          点击授权支付宝关联手机号
        </Button>
      </View>

      {/* --- 滑块验证弹窗 (默认隐藏) --- */}
      <SliderCaptcha 
        isVisible={isSliderVisible} 
        onClose={handleSliderClose}
        onSuccess={handleSliderSuccess}
      />
    </View>
  );
}