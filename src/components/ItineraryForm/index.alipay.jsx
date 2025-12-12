import { useState, useEffect } from 'react';
import { View, Input, Textarea, Button, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

/**
 * ItineraryForm 组件 (行程报备 - 新建/修改浮层)
 *
 * @param {boolean} isOpen - (必须) 控制此浮层是否显示
 * @param {() => void} onClose - (必须) 当用户点击遮罩或取消时调用
 * @param {(data: object) => void} onSave - (必须) 当用户点击保存/创建时调用
 * @param {() => void} onDelete - (必须) 当用户确认删除时调用
 * @param {object | null} initialData - (可选) 传入后，组件进入“修改模式”
 */
export default function ItineraryForm({
  isOpen,
  onClose,
  onSave,
  onDelete,
  initialData,
}) {
  // --- 1. 内部状态：管理表单数据 ---
  const [name, setName] = useState('');
  const [returnTime, setReturnTime] = useState(''); // 归来时间 (e.g., '2025/11/20 17:00')
  const [remarks, setRemarks] = useState('');

  // 内部状态：管理表单错误
  const [nameError, setNameError] = useState(false);
  const [timeError, setTimeError] = useState(false);
  const [remarksError, setRemarksError] = useState(false);
  const [activeField, setActiveField] = useState(null);
  
  // --- 2. 模式判断 ---
  const isEditMode = initialData != null;

  // --- 3. Effect：当浮层打开时，填充或重置表单 ---
  useEffect(() => {
    // 只在 'isOpen' 变为 true 的那一刻执行
    if (isOpen) {
      if (isEditMode) {
        // 修改模式：填充数据
        setName(initialData.name || '');
        setReturnTime(initialData.returnTime || '');
        setRemarks(initialData.remarks || '');
      } else {
        // 新建模式：重置所有数据
        setName('');
        setReturnTime('');
        setRemarks('');
      }
      // 总是重置错误状态
      setNameError(false);
      setTimeError(false);
      setRemarksError(false);
    }
  }, [isOpen, initialData, isEditMode]); // 依赖isOpen和initialData

  // --- 4. 校验与保存 ---
  const handleSave = () => {

    // 📊 [新增埋点] 记录用户点击了保存按钮（不管成不成功）
    if (Taro.uma) Taro.uma.trackEvent('trip_save_click', { mode: isEditMode ? 'edit' : 'create' });
    // 重置所有错误状态
    setNameError(false);
    setTimeError(false);
    setRemarksError(false);

    let isValid = true;
    let errorField = '';
    // 校验：行程名称 (必填, 1-20字符)
    if (name.trim() === '' || name.length > 20) {
      errorField = 'name';
      setNameError(true);
      isValid = false;
    }

    // 校验：归来时间 (必填)
    if (returnTime === '') {
      if (!errorField) errorField = 'return_time';
      setTimeError(true);
      isValid = false;

    }

    // 校验：其他备注 (100字符内)
    if (remarks.length > 100) {
      if (!errorField) errorField = 'remarks';
      setRemarksError(true);
      isValid = false;
    }
    if (!isValid) {
      // 📊 [新增埋点] 记录用户校验失败的字段
     if (Taro.uma) {
        Taro.uma.trackEvent('trip_input_validate_fail', { field: errorField });
      }

      Taro.showToast({ title: '请检查输入内容', icon: 'none' });
      return; // 停止执行
    }

    // 组装数据并回调给父组件
    const formData = {
      name: name.trim(),
      returnTime: returnTime,
      remarks: remarks.trim(),
    };
    onSave(formData); // onSave 会在父组件中处理后续逻辑 (如关闭浮层)
  };

  // --- 5. 归来时间选择器 (API调用) ---
  const handleTimeSelect = () => {
    // 调用 Taro (支付宝) 的原生日期时间选择器 API

    Taro.datePicker({
      format: 'yyyy-MM-dd HH:mm', // 确保格式化到分钟
      startDate: new Date().toISOString(), // 只能从现在开始选
      success: (res) => {
        if (res.date) {
          // 支付宝返回 'YYYY-MM-DD HH:MM'，我们改成 'YYYY/MM/DD HH:MM'
          setReturnTime(res.date.replace(/-/g, '/'));
          setTimeError(false); // 一旦选择就清除错误
        }
      },
    });
  };

  // --- 6. 右上角图标点击事件 ---

  // 点击“提示”图标 (新建模式)
  const handleInfoPopup = () => {

     // 📊 [埋点] 记录用户点击了提示图标
     if (Taro.uma) {
            Taro.uma.trackEvent('trip_click_info');
          }
    Taro.showModal({
      title: '提示',
      content:
        '当您的行程结束时，系统会发送短信提醒您打卡。如果您在行程结束后10分钟内未完成打卡，系统将自动启动紧急联系机制，按照您设置的顺序依次拨打紧急联系人电并播报话您的行程信息，若电话未接通则会发送短信通知，直至成功联系到紧急联系人或联系次数用尽。每次联系将扣除1次紧急联系次数，请记得及时打卡以避免不必要的紧急联系。  ', //
      showCancel: false,
      confirmText: '知道了',
    });
  };

  // 点击“删除”图标 (修改模式)
  const handleDeletePopup = () => {
    // 弹出确认框
    Taro.showModal({
      title: '确认',
      content: `是否删除行程【${
        initialData && initialData.name ? initialData.name : '此行程'
      }】`,
      success: (res) => {
        if (res.confirm) {
          
          // 📊 [埋点] 记录用户确认删除
          if (Taro.uma) Taro.uma.trackEvent('trip_delete_confirm');
          // 点击了“确认”
          onDelete(); // 调用父组件的删除方法
        }
        // else: 点击“取消”，关闭弹窗
      },
    });
  };

  // --- 7. 阻止事件冒泡 ---
  const stopPropagation = (e) => {
    e.stopPropagation();
  };

  return (

    <View 
      className={`form-overlay ${isOpen ? 'open' : ''}`}
      onClick={onClose}
    >
      {/* 2. 内容区：阻止冒泡 */}
      <View className='form-content' onClick={stopPropagation}>
        
        {/* --- 3. 表单项：行程名称 --- */}
           <View className='form-label-header'>
            <Text className='form-label'>行程名称</Text>

{
  isEditMode ? (
    // 修改模式：显示删除图标
    <View className='delete-icon-wrapper' onClick={handleDeletePopup}>

      <View className='iconfont icon-delete' /> 
    </View>
  ) : (

    <View className='info-icon-wrapper' onClick={handleInfoPopup}>

      <View className='iconfont icon-info' />
    </View>
  )
}
          </View>
          
        <View className={`form-group ${nameError ? 'error' : ''}`}>
          
          {/* 标签 + 右上角图标 (Info or Delete) */}
          <Input 
            className={`form-input ${activeField === 'name' ? 'focused' : ''}`}
            placeholder='珠穆朗玛峰登顶' //
            value={name}
            onInput={(e) => setName(e.detail.value)}
            maxlength={20} //
            onFocus={() => setActiveField('name')}
            onBlur={() => setActiveField(null)}
          />
          {nameError && <Text className='error-text'>请输入1-20个字符</Text>}
        </View> 

        {/* --- 4. 表单项：归来时间 --- */}
     
        <View className={`form-group ${timeError ? 'error' : ''}`}>
          <Text className='form-label'>归来时间</Text>
          {/* 使用 View 模拟输入框，点击时唤起 API */}
          <View
            className={`picker-item-single ${returnTime ? '' : 'placeholder'} ${activeField === 'time' ? 'focused' : ''}`}
            onFocus={() => setActiveField('time')}
            onBlur={() => setActiveField(null)}
            onClick={handleTimeSelect}

          >
            {returnTime || '2025/11/20 17:00'}
          </View>
          {timeError && (
            <Text className='error-text'>请选择完整的归来时间</Text>
          )}
        </View>

        {/* --- 5. 表单项：其他备注 --- */}

        <View className={`form-group ${remarksError ? 'error' : ''}`}>
          <Text className='form-label'>其他备注 (可选)</Text>
          <Textarea
            className={`form-textarea ${activeField === 'remarks' ? 'focused' : ''}`}
            placeholder='地点：珠穆朗玛峰&#10;社会救援力量：珠峰急救队电话 1145141919810' //
            value={remarks}
            onInput={(e) => setRemarks(e.detail.value)}
            maxlength={100} //
            autoHeight
            onFocus={() => setActiveField('remarks')}
            onBlur={() => setActiveField(null)}
          />
          {remarksError && (
            <Text className='error-text'>备注请勿超过100个字符</Text>
          )}
        </View>

        {/* --- 6. 提交按钮 --- */}

        <Button className='save-button' type='primary' onClick={handleSave}>
          {isEditMode ? '修改出行报备' : '创建新的出行报备'} 
         
        </Button>
        </View>


      
  
    </View>
  );
} // 这是你函数 export default function ... 的结束 }