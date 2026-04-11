/**
 * Main Script - 首页脚本
 * 负责快捷菜单、热力图交互和快速导航
 * 数据从后端 API 动态获取
 */

// Chinese weekday names
const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const MONTH_NAMES = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];

// Priority colors mapping
const PRIORITY_COLORS = {
    1: 'red',    // 高优先级
    2: 'orange', // 中优先级
    3: 'blue'    // 低优先级
};

// 全局数据存储
let gAllTasks = [];
let gAllExpenses = [];
let gCurrentYear = 0;
let gCurrentMonth = 0;
let gSelectedDate = '';

document.addEventListener('DOMContentLoaded', async function() {
    // ========== DOM 元素 ==========
    const fabBtn = document.getElementById('fabBtn');
    const sideMenuBtn = document.getElementById('sideMenuBtn');
    const sideMenu = document.getElementById('sideMenu');
    const sideMenuOverlay = document.getElementById('sideMenuOverlay');
    const logoutBtn = document.getElementById('logoutBtn');

    // ========== 登录检查 ==========
    if (!Auth.isLoggedIn()) {
        window.location.href = 'login.html';
        return;
    }

    // ========== 震动反馈 ==========
    function vibrate(pattern) {
        if (navigator.vibrate) {
            navigator.vibrate(pattern);
        }
    }

    // ========== 侧边菜单 ==========
    function openSideMenu() {
        sideMenu.classList.add('active');
        sideMenuOverlay.classList.add('active');
        vibrate([30]);
    }

    function closeSideMenu() {
        sideMenu.classList.remove('active');
        sideMenuOverlay.classList.remove('active');
        vibrate([20]);
    }

    if (sideMenuBtn) {
        sideMenuBtn.addEventListener('click', openSideMenu);
    }

    if (sideMenuOverlay) {
        sideMenuOverlay.addEventListener('click', closeSideMenu);
    }

    // 退出登录
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function() {
            closeSideMenu();
            Auth.clear();
            window.location.href = 'login.html';
        });
    }

    // ========== FAB 按钮 ==========
    if (fabBtn) {
        fabBtn.addEventListener('click', function() {
            this.style.transform = 'scale(0.9)';
            setTimeout(() => { this.style.transform = ''; }, 150);
            vibrate([30]);
            window.location.href = 'interaction.html';
        });
    }

    // ========== 热力图月份切换 ==========
    const heatmapPrevBtn = document.getElementById('heatmapPrev');
    const heatmapNextBtn = document.getElementById('heatmapNext');

    if (heatmapPrevBtn) {
        heatmapPrevBtn.addEventListener('click', function() {
            vibrate([20]);
            switchToPrevMonth();
        });
    }

    if (heatmapNextBtn) {
        heatmapNextBtn.addEventListener('click', function() {
            vibrate([20]);
            switchToNextMonth();
        });
    }

    // ========== 初始化 ==========
    // 加载用户信息到侧边栏
    const user = Auth.getUser();
    if (user) {
        const usernameEl = document.getElementById('sideMenuUsername');
        const emailEl = document.getElementById('sideMenuEmail');
        if (usernameEl) usernameEl.textContent = user.username || user.email || '用户';
        if (emailEl) emailEl.textContent = user.email || '';
    }

    // 加载头像到侧边栏
    const savedAvatar = localStorage.getItem('userAvatar');
    if (savedAvatar) {
        const avatarEl = document.getElementById('sideMenuAvatar');
        if (avatarEl) {
            avatarEl.innerHTML = `<img src="${savedAvatar}" alt="avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
        }
    }

    await loadAllData();

    console.log('Value App - 首页已初始化');
    console.log('当前用户:', Auth.getUser());
});

/**
 * 加载所有数据
 */
async function loadAllData() {
    try {
        const now = new Date();
        gCurrentYear = now.getFullYear();
        gCurrentMonth = now.getMonth();
        gSelectedDate = getLocalDateString();

        // 加载所有分页数据
        const [allTasks, allExpenses] = await Promise.all([
            loadAllTasks(),
            loadAllExpenses()
        ]);

        gAllTasks = allTasks;
        gAllExpenses = allExpenses;

        // 计算当前月份的热力图数据
        const heatmapData = calculateHeatmapData(gCurrentYear, gCurrentMonth, gAllTasks);

        // 更新热力图
        renderHeatmap(gCurrentYear, gCurrentMonth, heatmapData);

        // 更新选中日期的显示
        updateDisplayForDate(gSelectedDate);

    } catch (error) {
        console.error('加载数据失败:', error);
        // 显示空状态
        renderEmptyState();
    }
}

/**
 * 加载所有任务（分页）
 */
async function loadAllTasks() {
    const allTasks = [];
    let cursor = undefined;

    while (true) {
        const params = {};
        if (cursor) params.cursor = cursor;
        if (!cursor) params.take = 100; // 第一页获取更多

        const res = await Api.getTasks(params);
        const tasks = res.data?.data || [];
        allTasks.push(...tasks);

        if (!res.data?.hasMore || !res.data?.nextCursor) {
            break;
        }
        cursor = res.data.nextCursor;
    }

    return allTasks;
}

/**
 * 加载所有费用（分页）
 */
async function loadAllExpenses() {
    const allExpenses = [];
    let cursor = undefined;

    while (true) {
        const params = {};
        if (cursor) params.cursor = cursor;
        if (!cursor) params.take = 100; // 第一页获取更多

        const res = await Api.getExpenses(params);
        const expenses = res.data?.data || [];
        allExpenses.push(...expenses);

        if (!res.data?.hasMore || !res.data?.nextCursor) {
            break;
        }
        cursor = res.data.nextCursor;
    }

    return allExpenses;
}

/**
 * 切换到上一月
 */
function switchToPrevMonth() {
    if (gCurrentMonth === 0) {
        gCurrentMonth = 11;
        gCurrentYear--;
    } else {
        gCurrentMonth--;
    }
    updateHeatmapForCurrentMonth();
}

/**
 * 切换到下一月
 */
function switchToNextMonth() {
    if (gCurrentMonth === 11) {
        gCurrentMonth = 0;
        gCurrentYear++;
    } else {
        gCurrentMonth++;
    }
    updateHeatmapForCurrentMonth();
}

/**
 * 更新当前月份的热力图显示
 */
function updateHeatmapForCurrentMonth() {
    // 更新时间线标题
    updateTimelineHeader(gSelectedDate);

    // 计算当前月份的热力图数据
    const heatmapData = calculateHeatmapData(gCurrentYear, gCurrentMonth, gAllTasks);

    // 更新热力图
    renderHeatmap(gCurrentYear, gCurrentMonth, heatmapData);

    // 如果选中日期不在当前月份，则切换到当月第一天
    const selectedDateMonth = new Date(gSelectedDate).getMonth();
    const selectedDateYear = new Date(gSelectedDate).getFullYear();
    if (selectedDateMonth !== gCurrentMonth || selectedDateYear !== gCurrentYear) {
        const newDate = new Date(gCurrentYear, gCurrentMonth, 1);
        gSelectedDate = getLocalDateString(newDate);
        updateDisplayForDate(gSelectedDate);
    } else {
        updateDisplayForDate(gSelectedDate);
    }
}

/**
 * 更新指定日期的显示
 */
function updateDisplayForDate(dateStr) {
    gSelectedDate = dateStr;

    // 过滤当日任务
    const dayTasks = gAllTasks.filter(t => {
        if (!t.due_date) return false;
        return parseLocalDate(t.due_date) === dateStr;
    });

    // 过滤当日费用
    const dayExpenses = gAllExpenses.filter(e => {
        if (!e.spent_at) return false;
        const expenseDateStr = parseLocalDate(e.spent_at);
        return expenseDateStr === dateStr;
    });

    // 计算统计数据
    const totalExpense = dayExpenses.reduce((sum, e) => sum + Math.abs(Number(e.amount)), 0);
    const completedTasks = dayTasks.filter(t => t.status === 'done').length;
    const completionRate = dayTasks.length > 0
        ? Math.round((completedTasks / dayTasks.length) * 100)
        : 0;

    // 更新统计栏
    updateStats(dayTasks.length, totalExpense, completionRate, dateStr);

    // 更新时间线标题和内容
    updateTimelineHeader(dateStr);
    renderTodayEvents(dayTasks, dateStr);

    // 更新热力图选中状态
    const heatmapCells = document.querySelectorAll('.heatmap-cell:not(.empty)');
    heatmapCells.forEach(cell => {
        if (cell.dataset.date === dateStr) {
            cell.classList.add('selected');
        } else {
            cell.classList.remove('selected');
        }
    });
}

/**
 * 计算热力图数据
 */
function calculateHeatmapData(year, month, tasks) {
    const data = {};
    const todayStr = getLocalDateString();

    // 初始化当月所有日期
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        data[dateStr] = { count: 0, completed: false, level: 0 };
    }

    // 统计每日任务数量和完成状态
    tasks.forEach(task => {
        if (!task.due_date) return;
        const dateStr = parseLocalDate(task.due_date);
        if (data[dateStr] !== undefined) {
            data[dateStr].count++;
            if (task.status === 'done') {
                data[dateStr].completed = true;
            }
        }
    });

    // 计算热力等级 (0-4)，优先检查是否全部完成
    const counts = Object.values(data).map(d => d.count);
    const maxCount = Math.max(...counts, 1);

    Object.keys(data).forEach(date => {
        if (data[date].count === 0) {
            data[date].level = 0;
        } else if (data[date].completed && data[date].count > 0) {
            // 有任务且全部完成，绿色
            data[date].level = 5;
        } else {
            // 有任务但未全部完成，红色渐变
            const ratio = data[date].count / maxCount;
            if (ratio <= 0.25) data[date].level = 1;
            else if (ratio <= 0.5) data[date].level = 2;
            else if (ratio <= 0.75) data[date].level = 3;
            else data[date].level = 4;
        }
    });

    return data;
}

/**
 * 渲染热力图
 */
function renderHeatmap(year, month, heatmapData) {
    // 更新标题
    document.getElementById('heatmapYear').textContent = year + ' 年';
    document.getElementById('heatmapMonth').textContent = MONTH_NAMES[month];
    document.getElementById('navTitle').textContent = year + ' 年 ' + MONTH_NAMES[month];

    const heatmapGrid = document.getElementById('heatmapGrid');
    const todayStr = getLocalDateString();

    // 保留 weekday labels
    let html = `
        <div class="heatmap-day-label">日</div>
        <div class="heatmap-day-label">一</div>
        <div class="heatmap-day-label">二</div>
        <div class="heatmap-day-label">三</div>
        <div class="heatmap-day-label">四</div>
        <div class="heatmap-day-label">五</div>
        <div class="heatmap-day-label">六</div>
    `;

    // 计算第一天的星期
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();

    // 添加空白格子
    for (let i = 0; i < startWeekday; i++) {
        html += `<div class="heatmap-cell empty"></div>`;
    }

    // 添加日期格子
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayData = heatmapData[dateStr] || { count: 0, level: 0 };
        const isToday = dateStr === todayStr;
        const isSelected = dateStr === gSelectedDate;
        const levelClass = `level-${dayData.level}`;
        const todayClass = isToday ? ' today' : '';
        const selectedClass = isSelected ? ' selected' : '';
        const taskCount = dayData.count;

        html += `<div class="heatmap-cell ${levelClass}${todayClass}${selectedClass}" data-date="${dateStr}" data-count="${taskCount}" data-level="${dayData.level}">${day}</div>`;
    }

    // 补齐最后一行空白
    const totalCells = startWeekday + daysInMonth;
    const remainingCells = (7 - (totalCells % 7)) % 7;
    for (let i = 0; i < remainingCells; i++) {
        html += `<div class="heatmap-cell empty"></div>`;
    }

    heatmapGrid.innerHTML = html;

    // 添加 tooltip 容器
    let tooltip = document.getElementById('heatmapTooltip');
    if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.id = 'heatmapTooltip';
        tooltip.className = 'heatmap-tooltip';
        document.body.appendChild(tooltip);
    }

    // 重新绑定热力图点击和悬停事件
    const heatmapCells = document.querySelectorAll('.heatmap-cell:not(.empty)');
    heatmapCells.forEach(cell => {
        // 悬停显示 tooltip
        cell.addEventListener('mouseenter', function(e) {
            const dateStr = this.dataset.date;
            const count = parseInt(this.dataset.count) || 0;
            const level = parseInt(this.dataset.level) || 0;
            const date = new Date(dateStr);
            const month = date.getMonth() + 1;
            const day = date.getDate();
            const weekday = WEEKDAY_NAMES[date.getDay()];

            let taskText;
            if (count === 0) {
                taskText = '无任务';
            } else if (level === 5) {
                // 全部完成
                taskText = `${count} 项已全部完成`;
            } else {
                taskText = `${count} 项任务`;
            }

            tooltip.innerHTML = `<div class="tooltip-date">${month}月${day}日 ${weekday}</div><div class="tooltip-count">${taskText}</div>`;
            tooltip.classList.add('active');

            // 定位 tooltip
            const rect = this.getBoundingClientRect();
            const tooltipRect = tooltip.getBoundingClientRect();
            let left = rect.left + rect.width / 2 - tooltipRect.width / 2;
            let top = rect.top - tooltipRect.height - 8;

            // 边界检查
            if (left < 8) left = 8;
            if (left + tooltipRect.width > window.innerWidth - 8) {
                left = window.innerWidth - tooltipRect.width - 8;
            }
            if (top < 8) {
                top = rect.bottom + 8;
            }

            tooltip.style.left = left + 'px';
            tooltip.style.top = top + 'px';
        });

        cell.addEventListener('mouseleave', function() {
            tooltip.classList.remove('active');
        });

        // 点击选择日期
        cell.addEventListener('click', function() {
            const dateStr = this.dataset.date;
            if (dateStr) {
                updateDisplayForDate(dateStr);
            }
        });
    });
}

/**
 * 更新统计栏
 */
function updateStats(taskCount, totalExpense, completionRate, dateStr) {
    const statTasks = document.getElementById('statTasks');
    const statIncome = document.getElementById('statIncome');
    const statCompletion = document.getElementById('statCompletion');
    const statTasksLabel = document.getElementById('statTasksLabel');
    const statIncomeLabel = document.getElementById('statIncomeLabel');

    if (statTasks) statTasks.textContent = taskCount;
    if (statIncome) {
        const expenseStr = totalExpense >= 1000
            ? '¥' + (totalExpense / 1000).toFixed(1) + 'k'
            : '¥' + totalExpense;
        statIncome.textContent = expenseStr;
    }
    if (statCompletion) statCompletion.textContent = completionRate + '%';

    // 更新标签
    const isToday = dateStr === getLocalDateString();
    const dateLabel = isToday ? '今日' : formatDateLabel(dateStr);
    if (statTasksLabel) statTasksLabel.textContent = dateLabel + '事项';
    if (statIncomeLabel) statIncomeLabel.textContent = dateLabel + '支出';
}

/**
 * 格式化日期标签
 */
function formatDateLabel(dateStr) {
    const date = new Date(dateStr);
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${month}月${day}日`;
}

/**
 * 更新时间线标题
 */
function updateTimelineHeader(dateStr) {
    const date = new Date(dateStr);
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const weekday = WEEKDAY_NAMES[date.getDay()];

    const timelineDate = document.getElementById('timelineDate');
    if (timelineDate) {
        timelineDate.textContent = `${month} 月 ${day} 日 ${weekday}`;
    }
}

/**
 * 渲染今日事件
 */
function renderTodayEvents(tasks, dateStr) {
    const eventList = document.getElementById('eventList');
    const timelineCount = document.getElementById('timelineCount');
    const isToday = dateStr === getLocalDateString();
    const emptyLabel = isToday ? '今日暂无事项' : '当日暂无事项';

    if (!tasks || tasks.length === 0) {
        if (timelineCount) timelineCount.textContent = '0 项';
        eventList.innerHTML = `
            <div class="event-item empty-state">
                <div class="event-content">
                    <h3 class="event-title">${emptyLabel}</h3>
                    <p class="event-location">点击下方 + 按钮添加新事项</p>
                </div>
            </div>
        `;
        return;
    }

    if (timelineCount) timelineCount.textContent = tasks.length + ' 项';

    // 按开始时间排序
    const sortedTasks = [...tasks].sort((a, b) => {
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
    });

    let html = '';
    sortedTasks.forEach(task => {
        const timeStr = task.due_date ? formatTime(task.due_date) : '待定';
        const color = PRIORITY_COLORS[task.priority] || 'blue';
        const isDone = task.status === 'done';

        // 查找关联的费用
        const relatedExpense = gAllExpenses.find(e => e.task_id === task.task_id);
        const amountHtml = relatedExpense
            ? `<div class="event-meta"><span class="event-tag amount">¥${Number(relatedExpense.amount).toLocaleString()}</span></div>`
            : '';

        html += `
            <div class="event-item ${isDone ? 'done' : ''}" data-task-id="${task.task_id}">
                <button class="event-check ${isDone ? 'checked' : ''}" aria-label="${isDone ? '标记未完成' : '标记完成'}">
                    ${isDone ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
                </button>
                <div class="event-time-col">
                    <span class="event-time ${isDone ? 'done' : ''}">${timeStr}</span>
                </div>
                <div class="event-indicator ${color} ${isDone ? 'done' : ''}"></div>
                <div class="event-content">
                    <h3 class="event-title ${isDone ? 'done' : ''}">${escapeHtml(task.title)}</h3>
                    <p class="event-location">${escapeHtml(task.description || '')}</p>
                    ${amountHtml}
                </div>
            </div>
        `;
    });

    eventList.innerHTML = html;

    // 绑定完成复选框点击事件
    document.querySelectorAll('.event-check').forEach(btn => {
        btn.addEventListener('click', async function(e) {
            e.stopPropagation();
            const eventItem = this.closest('.event-item');
            const taskId = eventItem.dataset.taskId;
            await toggleTaskStatus(taskId);
        });
    });

    eventList.innerHTML = html;

    // 重新绑定事件项点击
    document.querySelectorAll('.event-item').forEach(item => {
        item.addEventListener('click', function() {
            this.style.opacity = '0.6';
            setTimeout(() => { this.style.opacity = ''; }, 200);
        });
    });
}

/**
 * 切换任务完成状态
 */
async function toggleTaskStatus(taskId) {
    const task = gAllTasks.find(t => t.task_id === taskId);
    if (!task) return;

    const newStatus = task.status === 'done' ? 'todo' : 'done';

    try {
        await Api.updateTask(taskId, { status: newStatus });
        task.status = newStatus;
        // 重新渲染当天事件
        renderTodayEvents(gAllTasks.filter(t => {
            if (!t.due_date) return false;
            return parseLocalDate(t.due_date) === gSelectedDate;
        }), gSelectedDate);

        // 震动反馈
        if (navigator.vibrate) {
            navigator.vibrate([30, 30, 30]);
        }
    } catch (error) {
        console.error('更新任务状态失败:', error);
    }
}

/**
 * 渲染空状态
 */
function renderEmptyState() {
    const todayStr = getLocalDateString();
    document.getElementById('navTitle').textContent = '今日';
    document.getElementById('heatmapYear').textContent = new Date().getFullYear() + ' 年';
    document.getElementById('heatmapMonth').textContent = MONTH_NAMES[new Date().getMonth()];
    updateTimelineHeader(todayStr);
    renderTodayEvents([], todayStr);
}

/**
 * 格式化时间
 */
function formatTime(isoString) {
    // 从 ISO 字符串直接提取 HH:mm，忽略时区信息
    // 与 parseLocalDate 保持一致的解析方式
    if (!isoString) return '--:--';
    const match = isoString.match(/T(\d{2}):(\d{2})/);
    if (match) {
        return `${match[1]}:${match[2]}`;
    }
    return '--:--';
}

/**
 * HTML 转义
 */
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
