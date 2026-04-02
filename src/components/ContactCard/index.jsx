// src/components/ContactCard/index.jsx
import { View, Text } from "@tarojs/components";
import { useState } from "react";
import ShakeInput from "../ShakeInput";
import "./index.scss";

export default function ContactCard(props) {
  const {
    title,
    nameValue,
    phoneValue,
    isNameError,
    isPhoneError,
    nameErrorMsg,
    phoneErrorMsg,
    onNameChange,
    onPhoneChange,
    onDelete,
    showDelete,
    // EMAIL_FEATURE_DISABLED_START
    // emailValue,
    // isEmailError,
    // emailErrorMsg,
    // onEmailChange,
    // onEmailHintClick,
    // EMAIL_FEATURE_DISABLED_END
  } = props;

  const [activeField, setActiveField] = useState(null);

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
          <View
            className={`input-wrapper ${isNameError ? "wrapper-error" : ""} ${
              activeField === "name" ? "border-green" : ""
            }`}
          >
            <ShakeInput
              placeholder="请输入称呼"
              type="text"
              maxLength={20}
              value={nameValue}
              // 这里的 isError 传不传都行，因为视觉效果已经由外层 View 接管了
              // 建议传 false 或者删掉，防止里面也晃动导致“双重晃动”
              isError={false}
              onFocus={() => setActiveField("name")}
              onBlur={() => setActiveField(null)}
              onInput={onNameChange}
            />
          </View>
          {nameErrorMsg && <Text className="error-msg">{nameErrorMsg}</Text>}
        </View>

        {/* --- 2. 手机号输入框 --- */}
        <View className="form-item">
          <Text className="form-label">紧急联系人手机号</Text>
          {/* 同样的逻辑：如果有错，外层晃动 */}
          <View
            className={`input-wrapper ${isPhoneError ? "wrapper-error" : ""} ${
              activeField === "phone" ? "border-green" : ""
            }`}
          >
            <ShakeInput
              style={{ flex: 1 }}
              placeholder="请输入11位手机号"
              type="number"
              disabled={false}
              maxLength={11}
              value={phoneValue} // 👈 直接使用明文 phoneValue
              // 同样建议关闭内部晃动，由外层统一管理
              isError={false}
              onInput={onPhoneChange}
              onFocus={() => {
                setActiveField("phone"); // 👈 只保留聚焦变绿逻辑
              }}
              onBlur={() => setActiveField(null)}
            />
            {/* 🗑️ 已删除：眼睛图标按钮部分 */}
          </View>
          {phoneErrorMsg && <Text className="error-msg">{phoneErrorMsg}</Text>}
        </View>
        {/* EMAIL_FEATURE_DISABLED_START */}
        {/*
        <View className="form-item">
          <View
            className="label-wrapper"
            style={{ display: "flex", alignItems: "center" }}
          >
            <Text className="form-label">紧急联系人邮箱(可选)</Text>
            <View
              className="iconfont icon-info hint-icon"
              onClick={onEmailHintClick}
            />
          </View>

          <View
            className={`input-wrapper ${isEmailError ? "wrapper-error" : ""} ${
              activeField === "email" ? "border-green" : ""
            }`}
          >
            <ShakeInput
              placeholder="按邮箱格式校验"
              type="text"
              value={emailValue}
              isError={false}
              onInput={onEmailChange}
              onFocus={() => setActiveField("email")}
              onBlur={() => setActiveField(null)}
            />
          </View>
          {isEmailError && emailErrorMsg && (
            <Text className="error-msg">{emailErrorMsg}</Text>
          )}
        </View>
        */}
        {/* EMAIL_FEATURE_DISABLED_END */}
      </View>
    </View>
  );
}
