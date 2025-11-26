import { View, WebView } from '@tarojs/components';
import Taro from '@tarojs/taro';

export default function AliyunCaptcha() {
  // 1. 设置 H5 地址
  const webViewSrc = 'http://www.deepalgo.cn/pages/aliyun_captcha.html';

  const handleWebViewMessage = (event) => {
    console.log('📱 [WebView] 收到原始消息:', event.detail);

    const rawData = event.detail.data;
    // 兼容处理：支付宝有时候返回数组
    const message = Array.isArray(rawData) ? rawData[0] : rawData;
    
    if (message && typeof message === 'string' && message.length > 50) {
      
      console.log('📦 [WebView] 识别到有效 Token，准备返回:', message);

      // 使用 EventCenter 广播
      Taro.eventCenter.trigger('onCaptchaSuccess', message);

      // 只有拿到真正的 Token 才关闭页面
      Taro.navigateBack();
      
    } else {
      // 忽略无效消息，什么都不做，让用户继续滑
      console.log('⚠️ [WebView] 忽略非 Token 消息:', message);
    }
  };

  return (
    <View>
      {webViewSrc && <WebView src={webViewSrc} onMessage={handleWebViewMessage} />}
    </View>
  );
}