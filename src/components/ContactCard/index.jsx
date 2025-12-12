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
  const [activeField, setActiveField] = useState(null);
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
        {showDelete && <View className="delete-placeholder" />}
        <Text className="card-title">{title}</Text>
        {showDelete && (
          <View className="delete-btn" onClick={onDelete}>
            <View className="iconfont icon-delete" />
          </View>
        )}
      </View>

      <View className="form-group">
        {/* --- 1. 称呼输入框 --- */}
        <View className="form-item">
          <Text className="form-label">紧急联系人对您的称呼</Text>
          {/* 这里的逻辑：如果有错，就给外层加 wrapper-error 类 */}
        <View className={`input-wrapper ${isNameError ? 'wrapper-error' : ''} ${activeField === 'name' ? 'border-green' : ''}`}>
            <ShakeInput
              placeholder="请输入称呼"
              type="text"
              maxLength={20}
              value={nameValue}
              // 这里的 isError 传不传都行，因为视觉效果已经由外层 View 接管了
              // 建议传 false 或者删掉，防止里面也晃动导致“双重晃动”
              isError={false} 
              onFocus={() => setActiveField('name')}
              onBlur={() => setActiveField(null)}
              onInput={onNameChange}
            />
          </View>
           {nameErrorMsg && <Text className='error-msg'>{nameErrorMsg}</Text>} 
        </View>

        {/* --- 2. 手机号输入框 --- */}
        <View className="form-item">
          <Text className="form-label">紧急联系人手机号</Text>
          {/* 同样的逻辑：如果有错，外层晃动 */}
         <View className={`input-wrapper ${isPhoneError ? 'wrapper-error' : ''} ${activeField === 'phone' ? 'border-green' : ''}`}>
            <ShakeInput
              style={{ flex: 1 }}
              placeholder="请输入11位手机号"
              type="number"
              disabled={false}
              maxLength={11}
              value={displayValue}
              // 同样建议关闭内部晃动，由外层统一管理
              isError={false}
              onInput={onPhoneChange}
              onFocus={() => {
          handleInputFocus(); // 执行原来的清空/明文逻辑
          setActiveField('phone'); // 执行变绿逻辑
        }}
              onBlur={() => setActiveField(null)}
            />
            <View className="eye-btn" onClick={() => setShowReal(!showReal)}>
              {showReal ? 
                <View className="iconfont icon-yanjing" /> : 
                <View className="iconfont icon-yanjing1" />
              }
            </View>
          </View>
           {phoneErrorMsg && <Text className='error-msg'>{phoneErrorMsg}</Text>} 
        </View>
      </View>
    </View>
  )
}