// src/components/ShakeInput/index.jsx
import { Input } from '@tarojs/components'
import './index.scss'

/**
 * 这是一个极其纯粹的输入框组件
 * 它不关心布局、标题或按钮，只负责一件事：
 * 当 isError={true} 时，变红并晃动。
 */
export default function ShakeInput(props) {
  // 把 isError 属性拿出来
  const { isError, ...restProps } = props

  //  动态计算 className
  //    'shake-input' 是这个组件的基础类名
  //    如果 isError 为 true，就加上 'input-error' 和 'shake-animation'
  const finalClassName = `shake-input ${isError ? 'input-error shake-animation' : ''}`

  return (
    <Input
      // 传参数
      {...restProps}
      className={finalClassName}
      onInput={props.onInput} 
    />
  )
}