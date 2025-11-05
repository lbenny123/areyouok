// src/components/ContactCard/index.jsx
import { View, Text } from '@tarojs/components'
import ShakeInput from '../ShakeInput'
import './index.scss'

/**
 * 紧急联系人卡片 (分子组件)
 * 这是一个“受控”组件，它不管理自己的 state
 * 它所有的值和状态都由父组件(页面)通过 props 传入
 */
export default function ContactCard(props) {
  const {
    // --- 数据 ---
    title,         
    nameValue,     
    phoneValue,    
    
    // --- 状态 ---
    isNameError,   // “称呼”是否报错 (用于传递给 ShakeInput)
    isPhoneError,  // “手机号”是否报错 (用于传递给 ShakeInput)
    
    // --- 控制 ---
    showDelete,    // 是否显示删除按钮 (第一位不显示)

    // --- 事件  ---
    onNameChange,  // “称呼”输入框内容变化时，通知父组件
    onPhoneChange, // “手机号”输入框内容变化时，通知父组件
    onDelete       // “删除”按钮被点击时，通知父组件
  } = props

  return (
    <View className='contact-card'>
      
      <View className='card-header'>
        <View className='delete-placeholder'></View>
        <Text className='card-title'>{title}</Text>
        {!showDelete && (
          <View className='delete-placeholder'></View>
        )}
        {/* 条件渲染 只有 showDelete 为 true 时，才渲染这个删除按钮 */}
        {showDelete && (
          <View className='delete-btn' onClick={onDelete}>
           <View className='iconfont icon-shanchu' />
          </View>
        )}
      </View>
     {/*--- 输入组件组 ---*/}
      <View className='form-group'>
      <View className='form-item'>
        <Text className='form-label'>紧急联系人对您的称呼</Text>
        <ShakeInput
          className='full-input' 
          placeholder='请输入称呼'
          type='text'
          maxLength={20} // 最多20个字符
          
          // --- 关键的“受控”绑定 ---
          value={nameValue}     // 值由 props 决定
          isError={isNameError} // 错误状态由 props 决定
          onInput={onNameChange}  // 发生变化时，调用 props 的函数
        />
      </View>

      <View className='form-item'>
        <Text className='form-label'>紧急联系人手机号</Text>
        <ShakeInput
          className='full-input'
          placeholder='请输入11位手机号'
          type='number'
          maxLength={11} // 11位的数字
          
          // --- 关键的“受控”绑定 ---
          value={phoneValue}
          isError={isPhoneError}
          onInput={onPhoneChange}
        />
       </View>
      </View>
    </View>
  )
}