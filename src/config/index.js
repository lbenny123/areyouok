// src/config/index.js

// ====== 🌟 核心开关 🌟 ======
// true = 使用 Mock 数据 (你现在大部分时间用这个)
// false = 连接真实后端 (后端写好了，改成 false 即可)
export const USE_MOCK = false;
// 1. 你的 Mock 工具地址 
export const MOCK_BASE_URL = "https://mock.api.test"; 
   
// 2. 后端给的真实服务器地址ss
// export const REAL_BASE_URL = "https://ayok.deepalgo.cn"; 
export const REAL_BASE_URL = "http://100.126.72.7:18088"; 

// 3. 阿里云滑s块验证 SceneID (从文档找或问后端)å
export const ALIYUN_SCENE_ID = "fh84u2op"; 


// 自动导出当前使用的 URL
export const BASE_URL = USE_MOCK ? MOCK_BASE_URL : REAL_BASE_URL;