import React, { useCallback } from 'react'
import PropTypes from 'prop-types'
import { View, Text, Input } from '@tarojs/components'
import './index.scss'

export default function ValidatedInput(props) {
  // 明确解构并设置可读的默认值
  const {
    isError = false,
    title = '',
    onInput,
    children,
    className = '',
    ...restProps
  } = props

  // 简单的 className 构造器，避免长字符串拼接
  const buildClass = (...parts) => parts.filter(Boolean).join(' ')

  // 清晰地构建输入与容器的 className
  const inputClassName = buildClass('form-input', isError && 'input-error', isError && 'shake-animation')
  const containerClassName = buildClass('validated-form-item', children && 'with-children', className)

  // 使用 useCallback 包装事件处理，保持引用稳定
  const handleInput = useCallback(
    (e) => {
      if (typeof onInput === 'function') onInput(e)
    },
    [onInput]
  )

  return (
    <View className={containerClassName}>
      {title ? <Text className="form-title">{title}</Text> : null}

      <Input
        {...restProps}
        className={inputClassName}
        onInput={handleInput}
      />

      {children}
    </View>
  )
}

// PropTypes 与默认值，提升组件可维护性与可读性
ValidatedInput.propTypes = {
  isError: PropTypes.bool,
  title: PropTypes.oneOfType([PropTypes.string, PropTypes.node]),
  onInput: PropTypes.func,
  children: PropTypes.node,
  className: PropTypes.string
}

ValidatedInput.defaultProps = {
  isError: false,
  title: '',
  onInput: undefined,
  children: null,
  className: ''
}