// 1. 必须最先导入 uma 模块！让它先执行初始化逻辑
import uma from './uma';

// 2. 引入 Taro 主对象 (为了挂载 uma)，引入 useLaunch 和 useDidShow 钩子
import Taro, { useLaunch, useDidShow } from '@tarojs/taro'

// 样式文件
import './assets/iconfont/iconfont.css'
import './app.scss'

// 3. 【关键步骤】将 uma 挂载到 Taro 全局对象上
Taro.uma = uma;

function App({ children }) {
  // 4. 监听小程序冷启动 (onLaunch) - 仅触发一次
  useLaunch((options) => {
    console.log('App launched.', options);

    // 【新增】埋点：应用启动（统计日活 DAU）
    if (Taro.uma) {
      Taro.uma.trackEvent('app_launch', {
        scene: options?.scene || 'unknown',
        source: options?.query?.source || 'organic', // 记录用户来源
        is_new: 'false' // 暂时无法判断是否新用户，可留空或配合本地缓存判断
      });
    }
  })

  // 5. 监听小程序显示 (onShow) - 每次切回前台都会触发
  useDidShow((options) => {
    console.log('App shown.', options);

    // 【新增】埋点：应用显示（统计访问频次）
    // 对应埋点列表里的 'app_show'
    if (Taro.uma) {
      Taro.uma.trackEvent('app_show', {
        scene: options?.scene || 'unknown',
        source: options?.query?.source || 'organic',
        path: options?.path || 'unknown' // 记录用户切回来时所在的页面路径
      });
    }
  })
  return children
}

export default App