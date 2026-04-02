import Taro from "@tarojs/taro";
import { BASE_URL, USE_MOCK } from "../config/index";

// =========================================================
// 1. 全局变量：用于 Token 刷新锁和请求队列
// =========================================================
let isRefreshing = false;
let requestsQueue = [];

const handleLoginExpired = () => {
  console.log('👋 [Auth] 登录过期，清理缓存并跳转登录页');
  Taro.removeStorageSync('access_token');
  Taro.removeStorageSync('refresh_token');
  
  const pages = Taro.getCurrentPages();
  const currentPage = pages[pages.length - 1];
  if (currentPage && currentPage.route.includes('pages/register/index')) return;

  Taro.reLaunch({ url: '/pages/register-contact/index' });
  Taro.showToast({ title: '登录已过期，请重新登录', icon: 'none' });
};
// =========================================================
// 2. 错误码字典 (完整版)
// =========================================================
const ERROR_MESSAGE_MAP = {
  // --- 认证模块 ---
  'AUTH_CODE_INVALID': '验证码无效', // 或 "授权凭证无效"
  'PHONE_ALREADY_REGISTERED': '手机号已注册',
  'CAPTCHA_RATE_LIMITED': '验证过于频繁，请稍后再试',
  'VERIFICATION_CODE_EXPIRED': '验证码已过期',
  'VERIFICATION_CODE_INVALID': '验证码错误',
  'VERIFICATION_SLIDER_REQUIRED': '需要滑块验证',
  'VERIFICATION_SLIDER_FAILED': '滑块验证失败',
  'UNAUTHORIZED': '未登录或登录已失效',
  'INVALID_USER_ID': '用户 ID 格式不合法',
  'INVALID_PHONE': '手机号格式不合法',
  'CANNOT_GET_OPENID': '无法获取 open_id，请提供有效的 auth_code',
  'INVALID_REQUEST': '请求参数不合法',

  // --- 联系人模块 ---
  'CONTACT_LIMIT_REACHED': '联系人数量已达上限',
  'CONTACT_PRIORITY_CONFLICT': '联系人优先级冲突',
  'CONTACT_MIN_REQUIRED': '请至少添加一位联系人',
  'CONTACT_NOT_FOUND': '联系人不存在',
  'INVALID_CONTACTS_COUNT': '联系人数需在 1 到 3 之间',
  'DUPLICATE_PRIORITY': '联系人优先级重复',
  'SELF_AS_CONTACT': '紧急联系人不能是本人',
  'INVALID_PRIORITY': '优先级需在 1 到 3 之间',

  // --- 平安打卡模块 ---
  'CHECK_IN_DISABLED': '打卡功能已关闭',
  'CHECK_IN_ALREADY_DONE': '已完成今日打卡',
  'CHECK_IN_EXPIRED': '打卡时间已过期',

  // --- 行程报备模块 ---
  'JOURNEY_OVERLAP': '行程与已有行程冲突',
  'JOURNEY_NOT_MODIFIABLE': '行程不可修改',
  'INVALID_RETURN_TIME': '预计返回时间必须晚于当前时间',
  'JOURNEY_RETURN_TIME_TOO_CLOSE': '预计返回时间需至少晚于当前时间 10 分钟',
  'JOURNEY_NOT_FOUND': '行程不存在',
  'INVALID_STATUS': '行程状态不合法',
  'JOURNEY_ALREADY_ENDED': '行程已结束，无法重复结束',

  // --- 通知/额度/内测/引导 ---
  'NOTIFY_ACK_INVALID': '通知确认信息无效',
  'QUOTA_INSUFFICIENT': '额度不足',
  'QUOTA_CHANNEL_INVALID': '额度渠道无效',
  'WAITLIST_FULL': '内测名额已满',
  'WAITLIST_NOT_INVITED': '尚未获得内测邀请',
  'ONBOARDING_STEP_INVALID': '引导流程步骤无效',
  'TOO_MANY_REQUESTS': '请求过于频繁，请稍后再试',
  'TIME_IS_TOO_CLOSE': '距离提醒时间过近，无法修改提醒时间',

  // --- 系统/底层错误 (通常给开发者看，映射中文更友好) ---
  'TOKEN_GENERATOR_NOT_INITIALIZED': '系统错误(Token未初始化)',
  'INVALID_TOKEN': 'Token 无效',
  'INVALID_TOKEN_CLAIMS': 'Token 声明不合法',
  'INVALID_TOKEN_TYPE': 'Token 类型不合法',
  'USER_ID_NOT_FOUND': 'Token 中缺少用户 ID',
  'UNEXPECTED_SIGNING_METHOD': '签名方式不被支持',
  'USER_NOT_FOUND': '用户不存在',
  'DATABASE_CONNECTION_NIL': '数据库连接异常',
  'FAILED_TO_UNMARSHAL_JSONB': '数据解析失败',
  'CAPTCHA_TOKEN_REQUIRED': '缺少验证码令牌',
  'CAPTCHA_RESPONSE_NIL': '验证码服务返回为空',
  'CAPTCHA_VERIFICATION_FAILED': '验证码校验失败',
  'UNSUPPORTED_CAPTCHA_PROVIDER': '验证码服务不支持',
  'SIGN_NAME_REQUIRED': '短信签名必填',
  'TEMPLATE_CODE_REQUIRED': '短信模板代码必填',
  'PHONES_LIST_EMPTY': '手机号列表为空',
  'TEMPLATE_PARAMS_MISMATCH': '模板参数数量不一致',
  'PHONES_CODES_MISMATCH': '手机号与验证码数量不一致',
  'TENCENT_SMS_NOT_IMPLEMENTED': '腾讯短信暂未实现',
  'UNSUPPORTED_SMS_PROVIDER': '短信服务不支持',
  'INTERNAL_ERROR': '系统繁忙，请稍后再试',

  // --- HTTP 状态码兜底 (当后端没返回具体 code 时使用) ---
  400: '请求参数有误',
  401: '登录已过期，请重新登录',
  403: '拒绝访问',
  404: '请求的服务不存在',
  429: '操作过于频繁，请稍后再试',
  500: '服务器开小差了，请稍后再试',
  502: '网关错误',
  503: '服务暂时不可用'
};
const handle401Error = async (url, method, data) => {
  console.log(`🔄 [Refresh] 触发 401 处理流程，当前请求: ${url}`);
  
  const refreshToken = Taro.getStorageSync('refresh_token');
  console.log('🔑 [Refresh] 读取到的 refresh_token:', refreshToken);
  if (!refreshToken) {
    console.warn('⚠️ [Refresh] 本地无 refresh_token，直接踢下线');
    handleLoginExpired();
    throw new Error('登录失效');
  }

  // 1. 如果正在刷新，将请求挂起放入队列
  if (isRefreshing) {
    console.log('⏳ [Refresh] 正在刷新中，当前请求加入队列');
    return new Promise((resolve) => {
      requestsQueue.push(() => {
        resolve(request(url, method, data));
      });
    });
  }

  // 2. 开始刷新
  isRefreshing = true;
  try {
    console.log('🚀 [Refresh] 发起刷新 Token 请求...');
    // 注意：这里必须用 Taro.request 原生调用，防止死循环
    const refreshRes = await Taro.request({
      url: BASE_URL + '/v1/auth/token/refresh',
      method: 'POST',
      data: { refresh_token: refreshToken },
      header: { "Content-Type": "application/json" }
    });

    console.log('📩 [Refresh] 刷新接口响应:', refreshRes.statusCode);

    if (refreshRes.statusCode >= 200 && refreshRes.statusCode < 300) {
      console.log('✅ [Refresh] Token 刷新成功！');
      const newData = refreshRes.data.data || refreshRes.data;
      
      // 更新 Token
      if (newData.access_token) {
        Taro.setStorageSync('access_token', newData.access_token);
      }
      if (newData.refresh_token) {
        Taro.setStorageSync('refresh_token', newData.refresh_token);
      }

      // 执行队列中的请求
      console.log(`==== 执行队列中挂起的 ${requestsQueue.length} 个请求 ====`);
      requestsQueue.forEach(cb => cb());
      requestsQueue = [];

      // 重试当前这次失败的请求
      console.log(`🔄 [Refresh] 重试原始请求: ${url}`);
      return request(url, method, data);

    } else {
      console.error('❌ [Refresh] 刷新失败 (后端拒绝)，状态码:', refreshRes.statusCode);
      handleLoginExpired();
      throw new Error('会话已过期');
    }
  } catch (e) {
    console.error('💥 [Refresh] 刷新过程发生异常:', e);
    handleLoginExpired();
    throw e;
  } finally {
    isRefreshing = false;
  }
};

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
  },
   { 
    id: "2", 
    title: "Mock黄山徒步", 
    status: "ongoing", 
    expected_return_time: "2025-12-30T16:00:00+08:00", 
    note: "备注2",
    created_at: "2023-01-01" 
  }
];

// 4. 模拟平安打卡状态
let mockCheckIns = {
  today: {
    date: new Date().toISOString().split('T')[0],
    status: "pending", // 🟢 改为 "done"，表示已打卡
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
    sms_balance: 0, // 🟢 改为 0，模拟无短信额度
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

const MOCK_EMAIL_GUIDE = true;

const withEmailGuideProfile = (profile) => {
  if (!MOCK_EMAIL_GUIDE) return profile;
  return {
    ...profile,
    quotas: {
      ...(profile.quotas || {}),
      sms_balance: 0
    }
  };
};

const withEmailGuideContacts = (list) => {
  if (!MOCK_EMAIL_GUIDE) return list;
  return (list || []).map(c => ({
    ...c,
    email: '',
    email_verified: false
  }));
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
            const data = withEmailGuideContacts(mockContacts);
            resolve({ statusCode: 200, data: { data } }); return;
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
            console.log(`🧪 [Mock PATCH] 找到 journey 索引: ${index}, ID: ${id}`);
            console.log(`🧪 [Mock PATCH] 修改前数据:`, mockJourneys[index]);
            console.log(`🧪 [Mock PATCH] 发送的数据:`, data);
            if (index > -1) {
              mockJourneys[index] = { ...mockJourneys[index], ...data };
              console.log(`🧪 [Mock PATCH] 修改后数据:`, mockJourneys[index]);
              resolve({ statusCode: 200, data: { data: mockJourneys[index] } }); return;
            } else {
              console.log(`🧪 [Mock PATCH] ❌ 没有找到 journey，ID: ${id}`);
              resolve({ statusCode: 404, data: { error: { code: 'JOURNEY_NOT_FOUND' } } }); return;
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
          const data = withEmailGuideProfile(MOCK_DB);
          resolve({ statusCode: 200, data: { data } }); return;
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
        // ---------------------------------------------------------
        // 模块 F: 登录/准入检查 (Waitlist) - 无 Token 版
        // ---------------------------------------------------------
        if (url.includes('/v1/users/waitlist')) {
          if (method === 'POST') {
            const { auth_code, platform } = data || {};
            console.log('🔐 [Mock] 收到登录请求, platform:', platform, 'auth_code:', auth_code);
            if (!auth_code) {
              reject({ statusCode: 400, data: { error: "Missing auth_code" } });
              return;
            }
            const currentStatus = mockstatus.status;
            const mockOpenId =
              platform === 'weapp'
                ? 'wxmock_' + Date.now().toString().slice(-8)
                : '2088' + Date.now().toString().slice(-12);

            console.log(`✅ [Mock] 登录成功 -> openid/id: ${mockOpenId}, status: ${currentStatus}`);
            resolve({
              statusCode: 200,
              data: {
                status: currentStatus,
                openid: mockOpenId,
                id: mockOpenId, // 便于微信环境直接当成用户标识
                is_new_user: currentStatus === "onboarding"
              }
            });
            return;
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
// 1. 获取本地 Token
  let token = Taro.getStorageSync("access_token"); // 注意：通常建议 key 叫 access_token
  // 兼容你之前的命名，如果是 accessToken 也行
  if (!token) token = Taro.getStorageSync("accessToken"); 

  const header = {
    "Content-Type": "application/json; charset=utf-8",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };


  try {
    console.log(`📤 [Request] ${method} ${url}`, data);
    const res = await Taro.request({
      url: BASE_URL + url,
      method,
      data,
      timeout: 100000,
      header,
    }); 
    console.log(`📩 [Response] ${method} ${url} ->`, res.data)  ;
  // 1. 检查是否是 401 (有些环境下 401 不会抛错，会走到这里)
    if (res.statusCode === 401) {
      console.warn(`🔒 [Interceptor] 在 then 块中拦截到 401: ${url}`);
      return handle401Error(url, method, data);
    }

    // 2. 检查业务逻辑错误 (非 2xx)
    if (res.statusCode < 200 || res.statusCode >= 300) {
      // 手动抛错，统一在 catch 里处理
      const customErr = new Error('HTTP Status Error');
      customErr.statusCode = res.statusCode; 
      customErr.data = res.data;
      throw customErr; 
    }

    // 3. 成功
    // console.log(`✅ [Response] Success: ${url}`, res.statusCode);
    if (res.statusCode === 204) return true;
    return res.data;

  } catch (err) {
    // --------------------------------------------------------
    // 分支 B: 支付宝/Taro 抛出异常 (包括 401 失败的情况)
    // --------------------------------------------------------
    console.error(`💥 [Catch] 请求捕获异常: ${url}`);
    console.error('   👉 错误对象详情:', err); // 重点看这个日志
    
    // 1. 🔥 关键修复：从 catch 的错误对象中提取 statusCode
    // 你的截图显示 err 对象里直接有 statusCode: 401
    const errCode = err.statusCode || err.status || null;
    console.log(`   👉 提取到的状态码: ${errCode}`);

    if (errCode === 401) {
      console.warn(`🔒 [Interceptor] 在 catch 块中拦截到 401，准备刷新 Token...`);
      return handle401Error(url, method, data);
    }

    // =========================================
    // 通用错误处理 (提取错误信息显示 Toast)
    // =========================================
    const backendData = err.data || {};
    console.log('   👉 后端返回的错误数据:', backendData);
    // 根据文档，错误信息在 data.error 对象里
    const errorObj = backendData.error || {}; 
    console.log('   👉 提取到的 error 对象:', errorObj);
    // 优先级: error.code -> HTTP statusCode -> 'UNKNOWN'
    const finalCode = errorObj.code || 'UNKNOWN';
    console.log(`   👉 最终错误码: ${finalCode}`);
    
    // 优先级: error.message -> error.msg -> '系统繁忙'
    const originalMsg = errorObj.message || '系统繁忙';

    
    const chineseMsg = ERROR_MESSAGE_MAP[finalCode] || originalMsg;
    console.log(`   👉 最终错误信息: ${chineseMsg}`);
    const SILENT_ERRORS = ['VERIFICATION_SLIDER_REQUIRED'];

    if (!SILENT_ERRORS.includes(finalCode)) {
      Taro.showToast({
        title: chineseMsg,
        icon: 'none',
      });
    }

    // 抛出错误，中断业务流程
    const errorToThrow = new Error(chineseMsg);
    errorToThrow.code = finalCode;
    errorToThrow.data = backendData;
    errorToThrow.statusCode = errCode;
    throw errorToThrow;
  }
};