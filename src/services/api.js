// src/services/api.js
import { request } from "../utils/request";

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
  // 文档地址: POST /v1/auth/phone/send-captcha
  return request("/auth/phone/send-captcha", "POST", data);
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
  return request("/auth/phone/verify", "POST", data);
};

/**
 * 3. 支付宝一键登录
 * @description 使用支付宝授权的加密数据换取后端 Token
 * @param {Object} data
 * @param {string} data.encrypted_data - 支付宝返回的加密数据 (response)
 * @param {Object} data.device - 设备信息 (用于风控)
 */
export const alipayLogin = (data) => {
  // 文档地址: POST /v1/auth/miniapp/alipay/exchange
  return request("/auth/miniapp/alipay/exchange", "POST", data);
};

/**
 * 4. 获取当前用户信息
 * @description 获取已登录用户的详细资料，用于判断用户状态 (status)
 * @returns {Promise} 返回用户信息对象
 */
export const getUserProfile = () => {
  // 文档地址: GET /v1/users/me
  return request("/users/me", "GET");
};

/**
 * 5. 滑块验证凭证兑换
 * @description 前端滑块通过后，将阿里云凭证发给后端进行二次校验，换取临时 Token
 * @param {Object} data
 * @param {string} data.phone - 手机号
 * @param {string} data.captcha_verify_param - 阿里云滑块返回的原始凭证
 * @param {string} data.scene_id - 场景ID
 */
export const verifySlider = (data) => {
  // 文档地址: POST /v1/auth/phone/verify-slider
  return request("/auth/phone/verify-slider", "POST", data);
};

// ==========================================
// 👥 紧急联系人设置模块
// ==========================================

/**
 * 1. 创建紧急联系人
 * @description 新增一个紧急联系人到用户账户
 * @param {Object} data
 * @param {string} data.display_name - 联系人名称 (如：妈妈、老公、儿子)
 * @param {string} data.relationship - 关系 (如：mother, spouse, son)
 * @param {string} data.phone - 联系人手机号
 * @param {number} data.priority - 优先级 (1=最高优先, 数字越大优先级越低)
 */
export const createContact = (data) => {
  // 文档地址: POST /v1/contacts
  return request("/v1/contacts", "POST", data);
};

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
 * @description 修改指定联系人的信息
 * @param {string} contactId - 联系人 ID
 * @param {Object} data - 要更新的字段 (display_name, relationship, phone, priority)
 */
export const updateContact = (contactId, data) => {
  // 文档地址: PUT /v1/contacts/:id
  return request(`/v1/contacts/${contactId}`, "PUT", data);
};

/**
 * 4. 删除紧急联系人
 * @description 从账户中移除指定的紧急联系人
 * @param {string} contactId - 联系人 ID
 */
export const deleteContact = (contactId) => {
  // 文档地址: DELETE /v1/contacts/:id
  return request(`/v1/contacts/${contactId}`, "DELETE");
};