# 平安打卡 Mock 测试指南

## 使用方法

在 `src/utils/request.js` 文件中找到这一行（约第 218 行）：

```javascript
const CHECK_IN_MOCK_MODE = 'success'; // 🔴 修改这里来测试不同场景
```

### 测试场景列表

| 场景 | 模式值 | 说明 | 预期行为 |
|------|--------|------|---------|
| ✅ 正常成功 | `'success'` | 模拟 2 秒后返回成功 | loading → 动画播放 → 关闭 |
| ⚠️ 已打过卡 | `'already_done'` | 返回 409 冲突 | loading → Modal 弹窗 |
| ❌ 网络错误 | `'network_error'` | 模拟网络连接失败 | loading → Modal 弹窗 |
| ⏱️ 请求超时 | `'timeout'` | 延迟 12+ 秒无响应 | loading → 等待中 → Modal 弹窗 |
| 🔄 重试测试 | `'retry_once'` | 第一次失败，第二次成功 | 第一次失败 → 点重试 → 成功 |
| 🔐 Token 过期 | `'token_expired'` | 返回 401 | 触发自动刷新 Token |

---

## 快速测试步骤

### 1️⃣ 测试正常成功流程

```javascript
// src/utils/request.js - 第 218 行
const CHECK_IN_MOCK_MODE = 'success';
```

**操作：**
```
1. 修改上面的配置为 'success'
2. npm run dev:weapp（启动开发）
3. 打开行程页面
4. 观察浮层：
   - 显示 "平安打卡中..."
   - 2 秒后显示成功动画
   - 动画播放完自动关闭
5. 查看 Console 输出：
   ✓ "📱 [Mock] 收到打卡请求"
   ✓ "✅ [Mock] 打卡成功！"
```

---

### 2️⃣ 测试已打过卡场景

```javascript
const CHECK_IN_MOCK_MODE = 'already_done';
```

**操作：**
```
1. 修改配置为 'already_done'
2. 打开行程页面
3. 观察浮层：
   - 显示 "平安打卡中..." 2 秒
   - 弹出 Modal："打卡同步失败"
   - 点击"重试"或"直接关闭"
4. Console 输出：
   ✓ "⚠️ [Mock] 已完成今日打卡"
```

---

### 3️⃣ 测试网络错误和重试逻辑

```javascript
const CHECK_IN_MOCK_MODE = 'network_error';
```

**操作：**
```
1. 修改配置为 'network_error'
2. 打开行程页面
3. 观察浮层：
   - 显示 "平安打卡中..."
   - 2 秒后 Modal 弹窗："打卡同步失败"
4. 点击"重试"按钮
5. 关键测试：改回 'success' 模式后再点重试
   - 重试应该成功 → 显示成功动画
6. Console 输出：
   ✓ "❌ [Mock] 网络错误"
```

---

### 4️⃣ 测试超时场景（**最刁钻**）

```javascript
const CHECK_IN_MOCK_MODE = 'timeout';
```

**操作：**
```
1. 修改配置为 'timeout'
2. 打开行程页面
3. 观察浮层：
   - 显示 "平安打卡中..."
   - 卡住 12+ 秒（模拟网络慢）
   - 10 秒后应该超时 → Modal 弹窗
4. 这验证了超时保护机制是否有效
5. Console 输出：
   ✓ "⏱️ [Mock] 请求超时"
```

---

### 5️⃣ 测试重试机制（第一次失败，第二次成功）

```javascript
const CHECK_IN_MOCK_MODE = 'retry_once';
```

**操作：**
```
1. 修改配置为 'retry_once'
2. 打开行程页面
3. 观察浮层：
   - 显示 "平安打卡中..." 2 秒
   - Modal 弹窗："打卡同步失败"
4. 点击"重试"按钮
5. 观察第二次请求：
   - 应该成功
   - 显示成功动画
   - 浮层关闭
6. Console 输出：
   ✓ "🔄 [Mock] 第 1 次请求"
   ✓ "❌ [Mock] 第一次失败"
   ✓ "🔄 [Mock] 第 2 次请求"
   ✓ "✅ [Mock] 重试成功！"
```

---

### 6️⃣ 测试 Token 过期自动刷新

```javascript
const CHECK_IN_MOCK_MODE = 'token_expired';
```

**操作：**
```
1. 修改配置为 'token_expired'
2. 打开行程页面
3. 观察：
   - 应该自动触发 Token 刷新流程（在 request.js 的 handle401Error 中）
   - 刷新成功后自动重试原请求
4. 最终应该显示成功或失败取决于是否真的有有效的 refresh_token
5. Console 输出：
   ✓ "🔐 [Mock] Token 过期"
   ✓ "[Refresh] 触发 401 处理流程"
```

---

## Console 日志说明

打开微信开发者工具的 Console 标签页，你会看到类似这样的日志：

```
🚧 [Mock] POST /v1/check-ins/today/complete {}
📱 [Mock] 收到打卡请求，当前模式: success
✅ [Mock] 打卡成功！
[打卡] 开始 - 10:30:45.123
[打卡] 成功 - 10:30:47.456
[打卡] 耗时 - 2333ms
Lottie 动画播放完毕。
```

---

## 关键检查清单

| 场景 | 检查项 | 预期结果 | ✅ |
|------|--------|---------|-----|
| 成功 | loading 显示时间 | 约 2 秒 | |
| 成功 | 动画是否播放 | 是（不循环） | |
| 成功 | 文字渐入 | 0.5 秒后出现 | |
| 成功 | 自动关闭 | 1.8 秒后淡出 | |
| 失败 | Modal 弹窗 | 出现标题和按钮 | |
| 失败 | 重试按钮 | 点击后重新发起请求 | |
| 重试 | 计数器 | checkInRetryCount 递增 | |
| 超时 | 等待时间 | 12+ 秒 | |
| 超时 | 超时提示 | Modal 出现 | |

---

## 高级用法：自定义延迟

如果想自定义延迟时间，修改这一行（约 430 行）：

```javascript
const delay = CHECK_IN_MOCK_MODE === 'timeout' ? 12000 : 2000;
//                                                  ↑ 12秒    ↑ 其他 2秒
```

例如，测试 5 秒响应时间：
```javascript
const delay = CHECK_IN_MOCK_MODE === 'timeout' ? 12000 : 5000;
```

---

## 注意事项

⚠️ **生产环境必须关闭 Mock：**

在 `src/config/index.js` 中检查：
```javascript
export const USE_MOCK = true; // 开发时为 true，生产时改为 false
```

生产环境应该设置为：
```javascript
export const USE_MOCK = false;
```

---

## 快速切换命令

如果你想快速在不同模式间切换，可以在 Console 中运行：

```javascript
// 在浏览器 Console 里执行（微信开发者工具）
// 这会改变全局的 mock 模式（需要在 request.js 中暴露变量）

// 目前的方式是直接修改源码，然后热重载
```

---

## 测试完成清单

完成以下所有测试后，打卡功能即可认为没有问题：

- [ ] ✅ 正常成功打卡（2 秒响应）
- [ ] ⚠️ 已打过卡提示（409 冲突）
- [ ] ❌ 网络错误提示（网络 Error）
- [ ] ⏱️ 超时保护（12 秒无响应）
- [ ] 🔄 重试成功（第一次失败，点重试成功）
- [ ] 🔐 Token 自动刷新（401 自动处理）
- [ ] 📊 打卡后显示横幅（已打卡状态）
- [ ] 🔁 再次进入不弹浮层（状态已同步）

---

## 遇到问题？

**浮层没有出现：**
- 检查 `USE_MOCK = true`
- 检查 `daily_check_in_enabled = true`
- 查看 Console 是否有错误

**动画不播放：**
- 检查 Lottie 文件是否存在：`/assets/lottie/success.json`
- 查看 SCSS 样式是否正确应用

**重试没有重置计数：**
- 需要手动重新加载页面来重置 `checkInRetryCount`
- 或在 Console 执行 `location.reload()`
