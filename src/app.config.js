

export default defineAppConfig({
  pages: [
    'pages/index/index',
    'pages/register-contact/index',
    'pages/contacts/index',
    'pages/itinerary/index',
    'pages/profile/index',
    'pages/agreement/index',
    'pages/login/index',
    'pages/queue/index',
    'pages/captcha/index'

  ],

  permission: {
    'scope.phoneNumber': {
      desc: '用于快速登录/注册' // 这句话会显示在授权弹窗上
    }
  },
 tabBar: {
    // 3. 关键：告诉 Taro 你要用“自定义”的 Tab Bar
    custom: true, 
    
    // (注意) 即使是 custom: true, 下面的 list 也必须保留
    // 它用于“占位”和告诉 Taro 哪些页面是 Tab 页面
    color: "#666666",
    selectedColor: "#007AFF",
    backgroundColor: "#FFFFFF",
    list: [
      {
        pagePath: 'pages/itinerary/index',
        text: '行程报备'
      },
      {
        pagePath: 'pages/profile/index',
        text: '我的'
      }
    ]
  }
})
