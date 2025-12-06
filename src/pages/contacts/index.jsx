import { useState, useEffect, useRef } from "react";
import Taro, { useRouter } from "@tarojs/taro";
import { View, Button } from "@tarojs/components";
import ContactCard from "../../components/ContactCard";
import {
  getContacts, 
  updateContact, 
} from "../../services/api";
import { safeGetData } from "../../utils/adapter";
import "./index.scss";

const TITLES_MAP = ["第一", "第二", "第三"];
const STORAGE_KEY = "tempContacts";

export default function ContactPage() {
  const router = useRouter();
  
  // --- 1. 直接计算 UI 状态 (不使用 useState/useEffect 防止死循环) ---
  const params = router.params || {};
  const isEditMode = params.mode === "edit";
  const buttonText = isEditMode ? "保存" : "开始使用";
  const trackMode = isEditMode ? 'edit' : 'onboarding';
  const [loading, setLoading] = useState(true);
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
    isPhoneError: false
  });

  // --- 2. 数据拉取：只在组件挂载时执行一次 ---
  useEffect(() => {
    initData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initData = async () => {
    setLoading(true);

    if (isEditMode) {
      try {
        const res = await getContacts();
        const list = safeGetData(res) || [];
        
        list.sort((a, b) => a.priority - b.priority);

        if (list.length > 0) {
          const mapped = list.map((item, index) => ({
            id: getUniqueId(),
            priority: item.priority,
            title: getTitle(index),
            name: item.display_name,
            // 兼容读取：从 phone_masked 或 phone 读取
            phone: item.phone_masked || item.phone || "", 
            isDraft: false, // 来自后端的数据，非草稿
            isNameError: false,
            isPhoneError: false
          }));
          setContacts(mapped);
        } else {
          setContacts([createEmpty(0)]);
        }
      } catch (e) {
        console.error("加载失败", e);
        setContacts([createEmpty(0)]);
        Taro.showToast({ title: "加载失败", icon: "none" });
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
          isPhoneError: false
        }));
        setContacts(mapped);
      } else {
        setContacts([createEmpty(0)]);

   // 📊 [埋点 1] 了解有多少人进入页面有多少人是初次登陆的
    if (Taro.uma) {
      Taro.uma.trackEvent('view_contact_page', { mode: trackMode });
    }
      }
    }

       // 📊 [埋点 1] 记录进入页面的用户是初次登陆还是编辑
    if (Taro.uma) {
      Taro.uma.trackEvent('view_contact_page', { mode: trackMode });
    }
    setLoading(false);
  };


  // --- 3. 交互动作 (纯前端操作) ---

  // 新增操作
  const handleAdd = () => {

    // 📊 [埋点 2] 点击添加总次数
    if (Taro.uma) Taro.uma.trackEvent('contact_add_click');

    if (contacts.length >= 3) return;
    setContacts([...contacts, createEmpty(contacts.length)]);
  };

  const handleInput = (index, field, val) => {
    const next = [...contacts];
    next[index][field] = val;
    if (field === 'name') next[index].isNameError = false;
    if (field === 'phone') next[index].isPhoneError = false;

    setContacts(next);
    if (!isEditMode) Taro.setStorageSync(STORAGE_KEY, next);
  };

  // 删除操作 (只修改本地状态)
  const handleDelete = (index) => {

    // 📊 [埋点 3] 点击删除
    if (Taro.uma) Taro.uma.trackEvent('contact_delete_click');

    if (index === 0) return Taro.showToast({title:'第一位不可删', icon:'none'});

    // 纯前端操作：过滤，重排 Priority 和 Title
    const next = contacts.filter((_, i) => i !== index)
      .map((c, i) => ({ 
        ...c, 
        priority: i + 1, 
        title: getTitle(i),
        isDraft: false // 如果是之前从后端拉取的，现在它就是修改状态，不是草稿
      }));
    
    setContacts(next);
    if(!isEditMode) Taro.setStorageSync(STORAGE_KEY, next);
  };

  // --- 4. 提交逻辑 (单次 PUT 请求) ---

  const handleSubmit = async () => {
    // 1. 校验 (保持不变)
    let hasError = false;
    const validated = contacts.map(c => {
      let ne = !c.name?.trim();
      let pe = !c.phone;
      const isMasked = c.phone && c.phone.includes('*');
      if (!pe && !isMasked && !/^1\d{10}$/.test(c.phone)) pe = true;

      if (ne || pe) hasError = true;
      return { 
        ...c, 
        isNameError: ne, nameErrorMsg: ne ? '必填' : '',
        isPhoneError: pe, phoneErrorMsg: pe ? '必填或格式错' : ''
      };
    });

    if (hasError) {

      // 📊 [埋点 4] 校验失败：记录 status=fail
      if (Taro.uma) {
        Taro.uma.trackEvent('contact_submit_result', { 
            mode: trackMode, 
            status: 'fail_validate' // 校验不过
        });
      }
      setContacts(validated);
      return Taro.vibrateShort({ type: 'medium' });
    }

    if (!isEditMode) {
      Taro.setStorageSync(STORAGE_KEY, contacts);

      // 📊 [埋点 5] 注册成功：记录模式、成功、最终人数
      if (Taro.uma) {
        Taro.uma.trackEvent('contact_submit_result', { 
            mode: trackMode, 
            status: 'success',
            count: contacts.length // 重点：看看大家都填几个
        });
      }
      return Taro.switchTab({ url: "/pages/itinerary/index" });
    }

    // 2. 构建全量替换 Payload
    const putContacts = validated.map((c, i) => {
      const contactObject = {
        display_name: c.name,
        relationship: "Family", // 必传或默认字段
        priority: i + 1,
      };

      // 【核心逻辑】如果手机号是明文（用户输入了新值），则发送 phone 字段
      // 如果手机号是掩码（未修改），则省略 phone 字段，让后端保持原值
      if (c.phone && !c.phone.includes('*')) {
        contactObject.phone = c.phone;
        // 注意：这里不再发送 phone_masked，因为 API 文档示例使用的是 phone
      }
      return contactObject;
    });

    // 3. 发送 PUT 全量替换请求
    Taro.showLoading({ title: "保存中" });
    try {
      // 假设 updateContact 已经修改为发送 PUT 请求到 /v1/contacts
      await updateContact({ contacts: putContacts }); 

      Taro.hideLoading();
       // 📊 [埋点 5] 修改成功，记录模式，状态，数量
      if (Taro.uma) {
        Taro.uma.trackEvent('contact_submit_result', { 
            mode: trackMode, 
            status: 'success',
            count: putContacts.length 
        });
      }

      Taro.showToast({ title: "保存成功", icon: "success" });
      
      // 4. 成功后重新拉取数据，同步后端最终状态
      await initData(); 

      setTimeout(() => Taro.navigateBack(), 1000);
      
    } catch (e) {
      Taro.hideLoading();
      console.error(e);

      // 📊 [埋点 6] API交互失败
      if (Taro.uma) {
        Taro.uma.trackEvent('contact_submit_result', { 
            mode: trackMode, 
            status: 'fail_api' 
        });
      }

      Taro.showToast({ title: "保存失败", icon: "none" });
    }
  };

  return (
    <View className="index-container">
      <View className="form-description">请填写至少一个紧急联系人。</View>
      
      {!loading && (
        <View className="form-item-list">
          {contacts.map((c, i) => (
            <ContactCard
              key={c.id}
              title={c.title}
              nameValue={c.name}
              phoneValue={c.phone}
              isNameError={c.isNameError} nameErrorMsg={c.nameErrorMsg}
              isPhoneError={c.isPhoneError} phoneErrorMsg={c.phoneErrorMsg}
              showDelete={i > 0}
              onNameChange={e => handleInput(i, 'name', e.detail.value)}
              onPhoneChange={e => handleInput(i, 'phone', e.detail.value)}
              onDelete={() => handleDelete(i)}
            />
          ))}
          {contacts.length < 3 && (
            <Button className="add-button" onClick={handleAdd}>+ 添加联系人</Button>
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