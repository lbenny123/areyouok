import { useState, useEffect, useRef } from "react";
import Taro, { useRouter, usePullDownRefresh } from "@tarojs/taro";
import { Text, View, Button } from "@tarojs/components";
import ContactCard from "../../components/ContactCard";
import CustomModal from "../../components/CustomModal";
import { getContacts, updateContact } from "../../services/api";
import { safeGetData } from "../../utils/adapter";
import "./index.scss";

const TITLES_MAP = ["第一", "第二", "第三"];
const STORAGE_KEY = "tempContacts";

export default function ContactPage() {
  const router = useRouter();
  const params = router.params || {};
  const isEditMode = params.mode === "edit";
  const buttonText = isEditMode ? "保存" : "开始使用";
  const trackMode = isEditMode ? "edit" : "onboarding";

  // 用于控制首次渲染不显示空表单
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [contacts, setContacts] = useState([]);
  const uniqueIdCounter = useRef(0);
  const getUniqueId = () => `uid_${Date.now()}_${uniqueIdCounter.current++}`;
  const getTitle = (i) => `${TITLES_MAP[i] || `第 ${i + 1}`}顺位紧急联系人`;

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
    email: "",
    isEmailError: false,
    emailErrorMsg: "",
  });

  // 1. 初始数据加载
  const initData = async () => {
    try {
      // 显示原生 Loading
      Taro.showLoading({ title: "加载联系人..." });

      if (isEditMode) {
        const res = await getContacts();
        const list = safeGetData(res) || [];
        list.sort((a, b) => a.priority - b.priority);

        if (list.length > 0) {
          const mapped = list.map((item, index) => ({
            id: getUniqueId(),
            priority: item.priority,
            title: getTitle(index),
            name: item.display_name,
            phone: item.phone || item.phone_masked || "",
            email: item.email || "",
            isDraft: false,
            isNameError: false,
            isPhoneError: false,
          }));
          setContacts(mapped);
        } else {
          setContacts([createEmpty(0)]);
        }
      } else {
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
          setContacts([createEmpty(0)]);
        }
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

  useEffect(() => {
    initData();
  }, []);

  // 2. 启用下拉刷新 (需要 page.config.js 开启)
  usePullDownRefresh(() => {
    initData();
  });

  // --- 交互动作 ---
  const handleAdd = () => {
    if (Taro.uma) Taro.uma.trackEvent("contact_add_click");
    if (contacts.length >= 3) return;
    setContacts([...contacts, createEmpty(contacts.length)]);
  };

  const handleInput = (index, field, val) => {
    const next = [...contacts];
    next[index][field] = val;
    if (field === "name") next[index].isNameError = false;
    if (field === "phone") next[index].isPhoneError = false;
    if (field === "email") next[index].isEmailError = false;
    setContacts(next);
    if (!isEditMode) Taro.setStorageSync(STORAGE_KEY, next);
  };

  const handleDelete = (index) => {
    if (Taro.uma) Taro.uma.trackEvent("contact_delete_click");
    if (index === 0)
      return Taro.showToast({ title: "第一位不可删", icon: "none" });
    const next = contacts
      .filter((_, i) => i !== index)
      .map((c, i) => ({
        ...c,
        priority: i + 1,
        title: getTitle(i),
        isDraft: false,
      }));
    setContacts(next);
    if (!isEditMode) Taro.setStorageSync(STORAGE_KEY, next);
  };

  // --- 提交逻辑 ---
  const handleSubmit = async () => {
    if (submitting) return;
    const EMAIL_REG = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;
    let hasError = false;
    const validated = contacts.map((c) => {
      const nameVal = c.name?.trim() || "";
      let ne = !nameVal;
      let currentNameMsg = "请填写称呼";
      if (!ne) {
        if (
          !/^[\u4e00-\u9fa5a-zA-Z\s]+$/.test(nameVal) ||
          nameVal.length > 20
        ) {
          ne = true;
          currentNameMsg = "称呼请填中文或英文且在20字符内";
        }
      }
      const phoneVal = c.phone || "";
      let pe = false;
      let currentPhoneMsg = "";
      if (!phoneVal) {
        pe = true;
        currentPhoneMsg = "请填写手机号";
      } else {
        if (!/^1[3-9]\d{9}$/.test(phoneVal)) {
          pe = true;
          currentPhoneMsg = "请填写正确的11位手机号";
        }
      }
      // --- 二期新增：邮箱校验 (可选字段)  ---
      const emailVal = c.email?.trim() || "";
      let ee = false;
      let currentEmailMsg = "";
      if (emailVal && !EMAIL_REG.test(emailVal)) {
        // 只有在填写了内容的情况下才进行格式校验
        ee = true;
        currentEmailMsg = "请填写正确的邮箱格式";
      }

      if (ne || pe || ee) hasError = true;
      return {
        ...c,
        isNameError: ne,
        nameErrorMsg: ne ? currentNameMsg : "",
        isPhoneError: pe,
        phoneErrorMsg: pe ? currentPhoneMsg : "",
        isEmailError: ee, // 新增：邮箱错误状态
        emailErrorMsg: ee ? currentEmailMsg : "", // 新增：邮箱错误信息
      };
    });

    if (hasError) {
      if (Taro.uma)
        Taro.uma.trackEvent("contact_submit_result", {
          mode: trackMode,
          status: "fail_validate",
        });
      setContacts(validated);
      return Taro.vibrateShort({ type: "medium" });
    }

    const putContacts = validated.map((c, i) => {
      const obj = {
        display_name: c.name,
        relationship: "Family",
        priority: i + 1,
      };
      if (c.phone) obj.phone = c.phone;
      if (c.email) obj.email = c.email; // 将填写的邮箱传给后端，注意！！！！这是我自己增加的给后端传输的内容，具体要怎么传看到时候后端怎么说
      return obj;
    });

    setSubmitting(true);

    try {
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
        setTimeout(() => {
          Taro.switchTab({ url: "/pages/itinerary/index" });
        }, 1000);
      } else {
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
      // 只 Log 不 Toast (根据你的要求)
      console.log("保存失败，接口异常");
      // 如果需要，这里可以恢复 Toast: Taro.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      setSubmitting(false);
    }
  };

  // 4. 首次加载时返回空 View，防止闪烁
  if (initLoading) {
    return <View className="index-container" />;
  }
  const handleEmailHintOpen = () => {
    setIsEmailModalOpen(true);
  };

  const handleEmailHintClose = () => {
    setIsEmailModalOpen(false);
  };

  return (
    <View className="index-container">
      <View className="form-description">
        <Text className="desc-title">紧急联系人</Text>
        <Text className="desc-sub">
          若您未按时打卡，我们将顺次联系以下人员以确认您的安全
        </Text>
      </View>

      <View className="form-item-list">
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
            emailValue={c.email} // [cite: 12]
            isEmailError={c.isEmailError}
            emailErrorMsg={c.emailErrorMsg}
            onEmailChange={(e) => handleInput(i, "email", e.detail.value)}
            onEmailHintClick={handleEmailHintOpen}
          />
        ))}
        {contacts.length < 3 && (
          <Button className="add-button" onClick={handleAdd}>
            + 添加联系人
          </Button>
        )}
      </View>

      <Button
        className="submit-button"
        type="primary"
        onClick={handleSubmit}
        // Button 自带的 loading 属性也可以保留，作为双重提示
        loading={submitting}
        disabled={submitting}
      >
        {buttonText}
      </Button>
      <CustomModal
        isOpen={isEmailModalOpen}
        title="紧急联系人邮箱提示" 
        content="向紧急联系人邮箱发送的邮件不消耗短信额度，可以使您在短信额度为0时仍旧发送出紧急联系信息。" //
        confirmText="确认" //
        onConfirm={handleEmailHintClose} // 点击确认后关闭弹窗
        onClose={handleEmailHintClose} // 点击遮罩层也允许关闭
      />
    </View>
  );
}
