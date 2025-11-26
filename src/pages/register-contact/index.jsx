// src/pages/index/index.jsx
import { useState, useEffect } from "react";
import { View, Text, Button } from "@tarojs/components";
import Taro, { useDidShow } from "@tarojs/taro";
import "./index.scss";
import ShakeInput from "../../components/ShakeInput";

// 🆕 1. 引入你的自定义滑块组件 (确保路径正确)
import SliderCaptcha from "../../components/SliderCaptcha"; 

import { sendCaptcha, verifyLogin, alipayLogin } from "../../services/api";
import { ALIYUN_SCENE_ID } from "../../config/index";

// ============ 🛠 常量配置 ============
const PHONE_REGEX = /^1[3-9]\d{9}$/;
const COUNTDOWN_SECONDS = 60;

const ROUTES = {
  CONTACT_SETUP: "/pages/register-contact/index", // 修正为你实际的联系人页面路径
  HOME: "/pages/itinerary/index",
};

const ERROR_CODES = {
  SLIDER_REQUIRED: "VERIFICATION_SLIDER_REQUIRED",
  RATE_LIMITED: "CAPTCHA_RATE_LIMITED",
  CODE_EXPIRED: "VERIFICATION_CODE_EXPIRED",
  CODE_INVALID: "VERIFICATION_CODE_INVALID",
};

export default function IndexPage() {
  // ============ 📦 状态管理 ============
  const [phone, setPhone] = useState(""); 
  const [code, setCode] = useState(""); 
  
  const [isError, setIsError] = useState(false);
  const [codeError, setCodeError] = useState(false);
  
  const [endTime, setEndTime] = useState(0);
  const [displaySeconds, setDisplaySeconds] = useState(0);
  
  // 🆕 2. 新增状态：控制滑块弹窗显示
  const [isSliderVisible, setIsSliderVisible] = useState(false);
  
  const [sliderVerificationToken, setSliderVerificationToken] = useState(null);

  // ============ ⏳ 倒计时逻辑 ============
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

  // ============ 🔧 工具函数 ============
  const extractBusinessData = (res) => {
    const httpBody = res.data || res;
    const businessData = httpBody.data || httpBody;
    return businessData;
  };

  const navigateBasedOnStatus = (status) => {
    Taro.hideLoading();
    if (status === 'active') {
      Taro.showToast({ title: "欢迎回来", icon: "success" });
      Taro.switchTab({ url: ROUTES.HOME }); 
    } 
    else if (status === 'contact' || status === 'onboarding') {
      Taro.showToast({ title: "验证成功", icon: "success" });
      setTimeout(() => {
         Taro.redirectTo({ url: ROUTES.CONTACT_SETUP }); 
      }, 1500);
    } 
    else {
      Taro.showToast({ title: "登录状态异常", icon: "none" });
    }
  };

  // ============ 🧩 滑块验证逻辑 (修改版) ============
 
  /**
   * 触发滑块验证：不再跳转，而是显示弹窗
   */
  const triggerSliderVerification = () => {
    console.log("🔄 触发风控，弹出滑块组件...");
    setIsSliderVisible(true); // 显示自定义组件
  };

  /**
   * 滑块关闭回调
   */
  const handleSliderClose = () => {
    setIsSliderVisible(false);
  };

  /**
   * 滑块成功回调
   * @param {string} token - 自定义组件生成的 Mock Token
   */
  const handleSliderSuccess = (token) => {
    console.log("🎉 滑块验证通过，Token:", token);
    
    // 1. 关闭弹窗
    setIsSliderVisible(false);

    // 2. 保存 Token
    setSliderVerificationToken(token);

    // 3. 携带 Token 自动重试发送验证码
    // 注意：因为使用自定义组件(Mock)，我们跳过了调用 verifySlider 接口
    // 直接把 token 传给 handleGetCode，request.js 里的 Mock 逻辑会放行
    setTimeout(() => {
      handleGetCode(null, token); 
    }, 500);
  };
  
  // ============ 📩 验证码发送逻辑 ============

  const handleGetCode = async (e, forceToken = null) => {
    if (endTime > 0) return;
    
    if (!PHONE_REGEX.test(phone.trim())) {
      setIsError(true);
      return;
    }

    try {
      Taro.showLoading({ title: "发送中..." });

      const tokenToSend = forceToken || sliderVerificationToken;
      console.log("📤 发送验证码，Token:", tokenToSend || "无");
      
      await sendCaptcha({
        phone: phone.trim(),
        scene_id: ALIYUN_SCENE_ID,
        captcha_verify_param: tokenToSend, // 兼容旧文档字段
        verify_token: tokenToSend          // 兼容新文档字段
      });

      Taro.hideLoading();
      Taro.showToast({ title: "验证码已发送", icon: "none" });
      setEndTime(Date.now() + COUNTDOWN_SECONDS * 1000);
      setSliderVerificationToken(null); // 清空 Token，防止下次复用

    } catch (error) {
      Taro.hideLoading();
      console.error("发送失败:", error);

      const responseData = error.data || error;
      const errorDetail = responseData.error || {};
      const errorCode = errorDetail.code;

      // 1. 触发风控 -> 唤起滑块
      if (errorCode === ERROR_CODES.SLIDER_REQUIRED) { 
        // 熔断保护：如果带了 Token 还报错，说明 Token 无效，停止循环
        if (forceToken) {
           Taro.showToast({ title: "验证失效，请重试", icon: "none" });
           setSliderVerificationToken(null);
           return;
        }
        console.log("⚠️ 需要滑块验证");
        triggerSliderVerification(); // 👈 此时会打开弹窗
      } 
      // 2. 频率限制
      else if (errorCode === ERROR_CODES.RATE_LIMITED) { 
        Taro.showToast({ title: "今日次数超限，请明天再试", icon: "none" });
      } 
      // 3. 其他错误
      else {
        const msg = errorDetail.message || "发送失败";
        Taro.showToast({ title: msg, icon: "none" });
      }
    }
  };

  // ============ 🔐 登录逻辑 ============

  const handleSubmit = async () => {
    const trimmedPhone = phone.trim();
    const trimmedCode = code.trim();

    if (!PHONE_REGEX.test(trimmedPhone)) { setIsError(true); return; }
    if (!trimmedCode) { setCodeError(true); return; }

    try {
      Taro.showLoading({ title: "登录中..." });
      
      const res = await verifyLogin({
        phone: trimmedPhone,
        verify_code: trimmedCode
      });
      
      const { access_token, user } = extractBusinessData(res);

      if (access_token) {
        Taro.setStorageSync('accessToken', access_token);
        navigateBasedOnStatus(user?.status);
      }

    } catch (error) {
      Taro.hideLoading();
      setCodeError(true);

      const errorObj = error.error || error.data?.error || {};
      const errorCode = errorObj.code;
      let displayMsg = "验证码错误";

      if (errorCode === ERROR_CODES.CODE_EXPIRED) {
        displayMsg = "验证码已过期，请重新获取";
        setCode("");
      } else if (errorCode === ERROR_CODES.CODE_INVALID) {
        displayMsg = "验证码不正确";
      } else {
        displayMsg = errorObj.message || "登录失败";
      }

      Taro.showToast({ title: displayMsg, icon: "none" });
      setTimeout(() => setCodeError(false), 500);
    }
  };

  // ============ 💳 支付宝一键登录 ============

  const exchangePhoneNumber = async (alipayJsonString) => {
    try {
      Taro.showLoading({ title: '登录中...' });
      
      const alipayData = JSON.parse(alipayJsonString);
      
      let deviceInfo = { platform: 'unknown' };
      try { deviceInfo = Taro.getSystemInfoSync(); } catch (e) {}

      const res = await alipayLogin({
        encrypted_data: alipayData.response, 
        device: deviceInfo
      });
      
      Taro.hideLoading();
      const { access_token, user } = extractBusinessData(res);

      if (access_token) {
        Taro.setStorageSync('accessToken', access_token);
        const successTip = user?.nickname ? `欢迎，${user.nickname}` : "登录成功";
        Taro.showToast({ title: successTip, icon: 'success' });
        navigateBasedOnStatus(user?.status); 
      } else {
        throw new Error("未获取到身份凭证");
      }

    } catch (error) {
      Taro.hideLoading();
      console.error('支付宝登录异常:', error);
      const msg = error.data?.error?.message || error.message || '登录失败';
      Taro.showToast({ title: msg, icon: 'none' });
    }
  };

  const handleAlipayAuthorize = () => {
    Taro.showLoading({ title: '授权中...' });
    my.getPhoneNumber({
      success: (res) => {
        exchangePhoneNumber(res.response); 
      },
      fail: (res) => {
        Taro.hideLoading();
        // 错误处理
        Taro.showToast({ title: '用户取消授权', icon: 'none' });
      },
    });
  };

  const onAuthError = () => {
    Taro.hideLoading();
    Taro.showToast({ title: '您取消了授权', icon: 'none' });
  };

  const isBtnDisabled = displaySeconds > 0;
  const btnText = isBtnDisabled ? `${displaySeconds}s后重试` : "获取验证码";

  return (
    <View className="index-container">
      <Text className="page-title">为了使用安否的功能，请填写一些基本信息</Text>

      <View className="form">
        {/* 手机号 */}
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

        {/* 验证码 */}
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

      <View className="button-group">
        <Button type="primary" className="submit-button" onClick={handleSubmit}>
          下一步
        </Button>

        <Text className="divider-text">- 或者 -</Text>

        {/* 🆕 3. 修正支付宝按钮：删除 open-type，完全依赖 onClick */}
        <Button
          className='submit-button auth-btn'
          onClick={handleAlipayAuthorize}
          onError={onAuthError}
        >
          点击授权支付宝关联手机号
        </Button>
      </View>

      {/* 🆕 4. 挂载你的自定义滑块组件 */}
      <SliderCaptcha 
        isVisible={isSliderVisible} 
        onClose={handleSliderClose}
        onSuccess={handleSliderSuccess}
      />
    </View>
  );
}