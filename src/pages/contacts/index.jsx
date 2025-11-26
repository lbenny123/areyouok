import { useState, useEffect } from "react";
import Taro, { useRouter } from "@tarojs/taro";
import { View, Button } from "@tarojs/components";
import "./index.scss";
import ContactCard from "../../components/ContactCard";
import {
  getContacts,
  createContact,
  // updateContact, // 如果采用先删后增策略，就不需要 updateContact 了
  deleteContact,
} from "../../services/api";

const TITLES_MAP = ["第一", "第二", "第三"];
const STORAGE_KEY = "tempContacts";

const getTitleByIndex = (index) => {
  return `${TITLES_MAP[index] || `第 ${index + 1}`}顺位紧急联系人`;
};

export default function ContactPage() {
  const router = useRouter();
  const [isEditMode, setIsEditMode] = useState(false);
  const [buttonText, setButtonText] = useState("开始使用");
  const [loading, setLoading] = useState(true); 

  const [contacts, setContacts] = useState([]);

  const createEmptyContact = (index = 0) => ({
    id: Date.now() + index, 
    title: getTitleByIndex(index),
    name: "",
    phone: "",
    isNameError: false,
    isPhoneError: false,
  });

  // --- 1. 加载数据 ---
  useEffect(() => {
    const params = router.params || {};

    const initData = async () => {
      setLoading(true); 

      if (params.mode === "edit") {
        setIsEditMode(true);
        setButtonText("保存");

        try {
          const res = await getContacts();
          const responseData = res.data?.data ? res.data.data : res.data || [];

          if (Array.isArray(responseData) && responseData.length > 0) {
            const loadedContacts = responseData.map((item, index) => ({
              id: item.priority,
              title: getTitleByIndex(index),
              name: item.display_name,
              // 优先读 masked，其次读 phone，兼容后端
              phone: item.phone_masked || item.phone || "",
              isNameError: false,
              isPhoneError: false,
            }));
            setContacts(loadedContacts);
          } else {
            setContacts([createEmptyContact(0)]);
          }
        } catch (error) {
          console.error("加载失败", error);
          setContacts([createEmptyContact(0)]);
          Taro.showToast({ title: "加载失败", icon: "none" });
        }
      } else {
        // --- 初次登陆逻辑 ---
        setIsEditMode(false);
        setButtonText("开始使用");
        const savedContacts = Taro.getStorageSync(STORAGE_KEY);

       if (savedContacts && savedContacts.length > 0) {
          // 加载缓存时清除错误状态
          const cleanContacts = savedContacts.map(c => ({
              ...c,
              isNameError: false,
              nameErrorMsg: '',
              isPhoneError: false,
              phoneErrorMsg: ''
          }));
          setContacts(cleanContacts);
        } else {
          setContacts([createEmptyContact(0)]);
        }
      }

      setLoading(false); 
    };

    initData();
  }, [router.params]);

  // --- 2. 输入处理 ---
  const handleInputChange = (index, field, value) => {
    const newContacts = [...contacts];
    newContacts[index][field] = value;

    // 输入时清除错误
    if (field === "name") {
      newContacts[index].isNameError = false;
      newContacts[index].nameErrorMsg = '';
    }
    if (field === "phone") {
      newContacts[index].isPhoneError = false;
      newContacts[index].phoneErrorMsg = '';
    }

    setContacts(newContacts);
    if (!isEditMode) Taro.setStorageSync(STORAGE_KEY, newContacts);
  };

  // --- 3. 删除处理 ---
  const handleDelete = async (indexToDelete) => {
    if (isEditMode) {
      const contactToDelete = contacts[indexToDelete];
      // 简单判断：如果是后端ID (通常较小)，调用接口删除
      if (contactToDelete.id < 10000) {
        try {
          Taro.showLoading({ title: "删除中..." });
          await deleteContact(contactToDelete.id);
          Taro.hideLoading();
        } catch (err) {
          Taro.hideLoading();
          Taro.showToast({ title: "删除失败", icon: "none" });
          return;
        }
      }
    }
    const remaining = contacts.filter((_, i) => i !== indexToDelete);
    const reTitled = remaining.map((c, i) => ({
      ...c,
      title: getTitleByIndex(i),
    }));

    if (remaining.length === 0 && !isEditMode) {
      setContacts([createEmptyContact(0)]);
      Taro.setStorageSync(STORAGE_KEY, [createEmptyContact(0)]);
    } else {
      setContacts(reTitled);
      if (!isEditMode) Taro.setStorageSync(STORAGE_KEY, reTitled);
    }
  };

  const handleAddContact = () => {
    if (contacts.length >= 3) return;
    const newContacts = [...contacts, createEmptyContact(contacts.length)];
    setContacts(newContacts);
  };

  // --- 4. 提交处理 ---
  const handleSubmit = async () => { 
    let allValid = true;
    const phoneRegex = /^1\d{10}$/

    const validatedContacts = contacts.map(contact => {
      let nameError = false;
      let nameErrorMsg = '';

      if (!contact.name || contact.name.trim().length === 0) {
        nameError = true;
        nameErrorMsg = '称呼不能为空';
      } else if (contact.name.length > 20) {
        nameError = true;
        nameErrorMsg = '称呼不能超过20个字符';
      }

      let phoneError = false;
      let phoneErrorMsg = '';

      if (!contact.phone) {
         phoneError = true;
         phoneErrorMsg = '手机号不能为空';
      } else if (contact.phone.includes('*')) {
          // 掩码状态下不允许提交
          phoneError = true;
          phoneErrorMsg = '请重新输入完整手机号';
      } else if (!phoneRegex.test(contact.phone)) {
          phoneError = true;
          phoneErrorMsg = '手机号格式不正确';
      }
      
      if (nameError || phoneError) allValid = false

      return { 
        ...contact, 
        isNameError: nameError, 
        nameErrorMsg,
        isPhoneError: phoneError,
        phoneErrorMsg
      }
    })
    
    if (!allValid) {
        setContacts(validatedContacts);
        Taro.showToast({ title: "请改正标红信息", icon: "none" });
        return;
    }

    Taro.showLoading({ title: "保存中..." });
    
    try {
      // 策略：先删后增 (解决 priority 冲突)
      const potentialPriorities = [1, 2, 3];
      const deletePromises = potentialPriorities.map((p) => deleteContact(p));
      await Promise.allSettled(deletePromises);

      const createPromises = validatedContacts.map((contact, index) => {
        const currentPriority = index + 1;
        const payload = {
          display_name: contact.name,
          phone: contact.phone,
          relationship: "Family",
          priority: currentPriority,
        };
        return createContact(payload);
      });

      await Promise.all(createPromises);

      Taro.hideLoading();
      if (isEditMode) {
        Taro.showToast({ title: "保存成功", icon: "success" });
        setTimeout(() => Taro.navigateBack(), 1000);
      } else {
        Taro.showToast({ title: "设置成功", icon: "success" });
        Taro.removeStorage({ key: STORAGE_KEY });
        Taro.switchTab({ url: "/pages/itinerary/index" });
      }
    } catch (err) {
      Taro.hideLoading();
      const msg = err.error?.message || "保存失败";
      Taro.showToast({ title: msg, icon: "none" });
    }
  };

  return (
    <View className="index-container">
      <View className="form-description">
        请填写至少一个紧急联系人的信息，我们会在您未按照预期打卡的情况下，顺次联系您的紧急联系人。
      </View>

      {loading ? (
        <View style={{ padding: "40px", textAlign: "center", color: "#999" }}>
          加载中...
        </View>
      ) : (
        <View className="form-item-list">
          {contacts.map((contact, index) => (
            <ContactCard
              key={contact.id}
              title={contact.title}
              nameValue={contact.name}
              phoneValue={contact.phone}
              
              isNameError={contact.isNameError}
              isPhoneError={contact.isPhoneError}
              
              // ✅ 确保传入错误文案
              nameErrorMsg={contact.nameErrorMsg}
              phoneErrorMsg={contact.phoneErrorMsg}
              
              showDelete={index > 0}
              
              // ✅ 修正点：正确调用 handleInputChange
              onNameChange={(e) =>
                handleInputChange(index, "name", e.detail.value)
              }
              onPhoneChange={(e) =>
                handleInputChange(index, "phone", e.detail.value)
              }
              onDelete={() => handleDelete(index)}
            />
          ))}
          {contacts.length < 3 && (
            <Button className="add-button" onClick={handleAddContact}>
              + 添加新的紧急联系人
            </Button>
          )}
        </View>
      )}

      {!loading && (
        <Button className="submit-button" type="primary" onClick={handleSubmit}>
          {buttonText}
        </Button>
      )}
    </View>
  );
}