# 昵称编辑功能说明文档

## 功能概述

在个人中心页面，用户可以通过点击用户信息卡片中的昵称来打开编辑浮层，进而修改自己的昵称。

## 实现细节

### 1. 新增状态变量

```javascript
// 编辑昵称浮层的显示/隐藏状态
const [isEditNicknameOpen, setIsEditNicknameOpen] = useState(false);

// 编辑中的昵称值（保留用户输入的实时值）
const [editingNickname, setEditingNickname] = useState('');

// 是否正在保存昵称（防止重复提交）
const [isNicknameSubmitting, setIsNicknameSubmitting] = useState(false);
```

### 2. 核心处理函数

#### `handleOpenEditNickname()`
- **功能**：打开编辑昵称浮层
- **逻辑**：
  1. 埋点记录用户打开浮层的行为
  2. 将当前昵称初始化到编辑框中
  3. 设置浮层显示状态为 `true`

#### `handleCloseEditNickname()`
- **功能**：关闭编辑昵称浮层
- **逻辑**：
  1. 如果浮层是打开状态，进行埋点记录
  2. 隐藏浮层
  3. 清空编辑框内容

#### `handleSaveNickname()`
- **功能**：保存修改后的昵称
- **逻辑流程**：
  1. **验证输入**：检查昵称是否为空
  2. **检查变化**：如果昵称未改变，提示用户
  3. **调用 API**：使用 `updateSettings({ nickname: '新昵称' })` 更新后端
  4. **本地更新**：更新 `userInfo` 状态
  5. **埋点记录**：记录新昵称和长度
  6. **用户反馈**：显示成功 toast 并关闭浮层
  7. **错误处理**：捕获异常并显示错误提示

### 3. UI 改动

#### 用户信息卡片 (Line 309-318)
```jsx
<View className="user-card-island" onClick={handleOpenEditNickname}>
  {/* ... 卡片内容 ... */}
  <Text className="subtitle">点击修改昵称 | 开启您的平安守护</Text>
</View>
```
- 添加 `onClick` 事件，点击整个卡片打开编辑浮层
- 更新副标题文本提示用户可点击修改

#### 编辑昵称浮层 (Line 521-555)
```jsx
<CustomModal
  isOpen={isEditNicknameOpen}
  onClose={handleCloseEditNickname}
  title="修改昵称"
  content={/* 输入框和字数统计 */}
  confirmText="保存"
  confirmType="primary"
  onConfirm={handleSaveNickname}
  isLoading={isNicknameSubmitting}
/>
```

使用 Taro 的 `Input` 组件，`type="nickname"` 支持支付宝昵称提示功能。

### 4. 埋点追踪

| 事件名称 | 触发时机 | 携带参数 |
|---------|--------|--------|
| `profile_edit_nickname_open` | 用户打开编辑浮层 | 无 |
| `profile_edit_nickname_close` | 用户关闭编辑浮层 | 无 |
| `profile_edit_nickname_save` | 用户保存昵称 | `new_nickname`, `nickname_length` |

### 5. API 调用

使用现有的 `updateSettings` API：

```javascript
// 位置：src/services/api.js
export const updateSettings = (data) => {
  return request("/v1/users/me/settings", "PUT", data);
};

// 调用方式
await updateSettings({ nickname: editingNickname.trim() });
```

## 技术要点

### 支付宝昵称输入优化

根据支付宝小程序文档，`Input` 组件设置 `type="nickname"` 时：

- ✅ 键盘上方会显示支付宝昵称建议
- ✅ 用户输入的内容会自动进行安全检测
- ⚠️ 基础库 2.9.37+ 会对未通过安全检测的内容进行清空

**建议**：使用 form 中 form-type 为 submit 的 button 组件收集用户输入，但当前实现已通过 `onBlur` 事件处理，相对安全。

### 防止重复提交

```javascript
// 在提交前检查状态
if (isNicknameSubmitting) return;

// 开始提交时设置为 true
setIsNicknameSubmitting(true);

// 提交完成（成功或失败）后重置为 false
finally {
  setIsNicknameSubmitting(false);
}
```

## 使用流程

1. **打开浮层**：用户点击用户信息卡片
2. **输入昵称**：使用 Input 组件编辑昵称（自动支持支付宝昵称提示）
3. **保存**：点击"保存"按钮
4. **验证**：前端校验 + 后端安全检测
5. **更新**：成功后更新 UI 和本地状态
6. **反馈**：显示成功 toast 并自动关闭浮层

## 可能的扩展

1. **头像修改**：使用支付宝 button 的 `open-type="chooseAvatar"` 添加头像选择功能
2. **字数限制**：当前限制 20 字符，可根据后端要求调整
3. **昵称校验**：可添加更多校验规则（如禁用敏感词）
4. **历史记录**：记录昵称修改历史

## 相关文件

- **主文件**：`src/pages/profile/index.jsx`
- **API 定义**：`src/services/api.js` （使用现有 `updateSettings`）
- **样式**：`src/pages/profile/index.scss`
- **组件**：`src/components/CustomModal`（用于显示编辑浮层）
