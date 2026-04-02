/**
 * 紧急联系人页面
 * 用于编辑和管理紧急联系人信息（名字、手机、邮箱）
 * 支持两种模式：
 *  - onboarding 模式：新用户注册时首次填写，保存到本地
 *  - edit 模式：用户编辑页面调用，直接从后端获取并更新到服务器
 */

import { useState, useEffect, useRef } from "react";
import Taro, { useRouter, usePullDownRefresh } from "@tarojs/taro";
import { Text, View, Button } from "@tarojs/components";
import ContactCard from "../../components/ContactCard";
// ===== EMAIL_FEATURE_DISABLED_START =====
// import CustomModal from "../../components/CustomModal";
// ===== EMAIL_FEATURE_DISABLED_END =====
import { getContacts, updateContact } from "../../services/api";
import { safeGetData } from "../../utils/adapter";
import "./index.scss";

// ===== 常量定义 =====
/** 联系人顺位标题映射（"第一"、"第二"、"第三"） */
const TITLES_MAP = ["第一", "第二", "第三"];
/** 本地缓存键名，用于 onboarding 模式下临时存储联系人信息 */
const STORAGE_KEY = "tempContacts";

export default function ContactPage() {
  // 根据路由参数判断：当前是编辑已有联系人，还是首次引导填写
  const router = useRouter();
  const params = router.params || {};
  const isEditMode = params.mode === "edit"; // true=编辑模式 | false=注册新用户模式
  const buttonText = isEditMode ? "保存" : "开始使用";
  const trackMode = isEditMode ? "edit" : "onboarding";

  // 页面加载和提交状态
  // ===== EMAIL_FEATURE_DISABLED_START =====
  // const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  // ===== EMAIL_FEATURE_DISABLED_END =====
  const [initLoading, setInitLoading] = useState(true); // 首次数据加载完成标志（防止未加载完就渲染空表单）
  const [submitting, setSubmitting] = useState(false); // 提交按钮加载状态

  // 联系人列表（页面核心数据）
  const [contacts, setContacts] = useState([]);
  const uniqueIdCounter = useRef(0); // 用于生成临时唯一 ID
  const getUniqueId = () => `uid_${Date.now()}_${uniqueIdCounter.current++}`;
  const getTitle = (i) => `${TITLES_MAP[i] || `第 ${i + 1}`}顺位紧急联系人`;

  /**
   * 生成空的联系人表单项
   * @param {number} i - 联系人索引（从 0 开始）
   * @returns {object} 包含默认值的联系人对象
   */
  const createEmpty = (i) => ({
    id: getUniqueId(),
    priority: i + 1,
    title: getTitle(i),
    name: "",
    phone: "",
    isDraft: true,
    isNameError: false,
    isPhoneError: false,
    nameErrorMsg: "",
    phoneErrorMsg: "",
    // ===== EMAIL_FEATURE_DISABLED_START =====
    // email: "",
    // isEmailError: false,
    // emailErrorMsg: "",
    // ===== EMAIL_FEATURE_DISABLED_END =====
  });

  // ===== 模块 1: 初始数据加载 =====
  /**
   * 初始化页面数据
   * - edit 模式：从服务器 API 获取用户的紧急联系人
   * - onboarding 模式：从本地存储读取临时保存的数据
   * 如果无数据则创建空表单供用户填写
   */
  const initData = async () => {
    try {
      // 显示原生 Loading
      Taro.showLoading({ title: "加载联系人..." });

      if (isEditMode) {
        // edit 模式：从后端获取紧急联系人
        const res = await getContacts();
        const list = safeGetData(res) || [];
        list.sort((a, b) => a.priority - b.priority);

        if (list.length > 0) {
          // 把后端结构映射成页面可直接渲染的结构
          const mapped = list.map((item, index) => ({
            id: getUniqueId(),
            priority: item.priority,
            title: getTitle(index),
            name: item.display_name,
            phone: item.phone || item.phone_masked || "",
            // ===== EMAIL_FEATURE_DISABLED_START =====
            // email: item.email || "",
            // ===== EMAIL_FEATURE_DISABLED_END =====
            isDraft: false,
            isNameError: false,
            isPhoneError: false,
          }));
          setContacts(mapped);
        } else {
          // 后端无数据，创建空表单
          setContacts([createEmpty(0)]);
        }
      } else {
        // onboarding 模式：从本地缓存读取
        const cache = Taro.getStorageSync(STORAGE_KEY);
        if (cache && cache.length > 0) {
          const mapped = cache.map((c, i) => ({
            ...c,
            id: getUniqueId(),
            priority: i + 1,
            title: getTitle(i),
            isNameError: false,
            isPhoneError: false,
            nameErrorMsg: "",
            phoneErrorMsg: "",
          }));
          setContacts(mapped);
        } else {
          // 无缓存数据，创建空表单
          setContacts([createEmpty(0)]);
        }
        // 上报页面浏览事件
        if (Taro.uma)
          Taro.uma.trackEvent("view_contact_page", { mode: trackMode });
      }
    } catch (e) {
      console.error("加载失败", e);
      setContacts([createEmpty(0)]);
      Taro.showToast({ title: "加载失败", icon: "none" });
    } finally {
      setInitLoading(false);
      // 隐藏原生 Loading
      Taro.hideLoading();
      Taro.stopPullDownRefresh();
    }
  };

  // 在组件挂载时初始化数据
  useEffect(() => {
    initData();
  }, []);

  // 启用下拉刷新（需要在 page.config.js 中开启 enablePullDownRefresh）
  usePullDownRefresh(() => {
    initData();
  });

  // ===== 模块 2: 交互动作 =====
  /**
   * 添加新的联系人表单
   * 最多允许添加 3 个联系人
   */
  const handleAdd = () => {
    if (Taro.uma) Taro.uma.trackEvent("contact_add_click");
    if (contacts.length >= 3) return;
    setContacts([...contacts, createEmpty(contacts.length)]);
  };

  /**
   * 输入框值改变处理
   * @param {number} index - 联系人索引
    * @param {string} field - 字段名 (name, phone)
   * @param {string} val - 新的输入值
   */
  const handleInput = (index, field, val) => {
    const next = [...contacts];
    next[index][field] = val;
    // 用户开始输入时，清除该字段的错误状态
    if (field === "name") next[index].isNameError = false;
    if (field === "phone") next[index].isPhoneError = false;
    // ===== EMAIL_FEATURE_DISABLED_START =====
    // if (field === "email") next[index].isEmailError = false;
    // ===== EMAIL_FEATURE_DISABLED_END =====
    setContacts(next);
    // onboarding 模式下自动保存到本地缓存
    if (!isEditMode) Taro.setStorageSync(STORAGE_KEY, next);
  };

  /**
   * 删除指定的联系人表单项
   * 第一个联系人不允许删除（必须至少有一个紧急联系人）
   * @param {number} index - 联系人索引
   */
  const handleDelete = (index) => {
    if (Taro.uma) Taro.uma.trackEvent("contact_delete_click");
    if (index === 0)
      return Taro.showToast({ title: "第一位不可删", icon: "none" });
    // 删除目标项，并重新计算 priority 和 title
    const next = contacts
      .filter((_, i) => i !== index)
      .map((c, i) => ({
        ...c,
        priority: i + 1,
        title: getTitle(i),
        isDraft: false,
      }));
    setContacts(next);
    // onboarding 模式下自动保存到本地缓存
    if (!isEditMode) Taro.setStorageSync(STORAGE_KEY, next);
  };

  // ===== 模块 3: 提交逻辑 =====
  /**
   * 提交紧急联系人信息
   * 流程：
   *  1. 验证所有字段（称呼、手机号）
   *  2. 如有错误，显示错误提示并振动反馈
   *  3. 如验证通过，调用 API 保存到服务器
   *  4. 成功后：onboarding 模式跳转到下一页 | edit 模式返回上一页
   */
  const handleSubmit = async () => {
    if (submitting) return;
    // ===== EMAIL_FEATURE_DISABLED_START =====
    // const EMAIL_REG = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;
    // ===== EMAIL_FEATURE_DISABLED_END =====
    let hasError = false;
    
    // 验证所有联系人字段
    const validated = contacts.map((c) => {
      // --- 验证称呼（name） ---
      const nameVal = c.name?.trim() || "";
      let ne = !nameVal;
      let currentNameMsg = "请填写称呼";
      if (!ne) {
        // 名字只能是中文或英文，最多 20 字符
        if (
          !/^[\u4e00-\u9fa5a-zA-Z\s]+$/.test(nameVal) ||
          nameVal.length > 20
        ) {
          ne = true;
          currentNameMsg = "称呼请填中文或英文且在20字符内";
        }
      }

      // --- 验证手机号（phone） ---
      const phoneVal = c.phone || "";
      let pe = false;
      let currentPhoneMsg = "";
      if (!phoneVal) {
        pe = true;
        currentPhoneMsg = "请填写手机号";
      } else {
        // 验证 11 位中国手机号格式（1[3-9]xxxxxxxx）
        if (!/^1[3-9]\d{9}$/.test(phoneVal)) {
          pe = true;
          currentPhoneMsg = "请填写正确的11位手机号";
        }
      }

      // ===== EMAIL_FEATURE_DISABLED_START =====
      // --- 验证邮箱（email）- 可选字段 ---
      // const emailVal = c.email?.trim() || "";
      // let ee = false;
      // let currentEmailMsg = "";
      // if (emailVal && !EMAIL_REG.test(emailVal)) {
      //   ee = true;
      //   currentEmailMsg = "请填写正确的邮箱格式";
      // }
      // ===== EMAIL_FEATURE_DISABLED_END =====

      if (ne || pe) hasError = true;
      return {
        ...c,
        isNameError: ne,
        nameErrorMsg: ne ? currentNameMsg : "",
        isPhoneError: pe,
        phoneErrorMsg: pe ? currentPhoneMsg : "",
        // ===== EMAIL_FEATURE_DISABLED_START =====
        // isEmailError: ee,
        // emailErrorMsg: ee ? currentEmailMsg : "",
        // ===== EMAIL_FEATURE_DISABLED_END =====
      };
    });

    // 如果有验证错误，更新状态并提示用户
    if (hasError) {
      if (Taro.uma)
        Taro.uma.trackEvent("contact_submit_result", {
          mode: trackMode,
          status: "fail_validate",
        });
      setContacts(validated);
      return Taro.vibrateShort({ type: "medium" });
    }

    // 转成接口需要的提交结构
    const putContacts = validated.map((c, i) => {
      const obj = {
        display_name: c.name,
        relationship: "Family",
        priority: i + 1,
      };
      if (c.phone) obj.phone = c.phone;
      // ===== EMAIL_FEATURE_DISABLED_START =====
      // if (c.email) obj.email = c.email;
      // ===== EMAIL_FEATURE_DISABLED_END =====
      return obj;
    });

    setSubmitting(true);

    try {
      // 调用 API 更新紧急联系人信息
      await updateContact({ contacts: putContacts });

      if (Taro.uma)
        Taro.uma.trackEvent("contact_submit_result", {
          mode: trackMode,
          status: "success",
          count: putContacts.length,
        });

      Taro.showToast({ title: "保存成功", icon: "success" });
      Taro.removeStorageSync(STORAGE_KEY);

      if (!isEditMode) {
        // onboarding 模式：跳转到下一页（handleskip 不是 tabBar 页面，不能用 switchTab）
        setTimeout(() => {
          Taro.redirectTo({ url: "/pages/handleskip/index" });
        }, 1000);
      } else {
        // edit 模式：重新加载数据后返回上一页
        await initData();
        setTimeout(() => Taro.navigateBack(), 1000);
      }
    } catch (e) {
      Taro.hideLoading();
      console.error(e);
      if (Taro.uma)
        Taro.uma.trackEvent("contact_submit_result", {
          mode: trackMode,
          status: "fail_api",
        });
      Taro.showToast({ title: "保存失败，请稍后重试", icon: "none" });
      console.log("保存失败，接口异常");
    } finally {
      setSubmitting(false);
    }
  };

  // ===== 模块 4: 页面渲染 =====
  // 初始加载时返回空容器，防止闪烁显示错误的 UI
  if (initLoading) {
    return <View className="index-container" />;
  }

  // ===== EMAIL_FEATURE_DISABLED_START =====
  // const handleEmailHintOpen = () => {
  //   setIsEmailModalOpen(true);
  // };

  // const handleEmailHintClose = () => {
  //   setIsEmailModalOpen(false);
  // };
  // ===== EMAIL_FEATURE_DISABLED_END =====

  return (
    <View className="index-container">
      {/* 页面标题和描述 */}
      <View className="form-description">
        <Text className="desc-title">紧急联系人</Text>
        <Text className="desc-sub">
          若您未按时打卡，我们将顺次联系以下人员以确认您的安全
        </Text>
      </View>

      {/* 联系人卡片列表 */}
      <View className="form-item-list">
        {/* ===== EMAIL_FEATURE_DISABLED_START =====
            ContactCard 可恢复的邮箱相关 props：
            emailValue={c.email}
            isEmailError={c.isEmailError}
            emailErrorMsg={c.emailErrorMsg}
            onEmailChange={(e) => handleInput(i, "email", e.detail.value)}
            onEmailHintClick={handleEmailHintOpen}
        ===== EMAIL_FEATURE_DISABLED_END ===== */}
        {contacts.map((c, i) => (
          <ContactCard
            key={c.id}
            title={c.title}
            nameValue={c.name}
            phoneValue={c.phone}
            isNameError={c.isNameError}
            nameErrorMsg={c.nameErrorMsg}
            isPhoneError={c.isPhoneError}
            phoneErrorMsg={c.phoneErrorMsg}
            showDelete={i > 0}
            onNameChange={(e) => handleInput(i, "name", e.detail.value)}
            onPhoneChange={(e) => handleInput(i, "phone", e.detail.value)}
            onDelete={() => handleDelete(i)}
          />
        ))}
        {/* 添加更多联系人的按钮（最多 3 个） */}
        {contacts.length < 3 && (
          <Button className="add-button" onClick={handleAdd}>
            + 添加联系人
          </Button>
        )}
      </View>

      {/* 提交按钮 */}
      <Button
        className="submit-button"
        type="primary"
        onClick={handleSubmit}
        loading={submitting}
        disabled={submitting}
      >
        {buttonText}
      </Button>

      {/* ===== EMAIL_FEATURE_DISABLED_START ===== */}
      {/* <CustomModal
        isOpen={isEmailModalOpen}
        title="紧急联系人邮箱提示"
        content="向紧急联系人邮箱发送的邮件不消耗短信额度，可以使您在短信额度为0时仍旧发送出紧急联系信息。"
        confirmText="确认"
        onConfirm={handleEmailHintClose}
        onClose={handleEmailHintClose}
      /> */}
      {/* ===== EMAIL_FEATURE_DISABLED_END ===== */}
    </View>
  );
}
