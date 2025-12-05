import React, { useState, useEffect, useMemo } from 'react';
import { View, Image, MovableArea, MovableView, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

// --- ⚙️ 配置区域 (UI设计稿尺寸，单位 rpx) ---
const CONF = {
  imgW: 600,      // 背景图宽度
  imgH: 350,      // 背景图高度
  blockS: 100,    // 拼图滑块的正方形边长
  padding: 40,    // 卡片内部的边距
};

// 🔧 工具：将 rpx 转换为 px (因为 MovableView 的 x/y 坐标需要用 px 计算)
const rpx2px = (rpx) => Taro.getSystemInfoSync().windowWidth / 750 * rpx;

// 预设几张加载速度快的图片作为验证码背景
const FAST_IMGS = [
  'https://img.yzcdn.cn/vant/cat.jpeg', 
  'https://img.yzcdn.cn/vant/apple-1.jpg',
  'https://img.yzcdn.cn/vant/leaf.jpg' 
];

// 模拟后端 API (实际项目中应替换为真实接口)
const mockApi = {
  getCaptcha: () => {
    return new Promise((resolve) => {
      // 计算随机坐标范围
      const widthPx = rpx2px(CONF.imgW);
      const heightPx = rpx2px(CONF.imgH);
      const blockPx = rpx2px(CONF.blockS);

      // 随机生成缺口位置 (X轴避开边缘，Y轴随意)
      const targetX = Math.floor(Math.random() * (widthPx - blockPx * 2)) + blockPx;
      const targetY = Math.floor(Math.random() * (heightPx - blockPx));
      const randomImg = FAST_IMGS[Math.floor(Math.random() * FAST_IMGS.length)];

      resolve({
        bgUrl: randomImg, 
        targetX, 
        targetY,
        token: 'mock_token_' + Date.now() // 模拟返回验证凭证
      });
    });
  }
};

const SliderCaptcha = ({ isVisible, onClose, onSuccess }) => {
  // --- 状态管理 ---
  const [captchaData, setCaptchaData] = useState(null); // 验证码数据(图片、坐标)
  const [currentX, setCurrentX] = useState(0);          // 当前滑块拖动的距离
  const [status, setStatus] = useState('loading');      // 状态: loading, ready, checking, success, error
  const [isImgLoaded, setIsImgLoaded] = useState(false);// 图片是否加载完毕

  // 缓存计算后的 px 尺寸，避免重复计算
  const DIMS = useMemo(() => ({
    width: rpx2px(CONF.imgW),
    height: rpx2px(CONF.imgH),
    block: rpx2px(CONF.blockS),
    padding: rpx2px(CONF.padding),
  }), []);

  // 初始化加载
  useEffect(() => {
    loadCaptcha(); 
  }, []); 

  // 当组件变为可见时，如果没有数据则加载
  useEffect(() => {
    if (isVisible && !captchaData) {
       loadCaptcha();
    }
  }, [isVisible]);

  // 加载验证码数据
  const loadCaptcha = async () => {
    setStatus('loading');
    setIsImgLoaded(false);
    setCurrentX(0);
    try {
      const data = await mockApi.getCaptcha();
      setCaptchaData(data);
    } catch (e) {
      Taro.showToast({ title: '加载失败', icon: 'none' });
    }
  };

  // 图片加载完成回调
  const onImageLoad = () => {
    setIsImgLoaded(true);
    setStatus('ready'); // 图片好了，用户可以开始拖动了
  };

  // 拖动过程中的回调
  const handleDragChange = (e) => {
    // 如果正在校验或已经成功，禁止更新位置
    if (status === 'checking' || status === 'success') return;
    setCurrentX(e.detail.x);
  };

  // 拖动结束（松手）的回调 -> 核心校验逻辑
  const handleDragEnd = () => {
    if (status !== 'ready' || !captchaData) return;
    setStatus('checking');

    // 计算误差：当前位置 vs 目标位置
    const diff = Math.abs(currentX - captchaData.targetX);
    
    if (diff < 5) { // ✅ 允许 5px 的误差范围
      setStatus('success');
      Taro.vibrateShort(); // 震动反馈
      setTimeout(() => {
        onSuccess && onSuccess(captchaData.token); // 回调父组件
        onClose(); // 关闭弹窗
      }, 1000);
    } else { // ❌ 失败
      setStatus('error');
      Taro.vibrateLong();
      setTimeout(() => {
        setStatus('ready'); // 重置状态
        setCurrentX(0);     // 滑块归位
      }, 500);
    }
  };

  // 刷新按钮
  const handleRefresh = () => {
    if(status === 'loading') return;
    loadCaptcha();
  };

  if (!isVisible) return null;

  return (
    <View className="slider-captcha-mask">
      <View 
        className="captcha-card" 
        style={{ padding: `${CONF.padding}rpx`, width: `${CONF.imgW + CONF.padding * 2}rpx` }}
      >
        {/* 1. 标题栏 */}
        <View className="card-header">
          <Text className="title">安全验证</Text>
          <View className="actions">
             <Text className="refresh-btn" onClick={handleRefresh}>↻</Text>
             <Text className="close-btn" onClick={onClose}>×</Text>
          </View>
        </View>
        <Text className="desc">拖动滑块完成拼图</Text>

        {/* 2. 图片区域 (核心) */}
        <View 
          className="img-wrapper" 
          style={{ width: `${CONF.imgW}rpx`, height: `${CONF.imgH}rpx` }}
        >
          {/* 背景大图 */}
          {captchaData && (
            <Image 
              src={captchaData.bgUrl} 
              className="bg-img"
              onLoad={onImageLoad}
            />
          )}

          {/* 缺口 (目标坑位) */}
          {isImgLoaded && captchaData && (
            <View 
              className="target-hole"
              style={{
                left: `${captchaData.targetX}px`,
                top: `${captchaData.targetY}px`,
                width: `${DIMS.block}px`,
                height: `${DIMS.block}px`
              }}
            />
          )}

          {/* 悬浮滑块 (拼图碎片) */}
          {isImgLoaded && captchaData && (
            <View 
              className={`puzzle-piece-wrap ${status === 'error' ? 'shake' : ''}`}
              style={{
                width: `${DIMS.block}px`,
                height: `${DIMS.block}px`,
                top: `${captchaData.targetY}px`, // Y轴固定对齐
                left: `${currentX}px`,           // X轴随拖动变化
              }}
            >
              {/* 内部容器：用于裁剪显示图片的特定部分 */}
              <View 
                className="puzzle-piece-inner"
                style={{
                  borderColor: status === 'success' ? '#52c41a' : (status === 'error' ? '#ff4d4f' : '#fff')
                }}
              >
                {/* 再次加载同一张图，通过负坐标定位，只显示缺口那一部分 */}
                <Image 
                  src={captchaData.bgUrl}
                  style={{
                    width: `${DIMS.width}px`,
                    height: `${DIMS.height}px`,
                    position: 'absolute',
                    left: `-${captchaData.targetX}px`, // 负坐标偏移
                    top: `-${captchaData.targetY}px`
                  }}
                />
              </View>
            </View>
          )}

          {/* 加载遮罩 */}
          {(!isImgLoaded || status === 'loading') && (
            <View className="loading-mask"><Text>加载中...</Text></View>
          )}
        </View>

        {/* 3. 底部滑轨区域 */}
        <View className="track-box" style={{ width: `${CONF.imgW}rpx` }}>
           <MovableArea className="track-area">
             <View className="track-text">
               {status === 'success' ? '验证通过' : '向右拖动滑块填充拼图'}
             </View>
             <MovableView
               className="track-slider"
               direction="horizontal"
               x={currentX}
               onChange={handleDragChange}
               onTouchEnd={handleDragEnd}
               disabled={!isImgLoaded}
             >
               <View className={`slider-icon ${status}`}>
                 {status === 'success' ? '✓' : '→'}
               </View>
             </MovableView>
           </MovableArea>
        </View>

      </View>
    </View>
  );
};

export default SliderCaptcha;