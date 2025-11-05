import { useState, useEffect } from 'react'
import { View, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss' 

// 引入咱们自己封装的“联系人卡片”组件
import ContactCard from '../../components/ContactCard'

// 用一个数组存好标题，方便后面用
const TITLES_MAP = ['第一', '第二', '第三']

// 这是“本地缓存”的钥匙。我们用这个名字来存取“联系人草稿”。
const STORAGE_KEY = 'tempContacts' 

// 这是一个小工具函数，你给它一个数字（比如0），它还你一个标题（比如“第一顺位紧急联系人”）
const getTitleByIndex = (index) => {
  return `${TITLES_MAP[index] || `第 ${index + 1}`}顺位紧急联系人`
}

// 这就是“紧急联系人设置”页面的代码
export default function IndexPage() {
  
  // --- State 状态 ---
  //
  // contacts 是这个页面的核心数据。
  // 它是一个数组，数组里放着好几个“联系人对象”。
  // 我们用 useState 把它变成一个“状态”，这样当它变化时，页面会自动刷新。
  // 默认值：我们先放一个空的联系人卡片进去。
  const [contacts, setContacts] = useState([
    {
      id: 1, // 列表渲染时，react 需要一个唯一的 key
      title: getTitleByIndex(0), // 标题："第一顺位..."
      name: '', // 称呼输入框里的值
      phone: '', // 手机号输入框里的值
      isNameError: false, // 称呼是否填错了？（用来控制晃动）
      isPhoneError: false, // 手机号是否填错了？（用来控制晃动）
    }
  ])
  
  // --- Effect 效果 ---
  //
  // useEffect 里的代码，会在页面刚加载好时自动运行一次。
  // 它的作用是：去手机本地缓存里找找，看用户上次是不是有没填完的“草稿”。
  // 这就是为了实现“退出小程序再进来，刚填的内容还在”的功能。
  useEffect(() => {
    // 1. 用钥匙（STORAGE_KEY）去本地缓存里取数据
    const savedContacts = Taro.getStorageSync(STORAGE_KEY)
    
    // 2. 如果取到了（说明有草稿），就用这份草稿来设置页面的初始数据
    if (savedContacts && savedContacts.length > 0) {
      setContacts(savedContacts)
    }
  }, []) // 最后的 [] 表示这个 effect 只在“刚加载”时运行一次

  // --- 事件处理函数 ---
  
  /**
   * 当用户在任何一个卡片的输入框里打字时，这个函数就会被触发。
   * @param {number} index - 用户正在改第几个卡片？（比如 0, 1, 2）
   * @param {'name' | 'phone'} field - 他改的是“称呼”还是“手机号”？
   * @param {string} value - 他输入的新内容是啥？
   */
  const handleInputChange = (index, field, value) => {
    // 1. 复制一份 contacts 数组。（重点：不能直接修改 state！）
    const newContacts = [...contacts]
    
    // 2. 更新这份“复制品”
    newContacts[index][field] = value
    
    // 3. 用这份“复制品”来设置新的 state，Taro/React 会自动刷新页面
    setContacts(newContacts)
    
    // 4. (关键) 每次打完字，都把最新的数据存到“本地缓存”里，实现“暂存草稿”
    Taro.setStorageSync(STORAGE_KEY, newContacts)
  }

  /**
   * 当用户点击“删除”图标时触发。
   * @param {number} indexToDelete - 用户想删除第几个卡片？
   */
  const handleDelete = (indexToDelete) => {
    // 1. 用 filter 方法，过滤掉那个想删除的卡片，生成一个新数组
    const newContacts = contacts.filter((_, i) => i !== indexToDelete) // _ 表示我们不关心卡片内容，只关心索引 i
    
    // 2. (关键) 比如删了“第二位”，那“第三位”就该变成“第二位”。
    //    所以我们要重新遍历这个新数组，给它们设置新的标题。
    const reTitledContacts = newContacts.map((contact, i) => ({
      ...contact, // 复制卡片原来的 name, phone 等信息
      title: getTitleByIndex(i) // 重新根据它的新索引 i 来设置标题
    }))
    
    // 3. 更新 state 和“本地缓存草稿”
    setContacts(reTitledContacts)
    Taro.setStorageSync(STORAGE_KEY, reTitledContacts)
    Taro.showToast({ title: '已删除', icon: 'none' })
  }

  /**
   * 当用户点击“+ 添加新的紧急联系人”按钮时触发。
   */
  const handleAddContact = () => {
    // 业务要求：最多3个联系人 [cite: 133]
    if (contacts.length >= 3) { 
      Taro.showToast({ title: '最多添加3位联系人', icon: 'none' })
      return // 不往下执行了
    }
    
    // 1. 准备一个“新的空卡片”对象
    const newIndex = contacts.length // 新卡片的索引
    const newContact = {
      id: Date.now(), // 用时间戳当 key，保证不重复
      title: getTitleByIndex(newIndex),
      name: '',
      phone: '',
      isNameError: false,
      isPhoneError: false,
    }
    
    // 2. 在原数组的末尾，加上这个新卡片，并更新 state 和“本地缓存草稿”
    const newContacts = [...contacts, newContact]
    setContacts(newContacts)
    Taro.setStorageSync(STORAGE_KEY, newContacts)
  }

  /**
   * 当用户点击“开始使用”（提交）按钮时触发。
   */
  const handleSubmit = () => {
    let allValid = true // 先假设所有都填对了
    
    // 校验规则1：1开头的11位手机号 [cite: 144]
    const phoneRegex = /^1\d{10}$/
    // 校验规则2：称呼不能为空，且不能超过20个字 [cite: 142]
    const isNameValid = (name) => name.trim() !== '' && name.length > 0 && name.length <= 20

    // 1. 遍历所有联系人，挨个检查
    const validatedContacts = contacts.map(contact => {
      // 检查称呼
      const nameError = !isNameValid(contact.name)
      // 检查手机号
      const phoneError = !phoneRegex.test(contact.phone)
      
      // 如果称呼或手机号有一个填错了，就把总开关 allValid 关掉
      if (nameError || phoneError) {
        allValid = false
      }
      
      // 返回这个卡片的最新状态（包含它是否填错了）
      return {
        ...contact,
        isNameError: nameError,
        isPhoneError: phoneError,
      }
    })
    
    // 2. (关键) 立刻用这个带错误信息的新数组去更新 state
    // 这会让 ContactCard 组件收到 isNameError: true，从而触发“晃动”和“红框” [cite: 141]
    setContacts(validatedContacts)
    
    // 3. 制造一个“晃完就停”的效果：
    // 500毫秒后，再把所有错误状态都改回 false，晃动就停止了。
    setTimeout(() => {
      setContacts(prev => // prev 是指“当前”的 state
        prev.map(c => ({ ...c, isNameError: false, isPhoneError: false }))
      )
    }, 500) // 500毫秒 = 0.5秒

    // 4. (最关键) 检查总开关：如果 allValid 还是 true，说明所有都填对了
    if (allValid) {
      Taro.showLoading({ title: '保存中...' })
      
      // --- 这里是把数据发给“后端”的真实代码 ---
      // (现在它是被注释掉的，你可以打开它，并换成你的API地址)
      /*
      Taro.request({
        url: 'https://api.yourdomain.com/user/saveContacts', // 你的后端API地址
        method: 'POST', // 提交数据
        data: {
          contacts: validatedContacts // 把校验通过的联系人列表发过去
        },
        success: (res) => { // 后端成功返回了信息
          if (res.statusCode === 200 && res.data.success) {
            // --- 后端说：保存成功！---
            
            // (1) 清除“本地缓存草稿”，因为已经“转正”了 [cite: 145]
            Taro.removeStorage({ key: STORAGE_KEY }) 
            
            Taro.showToast({ title: '保存成功', icon: 'success' })
            
            // (2) 跳转到首页 [cite: 145]
            Taro.redirectTo({ url: '/pages/home/index' }) // redirectTo 会关闭当前页

          } else {
            // --- 后端说：保存失败（比如手机号已注册等）---
            Taro.hideLoading()
            Taro.showToast({ title: res.data.message || '保存失败', icon: 'none' })
          }
        },
        fail: (err) => { // 连不上后端，网络断了
          Taro.hideLoading()
          Taro.showToast({ title: '网络错误，请重试', icon: 'none' })
        }
      })
      */
      // --- 真实后端代码结束 ---

      
      // --- (临时) 模拟网络请求 ---
      // 在你接后端之前，我们先用这个假装提交成功了
      setTimeout(() => {
        Taro.hideLoading()
        
        console.log('校验通过，模拟提交：', validatedContacts)
        
        // (1) 模拟成功：清除“本地缓存草稿” [cite: 145]
        Taro.removeStorage({ key: STORAGE_KEY })
        
        Taro.showToast({ title: '保存成功', icon: 'success' })
        
        // (2) 模拟成功：跳转到首页 [cite: 145]
        Taro.redirectTo({
          url: '/pages/home/index' // 请改成你的首页路径
        })
        
      }, 1000) // 假装花了1秒钟
      // --- 模拟代码结束 ---

    } else {
      // 如果 allValid 是 false，说明有错，提醒用户
      Taro.showToast({ title: '请检查填写的信息', icon: 'none' })
    }
  }
  
  // --- 5. 渲染 UI (页面长啥样) ---
  return (
    <View className='index-container'>
      {/* 顶部的提示文案 */}
      <View className='form-description'>
        请填写至少一个紧急联系人的信息, 我们会在您未按照预期打卡的情况下, 顺次联系您的紧急联系人。
      </View>
      
     {/* 卡片列表 */}
     <View className='form-item-list'> 
      {/* 遍历 state 里的 contacts 数组，有几个联系人，就渲染几个 ContactCard */}
      {contacts.map((contact, index) => (
        <ContactCard
          // key 是 react 列表渲染必须的，用 id 最好
          key={contact.id} 
          
          // --- (A) 把数据“喂”给子组件 ---
          title={contact.title}
          nameValue={contact.name}
          phoneValue={contact.phone}
          isNameError={contact.isNameError}
          isPhoneError={contact.isPhoneError}
          
          // --- (B) 控制子组件的显示 ---
          // 关键：告诉卡片是否显示删除按钮
          // 只有 index > 0 (即第二个、第三个...) 才显示删除按钮
          showDelete={index > 0} 
          
          // --- (C) 把“遥控器”(函数)“插”到子组件上 ---
          // 当子组件的“称呼”输入框变化时，调用 handleInputChange
          onNameChange={(e) => handleInputChange(index, 'name', e.detail.value)}
          // 当子组件的“手机号”输入框变化时，调用 handleInputChange
          onPhoneChange={(e) => handleInputChange(index, 'phone', e.detail.value)}
          // 当子组件的“删除”按钮被点击时，调用 handleDelete
          onDelete={() => handleDelete(index)}
        />
      ))}
    
      
      {/* “添加”按钮 */}
      {/* 关键：只有联系人数量 < 3 时，才显示这个按钮 [cite: 133] */}
      {contacts.length < 3 && (
        <Button 
          className='add-button' 
          onClick={handleAddContact}
        >
          + 添加新的紧急联系人
        </Button>
      )}
      </View>
      
      {/* “提交”按钮 */}
      <Button 
        className='submit-button' 
        type='primary' 
        onClick={handleSubmit} // 点击时，调用 handleSubmit 函数
      >
        开始使用
      </Button>

    </View>
  )
}