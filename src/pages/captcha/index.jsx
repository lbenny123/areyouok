import { View, WebView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss'

export default function AliyunCaptchaPage() {
  // ！！！【重要】替换成您在步骤一中部署的H5页面URL
  const webViewSrc = 'https://www.deepalgo.cn/pages/aliyun_captcha.html'

  // 关键：定义一个函数来接收来自H5页面的消息
  const handleWebViewMessage = (event) => {
    console.log('📱 WebView 收到原始消息：', event.detail);

    // 1. 获取数据 (兼容处理：有些环境可能是数组)
    const rawData = event.detail.data;
    const captchaVerifyParam = Array.isArray(rawData) ? rawData[0] : rawData;

    // 2. 健壮性检查
    if (captchaVerifyParam) {
      console.log('✅ 提取有效参数：', captchaVerifyParam)

      // 3. 【关键】通过事件通道，将参数"发射"回上一个页面（业务页）
      const pages = Taro.getCurrentPages();
      const current = pages[pages.length - 1];
      const eventChannel = current.getOpenerEventChannel();
      
      if (eventChannel) {
        eventChannel.emit('getCaptchaVerifyParam', captchaVerifyParam);
      }

      // 4. 【新增】验证成功后，必须自动返回上一页！
      Taro.navigateBack();
      
    } else {
      console.error('❌ 未收到有效参数')
    }
  }

  return (
    <View className="captcha-container">
      <WebView src={webViewSrc} onMessage={handleWebViewMessage} />
    </View>
  )
}