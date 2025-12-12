import { useState, useEffect, useRef } from "react";
import Taro, { useRouter } from "@tarojs/taro";
import { Text,View, Button } from "@tarojs/components";
import ContactCard from "../../components/ContactCard";
import {
  getContacts, 
  updateContact, 
} from "../../services/api";
import { safeGetData } from "../../utils/adapter";
import "./index.scss";
import Logo from '../../assets/logo2.png';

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
    isPhoneError: false,
    nameErrorMsg: "", // ✨ 新增初始化
    phoneErrorMsg: "" // ✨ 新增初始化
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
          isPhoneError: false,
          nameErrorMsg: "", // ✨ 新增初始化
          phoneErrorMsg: "" // ✨ 新增初始化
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
      // ------------------------------------------------
      // A. 姓名校验 (动态报错)
      // ------------------------------------------------
      const nameVal = c.name?.trim() || "";
      let ne = !nameVal; // 判断是否为空
      let currentNameMsg = '请填写称呼';

      if (!ne) {
        // 校验：仅限中英文(含空格) 且 长度<=20
        const isNameFormatValid = /^[\u4e00-\u9fa5a-zA-Z\s]+$/.test(nameVal);
        const isNameLengthValid = nameVal.length <= 20;

        if (!isNameFormatValid || !isNameLengthValid) {
          ne = true;
          currentNameMsg = '称呼请填中文或英文且在20字符内';
        }
      }

      // ------------------------------------------------
      // B. 手机号校验 (动态报错)
      // ------------------------------------------------
      const phoneVal = c.phone || "";
      let pe = false;
      let currentPhoneMsg = "";

      if (!phoneVal) {
        // 情况1：没填
        pe = true;
        currentPhoneMsg = "请填写手机号";
      } else {
        // 情况2：填了，检查格式
        const isMasked = phoneVal.includes('*'); // 兼容带星号的旧数据
        const isPhoneFormatValid = /^1\d{10}$/.test(phoneVal); // 11位手机号

        if (!isMasked && !isPhoneFormatValid) {
          pe = true;
          currentPhoneMsg = "请填写正确格式的手机号";
        }
      }

      // ------------------------------------------------
      // C. 汇总状态
      // ------------------------------------------------
      if (ne || pe) hasError = true;
      
      return { 
        ...c, 
        // 姓名错误状态
        isNameError: ne, 
        nameErrorMsg: ne ? currentNameMsg : '',
        
        // 手机错误状态
        isPhoneError: pe, 
        phoneErrorMsg: pe ? currentPhoneMsg : '' 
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

   // 2. 构建发送给后端的 Payload (两边都需要！)
    // ------------------------------------------------
    const putContacts = validated.map((c, i) => {
      const contactObject = {
        display_name: c.name,
        relationship: "Family",
        priority: i + 1,
      };
      if (c.phone && !c.phone.includes('*')) {
        contactObject.phone = c.phone;
      }
      return contactObject;
    });

    // 3. 发送请求 (无论是初次还是编辑，都要发！)
    // ------------------------------------------------
    Taro.showLoading({ title: "保存中" });
    try {
      // 🚀 核心修改：统一调用 API
      await updateContact({ contacts: putContacts }); 

      // 4. 处理成功后的跳转分歧
      // ------------------------------------------------
      Taro.hideLoading();
      
      // 埋点
      if (Taro.uma) {
        Taro.uma.trackEvent('contact_submit_result', { 
            mode: trackMode, 
            status: 'success',
            count: putContacts.length 
        });
      }

      Taro.showToast({ title: "保存成功", icon: "success" });

      // 清除本地缓存（因为已经上云了，本地缓存没意义了）
      Taro.removeStorageSync(STORAGE_KEY);

      if (!isEditMode) {
        // === 场景 A: 初次登陆 ===
        // 这里的逻辑可能还需要通知后端更新用户状态（例如从 contact -> active）
        // 如果 updateContact 接口本身就能触发状态流转，那就直接跳转
        setTimeout(() => {
          Taro.switchTab({ url: "/pages/itinerary/index" });
        }, 1000);
      } else {
        // === 场景 B: 编辑模式 ===
        // 重新拉取数据刷新本地视图（可选），然后返回
        await initData(); 
        setTimeout(() => Taro.navigateBack(), 1000);
      }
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
     <View className="form-description">
    <Text className="desc-title">紧急联系人</Text>
  {/* 这里的文字虽然长一点，但因为我们有 padding，它会自动换行，居中显示其实很好看 */}
    <Text className="desc-sub">
    若您未按时打卡，我们将顺次联系以下人员以确认您的安全
     </Text>
</View>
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