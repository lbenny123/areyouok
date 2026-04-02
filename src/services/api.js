// src/services/api.js
import { request } from "../utils/request";



export const checkWaitlistStatus = (data) => {
  return request("/v1/users/waitlist",'POST', data);
};

/**
 * 获取用户资料与设置
 * @description 获取已登录用户的详细资料，用于判断用户状态 (status)
 * @returns {Promise} 返回用户信息对象
 */
export const getUserProfile = () => {
  // 文档地址: GET /v1/users/me
  return request("/v1/users/me", "GET");
};


// ==========================================
// 📱 手机号验证与登录模块
// ==========================================

/**
 * 1. 发送手机验证码
 * @description 向指定手机号发送短信验证码，可能需要滑块验证参数
 * @param {Object} data
 * @param {string} data.phone - 手机号
 * @param {string} data.scene_id - 阿里云场景ID (配置常量)
 * @param {string} [data.captcha_verify_param] - (可选) 滑块验证通过后的 Token
 */
export const sendCaptcha = (data) => {
  // // 构造请求体
  // const payload = {
  //   phone: data.phone,
  //   // scene_id: data.scene_id,
  // };

  // // ⚡️ 关键修正：参数名映射
  // // 前端通用名叫 captcha_verify_param，但在发送验证码时，后端要的是 verify_token
  // if (data.captcha_verify_param) {
  //   payload.verify_token = data.captcha_verify_param;
  // }

  return request("/v1/auth/phone/send-captcha", "POST",data );
};
/**
 * 2. 验证码登录/注册
 * @description 提交手机号和验证码进行登录，自动注册新用户
 * @param {Object} data
 * @param {string} data.phone - 手机号
 * @param {string} data.verify_code - 用户输入的验证码
 */
export const verifyLogin = (data) => {
  // 文档地址: POST /v1/auth/phone/verify
  return request("/v1/auth/phone/verify", "POST", data);
};

/**
 * 3. 支付宝一键登录 
 * @description 使用支付宝授权的 code 换取后端 Token
 * @param {Object} data
 * @param {string} data.auth_code - 支付宝返回的 authCode
 * @param {Object} data.device - 设备信息
 */
export const alipayLogin = (data) => {
  // 文档地址: POST /v1/auth/miniapp/alipay/exchange
  return request("/v1/auth/miniapp/alipay/exchange", "POST", data);
};

/**
 * 4. 滑块验证凭证兑换
 * @description 前端滑块通过后，将阿里云凭证发给后端进行二次校验，换取临时 Token
 * @param {Object} data
 * @param {string} data.phone - 手机号
 * @param {string} data.captcha_verify_param - 阿里云滑块返回的原始凭证
 * @param {string} data.scene_id - 场景ID
 */
export const verifySlider = (data) => {
  // 文档地址: POST /v1/auth/phone/verify-slider
  return request("/v1/auth/phone/verify-slider", "POST", data);
};

// ==========================================
// 👥 紧急联系人设置模块
// ==========================================



/**
 * 2. 获取紧急联系人列表
 * @description 获取当前用户的所有紧急联系人，用于列表页展示
 * @returns {Promise} 返回联系人数组
 */
export const getContacts = () => {
  // 文档地址: GET /v1/contacts
  return request("/v1/contacts", "GET");
};

/**
 * 3. 更新紧急联系人
 */
export const updateContact = (payload) => {
    // 必须按顺序传参：url, method, data
    return request(`/v1/contacts`, 'PUT', payload);
};

// ==========================================
// 🆕 行程报备模块 (Journey)
// ==========================================

/**
 * 1. 获取行程列表
 * 文档地址: GET /v1/journeys
 */
export const getJourneys = (params = {}) => {
  return request("/v1/journeys", "GET", params);
};

/**
 * 2. 创建行程报备
 * 文档地址: POST /v1/journeys
 */
export const createJourney = (data) => {
  return request("/v1/journeys", "POST", data);
};

/**
 * 3. 更新行程报备
 * 文档地址: PATCH /v1/journeys/{journey_id}
 */
export const updateJourney = (journeyId, data) => {
  return request(`/v1/journeys/${journeyId}`, "POST", data);
};

/**
 * 4. 完成行程（归来打卡）
 * 文档地址: POST /v1/journeys/{journey_id}/complete
 */
export const completeJourney = (journeyId) => {
  return request(`/v1/journeys/${journeyId}/complete`, "POST");
};

/**
 * 5. 删除行程
 * 文档地址: DELETE /v1/journeys/{journey_id} (假设)
 */
export const deleteJourney = (journeyId) => {
  return request(`/v1/journeys/${journeyId}`, "DELETE");
};

// ==========================================
// 平安打卡模块 (Peace Check-In)
// ==========================================

/**
 * 1. 查询当天打卡状态
 * 文档地址: GET /v1/check-ins/today
 */
export const getTodayCheckInStatus = () => {
  return request("/v1/check-ins/today", "GET");
};

/**
 * 2. 完成当日打卡
 * 文档地址: POST /v1/check-ins/today/complete
 */
export const completeTodayCheckIn = () => {
  return request("/v1/check-ins/today/complete", "POST");
};
/**
 * 3. 查询打卡历史 (可选，用于历史记录页)
 * 文档地址: GET /v1/check-ins/history
 */
export const getCheckInHistory = (params = {}) => {
  // params: { from, to, status, limit, cursor }
  return request("/v1/check-ins/history", "GET", params);
};


// ==========================================
// 用户资料与设置模块
// ==========================================

/**
 * 1. 获取用户全量信息（开头有，好多模块要用）
 */


/**
 * 2. 更新用户设置 (平安打卡开关等)
 * 根据你的要求，发送 settings 相关字段
 */
export const updateSettings = (data) => {
  return request("/v1/users/me/settings", "PUT", data);
};

// 更新设置 (同时支持更新 nickname)
// data 示例: { daily_check_in_enabled: true } 或 { nickname: "新名字" }

// 3.删除用户
export const deleteUser = () => {
  console.log('⚙️ 调用删除用户 API');
  return request("/v1/users/me", "DELETE");
};
// ../../services/api.js

export const getUserStatus = () => {
  return request('/v1/users/me/status','GET'
  )
}


// [保留] 获取排队总人数 (GET) - 如果你其他地方还要用的话可以留着
export const getWaitlistStatus = ( ) => {
  return request("/v1/auth/waitlist/status", 'GET');
};


// 微信小程序 code 换取登录态 (Token/用户信息)
export const wechatLogin = (data) => {
  return request("/v1/auth/miniapp/wechat/exchange", "POST", data);
};