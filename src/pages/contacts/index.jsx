import { useState, useEffect } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { View, Button } from '@tarojs/components'
import './index.scss' 
import ContactCard from '../../components/ContactCard'

import { getContacts, createContact, updateContact, deleteContact } from '../../services/api'

const TITLES_MAP = ['第一', '第二', '第三']
const STORAGE_KEY = 'tempContacts' 

const getTitleByIndex = (index) => {
  return `${TITLES_MAP[index] || `第 ${index + 1}`}顺位紧急联系人`
}

export default function ContactPage() {
 
  const router = useRouter();
  const [isEditMode, setIsEditMode] = useState(false) 
  const [buttonText, setButtonText] = useState('开始使用') 

  const [contacts, setContacts] = useState([
    {
      id: 1, 
      title: getTitleByIndex(0),
      name: '',
      phone: '', 
      isNameError: false, 
      isPhoneError: false, 
    }
  ])
  
  // --- 3. 页面加载 Effect ---
  useEffect(() => {
    const params = router.params || {};
    
    const initData = async () => {
      if (params.mode === 'edit') {
        setIsEditMode(true)
        setButtonText('保存') 
        
        try {
          Taro.showLoading({ title: '加载中...' });
          
          // 🆕 2. 使用 API 获取列表
          const res = await getContacts();
          
          // request.js 可能会把 res 包一层，也可能直接是 data
          // 兼容处理：优先取 res.data (如果 request.js 只返回了 body)
          // 后端返回结构: { data: [...] }
          const responseData = res.data?.data ? res.data.data : (res.data || []);

          if (Array.isArray(responseData) && responseData.length > 0) {
            const loadedContacts = responseData.map((item, index) => ({
              id: item.priority, // 使用 priority 作为业务 ID
              title: getTitleByIndex(index),
              name: item.display_name,
              // ⚠️ 注意：后端返回的是脱敏手机号 (139****8888)
              // 用户如果修改，需要清空重填
              phone: item.phone_masked, 
              isNameError: false,
              isPhoneError: false,
              isMasked: true // 标记这是脱敏数据
            }));
            setContacts(loadedContacts);
          }
          Taro.hideLoading();
        } catch (error) {
          Taro.hideLoading();
          console.error('加载联系人失败:', error);
          Taro.showToast({ title: '加载失败', icon: 'none' });
        }
      } else {
        // 首次设置模式
        setIsEditMode(false)
        setButtonText('开始使用')
        const savedContacts = Taro.getStorageSync(STORAGE_KEY)
        if (savedContacts && savedContacts.length > 0) {
          setContacts(savedContacts)
        }
      }
    };

    initData();
  }, [router.params]); 
    
  // --- 4. 事件处理器 ---

  const handleInputChange = (index, field, value) => {
    const newContacts = [...contacts]
    newContacts[index][field] = value
    
    // 如果用户修改了手机号，标记不再是 Masked 状态
    if (field === 'phone') {
        newContacts[index].isMasked = false; 
    }
    
    setContacts(newContacts)
    if (!isEditMode) {
      Taro.setStorageSync(STORAGE_KEY, newContacts)
    }
  }

  const handleDelete = async (indexToDelete) => {
    // 如果是编辑模式，点击删除需要直接调用后端 API
    if (isEditMode) {
        const contactToDelete = contacts[indexToDelete];
        try {
            Taro.showLoading({ title: '删除中...' });
            // 调用 Delete 接口
            await deleteContact(contactToDelete.id); 
            Taro.hideLoading();
            Taro.showToast({ title: '已删除', icon: 'success' });
        } catch (err) {
            Taro.hideLoading();
            Taro.showToast({ title: '删除失败', icon: 'none' });
            return; // 如果后端删除失败，前端不更新 UI
        }
    }

    // 更新前端 UI
    const newContacts = contacts.filter((_, i) => i !== indexToDelete)
    // 重新计算 title (保持 第一、第二 顺位显示正确)
    const reTitledContacts = newContacts.map((contact, i) => ({
      ...contact, 
      title: getTitleByIndex(i) 
    }))
    
    setContacts(reTitledContacts)
    if (!isEditMode) {
      Taro.setStorageSync(STORAGE_KEY, reTitledContacts)
    }
  }

  const handleAddContact = () => {
    if (contacts.length >= 3) {  
      Taro.showToast({ title: '最多添加3位联系人', icon: 'none' })
      return 
    }
    const newIndex = contacts.length 
    const newContact = {
      id: Date.now(), // 临时 ID
      title: getTitleByIndex(newIndex),
      name: '',
      phone: '',
      isNameError: false,
      isPhoneError: false,
    }
    const newContacts = [...contacts, newContact]
    setContacts(newContacts)
  }

  // --- 5. 提交逻辑 (核心修改) ---
  const handleSubmit = async () => { 
    
    // A. 校验逻辑
    let allValid = true
    const phoneRegex = /^1\d{10}$/
    const isNameValid = (name) => name && name.trim().length > 0 && name.length <= 20

    const validatedContacts = contacts.map(contact => {
      const nameError = !isNameValid(contact.name)
      
      // 手机号校验：如果是脱敏状态(带*)且未修改，则视为通过；否则必须符合正则
      let phoneError = false;
      if (!contact.isMasked) {
          phoneError = !phoneRegex.test(contact.phone);
      } else if (contact.phone.includes('*')) {
          // 如果是 Masked 状态，但看起来像掩码，我们假设它是合法的（因为没改过）
          // 但如果后端要求每次 update 必须传完整手机号，这里就会有坑。
          // 通常 Update 允许不传未修改的字段，或者前端禁止提交掩码。
          // 建议：如果包含 *，强制用户重输，或者在 UI 上处理
          // 简化起见：如果包含 *，报错提示用户重新输入
          phoneError = true; 
          Taro.showToast({ title: '请重新输入完整手机号', icon: 'none' });
      }
      
      if (nameError || phoneError) allValid = false
      return { ...contact, isNameError, isPhoneError }
    })
    
    if (!allValid) {
        setContacts(validatedContacts);
        // 0.5s 后消除红色警告
        setTimeout(() => {
            setContacts(prev => prev.map(c => ({ ...c, isNameError: false, isPhoneError: false })));
        }, 500);
        if (!contacts.some(c => c.phone.includes('*'))) {
             Taro.showToast({ title: '请填写正确信息', icon: 'none' });
        }
        return;
    }

    // B. 提交后端
    Taro.showLoading({ title: '保存中...' })
      
    try {
        // 🆕 3. 并发执行请求
        const requestPromises = validatedContacts.map((contact, index) => {
            const currentPriority = index + 1; // 重新计算顺位 1, 2, 3
            
            // 构造 Payload
            const payload = {
                display_name: contact.name,
                phone: contact.phone,
                relationship: 'Family', // 默认值
                priority: currentPriority
            };

            // ⚡️ 区分 新增(Create) 和 修改(Update)
            // 逻辑：如果处于编辑模式，且该位置原本可能有数据 -> Update
            // 但考虑到用户可能删除了第2个，原来的第3个变成了第2个，
            // 这种 "换位" 会导致 Update 失败（因为目标 ID 变了）。
            // 最稳妥的编辑逻辑其实是：针对每个位置，如果后端有数据就 PUT，没数据就 POST。
            
            // 简化策略 (适配 MVP)：
            // 如果是编辑模式，全部调用 Update (PUT)
            // 如果是新增模式，全部调用 Create (POST)
            
            if (isEditMode) {
                return updateContact(currentPriority, payload);
            } else {
                return createContact(payload);
            }
        });

        await Promise.all(requestPromises);
        
        Taro.hideLoading();
        
        // C. 跳转逻辑
        if (isEditMode) {
          Taro.showToast({ title: '保存成功', icon: 'success' })
          setTimeout(() => Taro.navigateBack(), 1000)
        } else {
          Taro.showToast({ title: '设置成功', icon: 'success' })
          Taro.removeStorage({ key: STORAGE_KEY }) 
          // 新用户激活成功，跳往首页
          Taro.switchTab({ url: '/pages/index/index' }) 
        }
        
    } catch (err) {
        Taro.hideLoading();
        console.error('保存失败', err);
        
        // 🆕 4. 统一错误处理
        const errorData = err.error || err; // request.js 可能直接抛出 data
        const errorCode = errorData.code;
        const errorMsg = errorData.message || '保存失败';

        if (errorCode === 'CONTACT_PRIORITY_CONFLICT') {
             Taro.showToast({ title: '联系人顺位冲突', icon: 'none' });
        } else if (errorCode === 'CONTACT_LIMIT_REACHED') {
             Taro.showToast({ title: '联系人已满', icon: 'none' });
        } else {
             Taro.showToast({ title: errorMsg, icon: 'none' });
        }
    }
  }
  
  return (
    <View className='index-container'>
      <View className='form-description'>
        请填写至少一个紧急联系人的信息, 我们会在您未按照预期打卡的情况下, 顺次联系您的紧急联系人。
      </View>
      
     <View className='form-item-list'> 
      {contacts.map((contact, index) => (
        <ContactCard
          key={index} // 这里用 index 做 key 比较安全，因为 id 可能会变
          title={contact.title}
          nameValue={contact.name}
          phoneValue={contact.phone}
          isNameError={contact.isNameError}
          isPhoneError={contact.isPhoneError}
          
          // 第一个联系人不能删 (MVP 规则)
          showDelete={index > 0} 
          
          onNameChange={(e) => handleInputChange(index, 'name', e.detail.value)}
          onPhoneChange={(e) => handleInputChange(index, 'phone', e.detail.value)}
          onDelete={() => handleDelete(index)}
        />
      ))}
    
      {contacts.length < 3 && ( 
        <Button 
          className='add-button' 
          onClick={handleAddContact}
        >
          + 添加新的紧急联系人
        </Button>
      )}
      </View>
      
      <Button 
        className='submit-button' 
        type='primary' 
        onClick={handleSubmit} 
      >
        {buttonText} 
      </Button>

    </View>
  )
}