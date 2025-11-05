

export default defineAppConfig({
  pages: [
    'pages/index/index',
    'pages/register-contact/index',
    'pages/contacts/index',
    'pages/itinerary/index',
    'pages/profile/index'
  ],
  permission: {
    'scope.phoneNumber': {
      desc: '用于快速登录/注册' // 这句话会显示在授权弹窗上
    }
  },
  // tabBar: {
  //   color: "#666666",        // 未选中文字颜色
  //   selectedColor: "#007AFF",  // 选中文字颜色
  //   backgroundColor: "#FFFFFF",  // 背景色
  //   borderStyle: 'black',     // 顶部边框线
  //   list: [
  //     {
  //       pagePath: 'pages/itinerary/index', // 对应 pages 数组里的路径
  //       text: '行程报备'
  //       // iconPath: '...' (图标路径)
  //       // selectedIconPath: '...'
  //     },
  //     {
  //       pagePath: 'pages/profile/index',
  //       text: '我的'
  //       // iconPath: '...'
  //       // selectedIconPath: '...'
  //     }
  //   ]
  // }
  
})
