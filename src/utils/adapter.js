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

export const shouldShowEmailGuide = (smsBalance, contacts) => {
  // 条件：短信余额为 0 且 所有联系人的邮箱都为空 [cite: 49, 57]
  const hasNoEmail = contacts.every(c => !c.email || c.email.trim() === "");
  return smsBalance <= 0 && hasNoEmail;
};