import { Input } from '@tarojs/components'
import './index.scss'

export default function ShakeInput(props) {
  // 解构出 className 以便拼接
  const { isError, className, ...restProps } = props

  // 基础类名 + 外部传入类名 + 错误类名
  const finalClassName = `shake-input ${className || ''} ${isError ? 'input-error shake-animation' : ''}`

  return (
    <Input
      {...restProps}
      className={finalClassName}
      // 这里的 onInput 直接透传
    />
  )
}