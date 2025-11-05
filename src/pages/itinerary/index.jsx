import { View } from '@tarojs/components'

// 1. 引入你的 ItineraryForm 组件
import ItineraryForm from '../../components/ItineraryForm'

// 2. 引入这个页面的样式
import './index.scss'

/**
 * 样式调试页面
 * 这个页面会强行、永久地显示 ItineraryForm 浮层，
 * 方便你实时调试 CSS 样式。
 */
export default function ItineraryListPage() {

  // (可选) 准备一份用于“修改”模式的假数据
  const MOCK_EDIT_DATA = {
    name: '珠穆朗玛峰登顶',
    returnTime: '2025/11/20 17:00',
    remarks: '地点：珠穆朗玛峰\n社会救援力量：珠峰急救队电话 1145141919810'
  }

  // 占位函数，防止组件报错
  const doNothing = () => {}

  return (
    // 这个 page-container 仍然有用，它会给你一个灰色背景
    <View className='page-container'>

      {/* --- 关键在这里 ---
        我们把 isOpen prop 写死为 {true}，
        它就永远打开了！
      */}
      <ItineraryForm
        isOpen={true} 
        onClose={doNothing}
        onSave={doNothing}
        onDelete={doNothing}
        
        // // --- 在这里切换模式 ---
        // initialData={null}          // (取消注释这行) 来调试“新建”模式
        initialData={MOCK_EDIT_DATA} // (注释掉这行) 来调试“新建”模式
      />

    </View>
  )
}