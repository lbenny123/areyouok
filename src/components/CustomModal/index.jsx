// 架构层：【框架层 (Taro/React)】
import { useState, useCallback, useRef } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import "./index.scss";

/**
 * 可复用的自定义弹窗组件
 *
 * @param {boolean} isOpen - (必须) 控制此弹窗是否显示
 * @param {string} title - (可选) 弹窗标题
 * @param {string} content - (可选) 弹窗正文内容
 * @param {string} confirmText - (可选) 确认按钮文字 (默认 '确认')
 * @param {string} cancelText - (可选) 取消按钮文字 (传入 '' 或 null 则不显示)
 * @param {'primary' | 'danger'} confirmType - (可选) 确认按钮样式 (primary=蓝色, danger=红色)
 * @param {'click' | 'longpress'} confirmMode - (可选) 确认模式 (默认 'click')
 * @param {() => void} onConfirm - (必须) 点击/长按确认时回调
 * @param {() => void} onClose - (必须) 点击取消或遮罩时回调
 */
export default function CustomModal({
  isOpen,
  title,
  content,
  confirmText = "确认",
  cancelText,
  confirmType = "primary",
  confirmMode = "click",
  onConfirm,
  onClose,
  onConfirmClick,
}) {
  // 蓄力动画状态
  const [isLongPressing, setIsLongPressing] = useState(false);
  const longPressTimer = useRef(null);

  // 点击确认
  const handleClick = () => {
    if (confirmMode !== "click") {
      // 这就是我们要抓的“误操作”！
      if (onConfirmClick) {
        onConfirmClick();
      }

      Taro.showToast({ title: "请长按确认", icon: "none" });
      return;
    }
    onConfirm();
  };
  const handleTouchStart = () => {
    if (confirmMode !== "longpress") return;

    // A. 播放蓄力动画
    setIsLongPressing(true);

    // B. (关键) 清除上一个“幽灵”定时器 (安全操作)
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
    }

    // C. (关键) 启动一个新的 0.5 秒定时器
    // 【架构层：小程序 (API)】
    longPressTimer.current = setTimeout(() => {
      // 0.5 秒到了，手指还在按着！
      console.log("长按 1s 确认成功！");
      Taro.vibrateShort(); // 震动
      onConfirm(); // 触发删除
      setIsLongPressing(false); // 停止蓄力
      longPressTimer.current = null;
    }, 1000); // 500 毫秒
  };
  const handleTouchEnd = () => {
    if (confirmMode !== "longpress") return;

    // A. 停止蓄力动画
    setIsLongPressing(false);

    // B. (关键) 手指松开了，如果定时器还在（说明没到 0.5s）
    //    就必须立刻“清除”它，阻止 onConfirm 被触发！
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };
  // 架构层：【宿主层 (DOM/Event)】
  // 阻止事件冒泡
  const stopPropagation = (e) => e.stopPropagation();

  if (!isOpen) {
    return null; // 如果不显示，直接返回 null
  }

  return (
    // 1. 遮罩层 (宿主层 CSS)
    <View className="modal-overlay" onClick={onClose}>
      {/* 2. 内容框 (宿主层 CSS) */}
      <View className="modal-content" onClick={stopPropagation}>
        {/* 3. 标题 (可选) */}
        {title && <Text className="modal-title">{title}</Text>}

        {/* 4. 内容 */}
        <View className="modal-body">
          {/* 支持 \n 换行 */}
          {/* 升级：既支持纯文本 \n 换行，也支持直接传入 JSX (图片等) */}
          {content && typeof content === "string"
            ? content.split("\n").map((line) => (
                <Text key={line} className="modal-text-line">
                  {line}
                </Text>
              ))
            : content // 如果传入的是 JSX 对象，直接渲染
          }
        </View>

        {/* 5. 底部按钮区 */}
        <View className="modal-footer">
          {/* 确认按钮 */}
          <View
            className={`
                modal-button
                ${confirmType === "danger" ? "button-danger" : "button-primary"}
                ${isLongPressing ? "longpressing" : ""}
              `}
            // 架构层：【宿主层 (DOM/Event)】
            // 7. (修改) 移除 onLongPress，只使用 onTouch 系列
            onClick={handleClick}
            // (修改) 绑定新的事件
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd} // 意外取消也算“松手”
          >
            <Text>{confirmText}</Text>
          </View>
          {/* 取消按钮 (如果传入了 cancelText) */}
          {cancelText && (
            <View className="modal-button button-cancel" onClick={onClose}>
              <Text>{cancelText}</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
