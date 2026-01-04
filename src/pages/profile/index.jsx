import { useState } from "react";
import { View, Text, Image } from "@tarojs/components";
import Taro, { useDidShow } from "@tarojs/taro";
import "./index.scss";

import CustomModal from "../../components/CustomModal";
import CustomTabBar from "../../customize-tab-bar";
import CheckInOverlay from "../../components/CheckInOverlay";

// 1. 引入 API 接口
import {
  getUserProfile,
  updateSettings,
  deleteUser,
  getTodayCheckInStatus,
  completeTodayCheckIn,
} from "../../services/api";

import logoHackathon from "../../assets/images/logo-hackathon.png";
import logoXiaoLab from "../../assets/images/logo-xiaolab.png";
import logoShensuan from "../../assets/images/logo-shensuan.png";

// 🛠️ 辅助函数：安全调用友盟埋点
const track = (eventId, params = {}) => {
  if (Taro.uma && typeof Taro.uma.trackEvent === 'function') {
    Taro.uma.trackEvent(eventId, params);
  } else {
    console.log('recode failed: ', { eventId, params });
  }
};

export default function ProfilePage() {
  // --- 1. 页面状态 ---

  const [userInfo, setUserInfo] = useState({
    nickname: "加载中...",
    phone: "",
  });

  const [remainingCalls, setRemainingCalls] = useState(0);
  const [peaceCheckIn, setPeaceCheckIn] = useState(false);
  const [checkInStatus, setCheckInStatus] = useState(null);

  const version = "V0.0.1";

  // --- 弹窗状态 ---
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  // const [isContactModalOpen, setIsContactModalOpen] = useState(false); // 似乎没用到，先注释
  const [isQuotaModalOpen, setIsQuotaModalOpen] = useState(false);
  const [isPeaceModalOpen, setIsPeaceModalOpen] = useState(false);
  const [isSafetyLayerOpen, setIsSafetyLayerOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);

  // --- 2. 数据加载逻辑 ---

  useDidShow(() => {
    loadProfileData();
  });

  const loadProfileData = async () => {
    try {
      const profileRes = await getUserProfile();

      const data = profileRes.data?.data || profileRes.data || {};
      console.log("🔍 用户配置加载完成:", data);

      setUserInfo({
        nickname: data.nickname || data.phone?.number_masked || "匿名用户",
        phone: data.phone?.number_masked,
        id: data.id,
      });

      let callsLeft = 0;
      if (data.quotas) {
        callsLeft = data.quotas.sms_balance / 5;
        setRemainingCalls(callsLeft);
      }

      const isEnabled = !!data.settings?.daily_check_in_enabled;
      setPeaceCheckIn(isEnabled);

      // 🟢 埋点优化: 查看个人中心 (view_profile_page)
      // 增加: 用户ID、当前开关状态、是否绑定手机
      track('view_profile_page', { 
        calls_left: callsLeft,
        is_safety_enabled: isEnabled,
        user_id: data.id,
        has_phone_bound: !!data.phone?.number_masked
      });

    } catch (error) {
      console.error("加载用户数据失败", error);
    }
  };

  // --- 3. 事件处理器 ---

  // A. 切换平安打卡开关
  const handleTogglePeace = async (e) => {
    const newValue = e.detail ? e.detail.value : e;

    // 🟢 埋点优化: 切换平安打卡 (safety_switch_toggle)
    // 增加: 操作时间、操作时的剩余额度
    track("safety_switch_toggle", {
      action: newValue ? "on" : "off",
      operate_time: new Date().toLocaleString(),
      balance_current: remainingCalls
    });

    // 乐观更新
    setPeaceCheckIn(newValue);

    try {
      if (newValue) {
        Taro.showLoading({ title: "处理中..." });
      }

      // 步骤 1：后端更新设置
      await updateSettings({ daily_check_in_enabled: newValue });

      // 步骤 2：只有“开启”成功后，才去查打卡状态
      if (newValue === true) {
        const res = await getTodayCheckInStatus();
        Taro.hideLoading(); 

        const statusData = res.data.data || res.data || {};
        const currentStatus = statusData.status;

        setCheckInStatus(currentStatus);

        // 步骤 3：根据确切状态决定行为
        if (currentStatus === "pending" || currentStatus === "timeout") {
          // 情况 A：没打卡 -> 弹出浮层
          
          // 🟢 埋点优化: 自动触发打卡浮层 (safety_check_overlay_trigger)
          // 增加: 触发的具体API状态 (pending还是timeout)
          track('safety_check_overlay_trigger', { 
            reason: 'switch_toggle', 
            page_source: 'profile_page',
            trigger_api_status: currentStatus
          });

          setIsSafetyLayerOpen(true);
        } else if (currentStatus === "done") {
          // 情况 B：已打卡 -> 仅提示
          Taro.showToast({ title: "守护已开启，今日已打卡", icon: "success" });
        }
      } else {
        Taro.hideLoading();
        Taro.showToast({ title: "守护已关闭", icon: "none" });
      }
    } catch (error) {
      Taro.hideLoading();
      console.error("❌ 流程中断：", error);
      setPeaceCheckIn(!newValue); // 回滚
      setIsSafetyLayerOpen(false); 
    }
  };

  // B. 确认删除账号
  const handleConfirmDelete = async () => {
    try {
      Taro.showLoading({ title: "正在注销..." });
      
      await deleteUser();

      // 🟢 埋点优化: 确认删除账号 (account_delete_confirm)
      // 增加: 操作时间
      track("account_delete_confirm", {
        confirm_time: new Date().getTime()
      });

      Taro.hideLoading();
      setIsDeleteModalOpen(false); 
      Taro.clearStorageSync();
      Taro.showToast({ title: "感谢您的使用", icon: "none", duration: 1500 });

      setTimeout(() => {
        Taro.reLaunch({ url: "/pages/login/index" });
      }, 1500);
    } catch (error) {
      Taro.hideLoading();
      console.error("注销失败", error);
      Taro.showToast({ title: "操作失败，请联系客服", icon: "none" });
    }
  };

  // --- 纯前端跳转/展示逻辑 ---

  const goToContacts = () => {
    // 🟢 埋点优化: 点击联系人设置
    // 增加: 当前是否有剩余次数
    track("profile_click_contacts", { has_quota: remainingCalls > 0 });
    Taro.navigateTo({ url: "/pages/contacts/index?mode=edit" });
  };

  const goToAgreement = () => {
    // 🟢 埋点
    track("profile_click_privacy");
    Taro.navigateTo({ url: "/pages/agreement/index" });
  };

  const showRemainingCallsInfo = () => {
    // 🟢 埋点
    track("quota_tip_click", { current_quota: remainingCalls });
    setIsQuotaModalOpen(true);
  };

  const showPeaceCheckInInfo = () => {
    // 🟢 埋点
    track("profile_click_safety_info");
    setIsPeaceModalOpen(true);
  };

  // 🟢 处理点击删除入口
  const handleDeleteEntryClick = () => {
    // 🟢 埋点
    track("account_delete_click"); 
    setIsDeleteModalOpen(true);
  }

  // 🟢 处理点击关于我们
  const handleAboutUsClick = () => {
    // 🟢 埋点
    track("contact_us_click");
    setIsAboutModalOpen(true);
  }

  return (
    <View className="profile-container">
      {/* 1. 用户信息卡片 */}
      <View className="user-card-island">
        <View className="user-card-bg" />
        <View className="user-content">
          <View className="avatar">
            <View className="iconfont icon-yonghu1" />
          </View>
          <View className="text-info">
            <Text className="username">{userInfo.nickname || "未登录"}</Text>
            <Text className="subtitle">开启您的平安守护</Text>
          </View>
        </View>
      </View>

      <View className="options-card">
        {/* --- 平安打卡 --- */}
        <View className="option-item">
          <View className="option-left">
            <Text className="option-label">平安打卡</Text>
            <View className="icon-wrapper">
              <View
                className="iconfont icon-info"
                onClick={showPeaceCheckInInfo}
              />
            </View>
          </View>
          <View
            className={`custom-switch ${peaceCheckIn ? "active" : ""}`}
            onClick={(e) => {
              handleTogglePeace({ detail: { value: !peaceCheckIn } });
            }}
          >
            <View className="switch-knob" />
          </View>
        </View>

        {/* --- 联系人设置 --- */}
        <View className="option-item" onClick={goToContacts}>
          <View className="option-left">
            <Text className="option-label">紧急联系人设置</Text>
          </View>
        </View>

        {/* --- 剩余次数 --- */}
        <View className="option-item">
          <View className="option-left">
            <Text className="option-label">剩余紧急联系次数</Text>
            <View
              className="iconfont icon-info"
              onClick={showRemainingCallsInfo}
            />
          </View>
          <View className="option-right-content">
            <Text className="info-text">{remainingCalls}</Text>
          </View>
        </View>

        {/* --- 协议 --- */}
        <View className="option-item" onClick={goToAgreement}>
          <Text className="option-label">隐私和用户服务协议</Text>
        </View>

        {/* --- 删除账号 --- */}
        <View
          className="option-item delete-item"
          onClick={handleDeleteEntryClick}
        >
          <Text className="option-label delete-text">删除账号并清空数据</Text>
        </View>

        {/* --- 关于我们 --- */}
        <View className="option-item" onClick={handleAboutUsClick}>
          <Text className="option-label">关于我们</Text>
          <View className="iconfont icon-arrow-right" />
        </View>

        <View className="option-item">
          <Text className="option-label">当前版本</Text>
          <Text className="info-text">{version}</Text>
        </View>
      </View>

      {/* 删除确认弹窗 */}
      <CustomModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          // 🟢 埋点
          track("account_delete_cancel");
          setIsDeleteModalOpen(false);
        }}
        title=""
        content={
          "这个操作将清除您的所有\n用户数据、退出登陆并且无法恢复，\n您确认要删除您的账号吗？"
        }
        confirmText="确认"
        cancelText="取消"
        confirmType="danger"
        confirmMode="longpress"
        onConfirm={handleConfirmDelete} 
        onConfirmClick={() => {
          // 🟢 埋点
          track("account_delete_click_short");
        }}
      />

      {/* 次数消耗说明弹窗 */}
      <CustomModal
        isOpen={isQuotaModalOpen}
        onClose={() => setIsQuotaModalOpen(false)}
        title="次数消耗说明"
        content={
          "每次通知短信消耗1次紧急联系次数\n请仅在必要时使用本产品功能\n避免额外的次数浪费"
        }
        confirmText="知道了"
        confirmType="primary"
        confirmMode="click"
        onConfirm={() => setIsQuotaModalOpen(false)}
      />

      {/* 平安打卡说明弹窗 */}
      <CustomModal
        isOpen={isPeaceModalOpen}
        onClose={() => setIsPeaceModalOpen(false)}
        title="平安打卡"
        content="开启平安打卡后，若您在当天 20:00 前未打卡，系统会先给您发送提醒短信。若 21:00 仍未收到您的打卡，我们将自动向您的紧急联系人发送短信告知。" 
        confirmText="知道了"
        confirmType="primary"
        confirmMode="click"
        onConfirm={() => setIsPeaceModalOpen(false)}
      />

      {/* 关于我们弹窗 */}
      <CustomModal
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
        title="关于我们"
        confirmText="确认"
        confirmType="primary"
        onConfirm={() => setIsAboutModalOpen(false)}
        content={
          <View className="about-content">
            <View className="align-container">
              {/* ... (关于我们内容保持不变) ... */}
              <View className="org-section">
                <View className="org-item">
                  <View className="hack-content">
                  <Image className="org-logo hack" src={logoHackathon} mode="aspectFill" />
                  </View>
                  <View className="text-column">
                    <Text className="org-text-title">潇湘黑客松</Text>
                    <Text className="org-text-desc">最佳创意奖作品</Text>
                  </View>
                </View>
                <View className="org-item">
                  <Image className="org-logo xiaolab" src={logoXiaoLab} mode="aspectFill" />
                  <Text className="org-text ">XiaoLab 赞助</Text>
                </View>
                <View className="org-item">
                  <Image className="org-logo shensuan" src={logoShensuan} mode="aspectFill" />
                  <Text className="org-text">长沙深算科技 发行</Text>
                </View>
              </View>

              <View className="divider" />

              <View className="team-section">
                <View className="team-row">
                  <Text className="role-label">产品设计</Text>
                  <Text className="member-name">惊天动地大丸子</Text>
                </View>
                <View className="team-row">
                  <Text className="role-label">前端开发</Text>
                  <Text className="member-name">Benny</Text>
                </View>
                <View className="team-row">
                  <Text className="role-label">后端开发</Text>
                  <Text className="member-name">Cry</Text>
                </View>
                <View className="team-row">
                  <Text className="role-label">联系邮箱</Text>
                  <Text className="member-name" onClick={() => {
                      Taro.setClipboardData({ data: "info@deepalgo.cn" });
                    }}>
                    info@deepalgo.cn
                  </Text>
                </View>
              </View>

              <View className="icp-info" onClick={() => {
                  Taro.setClipboardData({ data: "湘ICP备2025134992号-2X" });
                }}>
                <Text>湘ICP备2025134992号-2X</Text>
              </View>
            </View>
          </View>
        }
      />
       
      {/* 🟢 埋点优化: 打卡浮层及埋点 */}
      {isSafetyLayerOpen && (
        <CheckInOverlay
          onClose={() => {
            // 🟢 埋点: 被动平安打卡成功
            // 增加: 打卡时间（文本格式 + 时间戳），便于分析打卡高峰期
            const now = new Date();
            track('safety_checkin_complete', { 
                type: 'auto_complete', 
                page_source: 'profile_page',
                checkin_time_local: now.toLocaleString(),
              
            });

            setIsSafetyLayerOpen(false);
            setCheckInStatus("done");
          }}
        />
      )}
      <CustomTabBar />
    </View>
  );
}