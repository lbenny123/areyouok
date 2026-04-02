// src/pages/register-contact/index.jsx
import { useState, useEffect, useRef } from "react";
import { View, Text, Button, Image } from "@tarojs/components";
import Taro, { useDidShow, useDidHide } from "@tarojs/taro";

import "./index.scss";
import ShakeInput from "../../components/ShakeInput";
import SliderCaptcha from "../../components/SliderCaptcha"; // 自定义滑块组件
import logoImg from "../../assets/images/logo2.png";
import { sendCaptcha, verifyLogin, alipayLogin } from "../../services/api";
import { ALIYUN_SCENE_ID } from "../../config/index";

// ==========================================
// 1. 常量与配置
// ==========================================
const PHONE_REGEX = /^1[3-9]\d{9}$/; // 手机号正则
const COUNTDOWN_SECONDS = 60; // 验证码倒计时

const ROUTES = {
  CONTACT_SETUP: "/pages/contacts/index",
  HOME: "/pages/itinerary/index",
};

// 后端返回的错误码 (用于判断是否需要滑块)
const ERROR_CODES = {
  SLIDER_REQUIRED: "VERIFICATION_SLIDER_REQUIRED", // 需要滑块
  RATE_LIMITED: "CAPTCHA_RATE_LIMITED", // 频率超限
  CODE_EXPIRED: "VERIFICATION_CODE_EXPIRED", // 验证码过期
  CODE_INVALID: "VERIFICATION_CODE_INVALID", // 验证码错误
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
    if (Taro.uma) Taro.uma.trackEvent("view_register_page");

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
      Taro.uma.trackEvent("page_stay_duration", {
        duration_ms: duration,
        page: "register_index",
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
    if (status === "active") {
      Taro.showToast({ title: "欢迎回来", icon: "success" });
      Taro.switchTab({ url: ROUTES.HOME });
    } else if (status === "contact" || status === "onboarding") {
      Taro.showToast({ title: "验证成功", icon: "success" });
      Taro.redirectTo({ url: ROUTES.CONTACT_SETUP });
    } else {
      Taro.showToast({ title: "登录状态异常", icon: "none" });
    }
  };
  // 获取 AuthCode 的方法，供 短信 和 支付宝登录 两处复用
  // 获取环境对应的授权码 (WeChat: code / Alipay: authCode)
const getPlatformAuthCode = () => {
  return new Promise((resolve, reject) => {
    const env = Taro.getEnv();

    // ---- 1. 微信环境逻辑 ----
    if (env === Taro.ENV_TYPE.WEAPP) {
      Taro.login({
        success: (res) => {
          if (res.code) {
            resolve(res.code);
          } else {
            reject(new Error("微信登录失败：未获取到 code"));
          }
        },
        fail: (err) => reject(err),
      });
    } 
    // ---- 2. 支付宝环境逻辑 ----
    else if (env === Taro.ENV_TYPE.ALIPAY) {
      // 支付宝可以直接使用 my.getAuthCode 或 Taro.login
      // 如果需要特定 scope (如 auth_base)，建议保留原生的 my 调用
      my.getAuthCode({
        scopes: "auth_base",
        success: (res) => {
          if (res.authCode) {
            resolve(res.authCode);
          } else {
            reject(new Error("支付宝授权失败：未获取到 authCode"));
          }
        },
        fail: (err) => reject(err),
      });
    } else {
      reject(new Error("当前环境不支持此登录方式"));
    }
  });
};
  // ==========================================
  // 5. 模块：滑块验证 (Risk Control)
  // ==========================================

  // 打开滑块弹窗
  const triggerSliderVerification = () => {
    console.log("🔄 触发风控，弹出滑块组件...");

    // 📊 [埋点] 触发滑块验证
    if (Taro.uma) Taro.uma.trackEvent("slider_trigger");

    setIsSliderVisible(true);
  };

  // 关闭滑块弹窗
  const handleSliderClose = () => {
    // 📊 [埋点] 用户主动关闭滑块
    if (Taro.uma)
      Taro.uma.trackEvent("slider_abandon", { step: "user_closed_modal" });

    setIsSliderVisible(false);
  };

  // 滑块验证通过 -> 拿到 Token -> 自动重试发送验证码
  const handleSliderSuccess = (token) => {
    console.log("🎉 滑块验证通过，Token:", token);
    //埋点
    if (Taro.uma) Taro.uma.trackEvent("slider_pass", { step: "success" });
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
      if (Taro.uma) Taro.uma.trackEvent("get_code_click_disabled");
      return;
    }

    // 校验手机号
    if (!PHONE_REGEX.test(phone.trim())) {
      // 📊 [埋点] 手机号格式错误
      if (Taro.uma)
        Taro.uma.trackEvent("input_format_error", {
          field: "phone",
          length: phone.length,
        });

      setIsError(true);
      return;
    }

    try {
      Taro.showLoading({ title: "准备中..." });

      // [新增步骤] 1. 先获取 AuthCode
      // 这里的 AuthCode 用于后端识别是哪个支付宝用户在请求发短信
      let authCode = "";
      try {
        authCode = await getPlatformAuthCode();
        console.log("📱 发送短信前获取 authCode 成功:", authCode);
      } catch (authErr) {
        console.error("AuthCode 获取失败", authErr);
        // 如果 AuthCode 获取失败，是否阻止发送？通常建议阻止，否则后端会报错
        Taro.hideLoading();
        Taro.showToast({ title: "环境异常，请刷新重试", icon: "none" });
        return;
      }

      Taro.showLoading({ title: "发送中..." });

      const tokenToSend = forceToken || sliderVerificationToken;

      // [修改] 2. 发送请求带上 auth_code
      await sendCaptcha({
        phone: phone.trim(),
        // scene_id: ALIYUN_SCENE_ID,
        captcha_verify_param: tokenToSend,
        verify_token: tokenToSend,
        auth_code: authCode,
      });

      Taro.hideLoading();

      if (Taro.uma)
        Taro.uma.trackEvent("get_verify_code", { status: "success" });

      Taro.showToast({ title: "验证码已发送", icon: "none" });
      setEndTime(Date.now() + COUNTDOWN_SECONDS * 1000);
      setSliderVerificationToken(null);
    } catch (error) {
      Taro.hideLoading();
      console.error("发送失败:", error);
      if (Taro.uma)
        Taro.uma.trackEvent("get_verify_code", { status: "failed" });

      const responseData = error.data || error;
      const errorCode =
        responseData.code || (responseData.error && responseData.error.code);
      const errorMsg = responseData?.error?.message || "发送失败";
      console.log(error)
      if (errorCode === ERROR_CODES.SLIDER_REQUIRED) {
        
        if (forceToken) {
          Taro.showToast({ title: "验证失效，请重试", icon: "none" });
          setSliderVerificationToken(null);
          return;
        }
        console.log("⚠️ 后端要求滑块验证");
        triggerSliderVerification();
      } else if (errorCode === ERROR_CODES.RATE_LIMITED) {
        Taro.showToast({ title: "今日次数超限，请明天再试", icon: "none" });
      } else {
        Taro.showToast({ title: errorMsg, icon: "none" });
      }
    }
  };

  // ==========================================
  // 7. 模块：手机号登录 (Login)
  // ==========================================

  const handleSubmit = async () => {
    // 📊 [埋点] 点击登录按钮
    if (Taro.uma) Taro.uma.trackEvent("login_auth_click", { method: "sms" });

    const trimmedPhone = phone.trim();
    const trimmedCode = code.trim();

    // 校验输入
    if (!PHONE_REGEX.test(trimmedPhone)) {
      setIsError(true);
      // 📊 [埋点] 提交时手机号格式错误
      if (Taro.uma)
        Taro.uma.trackEvent("submit_validate_fail", { reason: "phone_format" });
      return;
    }
    if (!trimmedCode) {
      setCodeError(true);
      // 📊 [埋点] 提交时验证码为空
      if (Taro.uma)
        Taro.uma.trackEvent("submit_validate_fail", { reason: "code_empty" });
      return;
    }

    try {
      Taro.showLoading({ title: "登录中..." });
      // 统一获取平台授权码（微信 code / 支付宝 authCode）
      let authCode = "";
      try {
        authCode = await getPlatformAuthCode();
        console.log("验证码校验前获取 authCode 成功:", authCode);
      } catch (authErr) {
        console.error("AuthCode 获取失败", authErr);
        Taro.hideLoading();
        Taro.showToast({ title: "环境异常，请刷新重试", icon: "none" });
        return;
      }
      // 调用登录接口
      const res = await verifyLogin({
        phone: trimmedPhone,
        verify_code: trimmedCode,
        auth_code: authCode,
      });
      console.log("登录成功，返回数据:", res);

      const { access_token, refresh_token, user } = extractBusinessData(res);

      if (access_token) {
        // 📊 [埋点] 登录成功
        if (Taro.uma)
          Taro.uma.trackEvent("login_result", {
            method: "sms",
            status: "success",
          });

        // 存储 Token 并跳转
        Taro.setStorageSync("accessToken", access_token);
        Taro.setStorageSync("refresh_token", refresh_token);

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
      if (Taro.uma)
        Taro.uma.trackEvent("login_result", {
          method: "sms",
          status: "fail",
          error_code: errorCode,
          fail_reason: displayMsg,
        });

      Taro.showToast({ title: displayMsg, icon: "none" });
      setTimeout(() => setCodeError(false), 500);
    }
  };

  // ==========================================
  // 8. 模块：支付宝一键登录 (Alipay)
  // ==========================================

  // [修改点 1] 增加 authCode 入参，并优化 response 解析逻辑
  const exchangePhoneNumber = async (phoneRes, authCode) => {
    try {
      Taro.showLoading({ title: "登录中..." });

      let deviceInfo = {
        platform: "unknown",
        model: "unknown",
        app_version: "1.0.0",
      };
      try {
        const sysInfo = Taro.getSystemInfoSync();
        deviceInfo = {
          platform: sysInfo.platform || "unknown",
          model: sysInfo.model || "unknown",
          app_version: sysInfo.version || "1.0.0",
        };
      } catch (e) {}

      phoneRes = JSON.parse(phoneRes);
      const content = phoneRes.response;
      const sign = phoneRes.sign;

      console.log("提交给后端的数据:", { content, sign, authCode, deviceInfo });

      const res = await alipayLogin({
        auth_code: authCode, // [新增] 必传，后端用它换取 UserID
        response: content, // 支付宝SDK返回的加密内容体
        sign: sign, // 支付宝SDK返回的签名
        sign_type: "RSA2", // 根据后端需求，通常固定
        encrypt_type: "AES", // 根据后端需求，通常固定
        device: deviceInfo,
      });

      Taro.hideLoading();
      const { access_token, refresh_token, user } = extractBusinessData(res);

      if (access_token) {
        Taro.setStorageSync("accessToken", access_token);
        Taro.setStorageSync("refresh_token", refresh_token);
        console.log("支付宝登录成功，用户信息:", user);
        // 📊 [埋点] 支付宝登录成功
        if (Taro.uma)
          Taro.uma.trackEvent("login_result", {
            method: "alipay",
            status: "success",
          });

        const successTip = user?.nickname
          ? `欢迎，${user.nickname}`
          : "登录成功";
        Taro.showToast({ title: successTip, icon: "success" });

        navigateBasedOnStatus(user?.status);
      } else {
        throw new Error("未获取到身份凭证");
      }
    } catch (error) {
      Taro.hideLoading();
      console.error("支付宝登录异常:", error);

      const errorCode =
        error.data?.error?.code ||
        error.data?.code ||
        error.statusCode ||
        "UNKNOWN_ALIPAY_ERROR";

      const msg = error.data?.error?.message || error.message || "登录失败";

      // 📊 [埋点]
      if (Taro.uma) {
        Taro.uma.trackEvent("login_result", {
          method: "alipay",
          status: "fail",
          error_code: errorCode,
          fail_reason: msg,
        });
      }

      Taro.showToast({ title: msg, icon: "none" });
    }
  };

  // 微信获取手机号回调

  // A. 用户点击“同意”后的回调
  const onGetAuthorizeSuccess = (e) => {
    console.log("用户已同意授权，开始获取手机号...");

    // 📊 [埋点] 用户点击了同意
    if (Taro.uma) Taro.uma.trackEvent("alipay_auth_agree");

    Taro.showLoading({ title: "获取中..." });

    // B. 用户同意后，主动调用 JS API 获取加密数据
    my.getPhoneNumber({
      success: async (res) => {
        console.log("1. 拿到手机号加密数据:", res);

        // C. 获取加密数据成功后，立即获取 AuthCode
        // 确保 AuthCode 是最新的，且仅在成功拿到手机号后才去获取，避免浪费
        try {
          const authCode = await getPlatformAuthCode();
          console.log("2. 拿到 AuthCode:", authCode);

          if (!authCode) throw new Error("获取授权码失败");

          // D. 两者都有了，发送给后端
          await exchangePhoneNumber(res.response, authCode);
        } catch (err) {
          Taro.hideLoading();
          console.error("后续流程异常", err);
          Taro.showToast({ title: "登录流程异常", icon: "none" });
        }
      },
      fail: (res) => {
        Taro.hideLoading();
        console.log("获取手机号加密数据失败:", res);
        // 这种情况极少发生，因为用户已经授权了，除非系统错误
        Taro.showToast({ title: "获取手机号失败", icon: "none" });
      },
    });
  };

  // E. 用户点击“拒绝”的回调
  const onAuthError = (e) => {
    console.log("用户拒绝或授权失败", e);
    Taro.hideLoading();
    // 📊 [埋点]
    if (Taro.uma)
      Taro.uma.trackEvent("alipay_auth_fail", { reason: "user_deny" });
    Taro.showToast({ title: "您取消了授权", icon: "none" });
  };

  // ==========================================
  // 9. UI 渲染
  // ==========================================

  const isBtnDisabled = displaySeconds > 0;
  const btnText = isBtnDisabled ? `${displaySeconds}s后重试` : "获取验证码";
  const isAlipay = Taro.getEnv() === Taro.ENV_TYPE.ALIPAY;

  return (
    <View className={`index-container ${process.env.TARO_ENV === 'weapp' ? 'weapp-layout' : 'alipay-layout'}`}>
      {/* 头部：Logo 在左，标题在右 */}
      <View className="header-section">
        <View className="title-row">
          {/* Logo 直接放，不需要圆圈容器 */}
          <Image className="small-logo-inline" src={logoImg} />
          <Text className="header-title font-title">开启您的平安守护</Text>
        </View>
        <Text className="header-subtitle">请绑定手机号以注册账号</Text>
      </View>

      <View className="form">
        {/* --- 手机号 --- */}
        <View className="form-item vertical">
          <Text className="form-label">绑定手机号</Text>
          <View className={`input-with-btn ${isError ? "error-border" : ""}`}>
            <ShakeInput
              className="full-input"
              placeholder="请输入手机号"
              placeholderClass="input-placeholder"
              type="number"
              value={phone}
              isError={isError} // 这个传给子组件，让子组件摇晃
              onInput={(e) => {
                setPhone(e.detail.value);
                if (isError) setIsError(false);
              }}
            />
          </View>
        </View>

        {/* --- 验证码 --- */}
        <View className="form-item vertical">
          <Text className="form-label">验证码</Text>

          {/* 🔴 核心修改：在这里判断 codeError */}
          <View className={`input-with-btn ${codeError ? "error-border" : ""}`}>
            <ShakeInput
              className="full-input"
              placeholder="请输入验证码"
              placeholderClass="input-placeholder"
              type="number"
              value={code}
              isError={codeError} // 让子组件摇晃
              onInput={(e) => {
                setCode(e.detail.value);
                if (codeError) setCodeError(false);
              }}
            />

            <Button
              className={`get-code-btn-inside ${
                isBtnDisabled ? "manually-disabled" : ""
              }`}
              plain={isAlipay ? true : false}
              hoverClass="none"
              onClick={(e) => handleGetCode(e)}
            >
              {btnText}
            </Button>
          </View>
          {/* 底线 */}
          <View className="input-line"></View>
        </View>
      </View>

      {/* 底部按钮组 (保持不变) */}
      <View className="button-group">
        <Button
          /* 💡 逻辑说明：
      微信端 (weapp)：它是唯一的按钮，使用高亮样式 'auth-btn'
      支付宝端 (alipay)：它是次要选择，使用淡色样式 'primary-gradient'
    */
          className={`submit-button ${
            process.env.TARO_ENV === "weapp" ? "auth-btn" : "primary-gradient"
          }`}
          onClick={handleSubmit}
        >
          下一步
        </Button>

        {process.env.TARO_ENV === "alipay" && (
          <>
            <Text className="divider-text">-或者-</Text>
            <Button
              className="submit-button auth-btn"
              open-type="getAuthorize"
              scope="phoneNumber"
              onGetAuthorize={onGetAuthorizeSuccess}
              onError={onAuthError}
              onClick={() => {
                if (Taro.uma) Taro.uma.trackEvent("alipay_auth_start");
              }}
            >
              点击授权支付宝关联手机号
            </Button>
          </>
        )}
      </View>
      <SliderCaptcha
        isVisible={isSliderVisible}
        onClose={handleSliderClose}
        onSuccess={handleSliderSuccess}
      />
    </View>
  );
}
