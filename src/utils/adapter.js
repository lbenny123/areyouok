// utils/adapter.js (我们约定的文件)

export const safeGetData = (res) => {
  if (!res) return [];
  // 匹配后端文档中的 { data: { data: [...] } } 结构
  if (res.data && res.data.data && Array.isArray(res.data.data)) {
    return res.data.data;
  }
  // 兼容直接返回 { data: [...] } 结构
  if (res.data && Array.isArray(res.data)) {
    return res.data;
  }
  return []; // 确保总返回一个数组，避免后续代码崩溃
};