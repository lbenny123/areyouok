// src/utils/animCache.js
import Taro from '@tarojs/taro';

// 你的动画链接
const LOTTIE_URL = 'https://lottie.host/2b210db2-883b-43fe-a294-115ac7760b4e/slzUXWGmMh.json';

// 用一个变量在内存里存着数据
let cachedAnimData = null;
let downloadPromise = null;

/**
 * 获取动画数据
 * 逻辑：如果有缓存，直接返回；如果没有，去下载；如果正在下载，返回正在下载的 Promise
 */
export const loadSuccessAnim = () => {
  // 1. 如果内存里已经有了，直接返回 (秒开的核心)
  if (cachedAnimData) {
    return Promise.resolve(cachedAnimData);
  }

  // 2. 如果之前已经触发了下载，但还没下完，直接返回那个正在进行的任务
  if (downloadPromise) {
    return downloadPromise;
  }

  // 3. 既没缓存也没下载过，开始下载
  console.log('⬇️ [AnimCache] 开始下载 Lottie JSON...');
  downloadPromise = Taro.request({
    url: LOTTIE_URL,
    method: 'GET',
    dataType: 'json',
  }).then(res => {
    if (res.statusCode === 200 && res.data) {
      console.log('✅ [AnimCache] 下载成功，已缓存');
      cachedAnimData = res.data; // 存入内存
      return res.data;
    } else {
      throw new Error('下载失败');
    }
  }).catch(err => {
    console.error('❌ [AnimCache] 下载出错', err);
    downloadPromise = null; // 失败了允许重试
    return null; // 或者返回 undefined
  });

  return downloadPromise;
};