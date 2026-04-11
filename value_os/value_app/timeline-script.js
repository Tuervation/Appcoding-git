/**
 * Timeline Script - 日程管理页面脚本
 * 负责任务列表加载、显示和操作
 */

document.addEventListener('DOMContentLoaded', async function() {
    // ========== DOM 元素 ==========
    const dateItems = document.querySelectorAll('.date-item');
    const taskCards = document.querySelectorAll('.task-card');
    const backBtn = document.getElementById('backBtn');
    const prevMonthBtn = document.getElementById('prevMonth');
    const nextMonthBtn = document.getElementById('nextMonth');
    const monthDisplay = document.getElementById('monthDisplay');
    const sidebar = document.getElementById('sidebar');
    const content = document.getElementById('content');
    const dateRail = document.getElementById('dateRail');
    const taskStream = document.getElementById('taskStream');

    // ========== 状态 ==========
    let currentMonth = new Date();
    let selectedDate = getLocalDateString(); // 今天（本地时区）
    let allTasks = [];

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

    // ========== 月份显示更新 ==========
    function updateMonthDisplay() {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth() + 1;
        monthDisplay.textContent = `${year}年${month}月`;
    }

    // ========== 加载任务列表（分页） ==========
    let isLoading = false;
    let loadError = null;

    async function loadTasks(showLoading = true) {
        if (isLoading) return;
        isLoading = true;
        loadError = null;

        // 显示加载状态
        if (showLoading) {
            taskStream.innerHTML = `
                <div class="loading-state" style="text-align: center; padding: 60px 20px;">
                    <div class="loading-spinner" style="width: 32px; height: 32px; border: 3px solid rgba(255,255,255,0.1); border-top-color: #FF453A; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 16px;"></div>
                    <p style="color: rgba(255,255,255,0.5); font-size: 14px;">加载中...</p>
                </div>
                <style>@keyframes spin { to { transform: rotate(360deg); } }</style>
            `;
        }

        const maxRetries = 3;
        let retryCount = 0;

        while (retryCount < maxRetries) {
            try {
                // 分页加载所有任务
                const tasks = [];
                let cursor = undefined;
                let hasError = false;

                while (true) {
                    const params = {};
                    if (cursor) params.cursor = cursor;
                    if (!cursor) params.take = 100;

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
                renderTasks();
                updateDateRail();
                isLoading = false;
                return;

            } catch (error) {
                retryCount++;
                loadError = error;
                console.error(`加载任务失败 (尝试 ${retryCount}/${maxRetries}):`, error);

                if (retryCount >= maxRetries) {
                    break;
                }

                // 等待后重试
                await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
            }
        }

        // 所有重试都失败，显示错误状态
        isLoading = false;
        taskStream.innerHTML = `
            <div class="error-state" style="text-align: center; padding: 60px 20px;">
                <div style="font-size: 48px; margin-bottom: 16px;">😔</div>
                <p style="color: rgba(255,255,255,0.9); font-size: 16px; margin-bottom: 8px;">加载失败</p>
                <p style="color: rgba(255,255,255,0.5); font-size: 14px; margin-bottom: 24px;">${loadError?.message || '请检查网络连接'}</p>
                <button class="btn-retry" style="padding: 12px 24px; background: #2C2C2E; border: none; border-radius: 8px; color: white; font-size: 14px; cursor: pointer;">重试</button>
            </div>
        `;

        // 绑定重试按钮
        const retryBtn = taskStream.querySelector('.btn-retry');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => loadTasks(false));
        }
    }

    // ========== 渲染任务列表 ==========
    function renderTasks() {
        const tasksForDate = allTasks.filter(task => {
            if (!task.due_date) return false;
            const taskDate = parseLocalDate(task.due_date);
            return taskDate === selectedDate;
        });

        taskStream.innerHTML = '';

        if (tasksForDate.length === 0) {
            taskStream.innerHTML = `
                <div class="empty-state" style="text-align: center; padding: 40px 20px; color: rgba(255,255,255,0.5);">
                    <p>暂无任务</p>
                    <button class="btn-add-task" id="addTaskBtn" style="margin-top: 16px; padding: 10px 20px; background: #2C2C2E; border: none; border-radius: 8px; color: white; cursor: pointer;">添加任务</button>
                </div>
            `;
            // 绑定添加按钮事件
            const addBtn = document.getElementById('addTaskBtn');
            if (addBtn) {
                addBtn.addEventListener('click', () => showAddTaskModal());
            }
            return;
        }

        tasksForDate.forEach((task, index) => {
            const priorityClass = task.priority === 1 ? 'high' : (task.priority === 2 ? 'medium' : 'low');
            const priorityColors = { high: '#FF5252', medium: '#FF9F0A', low: '#2196F3' };
            const timeStr = task.due_date ? formatTime(task.due_date) : '待定';
            const isDone = task.status === 'done';

            const card = document.createElement('div');
            card.className = `task-card ${isDone ? 'done' : ''}`;
            card.style.setProperty('--index', index);
            card.setAttribute('data-date', selectedDate);
            card.setAttribute('data-priority', priorityClass);
            card.setAttribute('data-id', task.task_id);
            card.innerHTML = `
                <button class="task-check ${isDone ? 'checked' : ''}" aria-label="${isDone ? '标记未完成' : '标记完成'}">
                    ${isDone ? '<svg width="4" height="4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
                </button>
                <div class="priority-bar ${priorityClass}"></div>
                <div class="task-content">
                    <div class="task-header">
                        <h3 class="task-title ${isDone ? 'done' : ''}">${task.title}</h3>
                        ${task.ai_metadata?.amount ? `<span class="expense-badge">+¥${task.ai_metadata.amount}</span>` : ''}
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

            // 完成复选框点击
            const checkBtn = card.querySelector('.task-check');
            checkBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleTaskStatus(task);
            });

            // 点击卡片显示详情（不触发长按）
            let pressTimer;
            let isLongPress = false;

            card.addEventListener('touchstart', (e) => {
                isLongPress = false;
                pressTimer = setTimeout(() => {
                    isLongPress = true;
                    vibrate([50]);
                    showTaskMenu(task, card);
                }, 500);
            });

            card.addEventListener('touchend', (e) => {
                clearTimeout(pressTimer);
                // 短按不做任何操作
            });

            card.addEventListener('touchmove', () => {
                clearTimeout(pressTimer);
            });

            // 鼠标长按（桌面端）
            card.addEventListener('mousedown', (e) => {
                if (e.button !== 0) return; // 只响应左键
                isLongPress = false;
                pressTimer = setTimeout(() => {
                    isLongPress = true;
                    vibrate([50]);
                    showTaskMenu(task, card);
                }, 500);
            });

            card.addEventListener('mouseup', (e) => {
                clearTimeout(pressTimer);
                // 短按不做任何操作
            });

            card.addEventListener('mouseleave', () => {
                clearTimeout(pressTimer);
            });

            // 阻止右键菜单
            card.addEventListener('contextmenu', (e) => {
                e.preventDefault();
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

    // ========== 生成日期轨道 ==========
    function generateDateRail() {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();

        // 获取该月的第一天和最后一天
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const daysInMonth = lastDay.getDate();

        // 清空日期轨道
        dateRail.innerHTML = '';

        // 获取今天的本地日期
        const todayStr = getLocalDateString();

        // 生成该月的所有日期
        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const dateStr = getLocalDateString(date);
            const isToday = dateStr === todayStr;
            const isSelected = dateStr === selectedDate;
            
            const dateItem = document.createElement('div');
            dateItem.className = `date-item ${isToday ? 'today' : ''} ${isSelected ? 'active' : ''}`;
            dateItem.setAttribute('data-date', dateStr);
            dateItem.innerHTML = `
                <span class="date-num">${day}</span>
                ${isToday ? '<div class="indicator-dot"></div>' : ''}
            `;
            
            // 添加点击事件
            dateItem.addEventListener('click', function() {
                document.querySelectorAll('.date-item').forEach(i => i.classList.remove('active'));
                this.classList.add('active');
                selectedDate = this.getAttribute('data-date');
                renderTasks();
                vibrate([30]);
            });
            
            dateRail.appendChild(dateItem);
        }
        
        // 更新日期项引用
        const dateItems = document.querySelectorAll('.date-item');
        
        // 标记有任务的日期
        updateDateRail();

        // 滚动到今天或选中日期（使用 sidebar.scrollTop）
        setTimeout(() => {
            const activeItem = dateRail.querySelector('.active') || dateRail.querySelector('.today');
            if (activeItem) {
                const itemTop = activeItem.offsetTop;
                const itemHeight = activeItem.offsetHeight;
                const sidebarHeight = sidebar.clientHeight;
                sidebar.scrollTop = itemTop - (sidebarHeight / 2) + (itemHeight / 2);
            }
        }, 10);
    }

    // ========== 显示任务操作菜单 ==========
    function showTaskMenu(task, cardElement) {
        // 创建操作菜单
        const menu = document.createElement('div');
        menu.className = 'task-menu-overlay';
        menu.innerHTML = `
            <div class="task-menu">
                <div class="task-menu-header">
                    <span class="task-menu-title">${escapeHtml(task.title)}</span>
                </div>
                <div class="task-menu-actions">
                    <button class="task-menu-item" data-action="toggle">
                        <span class="menu-icon">${task.status === 'done' ? '↩️' : '✅'}</span>
                        <span>${task.status === 'done' ? '标记未完成' : '标记完成'}</span>
                    </button>
                    <button class="task-menu-item" data-action="edit">
                        <span class="menu-icon">✏️</span>
                        <span>编辑任务</span>
                    </button>
                    <button class="task-menu-item" data-action="priority">
                        <span class="menu-icon">🔢</span>
                        <span>修改优先级</span>
                    </button>
                    <button class="task-menu-item danger" data-action="delete">
                        <span class="menu-icon">🗑️</span>
                        <span>删除任务</span>
                    </button>
                </div>
                <button class="task-menu-cancel">取消</button>
            </div>
        `;

        // 添加样式（如果还没有）
        if (!document.getElementById('task-menu-styles')) {
            const styles = document.createElement('style');
            styles.id = 'task-menu-styles';
            styles.textContent = `
                .task-menu-overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(0, 0, 0, 0.5);
                    display: flex;
                    align-items: flex-end;
                    justify-content: center;
                    z-index: 1000;
                    animation: fadeIn 0.2s ease;
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                .task-menu {
                    background: var(--bg-secondary, #1C1C1E);
                    border-radius: 16px 16px 0 0;
                    width: 100%;
                    max-width: 400px;
                    padding: 0 0 env(safe-area-inset-bottom);
                    animation: slideUp 0.3s ease;
                }
                @keyframes slideUp {
                    from { transform: translateY(100%); }
                    to { transform: translateY(0); }
                }
                .task-menu-header {
                    padding: 16px 20px;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
                    text-align: center;
                }
                .task-menu-title {
                    font-size: 16px;
                    font-weight: 600;
                    color: rgba(255, 255, 255, 0.95);
                    display: block;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .task-menu-actions {
                    padding: 8px 0;
                }
                .task-menu-item {
                    display: flex;
                    align-items: center;
                    width: 100%;
                    padding: 14px 20px;
                    background: none;
                    border: none;
                    color: rgba(255, 255, 255, 0.95);
                    font-size: 16px;
                    cursor: pointer;
                    transition: background 0.15s ease;
                }
                .task-menu-item:hover {
                    background: rgba(255, 255, 255, 0.08);
                }
                .task-menu-item:active {
                    background: rgba(255, 255, 255, 0.15);
                }
                .task-menu-item.danger {
                    color: #FF453A;
                }
                .menu-icon {
                    width: 28px;
                    font-size: 18px;
                    margin-right: 12px;
                }
                .task-menu-cancel {
                    display: block;
                    width: calc(100% - 40px);
                    margin: 8px 20px 20px;
                    padding: 14px;
                    background: rgba(255, 255, 255, 0.1);
                    border: none;
                    border-radius: 12px;
                    color: rgba(255, 255, 255, 0.95);
                    font-size: 16px;
                    font-weight: 500;
                    cursor: pointer;
                }
                .task-menu-cancel:active {
                    background: rgba(255, 255, 255, 0.2);
                }
            `;
            document.head.appendChild(styles);
        }

        // 点击遮罩关闭
        menu.addEventListener('click', (e) => {
            if (e.target === menu) {
                closeMenu();
            }
        });

        // 取消按钮
        menu.querySelector('.task-menu-cancel').addEventListener('click', closeMenu);

        // 操作按钮
        menu.querySelectorAll('.task-menu-item').forEach(btn => {
            btn.addEventListener('click', async () => {
                const action = btn.dataset.action;
                closeMenu();

                if (action === 'toggle') {
                    await toggleTaskStatus(task);
                } else if (action === 'edit') {
                    // TODO: 跳转到编辑页面
                    alert('编辑功能开发中');
                } else if (action === 'priority') {
                    await changePriority(task);
                } else if (action === 'delete') {
                    await deleteTask(task);
                }
            });
        });

        document.body.appendChild(menu);

        function closeMenu() {
            menu.style.animation = 'fadeIn 0.2s ease reverse';
            setTimeout(() => menu.remove(), 200);
        }
    }

    // ========== 修改优先级 ==========
    async function changePriority(task) {
        const priorities = [
            { label: '高优先级', value: 1 },
            { label: '中优先级', value: 2 },
            { label: '低优先级', value: 3 }
        ];

        const current = priorities.findIndex(p => p.value === task.priority);
        const selection = prompt(`选择优先级:\n1. 高\n2. 中\n3. 低\n\n当前: ${priorities[current].label}`);

        if (selection === null) return;

        const newPriority = parseInt(selection);
        if (newPriority >= 1 && newPriority <= 3) {
            try {
                await Api.updateTask(task.task_id, { priority: newPriority });
                task.priority = newPriority;
                renderTasks();
                vibrate([30]);
            } catch (error) {
                alert('更新失败: ' + error.message);
            }
        } else {
            alert('请输入 1-3');
        }
    }

    // ========== 删除任务 ==========
    async function deleteTask(task) {
        if (!confirm(`确定要删除任务 "${task.title}" 吗？`)) return;

        try {
            await Api.deleteTask(task.task_id);
            allTasks = allTasks.filter(t => t.task_id !== task.task_id);
            renderTasks();
            vibrate([30, 30, 30]);
        } catch (error) {
            alert('删除失败: ' + error.message);
        }
    }

    // ========== HTML 转义 ==========
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ========== 更新日期轨道 ==========
    function updateDateRail() {
        // 获取有任务的日期
        const datesWithTasks = new Set();
        allTasks.forEach(task => {
            if (task.due_date) {
                const date = parseLocalDate(task.due_date);
                datesWithTasks.add(date);
            }
        });

        // 更新日期项
        const dateItems = document.querySelectorAll('.date-item');
        dateItems.forEach(item => {
            const date = item.getAttribute('data-date');
            if (datesWithTasks.has(date)) {
                item.classList.add('has-task');
            } else {
                item.classList.remove('has-task');
            }
        });
    }

    // ========== 切换任务状态 ==========
    async function toggleTaskStatus(task) {
        const newStatus = task.status === 'done' ? 'todo' : 'done';
        try {
            await Api.updateTask(task.task_id, { status: newStatus });
            task.status = newStatus;
            renderTasks();
            vibrate([30, 30, 30]);
        } catch (error) {
            console.error('更新任务状态失败:', error);
            alert('更新失败: ' + error.message);
        }
    }

    // ========== 月份切换 ==========
    prevMonthBtn.addEventListener('click', function() {
        currentMonth.setMonth(currentMonth.getMonth() - 1);
        updateMonthDisplay();
        generateDateRail();
        renderTasks(); // 重新渲染当月任务
        vibrate([20]);
    });

    nextMonthBtn.addEventListener('click', function() {
        currentMonth.setMonth(currentMonth.getMonth() + 1);
        updateMonthDisplay();
        generateDateRail();
        renderTasks(); // 重新渲染当月任务
        vibrate([20]);
    });

    // ========== 返回按钮 ==========
    backBtn.addEventListener('click', function() {
        vibrate([30]);
        window.location.href = 'interaction.html';
    });

    // ========== 添加任务模态框 ==========
    function showAddTaskModal() {
        const modal = document.createElement('div');
        modal.className = 'add-task-modal-overlay';
        modal.innerHTML = `
            <div class="add-task-modal">
                <div class="modal-header">
                    <span>添加任务</span>
                    <button class="modal-close" id="closeAddTaskModal">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>任务标题</label>
                        <input type="text" id="taskTitle" placeholder="输入任务标题" maxlength="200">
                    </div>
                    <div class="form-group">
                        <label>优先级</label>
                        <div class="priority-select">
                            <label class="priority-option">
                                <input type="radio" name="priority" value="1">
                                <span class="priority-label high">高</span>
                            </label>
                            <label class="priority-option">
                                <input type="radio" name="priority" value="2" checked>
                                <span class="priority-label medium">中</span>
                            </label>
                            <label class="priority-option">
                                <input type="radio" name="priority" value="3">
                                <span class="priority-label low">低</span>
                            </label>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>描述（可选）</label>
                        <textarea id="taskDescription" placeholder="输入任务描述" rows="2" maxlength="500"></textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelAddTask">取消</button>
                    <button class="btn-save" id="confirmAddTask">添加</button>
                </div>
            </div>
        `;

        // 添加样式
        if (!document.getElementById('add-task-modal-styles')) {
            const styles = document.createElement('style');
            styles.id = 'add-task-modal-styles';
            styles.textContent = `
                .add-task-modal-overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(0, 0, 0, 0.5);
                    display: flex;
                    align-items: flex-end;
                    justify-content: center;
                    z-index: 1000;
                    animation: fadeIn 0.2s ease;
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                .add-task-modal {
                    background: var(--bg-secondary, #1C1C1E);
                    border-radius: 16px 16px 0 0;
                    width: 100%;
                    max-width: 400px;
                    max-height: 80vh;
                    display: flex;
                    flex-direction: column;
                    animation: slideUp 0.3s ease;
                }
                @keyframes slideUp {
                    from { transform: translateY(100%); }
                    to { transform: translateY(0); }
                }
                .modal-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 16px 20px;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
                    font-size: 17px;
                    font-weight: 600;
                }
                .modal-close {
                    width: 28px;
                    height: 28px;
                    border-radius: 50%;
                    border: none;
                    background: rgba(255, 255, 255, 0.1);
                    color: rgba(255, 255, 255, 0.9);
                    cursor: pointer;
                    font-size: 14px;
                }
                .modal-body {
                    flex: 1;
                    padding: 20px;
                    overflow-y: auto;
                }
                .form-group {
                    margin-bottom: 16px;
                }
                .form-group:last-child {
                    margin-bottom: 0;
                }
                .form-group label {
                    display: block;
                    font-size: 13px;
                    font-weight: 500;
                    color: rgba(255, 255, 255, 0.6);
                    margin-bottom: 6px;
                }
                .form-group input[type="text"],
                .form-group textarea {
                    width: 100%;
                    padding: 12px;
                    border-radius: 8px;
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    background: rgba(255, 255, 255, 0.05);
                    color: rgba(255, 255, 255, 0.95);
                    font-size: 16px;
                    font-family: inherit;
                    resize: none;
                }
                .form-group input:focus,
                .form-group textarea:focus {
                    outline: none;
                    border-color: var(--accent-blue, #0A84FF);
                }
                .priority-select {
                    display: flex;
                    gap: 12px;
                }
                .priority-option {
                    flex: 1;
                    cursor: pointer;
                }
                .priority-option input {
                    display: none;
                }
                .priority-label {
                    display: block;
                    padding: 10px;
                    text-align: center;
                    border-radius: 8px;
                    font-size: 14px;
                    font-weight: 500;
                    background: rgba(255, 255, 255, 0.05);
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    transition: all 0.2s ease;
                }
                .priority-option input:checked + .priority-label.high {
                    background: rgba(255, 69, 58, 0.2);
                    border-color: #FF453A;
                    color: #FF453A;
                }
                .priority-option input:checked + .priority-label.medium {
                    background: rgba(255, 159, 10, 0.2);
                    border-color: #FF9F0A;
                    color: #FF9F0A;
                }
                .priority-option input:checked + .priority-label.low {
                    background: rgba(48, 209, 88, 0.2);
                    border-color: #30D158;
                    color: #30D158;
                }
                .modal-footer {
                    display: flex;
                    gap: 12px;
                    padding: 16px 20px;
                    border-top: 1px solid rgba(255, 255, 255, 0.08);
                }
                .btn-cancel, .btn-save {
                    flex: 1;
                    padding: 12px;
                    border-radius: 8px;
                    border: none;
                    font-size: 16px;
                    font-weight: 500;
                    cursor: pointer;
                }
                .btn-cancel {
                    background: rgba(255, 255, 255, 0.1);
                    color: rgba(255, 255, 255, 0.9);
                }
                .btn-save {
                    background: var(--accent-red, #FF453A);
                    color: white;
                }
            `;
            document.head.appendChild(styles);
        }

        document.body.appendChild(modal);

        // 关闭函数
        function closeModal() {
            modal.style.animation = 'fadeIn 0.2s ease reverse';
            setTimeout(() => modal.remove(), 200);
        }

        // 事件绑定
        modal.querySelector('#closeAddTaskModal').addEventListener('click', closeModal);
        modal.querySelector('#cancelAddTask').addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });

        // ESC 键关闭
        const escHandler = (e) => {
            if (e.key === 'Escape') closeModal();
        };
        document.addEventListener('keydown', escHandler);
        modal.addEventListener('remove', () => {
            document.removeEventListener('keydown', escHandler);
        });

        // 添加任务
        modal.querySelector('#confirmAddTask').addEventListener('click', async () => {
            const title = modal.querySelector('#taskTitle').value.trim();
            const description = modal.querySelector('#taskDescription').value.trim();
            const priority = parseInt(modal.querySelector('input[name="priority"]:checked').value);

            if (!title) {
                alert('请输入任务标题');
                return;
            }

            try {
                // 构建任务数据，使用当前选中日期
                const [year, month, day] = selectedDate.split('-').map(Number);
                const dueDate = new Date(year, month - 1, day, 12, 0, 0);

                const taskData = {
                    title,
                    description,
                    priority,
                    status: 'todo',
                    due_date: dueDate.toISOString()
                };

                await Api.createTask(taskData);

                vibrate([30]);
                closeModal();

                // 重新加载并渲染
                await loadTasks();
                renderTasks();

            } catch (error) {
                alert('添加失败: ' + error.message);
            }
        });
    }

    // ========== 滚动同步 ==========
    // 侧边栏与内容区按比例同步滚动
    content.addEventListener('scroll', function() {
        const contentScrollTop = content.scrollTop;
        const contentScrollHeight = content.scrollHeight - content.clientHeight;

        if (contentScrollHeight <= 0) return;

        // 计算滚动比例
        const scrollRatio = contentScrollTop / contentScrollHeight;

        // 计算侧边栏对应的滚动位置
        const sidebarScrollHeight = sidebar.scrollHeight - sidebar.clientHeight;
        const sidebarScrollTop = scrollRatio * sidebarScrollHeight;

        // 直接设置侧边栏滚动位置（无动画）
        sidebar.scrollTop = sidebarScrollTop;
    });

    // ========== 键盘导航 ==========
    document.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const dateItems = document.querySelectorAll('.date-item');
            const currentIndex = Array.from(dateItems).findIndex(item => item.classList.contains('active'));

            if (e.key === 'ArrowUp' && currentIndex > 0) {
                dateItems[currentIndex].classList.remove('active');
                dateItems[currentIndex - 1].classList.add('active');
                selectedDate = dateItems[currentIndex - 1].getAttribute('data-date');
                scrollSidebarToActive(dateItems[currentIndex - 1]);
                renderTasks();
                vibrate([20]);
            } else if (e.key === 'ArrowDown' && currentIndex < dateItems.length - 1) {
                dateItems[currentIndex].classList.remove('active');
                dateItems[currentIndex + 1].classList.add('active');
                selectedDate = dateItems[currentIndex + 1].getAttribute('data-date');
                scrollSidebarToActive(dateItems[currentIndex + 1]);
                renderTasks();
                vibrate([20]);
            }
        }
    });

    // ========== 滚动侧边栏到指定元素 ==========
    function scrollSidebarToActive(targetItem) {
        if (!targetItem) return;
        const itemTop = targetItem.offsetTop;
        const itemHeight = targetItem.offsetHeight;
        const sidebarHeight = sidebar.clientHeight;
        sidebar.scrollTop = itemTop - (sidebarHeight / 2) + (itemHeight / 2);
    }

    // ========== 初始化 ==========
    updateMonthDisplay();
    generateDateRail();
    await loadTasks();
    renderTasks();

    console.log('Timeline View 已初始化');
    console.log('当前用户:', Auth.getUser());
});
