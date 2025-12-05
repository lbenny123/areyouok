// src/components/ContactCard/index.jsx
import { View, Text } from "@tarojs/components";
import { useState, useEffect } from "react"; // 🆕 引入 useEffect
import ShakeInput from "../ShakeInput";
import "./index.scss";

export default function ContactCard(props) {
 const { 
    title, nameValue, phoneValue, 
    isNameError, isPhoneError,
    nameErrorMsg, phoneErrorMsg, 
    onNameChange, onPhoneChange, onDelete, showDelete 
  } = props

  // 🛠️ 优化 1：智能初始化状态
  // 如果没有值（新建卡片），默认 true (睁眼/明文)，方便直接输入
  // 如果有值（编辑卡片），默认 false (闭眼/掩码)，保护隐私
  const [showReal, setShowReal] = useState(!phoneValue);

  // 监听外部数据的变化（处理异步加载的数据回显）
  useEffect(() => {
    if (!phoneValue) setShowReal(true);
  }, [phoneValue]);

  // 掩码工具
  const getMaskedPhone = (phone) => {
    if (!phone) return "";
    // 如果已经是带星号的，直接返回
    if (phone.includes('*')) return phone;
    return phone.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2");
  };

  // 🛠️ 优化 2：点击输入框聚焦时的逻辑
  const handleInputFocus = () => {
    // 只有当“闭眼”且“有值”的时候，点击输入框才触发清空逻辑
    if (!showReal && phoneValue) {
      // 1. 自动切换为“显示”状态
      setShowReal(true);
      // 2. 触发父组件更新，清空当前值，准备重新输入
      if (onPhoneChange) {
        onPhoneChange({ detail: { value: '' } });
      }
    }
  };
  // console.log('ContactCard render:', { title, nameValue, phoneValue,  nameErrorMsg, phoneErrorMsg, isNameError, isPhoneError });

  // 计算显示值
  const displayValue = showReal ? phoneValue : getMaskedPhone(phoneValue);

  return (
    <View className="contact-card">
      <View className="card-header">
        <Text className="card-title">{title}</Text>
        {/* 保持你原有的删除图标逻辑不变 */}
        {showDelete && (
          <View className="delete-btn" onClick={onDelete}>
            <View className="iconfont icon-delete" />
          </View>
        )}
      </View>

      <View className="form-group">
        <View className="form-item">
          <Text className="form-label">紧急联系人对您的称呼</Text>
          <View className="input-wrapper">
            <ShakeInput
              placeholder="请输入称呼"
              type="text"
              maxLength={20}
              value={nameValue}
              isError={isNameError}
              onInput={onNameChange}
            />
            
          </View>
          {nameErrorMsg && <Text className='error-msg'>{nameErrorMsg}</Text>}
        </View>

        <View className="form-item">
          <Text className="form-label">紧急联系人手机号</Text>

          {/* 输入框 + 文字按钮容器 */}
          <View className="input-wrapper">
            <ShakeInput
              style={{ flex: 1 }}
              placeholder="请输入11位手机号"
              
              // 优化 3：始终是数字键盘 (因为点击后马上变明文，不用 text 过渡)
              type="number"
              
              // 优化 4：始终允许点击 (disabled={false})
              // 靠 onFocus 来控制“点击即清空”的逻辑
              disabled={false}
              
              maxLength={11}
              value={displayValue}
              isError={isPhoneError}
              
              // 绑定输入事件 (正常输入)
              onInput={onPhoneChange}
              // 绑定聚焦事件 (处理点击清空)
              onFocus={handleInputFocus}
            />
         
            <View className="eye-btn" onClick={() => setShowReal(!showReal)}>
              {showReal ? <View className="iconfont icon-yanjing" /> : <View className="iconfont icon-yanjing1" />}
            </View>

          </View>
           {phoneErrorMsg && <Text className='error-msg'>{phoneErrorMsg}</Text>}
        </View>
      </View>
    </View>
  );
}