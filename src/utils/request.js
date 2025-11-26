// src/utils/request.js
import Taro from "@tarojs/taro";
import { BASE_URL, USE_MOCK } from "../config/index";

//. 模拟后端计数器 (重置为0，方便你先登录进去)
let mockSmsCount = 0;

// 🆕 2. 模拟数据库：紧急联系人列表 (保存在内存中，刷新小程序会重置)
let mockContacts = [
  { 
    priority: 1, 
    display_name: "Mock妈妈", 
    relationship: "Mother", 
    phone_masked: "138****0000", 
    phone: "+8613800000000",
    created_at: "2023-01-01"
  }
];

export const request = async (url, method = "GET", data = {}) => {
  
  // ====== 🛑 本地 Mock 拦截区 ======
  if (USE_MOCK) {
    console.log(`🚧 [Mock调试] ${method} 请求: ${url}`, data);

    // ---------------------------------------------------------
    // 🆕 模块 A: 紧急联系人管理 (模拟增删改查)
    // ---------------------------------------------------------

    // A1. 获取列表 (GET /v1/contacts)
    if (url.includes('/v1/contacts') && method === 'GET') {
      return Promise.resolve({
        statusCode: 200,
        data: {
          data: mockContacts // 返回当前的内存数组
        }
      });
    }

    // A2. 新增联系人 (POST /v1/contacts)
    if (url.includes('/v1/contacts') && method === 'POST') {
      // 模拟冲突校验：如果该顺位(priority)已经有人了
      const exists = mockContacts.find(c => c.priority === data.priority);
      if (exists) {
        return Promise.reject({
          statusCode: 409,
          data: { error: { code: 'CONTACT_PRIORITY_CONFLICT', message: 'Mock: 该顺位已存在联系人' } }
        });
      }
      
      // 模拟入库
      const newContact = {
        ...data,
        phone_masked: data.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'), // 简单模拟脱敏
        created_at: new Date().toISOString()
      };
      mockContacts.push(newContact);
      // 按顺位排序
      mockContacts.sort((a, b) => a.priority - b.priority);

      return Promise.resolve({ statusCode: 201, data: { data: newContact } });
    }

    // A3. 删除联系人 (DELETE /v1/contacts/{priority})
    if (url.includes('/v1/contacts/') && method === 'DELETE') {
      // 提取 URL 最后的数字 (priority)
      const priority = parseInt(url.split('/').pop());
      
      // 从数组中移除
      const initialLength = mockContacts.length;
      mockContacts = mockContacts.filter(c => c.priority !== priority);
      
      if (mockContacts.length === initialLength) {
         // 没删掉，说明不存在
         return Promise.resolve({ statusCode: 404, data: {} });
      }

      return Promise.resolve({ statusCode: 200, data: { message: "Mock: 删除成功" } });
    }

    // A4. 修改联系人 (PUT /v1/contacts/{priority})
    if (url.includes('/v1/contacts/') && method === 'PUT') {
      const priority = parseInt(url.split('/').pop());
      const index = mockContacts.findIndex(c => c.priority === priority);
      
      if (index > -1) {
        // 更新数据
        mockContacts[index] = {
          ...mockContacts[index],
          ...data,
          phone_masked: data.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
        };
        return Promise.resolve({ statusCode: 200, data: { data: mockContacts[index] } });
      }
      return Promise.resolve({ statusCode: 404, data: {} });
    }

    // ---------------------------------------------------------
    // 模块 B: 登录与验证 (保持之前的逻辑)
    // ---------------------------------------------------------

    // B1. 滑块兑换
    if (url.includes('/auth/phone/verify-slider')) {
      return Promise.resolve({
        statusCode: 200,
        data: {
          data: {
            slider_verification_token: "mock_final_token_" + Date.now(),
            expires_at: "2099-12-31"
          }
        }
      });
    }

    // B2. 发送验证码
    if (url.includes('/auth/phone/send-captcha')) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          if (data.captcha_verify_param && data.captcha_verify_param.startsWith('mock_final_token')) {
             resolve({ statusCode: 200, data: { message: "Mock: 发送成功 (滑块后)" } });
             return;
          }
          mockSmsCount++;
          if (mockSmsCount > 10) {
             reject({ statusCode: 429, data: { error: { code: "CAPTCHA_RATE_LIMITED", message: "Mock: 次数超限" } } });
          } else if (mockSmsCount > 2) {
             reject({ statusCode: 429, data: { error: { code: "VERIFICATION_SLIDER_REQUIRED" } } });
          } else {
             resolve({ statusCode: 200, data: { message: "Mock: 发送成功" } });
          }
        }, 500);
      });
    }

    // B3. 登录
    if (url.includes('/auth/phone/verify')) {
      return Promise.resolve({
        statusCode: 200,
        data: {
          data: {
            access_token: "mock_sms_token",
            // ⚠️ 如果你是新用户测试，把 status 改为 'onboarding'
            user: { id: "888", status: "onboarding", nickname: "Mock新人" } 
          }
        }
      });
    }
    
    // B4. 支付宝登录
    if (url.includes('/auth/miniapp/alipay/exchange')) {
      return Promise.resolve({
        statusCode: 200,
        data: {
          code: "10000",
          msg: "Success",
          mobile: "+8613800138000",
          access_token: "mock_alipay_token",
          user: { id: "999", status: "active" }
        }
      });
    }

    // Mock 兜底
    console.warn(`⚠️ [Mock] 未匹配 URL: ${url}`);
    return Promise.resolve({ statusCode: 200, data: { data: {} } });
  }
  // ====== 🛑 Mock 区域结束 ======


  // ====== 🚀 真实请求区 ======
  const token = Taro.getStorageSync("accessToken");
  const header = {
    "Content-Type": "application/json; charset=utf-8",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const res = await Taro.request({
      url: BASE_URL + url,
      method,
      data,
      header,
    });

    if (res.statusCode === 401) {
      Taro.removeStorageSync('accessToken');
      Taro.reLaunch({ url: '/pages/login/index' }); // 假设你的登录页路径是这个
      throw res.data;
    }
    
    return res; 
  } catch (err) {
    console.error('Request Error:', err);
    throw err;
  }
};