import { useState, useEffect } from "react";
import {
  View,
  Input,
  Textarea,
  Button,
  Text,
  Picker,
} from "@tarojs/components";
import Taro from "@tarojs/taro";
import CustomModal from "../CustomModal";
import "./index.scss";

// 🛠️ 修复后的辅助函数：直接使用 Taro.uma
const track = (eventId, params = {}) => {
  if (Taro.uma && typeof Taro.uma.trackEvent === "function") {
    Taro.uma.trackEvent(eventId, params);
  } else {
    console.log("recode failed: ", { eventId, params });
  }
};

export default function ItineraryForm({
  isOpen,
  onClose,
  onSave,
  onDelete,
  initialData,
  isLoading,
}) {
  const [name, setName] = useState("");
  const [returnTime, setReturnTime] = useState("");
  const [remarks, setRemarks] = useState("");

  const [nameError, setNameError] = useState(false);
  const [timeError, setTimeError] = useState(false);
  const [remarksError, setRemarksError] = useState(false);
  const [activeField, setActiveField] = useState(null);

  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const isEditMode = initialData != null;

  // 🔧 关键修复：确保每次 initialData 变化或浮层打开时都正确初始化表单
  useEffect(() => {
    if (isOpen) {
      if (isEditMode && initialData) {
        // 编辑模式：从 initialData 重新读取所有字段
        console.log("📝 [Form] 编辑模式初始化:", initialData);
        setName(initialData.name || "");
        setReturnTime(initialData.returnTime || "");
        setRemarks(initialData.remarks || "");
      } else {
        // 新建模式：清空所有字段
        console.log("📝 [Form] 新建模式初始化");
        setName("");
        setReturnTime("");
        setRemarks("");
      }
      // 重置错误状态
      setNameError(false);
      setTimeError(false);
      setRemarksError(false);
    }
  }, [
    isOpen,
    initialData?.id,
    initialData?.name,
    initialData?.returnTime,
    initialData?.remarks,
    isEditMode,
  ]);
  // 🔧 重点：将 initialData 拆解为具体的字段作为依赖项
  // 这样可以避免对象引用变化导致的重新初始化问题

  // 🟢 优化: 监控“放弃/关闭”行为
  const handleOverlayClick = () => {
    track("trip_form_close", {
      action: "cancel",
      mode: isEditMode ? "edit" : "create",
      has_input: name.length > 0,
    });
    onClose();
  };

  const handleSave = () => {
    if (isLoading) return;

    // 🟢 优化: 保存点击时，增加更多上下文
    track("trip_save_click", {
      mode: isEditMode ? "edit" : "create",
      has_remarks: remarks.trim().length > 0,
      has_return_time: !!returnTime,
    });

    // 重置错误
    setNameError(false);
    setTimeError(false);
    setRemarksError(false);
    let isValid = true;
    let errorField = "";

    if (name.trim() === "" || name.length > 20) {
      errorField = "name";
      setNameError(true);
      isValid = false;
    }
    if (returnTime === "") {
      if (!errorField) errorField = "return_time";
      setTimeError(true);
      isValid = false;
    }
    if (remarks.length > 100) {
      if (!errorField) errorField = "remarks";
      setRemarksError(true);
      isValid = false;
    }

    if (!isValid) {
      // 🟢 埋点: 校验失败
      track("trip_input_validate_fail", { field: errorField });
      Taro.showToast({ title: "请检查输入内容", icon: "none" });
      return;
    }

    const formData = {
      name: name.trim(),
      returnTime: returnTime,
      remarks: remarks.trim(),
    };
    onSave(formData);
  };

  // 在 ItineraryForm 组件内部增加以下处理逻辑

  // 辅助函数：拆分当前的 returnTime
  const getSplitTime = () => {
    if (!returnTime) return { date: "", time: "" };
    const [d, t] = returnTime.split(" ");
    return {
      date: d ? d.replace(/\//g, "-") : "", // 微信 Picker 需要 YYYY-MM-DD 格式
      time: t || "",
    };
  };

  const { date: wechatDate, time: wechatTime } = getSplitTime();

  // 1. 增强版的获取当前时间函数
const getNow = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return {
    date: dateStr, // 用于 Picker 的 start 和 value (YYYY-MM-DD)
    time: timeStr, // 用于 Picker 的 start (HH:mm)
    displayDate: dateStr.replace(/-/g, "/") // 用于 UI 显示
  };
};

const now = getNow();

// 2. 修正后的日期改变逻辑
const onDateChange = (e) => {
  const selectedDate = e.detail.value; // YYYY-MM-DD
  const formattedDate = selectedDate.replace(/-/g, "/");

  let finalTimeStr = wechatTime || now.time;
  
  // 如果选的是今天，确保时间不早于当前
  if (selectedDate === now.date && finalTimeStr < now.time) {
    finalTimeStr = now.time;
  }

  setReturnTime(`${formattedDate} ${finalTimeStr}`);
  setTimeError(false);
  track("trip_date_selected", { value: formattedDate });
};

// 3. 修正后的时间改变逻辑
const onTimeChange = (e) => {
  const newTime = e.detail.value; // HH:mm
  // 移除硬编码的 2025/11/20，改用当前日期或已选日期
  const currentSelectedDate = wechatDate ? wechatDate.replace(/-/g, "/") : now.displayDate;
  
  setReturnTime(`${currentSelectedDate} ${newTime}`);
  setTimeError(false);
  track("trip_time_selected", { value: newTime });
};

  // 🟢 优化: 记录“说明”图标点击
  const handleInfoClick = () => {
    track("trip_info_icon_click");
    setIsInfoModalOpen(true);
  };

  // 支付宝端时间选择处理
  const handleTimeSelect = async () => {
    // 仅在支付宝端生效
    if (process.env.TARO_ENV !== "alipay") return;
    try {
      const res = await Taro.datePicker({
        format: "yyyy/MM/dd HH:mm",
        currentDate: returnTime || "",
      });
      if (res && res.date) {
        setReturnTime(res.date);
        setTimeError(false);
        track("trip_time_selected", { value: res.date });
      }
    } catch (err) {
      // 用户取消选择
    }
  };

  // 🟢 优化: 记录“删除”意图
  const handleDeletePopup = () => {
    if (isLoading) return;
    track("trip_delete_click_icon", { trip_id: initialData?.id || "unknown" });
    setIsDeleteModalOpen(true);
  };

  // 🟢 优化: 记录“确认删除”行为
  const handleConfirmDelete = () => {
    if (isLoading) return;

    track("trip_delete_confirm", { trip_id: initialData?.id || "unknown" });

    setIsDeleteModalOpen(false);
    onDelete();
  };

  return (
    <View
      className={`form-overlay ${isOpen ? "open" : ""}`}
      onClick={handleOverlayClick}
    >
      <View className="form-content" onClick={(e) => e.stopPropagation()}>
        <View className="form-label-header">
          <Text className="form-label">行程名称</Text>
          {isEditMode ? (
            <View className="delete-icon-wrapper" onClick={handleDeletePopup}>
              <View className="iconfont icon-delete" />
            </View>
          ) : (
            <View className="info-icon-wrapper" onClick={handleInfoClick}>
              <View className="iconfont icon-info" />
            </View>
          )}
        </View>

        <View className={`form-group ${nameError ? "error" : ""}`}>
          <Input
            className={`form-input ${activeField === "name" ? "focused" : ""}`}
            placeholder="珠穆朗玛峰登顶"
            placeholderClass="input-placeholder"
            value={name}
            onInput={(e) => setName(e.detail.value)}
            maxlength={20}
            onFocus={() => setActiveField("name")}
            onBlur={() => setActiveField(null)}
            enableNative={false}
          />
          {nameError && <Text className="error-text">请输入1-20个字符</Text>}
        </View>

        <View className={`form-group ${timeError ? "error" : ""}`}>
          <Text className="form-label">归来时间</Text>
  <View className="picker-container">
    {process.env.TARO_ENV === "weapp" ? (
      <View style={{ display: "flex", gap: "10px", width: "100%" }}>
        {/* 日期选择 */}
        <Picker
          mode="date"
          // 💡 关键：如果还没选过日期，让 picker 默认停留在今天而不是 2020年
          value={wechatDate || now.date} 
          start={now.date} 
          onChange={onDateChange}
          style={{ flex: 1 }}
        >
          <View className={`picker-item-single ${wechatDate ? "" : "placeholder"}`}>
            {wechatDate ? wechatDate.replace(/-/g, "/") : "选择日期"}
          </View>
        </Picker>

        {/* 时间选择 */}
        <Picker
          mode="time"
          value={wechatTime || now.time}
          // 如果日期是今天，限制只能选现在之后的时刻
          start={wechatDate === now.date ? now.time : "00:00"}
          onChange={onTimeChange}
          style={{ flex: 1 }}
        >
          <View className={`picker-item-single ${wechatTime ? "" : "placeholder"}`}>
            {wechatTime || "选择时间"}
          </View>
        </Picker>
      </View>
    ) : (
      /* 支付宝端代码保持不变 */
      <View
        className={`picker-item-single ${returnTime ? "" : "placeholder"} ${activeField === "time" ? "focused" : ""}`}
        onClick={handleTimeSelect}
      >
        {returnTime || "2026/01/15 17:00"}
      </View>
    )}
  </View>
          {timeError && (
            <Text className="error-text">请选择完整的归来时间</Text>
          )}
        </View>

        <View className={`form-group ${remarksError ? "error" : ""}`}>
          <Text className="form-label">其他备注 (可选)</Text>
          <Textarea
            className={`form-textarea ${
              activeField === "remarks" ? "focused" : ""
            }`}
            placeholder={`地点：珠穆朗玛峰      
              社会救援力量：珠峰急救电话
              1145141919810`}
            placeholderClass="input-placeholder"
            value={remarks}
            onInput={(e) => setRemarks(e.detail.value)}
            maxlength={100}
            autoHeight
            onFocus={() => setActiveField("remarks")}
            onBlur={() => setActiveField(null)}
            enableNative={false}
            adjustPosition
          />
          {remarksError && (
            <Text className="error-text">备注请勿超过100个字符</Text>
          )}
        </View>

        <Button
          className="save-button"
          type="primary"
          onClick={handleSave}
          loading={isLoading}
        >
          {isEditMode ? "修改出行报备" : "创建新的出行报备"}
        </Button>
      </View>

      <CustomModal
        isOpen={isInfoModalOpen}
        onClose={() => setIsInfoModalOpen(false)}
        title="提示"
        content="当您的行程结束时，系统会发送短信提醒您打卡。如果您在行程结束时间后10分钟内未完成打卡，系统将自动启动紧急联系机制，按照您设置的紧急联系人短信通知您的行程信息，除非联系次数用尽。每次联系将扣除1次紧急联系次数，请记得及时打卡以避免不必要的紧急联系。行程备注请勿过长，以免消耗过多短信字符数。"
        confirmText="知道了"
        confirmType="primary"
        confirmMode="click"
        onConfirm={() => setIsInfoModalOpen(false)}
      />

      <CustomModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          // 🟢 优化: 记录取消删除
          track("trip_delete_cancel");
          setIsDeleteModalOpen(false);
        }}
        title="确认删除"
        content={`是否删除行程\n【${initialData?.name || "此行程"}】`}
        confirmText="删除"
        cancelText="取消"
        confirmType="danger"
        confirmMode="click"
        onConfirm={handleConfirmDelete}
      />
    </View>
  );
}
