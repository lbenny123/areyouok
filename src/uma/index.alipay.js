import uma from 'umtrack-alipay';

uma.init({
  appKey: '692a99479a7f376488eba1d1', // 替换为你申请到的 Key
  debug: true,// 上线时记得改为 false
  enableVerify: true
});

export default uma;