/**
 * Expanded Script - 拓展日程页面脚本
 * 负责月历视图、任务加载和显示
 */

document.addEventListener('DOMContentLoaded', async function() {
    // ========== DOM 元素 ==========
    const calendarGrid = document.getElementById('calendarGrid');
    const taskCards = document.querySelectorAll('.task-card');
    const backBtn = document.getElementById('backBtn');
    const viewToggleBtn = document.getElementById('viewToggleBtn');
    const monthDisplay = document.getElementById('monthDisplay');
    const prevMonthBtn = document.getElementById('prevMonth');
    const nextMonthBtn = document.getElementById('nextMonth');
    const dateText = document.getElementById('dateText');
    const taskCount = document.getElementById('taskCount');
    const taskStream = document.getElementById('taskStream');
    const emptyState = document.getElementById('emptyState');

    // ========== 状态 ==========
    let currentMonth = new Date();
    let selectedDate = getLocalDateString();
    let allTasks = [];
    let calendarDays = []; // 动态生成的日历日期项

    // ========== 登录检查 ==========
    if (!Auth.isLoggedIn()) {
        window.location.href = 'login.html';
        return;
    }

    const monthNames = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

    // ========== 震动反馈 ==========
    function vibrate(pattern) {
        if (navigator.vibrate) {
            navigator.vibrate(pattern);
        }
    }

    // ========== 加载任务列表（分页） ==========
    async function loadTasks() {
        try {
            // 分页加载所有任务
            const tasks = [];
            let cursor = undefined;

            while (true) {
                const params = {};
                if (cursor) params.cursor = cursor;
                if (!cursor) params.take = 100; // 第一页获取更多

                const res = await Api.getTasks(params);
                const data = res.data?.data || [];
                tasks.push(...data);

                if (!res.data?.hasMore || !res.data?.nextCursor) {
                    break;
                }
                cursor = res.data.nextCursor;
            }

            allTasks = tasks;
            console.log('加载任务数:', allTasks.length);
            renderTaskCards(selectedDate);
            updateCalendarMarks();
        } catch (error) {
            console.error('加载任务失败:', error);
        }
    }

    // ========== 更新月历显示 ==========
    function updateMonthDisplay() {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();
        monthDisplay.textContent = `${year}年 ${monthNames[month]}`;
    }

    // ========== 生成日历 ==========
    function generateCalendar() {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();

        // 获取该月的第一天和最后一天
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const daysInMonth = lastDay.getDate();

        // 获取该月第一天是星期几 (0=周日, 1=周一, ...)
        const firstDayWeekday = firstDay.getDay();

        // 获取今天日期
        const today = getLocalDateString();

        // 保留星期标题行，删除其他子元素
        const weekdayHeaders = calendarGrid.querySelectorAll('.calendar-weekday');
        calendarGrid.innerHTML = '';
        weekdayHeaders.forEach(header => calendarGrid.appendChild(header));

        calendarDays = [];

        // 添加空格子（该月第一天之前的空格）
        for (let i = 0; i < firstDayWeekday; i++) {
            const emptyDay = document.createElement('div');
            emptyDay.className = 'calendar-day empty';
            calendarGrid.appendChild(emptyDay);
        }

        // 生成该月的所有日期
        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const dateStr = getLocalDateString(date);
            const isToday = dateStr === today;
            const isSelected = dateStr === selectedDate;

            const dayElement = document.createElement('div');
            dayElement.className = `calendar-day ${isToday ? 'today' : ''} ${isSelected ? 'active' : ''}`;
            dayElement.setAttribute('data-date', dateStr);
            dayElement.innerHTML = `<span class="day-num">${day}</span>`;

            // 添加点击事件
            dayElement.addEventListener('click', function() {
                calendarDays.forEach(d => d.classList.remove('active'));
                this.classList.add('active');
                selectedDate = this.getAttribute('data-date');

                updateDateHeader(selectedDate);
                renderTaskCards(selectedDate);
                vibrate([30]);
            });

            calendarGrid.appendChild(dayElement);
            calendarDays.push(dayElement);
        }

        // 填充空白格子使日历网格完整（每行7个）
        const totalCells = firstDayWeekday + daysInMonth;
        const remainingCells = (7 - (totalCells % 7)) % 7;
        for (let i = 0; i < remainingCells; i++) {
            const emptyDay = document.createElement('div');
            emptyDay.className = 'calendar-day empty';
            calendarGrid.appendChild(emptyDay);
        }

        // 更新任务标记
        updateCalendarMarks();
    }

    // ========== 更新日期头部 ==========
    function updateDateHeader(date) {
        const dateObj = new Date(date);
        const month = dateObj.getMonth() + 1;
        const day = dateObj.getDate();
        const weekday = weekdays[dateObj.getDay()];
        dateText.textContent = `${weekday} ${month}月${day}`;
    }

    // ========== 更新日历任务标记 ==========
    function updateCalendarMarks() {
        // 获取有任务的日期
        const datesWithTasks = new Set();
        allTasks.forEach(task => {
            if (task.due_date) {
                const date = parseLocalDate(task.due_date);
                datesWithTasks.add(date);
            }
        });

        // 更新日历日期的 has-task 样式
        calendarDays.forEach(day => {
            const date = day.getAttribute('data-date');
            if (datesWithTasks.has(date)) {
                day.classList.add('has-task');
            } else {
                day.classList.remove('has-task');
            }
        });
    }

    // ========== 渲染任务卡片 ==========
    function renderTaskCards(date) {
        const tasksForDate = allTasks.filter(task => {
            if (!task.due_date) return false;
            const taskDate = parseLocalDate(task.due_date);
            return taskDate === date;
        });

        taskCount.textContent = `${tasksForDate.length} 项待办`;

        if (tasksForDate.length === 0) {
            taskStream.style.display = 'none';
            emptyState.style.display = 'flex';
            return;
        }

        taskStream.style.display = 'block';
        emptyState.style.display = 'none';

        taskStream.innerHTML = '';
        tasksForDate.forEach(task => {
            const priorityClass = task.priority === 1 ? 'high' : (task.priority === 2 ? 'medium' : 'low');
            const timeStr = task.due_date ? formatTime(task.due_date) : '待定';
            const amount = task.ai_metadata?.amount;

            const card = document.createElement('div');
            card.className = 'task-card';
            card.setAttribute('data-date', date);
            card.setAttribute('data-priority', priorityClass);
            card.innerHTML = `
                <div class="priority-bar ${priorityClass}"></div>
                <div class="task-content">
                    <div class="task-header">
                        <h3 class="task-title">${task.title}</h3>
                        ${amount ? `<span class="expense-badge">+¥${amount}</span>` : ''}
                    </div>
                    <p class="task-summary">${task.description || ''}</p>
                    <div class="task-footer">
                        <span class="task-time">${timeStr}</span>
                        <div class="task-meta">
                            ${task.description ? `
                            <span class="note-indicator">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="rgba(33,150,243,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                    <path d="M14 2V8H20" stroke="rgba(33,150,243,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                </svg>
                            </span>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;

            card.addEventListener('click', () => {
                vibrate([20]);
                console.log('点击任务:', task.title);
            });

            taskStream.appendChild(card);
        });
    }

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

    // ========== 日期选择（已由 generateCalendar 中的事件处理） ==========
    // 注意：日期项的点击事件已在 generateCalendar 中绑定

    // ========== 月份切换 ==========
    prevMonthBtn.addEventListener('click', function() {
        currentMonth.setMonth(currentMonth.getMonth() - 1);
        updateMonthDisplay();
        generateCalendar();
        vibrate([20]);
    });

    nextMonthBtn.addEventListener('click', function() {
        currentMonth.setMonth(currentMonth.getMonth() + 1);
        updateMonthDisplay();
        generateCalendar();
        vibrate([20]);
    });

    // ========== 返回按钮 ==========
    backBtn.addEventListener('click', function() {
        vibrate([30]);
        window.location.href = 'interaction.html';
    });

    // ========== 视图切换 ==========
    viewToggleBtn.addEventListener('click', function() {
        vibrate([30]);
        window.location.href = 'timeline.html';
    });

    // ========== 初始化 ==========
    updateMonthDisplay();
    generateCalendar();
    updateDateHeader(selectedDate);
    await loadTasks();

    console.log('Expanded View 已初始化');
    console.log('当前用户:', Auth.getUser());
});
