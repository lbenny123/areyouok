// src/config/index.js

// ====== 🌟 核心开关 🌟 ======
// true = 使用 Mock 数据 (你现在大部分时间用这个)
// false = 连接真实后端 (等后端写好了，改成 false 即可)
export const USE_MOCK = false; 

// 1. 你的 Mock 工具地址 (例如 YApi, Apifox 的 Mock 地址)
// 如果没有 Mock 工具，就在 request.js 里写本地拦截，这个地址暂时没用
export const MOCK_BASE_URL = "https://mock.api.test"; 

// 2. 后端给的真实服务器地址 (API 文档里通常有，或者问后端要)
// 参考文档中的基础路径，假设是这个：
export const REAL_BASE_URL = "http://100.72.218.19:8888/v1"; 

// 3. 阿里云滑块验证 SceneID (从文档找或问后端)
export const ALIYUN_SCENE_ID = "fh84u2op";


// 自动导出当前使用的 URL
export const BASE_URL = USE_MOCK ? MOCK_BASE_URL : REAL_BASE_URL;