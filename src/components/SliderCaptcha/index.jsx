import React, { useState, useEffect, useMemo } from 'react';
import { View, Image, MovableArea, MovableView, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

// --- 配置区域 (UI的标准尺寸，单位 rpx) ---
const CONF = {
  imgW: 600,      // 图片宽度
  imgH: 350,      // 图片高度
  blockS: 100,    // 拼图块大小
  padding: 40,    // 卡片内边距
};

// 工具：rpx 转 px
const rpx2px = (rpx) => Taro.getSystemInfoSync().windowWidth / 750 * rpx;

const mockApi = {
  getCaptcha: () => {
    return new Promise((resolve) => {
      // 1. 去掉了 setTimeout，立即返回
      // 2. 这里的宽高计算用于生成随机坐标
      const widthPx = rpx2px(CONF.imgW);
      const heightPx = rpx2px(CONF.imgH);
      const blockPx = rpx2px(CONF.blockS);

      const targetX = Math.floor(Math.random() * (widthPx - blockPx * 2)) + blockPx;
      const targetY = Math.floor(Math.random() * (heightPx - blockPx));

      resolve({
        // 使用随机种子图片
        bgUrl: `https://picsum.photos/seed/${Date.now()}/600/320`, 
        targetX, 
        targetY,
        token: 'mock_token_' + Date.now()
      });
    });
  }
};

const SliderCaptcha = ({ isVisible, onClose, onSuccess }) => {
  const [captchaData, setCaptchaData] = useState(null);
  const [currentX, setCurrentX] = useState(0);
  const [status, setStatus] = useState('loading'); 
  const [isImgLoaded, setIsImgLoaded] = useState(false);

  // 计算逻辑常量 (px)
  const DIMS = useMemo(() => ({
    width: rpx2px(CONF.imgW),
    height: rpx2px(CONF.imgH),
    block: rpx2px(CONF.blockS),
    padding: rpx2px(CONF.padding),
  }), []);

  useEffect(() => {
    if (isVisible) loadCaptcha();
  }, [isVisible]);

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

  const onImageLoad = () => {
    setIsImgLoaded(true);
    setStatus('ready');
  };

  const handleDragChange = (e) => {
    if (status === 'checking' || status === 'success') return;
    setCurrentX(e.detail.x);
  };

  const handleDragEnd = () => {
    if (status !== 'ready' || !captchaData) return;
    setStatus('checking');

    const diff = Math.abs(currentX - captchaData.targetX);
    if (diff < 5) { // 允许 5px 误差
      setStatus('success');
      Taro.vibrateShort();
      setTimeout(() => {
        onSuccess && onSuccess(captchaData.token);
        onClose();
      }, 1000);
    } else {
      setStatus('error');
      Taro.vibrateLong();
      setTimeout(() => {
        setStatus('ready');
        setCurrentX(0);
      }, 500);
    }
  };

  const handleRefresh = () => {
    if(status === 'loading') return;
    loadCaptcha();
  };

  if (!isVisible && !captchaData) return null;

  return (
    <View className="slider-captcha-mask">
      <View 
        className="captcha-card" 
        style={{ padding: `${CONF.padding}rpx`, width: `${CONF.imgW + CONF.padding * 2}rpx` }}
      >
        <View className="card-header">
          <Text className="title">安全验证</Text>
          <View className="actions">
             <Text className="refresh-btn" onClick={handleRefresh}>↻</Text>
             <Text className="close-btn" onClick={onClose}>×</Text>
          </View>
        </View>
        <Text className="desc">拖动滑块完成拼图</Text>

        {/* --- 2. 图片容器 (核心修改区域) --- */}
        <View 
          className="img-wrapper" 
          style={{ width: `${CONF.imgW}rpx`, height: `${CONF.imgH}rpx` }}
        >
          {captchaData && (
            <Image 
              src={captchaData.bgUrl} 
              className="bg-img"
              onLoad={onImageLoad}
            />
          )}

          {/* 缺口 (目标位置) */}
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

          {/* 关键修改：滑块拼图现在在 img-wrapper 内部！
             top 直接等于 captchaData.targetY，物理上绝对对齐。
          */}
          {isImgLoaded && captchaData && (
            <View 
              className={`puzzle-piece-wrap ${status === 'error' ? 'shake' : ''}`}
              style={{
                width: `${DIMS.block}px`,
                height: `${DIMS.block}px`,
                // Y轴绝对对齐
                top: `${captchaData.targetY}px`, 
                // X轴随拖动变化
                left: `${currentX}px`, 
              }}
            >
              <View 
                className="puzzle-piece-inner"
                style={{
                  borderColor: status === 'success' ? '#52c41a' : (status === 'error' ? '#ff4d4f' : '#fff')
                }}
              >
                <Image 
                  src={captchaData.bgUrl}
                  style={{
                    width: `${DIMS.width}px`,
                    height: `${DIMS.height}px`,
                    position: 'absolute',
                    left: `-${captchaData.targetX}px`,
                    top: `-${captchaData.targetY}px`
                  }}
                />
              </View>
            </View>
          )}

          {(!isImgLoaded || status === 'loading') && (
            <View className="loading-mask"><Text>加载中...</Text></View>
          )}
        </View>

        {/* 3. 滑动条 */}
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