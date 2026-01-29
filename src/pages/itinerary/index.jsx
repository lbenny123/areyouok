import { useState, useEffect } from "react";
import { View, Text, Image } from "@tarojs/components";
import Taro, { useDidShow, usePullDownRefresh } from "@tarojs/taro";

import {
  getJourneys,
  createJourney,
  updateJourney,
  deleteJourney,
  completeJourney,
  getTodayCheckInStatus,
  getUserProfile,
  getContacts,
  getSmsBalance,
} from "../../services/api";

import ItineraryForm from "../../components/ItineraryForm/index";
import ItineraryCard from "../../components/ItineraryCard";
import CheckInOverlay from "../../components/CheckInOverlay";
import CustomTabBar from "../../customize-tab-bar";
import CustomModal from "../../components/CustomModal";
import {shouldShowEmailGuide} from "../../utils/adapter";
import "./index.scss";

const STORAGE_KEY_LAST_CHECKIN_TIME = "lastCheckInTime";

// 🛠️ 辅助函数：安全调用友盟埋点
// 防止本地开发或其他情况下 uma 不存在导致报错
const track = (eventId, params = {}) => {
  if (Taro.uma && typeof Taro.uma.trackEvent === "function") {
    Taro.uma.trackEvent(eventId, params);
  } else {
    console.log("recode failed: ", { eventId, params });
  }
};

/**
 * 行程列表页面
 * 展示用户的行程列表，提供新建、编辑、删除行程的功能
 * 同时处理每日平安打卡的逻辑
 */
export default function ItineraryListPage() {
  // --- 1. 页面状态 ---
  const [itineraryList, setItineraryList] = useState([]); // 行程列表数据
  const [isFormOpen, setIsFormOpen] = useState(false); // 是否打开行程表单浮层
  const [editingData, setEditingData] = useState(null); // 当前编辑的行程数据（null表示新建）
  const [showOverlay, setShowOverlay] = useState(false); // 是否显示平安打卡浮层
  const [showCheckedInBanner, setShowCheckedInBanner] = useState(false); // 是否显示已打卡横幅
  const [isFirstLoad, setIsFirstLoad] = useState(true); // 是否首次加载

  // 状态拆分：防止重复提交和加载状态
  const [isFormSubmitting, setIsFormSubmitting] = useState(false);
  const [loadingCardId, setLoadingCardId] = useState(null);
  //短信余额为0时提示用户添加邮箱
  const [smsBalance, setSmsBalance] = useState(null); // 短信余额
  const [contacts, setContacts] = useState([]); // 联系人列表
  // 🔴 【邮箱引导弹窗 - 已注释】可通过搜索此标记快速恢复
  // const [isEmailGuideOpen, setIsEmailGuideOpen] = useState(false); // 控制引导弹窗

  /**
   * 加载行程列表数据
   * @param {boolean} showLoadingToast 是否显示加载 Toast
   */
  const loadData = async (showLoadingToast = false) => {
    try {
      if (showLoadingToast) {
        Taro.showLoading({ title: "加载行程..." });
      } else {
        Taro.showNavigationBarLoading();
      }
      // 1. 并发请求所有必要数据
      const [journeyRes, profileRes, contactRes] = await Promise.all([
        getJourneys(),
        getUserProfile(),
        getContacts(),
      ]);

      //2. 处理行程列表 (保持你原有的逻辑)
      const list = journeyRes.data?.data || journeyRes.data || [];

      // 🟢 埋点优化: 行程列表加载 - 成功
      // 增加: 加载到的条目数量，判断是否为空列表
      track("trip_list_load", {
        status: "success",
        item_count: list.length,
        is_empty: list.length === 0,
      });

      // 格式化数据以适配 UI 组件
      const formattedList = list.map((item) => {
        const formatted = {
          id: String(item.id), // 🔧 强制转换为字符串，防止大数字精度丢失
          name: item.title,
          returnTime: item.expected_return_time
            ? item.expected_return_time.replace("T", " ").substring(0, 16)
            : "",
          hasCheckedIn: item.status === "ended",
          remarks: item.note,
        };
        console.log(
          `📊 [格式化] ID 类型: ${typeof item.id}, ID 值: ${
            item.id
          }, 格式化后: ${formatted.id}`
        );
        return formatted;
      });
      console.log("📊 [格式化完成] 最终列表:", formattedList);
      setItineraryList(formattedList);

      // 3. 存储额度和联系人，供后续复用 
      const balance = profileRes.data?.quotas?.sms_balance || 0;
      const contactData = contactRes.data?.data || contactRes.data || [];
      setSmsBalance(balance);
      setContacts(contactData);

      // 🔴 【邮箱引导弹窗 - 已注释】代码块开始
      // 4. 【核心功能】额度降为 0 后首次进入首页提醒 [cite: 50]
      // const hasGuided = Taro.getStorageSync("GUIDE_SHOWN_THIS_SESSION");
      // if (!hasGuided && shouldShowEmailGuide(balance, contactData)) {
      //   setIsEmailGuideOpen(true);
      //   Taro.setStorageSync("GUIDE_SHOWN_THIS_SESSION", true); // 记录已提示状态 [cite: 50]
      // }
      // 🔴 【邮箱引导弹窗 - 已注释】代码块结束
    } catch (e) {
      console.error("加载失败", e);

      // 🟢 埋点优化: 行程列表加载 - 失败
      track("trip_list_load", {
        status: "fail",
        error_msg: e.message || "network_error",
      });

      Taro.showToast({ title: "刷新失败", icon: "none" });
    } finally {
      setIsFirstLoad(false);
      Taro.hideLoading();
      Taro.hideNavigationBarLoading();
      Taro.stopPullDownRefresh();
    }
  };

  // --- 2. 生命周期与副作用 ---

  useEffect(() => {
    loadData(true);
    // 监听来自 TabBar 的新建行程事件
    Taro.eventCenter.on("showNewItineraryModal", handleOpenNewForm);
    return () =>
      Taro.eventCenter.off("showNewItineraryModal", handleOpenNewForm);
  }, []);

  // 下拉刷新
  usePullDownRefresh(() => {
    loadData(false);
  });

  // --- 3. 平安打卡逻辑 ---

  /**
   * 检查是否有打开新建行程表单的信号
   * (通常用于从其他页面跳转过来直接打开新建表单)
   */
  const checkOpenFormSignal = () => {
    const shouldOpenModal = Taro.getStorageSync("openItineraryModal");
    if (shouldOpenModal === true) {
      handleOpenNewForm();
      Taro.removeStorageSync("openItineraryModal");
    }
  };

  /**
   * 检查每日平安打卡状态
   * 决定是否显示打卡浮层或已打卡横幅
   */
  const checkPeaceStatus = async () => {
    try {
      // 1. 获取用户配置
      const profileRes = await getUserProfile();
      const settings =
        profileRes.data?.data?.settings || profileRes.data?.settings || {};

      // 2.【核心修改】总开关检查
      if (!settings.daily_check_in_enabled) {
        // 🟢 埋点优化: 检查平安打卡开关状态 (Disabled)
        // 增加: 检查发生的小时数 (0-23)，分析用户活跃时段
        track("safety_check_status_view", {
          status: "disabled",
          check_hour: new Date().getHours(),
        });

        setShowOverlay(false);
        setShowCheckedInBanner(false);
        checkOpenFormSignal();
        return;
      }

      // 🟢 埋点优化: 检查平安打卡开关状态 (Enabled)
      track("safety_check_status_view", {
        status: "enabled",
        check_hour: new Date().getHours(),
      });

      // 3. 只有开关为 true 时，才去请求今天的打卡状态
      const res = await getTodayCheckInStatus();
      const statusData = res.data?.data || res.data || {};
      console.log("今日平安打卡状态：", statusData);

      // 4. 根据状态分发显示逻辑
      if (statusData.status === "pending" || statusData.status === "timeout") {
        // 未打卡/超时 -> 显示打卡弹窗
        console.log("需要打卡");
        // 🟢 埋点优化: 自动触发打卡浮层
        // 增加: 触发的具体API状态
        track("safety_check_overlay_trigger", {
          reason: "auto_prompt",
          api_status: statusData.status,
        });

        setShowOverlay(true);
        setShowCheckedInBanner(false);
      } else if (statusData.status === "done") {
        // 已打卡
        setShowOverlay(false);
        setShowCheckedInBanner(true);
        console.log("今天已打卡");
        // 🟢 埋点优化: 展示已打卡横幅
        // 增加: 页面来源
        track("view_incentive_banner_show", { page: "itinerary_list" });

        checkOpenFormSignal();
      } else {
        setShowOverlay(false);
        checkOpenFormSignal();
        console.log("打卡状态不在预期范围内。。。");
      }
    } catch (e) {
      console.error("检查平安打卡状态失败", e);
      setShowOverlay(false);
      checkOpenFormSignal();
    }
  };
  useDidShow(() => {
    checkPeaceStatus();
  });

  /**
   * 处理平安打卡浮层关闭
   * 记录打卡时间并显示已打卡横幅
   */
  const handleOverlayClose = () => {
    // 🟢 埋点优化: 被动平安打卡成功
    // 增加: 打卡时间文本、来源页面
    track("safety_checkin_complete", {
      type: "auto_complete",
      page_source: "itinerary_list",
      complete_time: new Date().toLocaleString(),
    });

    setShowOverlay(false);
    setShowCheckedInBanner(true);
    Taro.setStorageSync(STORAGE_KEY_LAST_CHECKIN_TIME, Date.now());
    checkOpenFormSignal();
  };

  // --- 4. 行程操作逻辑 ---

  /**
   * 处理行程归来打卡
   * @param {string} id 行程ID
   */
  const handleCheckIn = async (id) => {
    // 🟢 埋点优化: 点击归来打卡按钮
    // 增加: 点击时间
    track("trip_checkin_click", {
      trip_id: id,
      click_time: new Date().toLocaleString(),
    });

    setLoadingCardId(id);
    // 乐观更新：先在 UI 上标记为已打卡
    setItineraryList((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, hasCheckedIn: true } : item
      )
    );

    try {
      await completeJourney(id);

      // 🟢 埋点优化: 归来打卡结果 - 成功
      track("trip_checkin_result", { status: "success", trip_id: id });

      loadData(false);
    } catch (e) {
      const errorMsg = e.message || "unknown error";

      // 🟢 埋点优化: 归来打卡结果 - 失败
      track("trip_checkin_result", {
        status: "fail",
        trip_id: id,
        error_msg: errorMsg,
      });

      // 失败回滚
      setItineraryList((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, hasCheckedIn: false } : item
        )
      );
      Taro.showToast({ title: "打卡失败，请重试", icon: "none" });
    } finally {
      setLoadingCardId(null);
    }
  };

  /**
   * 保存行程（新建或编辑）
   * @param {object} formData 表单数据
   */
  const handleSave = async (formData) => {
    if (isFormSubmitting) return;

    // 确定是新建还是编辑
    const actionType = editingData ? "edit" : "create";
    console.log(
      `📝 [handleSave] 开始保存，类型: ${actionType}，编辑数据:`,
      editingData
    );
    console.log(`📝 [handleSave] 表单数据:`, formData);

    // 🟢 埋点优化: 提交行程意图
    // 增加: 是否填写了备注、是否填写了返回时间
    track("trip_submit_attempt", {
      type: actionType,
      has_remark: !!formData.remarks,
      has_return_time: !!formData.returnTime,
    });

    setIsFormSubmitting(true);

    try {
      Taro.showLoading({ title: "保存中...", mask: true });

      // 格式化时间为 ISO 格式
      let isoTime = formData.returnTime || "";
      if (isoTime) {
        isoTime = isoTime.replace(/\//g, "-");
        if (isoTime.includes(" ") && !isoTime.includes("T")) {
          isoTime = isoTime.replace(" ", "T") + ":00+08:00";
        }
      }
      const payload = {
        title: formData.name,
        expected_return_time: isoTime,
        note: formData.remarks,
      };
      console.log(`📝 [handleSave] 发送到后端的 payload:`, payload);

      let newId = null; // 用于埋点记录新建时的ID

      if (editingData) {
        // --- 编辑逻辑 ---
        console.log(`📝 [编辑] 更新行程ID: ${editingData.id}`);
        const updateRes = await updateJourney(editingData.id, payload);
        console.log(`📝 [编辑] 后端返回:`, updateRes);

        // 🔧 修复：使用后端返回的数据进行更新，而不是本地乐观更新
        // 这样可以确保字段映射完全正确，避免字段名不一致问题
        if (updateRes?.data?.data) {
          // 后端返回了新数据，使用它来更新列表
          const updatedItem = updateRes.data.data;
          console.log(
            `📝 [编辑] 使用后端返回的数据更新，原始字段:`,
            updatedItem
          );
          setItineraryList((prevList) =>
            prevList.map((item) => {
              if (item.id === editingData.id) {
                const updated = {
                  id: updatedItem.id,
                  name: updatedItem.title,
                  returnTime: updatedItem.expected_return_time
                    ? updatedItem.expected_return_time
                        .replace("T", " ")
                        .substring(0, 16)
                    : "",
                  hasCheckedIn: updatedItem.status === "ended",
                  remarks: updatedItem.note,
                };
                console.log(`📝 [编辑] 映射后的数据:`, updated);
                return updated;
              }
              return item;
            })
          );
        } else {
          // 后端没有返回数据，使用乐观更新
          console.log(`📝 [编辑] 后端未返回数据，使用乐观更新`);
          setItineraryList((prevList) =>
            prevList.map((item) => {
              if (item.id === editingData.id) {
                return {
                  ...item,
                  name: formData.name,
                  returnTime: formData.returnTime || item.returnTime,
                  remarks: formData.remarks,
                };
              }
              return item;
            })
          );
        }
      } else {
        // --- 新建逻辑 ---
        const res = await createJourney(payload);
        newId = res.data?.data?.id || res.data?.id;
      }

      // 🟢 埋点优化: 提交行程结果 - 成功
      // 增加: 最终的ID、是否有备注
      track("trip_submit_result", {
        status: "success",
        type: actionType,
        trip_id: editingData ? editingData.id : newId || "unknown",
        has_remark: !!formData.remarks,
      });

      Taro.showToast({ title: "保存成功", icon: "success" });
      handleCloseForm();

      // 🔧 关键修复：先重置 editingData，再刷新列表，这样可以彻底清除缓存
      // 防止真机上出现打开表单时显示旧数据的问题
      console.log(`📝 [handleSave] 保存成功，准备刷新列表`);
      setEditingData(null);

      loadData(false);
    } catch (e) {
      Taro.hideLoading();
      const errorMsg = e.data?.error?.message || "保存失败";

      // 🟢 埋点优化: 提交行程结果 - 失败
      track("trip_submit_result", {
        status: "fail",
        type: actionType,
        error_msg: errorMsg,
      });

      console.log("保存失败详情:", errorMsg);
    } finally {
      setIsFormSubmitting(false);
    }
  };

  /**
   * 删除行程
   */
  const handleDelete = async () => {
    if (!editingData || isFormSubmitting) return;
    setIsFormSubmitting(true);

    const deletingId = editingData.id; // 暂存 ID 用于埋点

    try {
      Taro.showLoading({ title: "删除中...", mask: true });
      await deleteJourney(deletingId);

      // 🟢 埋点优化: 删除行程结果 - 成功
      // 增加: 时间戳
      track("trip_delete_result", {
        status: "success",
        trip_id: deletingId,
        timestamp: Date.now(),
      });

      // 乐观更新：从列表中移除
      setItineraryList((prev) => prev.filter((item) => item.id !== deletingId));

      Taro.showToast({ title: "已删除", icon: "success" });
      handleCloseForm();
      loadData(false);
    } catch (e) {
      const errorMsg = e.message || "delete failed";

      // 🟢 埋点优化: 删除行程结果 - 失败
      track("trip_delete_result", {
        status: "fail",
        trip_id: deletingId,
        error_msg: errorMsg,
      });

      Taro.hideLoading();
      Taro.showToast({ title: "删除失败", icon: "none" });
    } finally {
      setIsFormSubmitting(false);
    }
  };

  // --- 5. 弹窗控制逻辑 ---

  const handleOpenNewForm = () => {
    // 🔴 【邮箱引导弹窗 - 已注释】代码块开始
    //短信额度降为0且未填邮箱时拦截打开新建表单的操作
    // if (shouldShowEmailGuide(smsBalance, contacts)) {
    //   setIsEmailGuideOpen(true);
    // }
    // 🔴 【邮箱引导弹窗 - 已注释】代码块结束

    // 🟢 埋点优化: 打开新建浮层
    // 增加: 当前已有的行程数量 (判断是否在已有行程基础上继续添加)
    track("trip_create_float_open", {
      type: "create",
      current_list_size: itineraryList.length,
    });

    // 隐藏 TabBar 以便全屏显示浮层
    Taro.eventCenter.trigger("tabBarStatus", { hide: true });
    setEditingData(null);
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (itinerary) => {
    // 🟢 埋点优化: 打开编辑浮层
    track("trip_create_float_open", {
      type: "edit",
      trip_id: itinerary.id,
    });

    Taro.eventCenter.trigger("tabBarStatus", { hide: true });
    // 🔧 关键修复：确保每次打开编辑时，editingData 会被完全更新
    // 先设为 null，再设置新数据，触发浮层重新初始化
    console.log(
      "📝 [打开编辑] 行程ID:",
      itinerary.id,
      "备注:",
      itinerary.remarks
    );
    setEditingData(null);
    // 使用 setTimeout 确保状态更新完成后再设置新数据
    setTimeout(() => {
      console.log(
        "📝 [设置编辑数据] 行程ID:",
        itinerary.id,
        "备注:",
        itinerary.remarks
      );
      setEditingData(itinerary);
      setIsFormOpen(true);
    }, 0);
  };

  const handleCloseForm = () => {
    // 🟢 埋点优化: 关闭行程浮层
    // 仅在表单开启状态下记录
    if (isFormOpen) {
      track("trip_form_close", {
        action: "cancel",
        page_source: "itinerary_list",
      });
    }

    // 恢复 TabBar 显示
    Taro.eventCenter.trigger("tabBarStatus", { hide: false });
    setIsFormOpen(false);
    setEditingData(null);
  };

  const isEmpty = itineraryList.length === 0;

  if (isFirstLoad) {
    return <View className="page-container" />;
  }

  return (
    <View className={`page-container ${isEmpty ? "is-empty-page" : ""}`}>
      {/* 已打卡横幅 */}
      {showCheckedInBanner && (
        <View className="peace-checkin-banner">
          <Text className="iconfont icon-damuzhi" />
          <Text className="text">今天已经平安打卡</Text>
        </View>
      )}

      {/* 空状态展示 */}
      {isEmpty ? (
        <View className="empty-state-container">
          <View className="empty-icon-wrapper">
            <Image
              src={require("../../assets/images/map.png")}
              className="empty-logo"
              mode="aspectFit"
            />
          </View>
          <Text className="empty-title">开启您的第一次报备</Text>
          <Text className="empty-desc">
            还没有行程报备哦~ {"\n"} 点击下方{" "}
            <Text className="highlight">“+”号按钮</Text> 立即创建
          </Text>
          <View className="guide-arrow-wrapper">
            <Text>点这里</Text>
            <View className="iconfont icon-arrdown" />
          </View>
        </View>
      ) : (
        /* 行程列表 */
        <View className="card-list">
          {itineraryList.map((item) => (
            <ItineraryCard
              key={item.id}
              itinerary={item}
              onEdit={() => handleOpenEditForm(item)}
              onCheckIn={() => handleCheckIn(item.id)}
              isLoading={loadingCardId === item.id}
            />
          ))}
        </View>
      )}

      {/* 行程表单浮层（新建/编辑） */}
      <ItineraryForm
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        onSave={handleSave}
        onDelete={handleDelete}
        initialData={editingData}
        isLoading={isFormSubmitting}
      />

      {/* 平安打卡浮层 */}
      {showOverlay && <CheckInOverlay onClose={handleOverlayClose} />}
      
      {/* 🔴 【邮箱引导弹窗 - 已注释】代码块开始 */}
      {/* <CustomModal
        isOpen={isEmailGuideOpen}
        onClose={() => setIsEmailGuideOpen(false)}
        content="您的短信额度为 0，无法继续通过短信形式发送紧急联系信息，并且您尚未填写紧急联系人的邮箱信息；是否现在填写信息以保证紧急情况下的信息传达？"  
        confirmText="去填写" 
        cancelText="不需要" 
        confirmType="primary"
        onConfirm={() => {
          setIsEmailGuideOpen(false);
          Taro.navigateTo({ url: "/pages/contacts/index?mode=edit" }); // 跳转至紧急联系人页 
        }}
      /> */}
      {/* 🔴 【邮箱引导弹窗 - 已注释】代码块结束 */}

      <CustomTabBar />
    </View>
  );
}
