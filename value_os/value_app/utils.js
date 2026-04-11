/**
 * 日期工具函数
 * 统一处理时区问题，统一使用本地时区
 */

/**
 * 获取本地日期字符串 (YYYY-MM-DD)
 * 解决 new Date().toISOString() 返回 UTC 日期的问题
 */
function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * 解析日期字符串，返回本地日期比较用的字符串
 * 兼容 ISO 格式和普通日期格式
 * 始终返回本地日期，避免 UTC 偏移问题
 */
function parseLocalDate(dateInput) {
    if (!dateInput) return null;

    // 如果是 ISO 格式字符串 (包含 T 或 Z)，手动解析避免 UTC 偏移
    if (typeof dateInput === 'string' && (dateInput.includes('T') || dateInput.includes('Z'))) {
        // 提取 YYYY-MM-DD 部分
        const match = dateInput.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            const [, year, month, day] = match;
            // 使用本地日期创建 Date 对象
            const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
            return getLocalDateString(date);
        }
    }

    // 其他格式直接使用
    const date = new Date(dateInput);
    return getLocalDateString(date);
}

/**
 * 获取该月第一天的本地日期
 */
function getFirstDayOfMonth(year, month) {
    return new Date(year, month, 1);
}

/**
 * 获取该月最后一天的本地日期
 */
function getLastDayOfMonth(year, month) {
    return new Date(year, month + 1, 0);
}
