import Taro from "@tarojs/taro";
import { BASE_URL, USE_MOCK } from "../config/index";

// 1. 模拟后端计数器
let mockSmsCount = 3;
// ⚠️ 注意：后端逻辑通常是 1-based index (从1开始)
let mockContacts = [
  { 
    priority: 1, 
    display_name: "Mock妈妈", 
    relationship: "Mother", 
    phone_masked: '19942166440',
    phone: '19942166440', 
    created_at: "2023-01-01"
  }
];

// 3. 模拟行程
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

// 4. 模拟平安打卡状态
let mockCheckIns = {
  today: {
    date: new Date().toISOString().split('T')[0],
    status: "done", 
    deadline: "20:00:00",
    grace_until: "21:00:00"
  }
};

// 5. 模拟用户数据库 (核心)
let MOCK_DB = {
  id: "874562390123",
  public_id: "874562390123",
  nickname: "小安", 
  phone: {
    number_masked: "138****0000",
    verified: true
  },
  status: "contact",
  quotas: {
    sms_balance: 100,
    voice_balance: 5, 
  },
  settings: {
    daily_check_in_enabled: true, 
    daily_check_in_deadline: "20:00:00",
    daily_check_in_grace_until: "21:00:00",
    timezone: "Asia/Shanghai",
    journey_auto_notify: true
  }
};
let mockstatus = {
status: "onboarding",
phone_verified: true,
has_contacts: false,

};

export const request = async (url, method = "GET", data = {}) => {
  
  // ====== 🛑 Mock 拦截区 ======
  if (USE_MOCK) {
    console.log(`🚧 [Mock] ${method} ${url}`, data);

    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (url.includes('/v1/users/me/status')) {
          if(method === 'GET'){
          resolve({ statusCode: 200, data: { data: mockstatus } }); return;}
        }
        
        // ---------------------------------------------------------
        // 模块 A: 紧急联系人
        // ---------------------------------------------------------
        if (url.includes('/v1/contacts')) {
          // A1. 获取列表
          if (method === 'GET') {
            resolve({ statusCode: 200, data: { data: mockContacts } }); return;
          }
          
          // A2. 新增联系人
          if (method === 'POST') {
            if (mockContacts.find(c => c.priority === data.priority)) {
               reject({ statusCode: 409, data: { error: { code: 'CONTACT_PRIORITY_CONFLICT' } } }); return;
            }
            const newContact = { ...data, id: Date.now().toString(), created_at: new Date().toISOString() };
            mockContacts.push(newContact); // 🛠️ 修复：只 push 一次
            mockContacts.sort((a, b) => a.priority - b.priority);
            resolve({ statusCode: 201, data: { data: newContact } }); return;
          }

          // A3. 更新/删除 (带ID)
          const idMatch = url.match(/\/v1\/contacts\/(\d+)$/); // 提取ID
          if (idMatch) {
            const priority = parseInt(idMatch[1]);
            
            if (method === 'PUT') {
              const index = mockContacts.findIndex(c => c.priority === priority);
              if (index > -1) {
                mockContacts[index] = { ...mockContacts[index], ...data };
                resolve({ statusCode: 200, data: { data: mockContacts[index] } }); return;
              }
            }
            if (method === 'DELETE') {
              mockContacts = mockContacts.filter(c => c.priority !== priority);
              resolve({ statusCode: 200, data: { message: "Deleted" } }); return;
            }
          }
        }

        // ---------------------------------------------------------
        // 模块 B: 登录验证
        // ---------------------------------------------------------
        if (url.includes('/verify-slider')) {
          resolve({ statusCode: 200, data: { data: { slider_verification_token: "mock_ok", expires_at: "2099-12-31" } } }); return;
        }

        if (url.includes('/send-captcha')) {
          const token = data.verify_token || data.captcha_verify_param;
          // 只要带了 mock_ 就让过，模拟滑块验证成功
          if (token && typeof token === 'string' && token.includes('mock_')) {
             resolve({ statusCode: 200, data: { data: { message: "Mock: 验证码发送成功" } } }); return;
          }
          mockSmsCount++;
          if (mockSmsCount > 2) {
            reject({ statusCode: 429, data: { code: "VERIFICATION_SLIDER_REQUIRED" } }); // 🛠️ 修复错误码结构
          } else {
            resolve({ statusCode: 200, data: { data: { message: "Mock: 发送成功" } } });
          }
          return;
        }

        if (url.includes('/auth/phone/verify') || url.includes('/alipay/exchange')) {
          resolve({ statusCode: 200, data: { data: { access_token: "mock_token", user: MOCK_DB } } }); return;
        }

        // ---------------------------------------------------------
        // 模块 C: 行程报备
        // ---------------------------------------------------------
        if (url.includes('/v1/journeys')) {
          if (method === 'GET') {
            resolve({ statusCode: 200, data: { data: mockJourneys } }); return;
          }
          if (method === 'POST' && !url.includes('complete')) {
            const newJourney = { ...data, id: Date.now().toString(), status: 'ongoing', created_at: new Date().toISOString() };
            mockJourneys.unshift(newJourney);
            resolve({ statusCode: 201, data: { data: newJourney } }); return;
          }
          
          // ID 操作
          // 🛠️ 修复：正则支持 uuid 格式 (如 1-abc)
          const idMatch = url.match(/\/v1\/journeys\/([\w-]+)$/); 
          const completeMatch = url.match(/\/v1\/journeys\/([\w-]+)\/complete$/);

          if (idMatch && method === 'PATCH') {
            const id = idMatch[1];
            const index = mockJourneys.findIndex(j => j.id === id);
            if (index > -1) {
              mockJourneys[index] = { ...mockJourneys[index], ...data };
              resolve({ statusCode: 200, data: { data: mockJourneys[index] } }); return;
            }
          }
          if (idMatch && method === 'DELETE') {
            const id = idMatch[1];
            mockJourneys = mockJourneys.filter(j => j.id !== id);
            resolve({ statusCode: 200, data: { message: "Deleted" } }); return;
          }
          if (completeMatch && method === 'POST') {
            const id = completeMatch[1];
            const index = mockJourneys.findIndex(j => j.id === id);
            if (index > -1) {
              mockJourneys[index].status = 'ended';
              resolve({ statusCode: 200, data: { data: mockJourneys[index] } }); return;
            }
          }
        }

        // ---------------------------------------------------------
        // 模块 D: 用户信息 & 设置 (PUT 逻辑优化)
        // ---------------------------------------------------------
        
        // 1. 获取资料
        if (url.endsWith('/v1/users/me') && method === 'GET') {
          resolve({ statusCode: 200, data: { data: MOCK_DB } }); return;
        }

        // 3. 修改设置 (PUT) - 🛠️ 优化：支持任意字段更新
        if (url.includes('/v1/users/me/settings') && method === 'PUT') {
          console.log('⚙️ [Mock] 更新设置:', data);
          
          // 提取 nickname (特殊处理)，剩下的全是 settings 里的字段
          const { nickname, ...settingsUpdates } = data;

          // A. 如果传了 nickname，更新外层
          if (nickname) {
            MOCK_DB.nickname = nickname;
          }

          // B. 剩下的字段全部合并到 settings 中 (通用逻辑)
          // 这样无论前端传 daily_check_in_enabled 还是 timezone，都能保存
          MOCK_DB.settings = { ...MOCK_DB.settings, ...settingsUpdates };

          resolve({ statusCode: 200, data: { code: 0, msg: "更新成功" } }); return;
        }

        // 4. 删除用户
        if (url.endsWith('/v1/users/me') && method === 'DELETE') {
           resolve({ statusCode: 200, data: { code: 0 } }); return;
        }

        // ---------------------------------------------------------
        // 模块 E: 平安打卡
        // ---------------------------------------------------------
        if (url.includes('/check-ins/today')) {
          if (method === 'GET') {
            resolve({ statusCode: 200, data: { data: mockCheckIns.today } }); return;
          }
          if (method === 'POST') {
            mockCheckIns.today.status = "done";
            resolve({ statusCode: 200, data: { data: { ...mockCheckIns.today, streak_days: 16 } } }); return;
          }
        }

        // 兜底
        console.warn(`⚠️ [Mock] 未匹配 URL: ${url}`);
        resolve({ statusCode: 200, data: { data: {} } });

      }, 300);
    });
  }
  // ====== 🛑 Mock 结束 ======


  // ====== 🚀 真实请求 ======
  const token = Taro.getStorageSync("accessToken");
  try {
    console.log(BASE_URL + url, method, data);
    const res = await Taro.request({
      url: BASE_URL + url,
      method,
      data,
      timeout: 10000,
      header: {
        "Content-Type": "application/json; charset=utf-8",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (res.statusCode === 401) {
      Taro.removeStorageSync('accessToken');
      Taro.reLaunch({ url: '/pages/login/index' });
      throw res.data;
    }
    return res; 
  } catch (err) {
    console.error('Request Error:', err);
    throw err;
  }
};