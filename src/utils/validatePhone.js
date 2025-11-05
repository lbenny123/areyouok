const PHONE_REGEX = /^1[3-9]\d{9}$/

/**
 * 验证一个字符串是否为合法的国内手机号
 * @param {string} phone - 需要被验证的手机号字符串
 * @returns {boolean} - true 为合法, false 为不合法
 */
export function validatePhone(phone) {
  // 2. 增加“健壮性”检查
  //    如果传进来的是 null 或者 undefined，.trim() 会报错
  if (!phone) {
    return false
  }
  
  // 3. 导出这个验证功能
  return PHONE_REGEX.test(phone.trim())
}



 
            {isEditMode ? (
              // 修改模式：显示删除图标
              <View className="delete-icon-wrapper" onClick={handleDeletePopup}>
                {/* 1. 使用 Iconfont 类名：iconfont + icon-shanchu */}
                <View className="iconfont icon-shanchu" />
              </View>
            ) : (
              // 新建模式：显示提示图标
              <View className="info-icon-wrapper" onClick={handleInfoPopup}>
                {/* 2. 使用 Iconfont 类名：iconfont + icon-info */}
                <View className="iconfont icon-wenhaotishi:" />
              </View>
            )}
