// src/utils/request.js
import Taro from "@tarojs/taro";
import { BASE_URL, USE_MOCK } from "../config/index";

//. 模拟后端计数器 (重置为0，方便你先登录进去)
let mockSmsCount = 3;
//模拟紧急联系人卡片
let mockContacts = [
  { 
    priority: 1, 
    display_name: "Mock妈妈", 
    relationship: "Mother", 
    phone_masked: '19942166440',
    created_at: "2023-01-01"
  }
];

//模拟行程报备项目
let mockJourneys = [
  { 
    id: "1", 
    title: "Mock黄山徒步", 
    status: "ongoing", 
    expected_return_time: "2025-11-08T16:00:00+08:00", 
    note: "备注1",
    created_at: "2023-01-01" 
  }
];
//模拟平安打卡数据
let mockCheckIns = {
  // 默认今天未打卡
  today: {
    date: new Date().toISOString().split('T')[0], // "2025-03-05"
    status: "pending", // pending | done
    deadline: "20:00:00",
    grace_until: "21:00:00"
  }
};

// src/utils/request.js (升级版 Mock 数据)

let mockUserProfile = {
  id: "888",
  nickname: "Mock小安",
  status: "active", // 用户状态
  
  // 额度信息 (如果你要测个人中心)
  quotas: {
    sms_balance: 100,
    voice_balance: 50
  },
  
  // 设置信息 (平安打卡核心)
  settings: {
    daily_check_in_enabled: true, // 开关
    daily_check_in_deadline: "20:00:00",
    daily_check_in_grace_until: "21:00:00",
    journey_auto_notify: true
  }
};

export const request = async (url, method = "GET", data = {}) => {
  
  // ====== 🛑 本地 Mock 拦截区 ======
  if (USE_MOCK) {
    console.log(`🚧 [Mock调试] ${method} 请求: ${url}`, data);

    // ---------------------------------------------------------
    // 🆕 模块 A: 紧急联系人管理 (模拟增删改查)
    // ---------------------------------------------------------

    // A1. 获取列表 (GET)
    // 匹配: /v1/contacts
    if (url.includes('/v1/contacts') && method === 'GET') {
      console.log('🔍 [Mock] 获取列表');
      const mockResponseList = mockContacts.map(c => ({
          ...c,
          phone_masked: c.phone, 
          // phone: c.phone // 可传可不传，反正前端优先读 masked
      }));
      return Promise.resolve({
        statusCode: 200,
        data: { data: mockResponseList }
      });
    }

    // A2. 新增联系人 (POST)
    if (url.endsWith('/v1/contacts') && method === 'POST') {
      console.log('Bn [Mock] 新增联系人', data);
      
      if (mockContacts.find(c => c.priority === data.priority)) {
         return Promise.reject({ statusCode: 409, data: { error: { code: 'CONTACT_PRIORITY_CONFLICT' } } });
      }
      const newContact = { 
          ...data, 
          id: Date.now().toString(),
          created_at: new Date().toISOString() 
      };
      mockContacts.push(newContact);
      mockContacts.push(newContact);
      mockContacts.sort((a, b) => a.priority - b.priority);
      
      return Promise.resolve({ statusCode: 201, data: { data: newContact } });
    }

    // A3. 更新联系人 (PUT)
    // 匹配: /v1/contacts/1, /v1/contacts/2 ...
    // 💡 逻辑改为：只要包含 '/v1/contacts/' 且方法是 PUT
    if (url.includes('/v1/contacts/') && method === 'PUT') {
      // 虽然不用正则，但我们还得把 URL 最后的数字(priority) 抠出来
      const priority = parseInt(url.split('/').pop()); 
      console.log(`📝 [Mock] 更新第 ${priority} 顺位`, data);

      const index = mockContacts.findIndex(c => c.priority === priority);
      if (index > -1) {
        mockContacts[index] = { ...mockContacts[index], ...data };
        return Promise.resolve({ statusCode: 200, data: { data: mockContacts[index] } });
      }
      return Promise.resolve({ statusCode: 404, data: {} });
    }

    // A4. 删除联系人 (DELETE)
    // 💡 逻辑同上：只要包含 '/v1/contacts/' 且方法是 DELETE
    if (url.includes('/v1/contacts/') && method === 'DELETE') {
      const priority = parseInt(url.split('/').pop());
      console.log(`🗑️ [Mock] 删除第 ${priority} 顺位`);
      
      mockContacts = mockContacts.filter(c => c.priority !== priority);
      return Promise.resolve({ statusCode: 200, data: { message: "Deleted" } });
    }

    // ---------------------------------------------------------
    // 模块 B: 登录与验证 (保持之前的逻辑)
    // ---------------------------------------------------------

    // B1. 滑块兑换
    if (url.includes('/v1/auth/phone/verify-slider')) {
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

   // 2. 模拟：发送验证码
    if (url.includes('/auth/phone/send-captcha')) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          console.log('🔍 [Mock检查] 收到的参数:', data);

          // 🛠️ 修复点 1：兼容两个字段名 (后端要 verify_token，前端旧代码可能传 captcha_verify_param)
          const token = data.verify_token || data.captcha_verify_param;
          
          // 🛠️ 修复点 2：放宽 Token 内容校验
          // 只要是字符串，且包含 "mock_" (兼容 mock_token_xxx 和 mock_final_token)，就认为通过
          if (token && typeof token === 'string' && token.includes('mock_')) {
             console.log('✅ [Mock] 验证通过，放行发送！Token:', token);
             
             // 可选：重置计数器，防止下次误判
             // mockSmsCount = 0; 
             
             resolve({ 
               statusCode: 200, 
               data: { data: { message: "Mock: 验证码发送成功" } } 
             });
             return;
          }

          // 没带 Token 或 Token 不对，才去检查次数
          mockSmsCount++;
          console.log(`🔢 [Mock] 第 ${mockSmsCount} 次请求，无有效Token`);

          if (mockSmsCount > 2) {
            console.log('⚠️ [Mock] 触发风控，拒绝请求');
            reject({
              statusCode: 429,
              data: {
                error: { 
                  code: "VERIFICATION_SLIDER_REQUIRED", 
                  message: "需要滑块验证" 
                }
              }
            });
          } else {
            resolve({ 
              statusCode: 200, 
              data: { data: { message: "Mock: 发送成功" } } 
            });
          }
        }, 500);
      });
    }

    // B3. 登录
    if (url.includes('/v1/auth/phone/verify')) {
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
    if (url.includes('/v1/auth/miniapp/alipay/exchange')) {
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
    // =========================================================
    // 🆕 模块 C: 行程报备 Mock
    // =========================================================

    // C1. 获取列表
    if (url.includes('/v1/journeys') && method === 'GET') {
      // 简单模拟状态筛选
      let list = mockJourneys;
      if (data.status) {
        list = list.filter(j => j.status === data.status);
      }
      return Promise.resolve({ statusCode: 200, data: { data: list } });
    }

    // C2. 创建行程
    if (url.endsWith('/v1/journeys') && method === 'POST') {
      const newJourney = {
        id: Date.now().toString(),
        title: data.title,
        status: 'ongoing', // 默认进行中
        expected_return_time: data.expected_return_time,
        note: data.note || '',
        created_at: new Date().toISOString()
      };
      mockJourneys.unshift(newJourney); // 加到最前面
      return Promise.resolve({ statusCode: 201, data: { data: newJourney } });
    }

    // C3. 更新行程 (PATCH)
    if (url.match(/\/v1\/journeys\/\w+$/) && method === 'PATCH') {
      const id = url.split('/')[3]; // /v1/journeys/{id}
      const index = mockJourneys.findIndex(j => j.id === id);
      if (index > -1) {
        mockJourneys[index] = { ...mockJourneys[index], ...data };
        return Promise.resolve({ statusCode: 200, data: { data: mockJourneys[index] } });
      }
      return Promise.resolve({ statusCode: 404, data: {} });
    }

    // C4. 完成行程 (打卡)
    if (url.includes('/complete') && method === 'POST') {
      const id = url.split('/')[3];
      const index = mockJourneys.findIndex(j => j.id === id);
      if (index > -1) {
        mockJourneys[index].status = 'ended'; // 标记结束
        return Promise.resolve({ statusCode: 200, data: { data: mockJourneys[index] } });
      }
    }
    
    // C5. 删除行程
    if (url.match(/\/v1\/journeys\/\w+$/) && method === 'DELETE') {
      const id = url.split('/')[3];
      mockJourneys = mockJourneys.filter(j => j.id !== id);
      return Promise.resolve({ statusCode: 200, data: { message: "Deleted" } });
    }

    //=========================================================
    // 🆕 模块 D: 平安打卡 Mock
    // =========================================================
    // D1. 获取用户资料 & 设置
    if (url.includes('/v1/users/me') && method === 'GET') {
      console.log('🔍 [Mock] 获取用户资料 & 设置', mockUserProfile);
      return Promise.resolve({
        statusCode: 200,
        data: { data: mockUserProfile }
      });
    }

    // D1. 查询今日状态
    if (url.includes('/v1/check-ins/today') && !url.includes('/complete') && method === 'GET') {
      console.log('🔍 [Mock] 查询今日打卡:', mockCheckIns);
      return Promise.resolve({ 
        statusCode: 200, 
        data: { data: mockCheckIns.today } 
      });
    }

    // D2. 完成今日打卡
    if (url.includes('/v1/check-ins/today/complete') && method === 'POST') {
      console.log('✅ [Mock] 执行打卡');
      // 更新状态
      mockCheckIns.today.status = "done";
      mockCheckIns.today.completed_at = new Date().toISOString();
       console.log('✅ [Mock] 打卡后状态:', mockCheckIns);
      return Promise.resolve({
        statusCode: 200,
        data: {
          data: {
            ...mockCheckIns.today,
            streak_days: 16, // 模拟连续打卡天数
            reward_points: 5
          }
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