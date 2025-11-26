import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss' // 引入对应的样式文件

export default function QueuePage() {
  
  // 事件：点击“关闭小程序”
  const handleExit = () => {
    // 【架构层：小程序 (API)】
    // 调用 API 退出小程序
    // 注意：此 API 仅在真机或开发工具的“真机调试”中生效
    Taro.exitMiniProgram({
      success: () => {
        console.log('成功退出')
      },
      fail: (err) => {
        console.error('退出失败', err)
        // 在模拟器中会失败，可以给个提示
        Taro.showToast({
          title: '请在真机上操作',
          icon: 'none'
        })
      }
    })
  }

  return (
    <View className='queue-container'>
      
      {/* 顶部 Logo 和 Slogan */}
      <View className='content-wrapper'>
        <Text className='logo-text'>安否</Text>
        <Text className='slogan-text'>—让每一天都有交代—</Text>
      </View>

      {/* 中间的内容块 (来自您的图片) */}
      <View className='content-section'>
        <Text className='main-text '>
            感谢您的使用，您是我们的第114514名用户。
        </Text>
        <Text className='main-text'>
           「安否」正处于内测阶段，在这个阶段我们仅接受前1000名用户的自动注册。
        </Text>
        <Text className='main-text'>
          如果我们开放了新的名额，您将会被优先通知。这个信息可以在我们的官网 www.deepalgo.cn/areyouok 查看。
        </Text>
        <Text className='main-text'>
          如果您有特别的需求，急需这款软件；请将您的情况发我们的邮箱说明: areyouok@deepalgo.cn，我们会定期查看邮件，考虑特殊用户的需求。
        </Text>
      </View>

      {/* 底部的按钮 */}
      <View className='footer-section'>
        <Button 
          className='exit-button' 
          type='primary'
          onClick={handleExit}
        >
          关闭小程序
        </Button>
      </View>

    </View>
  )
}