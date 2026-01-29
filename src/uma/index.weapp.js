// 如果还没微信key，可以先空着或者简单导出一个空对象
import uma from 'umtrack-wx'; 

uma.init({
  appKey: '696e08b99a7f376488386d0c',
  useOpenid: false,
  autoGetOpenid: false,
  debug: true
});
export default uma;