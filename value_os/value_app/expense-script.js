/**
 * Expense Script - 费用管理页面脚本
 * 负责费用列表加载、显示
 */

document.addEventListener('DOMContentLoaded', async function() {
    // ========== DOM 元素 ==========
    const backBtn = document.getElementById('backBtn');
    const prevMonthBtn = document.getElementById('prevMonth');
    const nextMonthBtn = document.getElementById('nextMonth');
    const monthDisplay = document.getElementById('monthDisplay');
    const expenseTitle = document.getElementById('expenseTitle');
    const dailyAmount = document.getElementById('dailyAmount');
    const floatingSummary = document.getElementById('floatingSummary');
    const spentAmount = document.getElementById('spentAmount');
    const budgetAmount = document.getElementById('budgetAmount');
    const budgetFill = document.getElementById('budgetFill');
    const expenseStream = document.getElementById('expenseStream');
    const dateRail = document.getElementById('dateRail');
    const addExpenseBtn = document.getElementById('addExpenseBtn');
    const actionMenu = document.getElementById('actionMenu');
    const editExpenseBtn = document.getElementById('editExpenseBtn');
    const deleteExpenseBtn = document.getElementById('deleteExpenseBtn');
    const expenseModal = document.getElementById('expenseModal');
    const closeExpenseModal = document.getElementById('closeExpenseModal');
    const cancelExpenseBtn = document.getElementById('cancelExpenseBtn');
    const saveExpenseBtn = document.getElementById('saveExpenseBtn');
    const expenseModalTitle = document.getElementById('expenseModalTitle');
    const expenseAmountInput = document.getElementById('expenseAmount');
    const expenseCategorySelect = document.getElementById('expenseCategory');
    const expenseRemarkInput = document.getElementById('expenseRemark');
    const budgetModal = document.getElementById('budgetModal');
    const closeBudgetModal = document.getElementById('closeBudgetModal');
    const cancelBudgetBtn = document.getElementById('cancelBudgetBtn');
    const saveBudgetBtn = document.getElementById('saveBudgetBtn');
    const budgetInput = document.getElementById('budgetInput');

    // ========== 状态 ==========
    let currentMonth = new Date();
    let selectedDate = getLocalDateString();
    let allExpenses = [];
    let dateItems = []; // 动态生成的日期项引用
    let selectedExpense = null; // 当前选中的费用（用于编辑/删除）
    let longPressTimer = null;
    let isLongPress = false;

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

    // ========== 按月预算存储 ==========
    function getMonthlyBudgetKey() {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth() + 1;
        return `monthlyBudget_${year}_${month}`;
    }

    function getMonthlyBudget() {
        // 优先读取当月预算，没有则读取默认预算
        const monthly = localStorage.getItem(getMonthlyBudgetKey());
        if (monthly) return parseFloat(monthly);
        const defaultBudget = localStorage.getItem('monthlyBudget_default');
        return defaultBudget ? parseFloat(defaultBudget) : 6000;
    }

    function setMonthlyBudget(amount) {
        localStorage.setItem(getMonthlyBudgetKey(), amount);
    }

    // ========== HTML 转义 ==========
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ========== 月份显示更新 ==========
    function updateMonthDisplay() {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth() + 1;
        monthDisplay.textContent = `${year}年${month}月`;
    }

    // ========== 加载费用列表（分页） ==========
    async function loadExpenses() {
        try {
            const expenses = [];
            let cursor = undefined;

            while (true) {
                const params = {};
                if (cursor) params.cursor = cursor;
                if (!cursor) params.take = 100;

                const res = await Api.getExpenses(params);
                const data = res.data?.data || [];
                expenses.push(...data);

                if (!res.data?.hasMore || !res.data?.nextCursor) break;
                cursor = res.data.nextCursor;
            }

            allExpenses = expenses;
            console.log('加载费用数:', allExpenses.length);
            renderExpenses();
            updateBudgetProgress();
            updateDateRail();
        } catch (error) {
            console.error('加载费用失败:', error);
        }
    }

    // ========== 格式化金额 ==========
    function formatCurrency(amount) {
        return '¥' + Number(amount).toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,');
    }

    // ========== 更新支出总额 ==========
    function updateDailyTotal(date) {
        const expenses = allExpenses.filter(exp => {
            if (!exp.spent_at) return false;
            const expDate = parseLocalDate(exp.spent_at);
            return expDate === date;
        });
        const total = expenses.reduce((sum, item) => sum + Number(item.amount), 0);
        dailyAmount.textContent = formatCurrency(total);
        return total;
    }

    // ========== 更新预算进度 ==========
    function updateBudgetProgress() {
        // 计算当月费用（只统计当前显示月份的费用）
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();

        const monthlyExpenses = allExpenses.filter(exp => {
            if (!exp.spent_at) return false;
            const expDate = new Date(exp.spent_at);
            return expDate.getFullYear() === year && expDate.getMonth() === month;
        });

        const monthlyTotal = monthlyExpenses.reduce((sum, item) => sum + Number(item.amount), 0);
        const percentage = Math.min((monthlyTotal / getMonthlyBudget()) * 100, 100);

        budgetFill.style.width = percentage + '%';

        if (percentage > 90) {
            budgetFill.style.background = 'linear-gradient(90deg, #FF5252 0%, #FF1744 100%)';
        } else if (percentage > 70) {
            budgetFill.style.background = 'linear-gradient(90deg, #FF9800 0%, #FF5722 100%)';
        } else {
            budgetFill.style.background = 'linear-gradient(90deg, #4CAF50 0%, #81C784 100%)';
        }

        spentAmount.textContent = formatCurrency(monthlyTotal);
        budgetAmount.textContent = formatCurrency(getMonthlyBudget());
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
        dateItems = [];

        // 获取今天日期
        const today = getLocalDateString();

        // 生成该月的所有日期
        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const dateStr = getLocalDateString(date);
            const isToday = dateStr === today;
            const isSelected = dateStr === selectedDate;

            const dateItem = document.createElement('div');
            dateItem.className = `date-item ${isToday ? 'today' : ''} ${isSelected ? 'active' : ''}`;
            dateItem.setAttribute('data-date', dateStr);
            dateItem.innerHTML = `
                <span class="date-num">${day}</span>
                <div class="expense-dot" style="opacity: 0.2;"></div>
            `;

            // 添加点击事件
            dateItem.addEventListener('click', function() {
                document.querySelectorAll('.date-item').forEach(i => i.classList.remove('active'));
                this.classList.add('active');
                selectedDate = this.getAttribute('data-date');
                updateExpenseHeader(selectedDate);
                renderExpenses();
                vibrate([30]);
            });

            dateRail.appendChild(dateItem);
            dateItems.push(dateItem);
        }

        // 更新有支出的日期标记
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

    // ========== 更新日期轨道（标记有支出的日期） ==========
    function updateDateRail() {
        // 获取有支出的日期
        const datesWithExpenses = new Map();
        allExpenses.forEach(exp => {
            if (exp.spent_at) {
                const date = parseLocalDate(exp.spent_at);
                const current = datesWithExpenses.get(date) || 0;
                datesWithExpenses.set(date, current + Number(exp.amount));
            }
        });

        // 更新日期项的支出标记
        dateItems.forEach(item => {
            const date = item.getAttribute('data-date');
            const amount = datesWithExpenses.get(date) || 0;
            const dot = item.querySelector('.expense-dot');
            if (amount > 0) {
                // 根据金额设置透明度
                const opacity = Math.min(0.3 + (amount / 1000) * 0.7, 1);
                dot.style.opacity = opacity;
                dot.style.backgroundColor = '#4CAF50';
                item.classList.add('has-expense');
            } else {
                dot.style.opacity = 0.2;
                dot.style.backgroundColor = '';
                item.classList.remove('has-expense');
            }
        });
    }

    // ========== 更新头部信息 ==========
    function updateExpenseHeader(date) {
        // 使用字符串解析避免时区问题（与 parseLocalDate 一致）
        const match = date.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!match) return;

        const year = parseInt(match[1]);
        const month = parseInt(match[2]);
        const day = parseInt(match[3]);

        const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
        const dateObj = new Date(year, month - 1, day);
        const weekday = weekdays[dateObj.getDay()];

        expenseTitle.textContent = `${month}月${day}日 ${weekday} 消费明细`;
    }

    // ========== 长按检测 ==========
    function handleLongPressStart(card, expense) {
        isLongPress = false;
        selectedExpense = expense;

        longPressTimer = setTimeout(() => {
            isLongPress = true;
            vibrate([50]);
            showActionMenu(card);
        }, 250);
    }

    function handleLongPressEnd() {
        if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
        }
        return isLongPress;
    }

    // ========== 显示操作菜单 ==========
    function showActionMenu(card) {
        const rect = card.getBoundingClientRect();
        actionMenu.style.top = rect.top + 'px';
        actionMenu.style.left = rect.left + 'px';
        actionMenu.style.width = rect.width + 'px';
        actionMenu.classList.add('active');
    }

    // ========== 隐藏操作菜单 ==========
    function hideActionMenu() {
        actionMenu.classList.remove('active');
        selectedExpense = null;
    }

    // ========== 显示费用 Modal ==========
    function showExpenseModal(mode = 'add', expense = null) {
        if (mode === 'edit' && expense) {
            expenseModalTitle.textContent = '编辑费用';
            expenseAmountInput.value = expense.amount;
            expenseCategorySelect.value = expense.category || '其他';
            expenseRemarkInput.value = expense.remark || '';
            selectedExpense = expense;
        } else {
            expenseModalTitle.textContent = '添加费用';
            expenseAmountInput.value = '';
            expenseCategorySelect.value = '餐饮';
            expenseRemarkInput.value = '';
            selectedExpense = null;
        }
        expenseModal.classList.add('active');
    }

    // ========== 隐藏费用 Modal ==========
    function hideExpenseModal() {
        expenseModal.classList.remove('active');
        expenseAmountInput.value = '';
        expenseCategorySelect.value = '餐饮';
        expenseRemarkInput.value = '';
        selectedExpense = null;
    }

    // ========== 添加费用 ==========
    async function addExpense() {
        const amount = parseFloat(expenseAmountInput.value);
        const category = expenseCategorySelect.value;
        const remark = expenseRemarkInput.value.trim();

        if (!amount || amount <= 0) {
            alert('请输入有效金额');
            return;
        }

        try {
            const expenseData = {
                amount,
                category,
                remark,
                spent_at: selectedDate + 'T12:00:00.000Z'
            };

            const res = await Api.createExpense(expenseData);
            if (res.data) {
                allExpenses.push(res.data);
                vibrate([30]);
                hideExpenseModal();
                renderExpenses();
                updateBudgetProgress();
                updateDateRail();
            }
        } catch (error) {
            alert('添加失败: ' + error.message);
        }
    }

    // ========== 更新费用 ==========
    async function updateExpense() {
        if (!selectedExpense) return;

        const amount = parseFloat(expenseAmountInput.value);
        const category = expenseCategorySelect.value;
        const remark = expenseRemarkInput.value.trim();

        if (!amount || amount <= 0) {
            alert('请输入有效金额');
            return;
        }

        try {
            const expenseData = {
                amount,
                category,
                remark
            };

            const res = await Api.updateExpense(selectedExpense.id, expenseData);
            if (res.data) {
                // 更新本地数据
                const index = allExpenses.findIndex(e => e.id === selectedExpense.id);
                if (index !== -1) {
                    allExpenses[index] = res.data;
                }
                vibrate([30]);
                hideExpenseModal();
                hideActionMenu();
                renderExpenses();
                updateBudgetProgress();
                updateDateRail();
            }
        } catch (error) {
            alert('更新失败: ' + error.message);
        }
    }

    // ========== 删除费用 ==========
    async function removeExpense() {
        if (!selectedExpense) return;

        if (!confirm('确定要删除这条费用记录吗？')) {
            return;
        }

        try {
            await Api.deleteExpense(selectedExpense.id);
            // 从本地数据移除
            allExpenses = allExpenses.filter(e => e.id !== selectedExpense.id);
            vibrate([30]);
            hideActionMenu();
            renderExpenses();
            updateBudgetProgress();
            updateDateRail();
        } catch (error) {
            alert('删除失败: ' + error.message);
        }
    }

    // ========== 渲染费用列表 ==========
    function renderExpenses() {
        const expensesForDate = allExpenses.filter(exp => {
            if (!exp.spent_at) return false;
            const expDate = parseLocalDate(exp.spent_at);
            return expDate === selectedDate;
        });

        expenseStream.innerHTML = '';

        if (expensesForDate.length === 0) {
            expenseStream.innerHTML = `
                <div class="no-expense-data" style="
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    padding: 60px 20px;
                    color: rgba(255,255,255,0.3);
                ">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="margin-bottom: 16px; opacity: 0.3;">
                        <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" stroke-width="2"/>
                        <path d="M14 2V8H20" stroke="currentColor" stroke-width="2"/>
                        <path d="M12 18V12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        <path d="M12 12L9 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                    <p style="font-size: 14pt;">暂无消费记录</p>
                </div>
            `;
            updateDailyTotal(selectedDate);
            return;
        }

        expensesForDate.forEach((expense, index) => {
            const card = document.createElement('div');
            card.className = 'expense-card';
            card.style.setProperty('--index', index);
            card.setAttribute('data-date', selectedDate);
            card.setAttribute('data-id', expense.id);

            // 转义用户输入防止 XSS
            const category = escapeHtml(expense.category || '其他');
            const remark = escapeHtml(expense.remark || '');
            // class 名称也需要转义
            const categoryClass = category.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '').toLowerCase() || 'other';
            const iconSvg = getCategoryIcon(category);

            card.innerHTML = `
                <div class="expense-icon ${categoryClass}">
                    ${iconSvg}
                </div>
                <div class="expense-info">
                    <h3 class="expense-category">${category}</h3>
                    <p class="expense-merchant">${remark || category || '消费'}</p>
                </div>
                <div class="expense-amount">${formatCurrency(expense.amount)}</div>
            `;

            // 长按事件
            card.addEventListener('touchstart', (e) => {
                handleLongPressStart(card, expense);
            }, { passive: true });

            card.addEventListener('touchend', (e) => {
                if (handleLongPressEnd()) {
                    e.preventDefault();
                }
            });

            card.addEventListener('touchmove', () => {
                if (longPressTimer) {
                    clearTimeout(longPressTimer);
                    longPressTimer = null;
                }
            });

            // 鼠标长按（用于桌面测试）
            card.addEventListener('mousedown', (e) => {
                handleLongPressStart(card, expense);
            });

            card.addEventListener('mouseup', (e) => {
                if (handleLongPressEnd()) {
                    e.preventDefault();
                }
            });

            card.addEventListener('mouseleave', () => {
                if (longPressTimer) {
                    clearTimeout(longPressTimer);
                    longPressTimer = null;
                }
            });

            expenseStream.appendChild(card);
        });

        updateDailyTotal(selectedDate);
    }

    // ========== 获取分类图标 ==========
    function getCategoryIcon(category) {
        const icons = {
            '餐饮': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M3 2V20C3 20.5304 3.21071 21.0391 3.58579 21.4142C3.96086 21.7893 4.46957 22 5 22H7C7.53043 22 8.03914 21.7893 8.41421 21.4142C8.78929 21.0391 9 20.5304 9 20V2" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
                <path d="M15 2V20C15 20.5304 15.2107 21.0391 15.5858 21.4142C15.9609 21.7893 16.4696 22 17 22H19C19.5304 22 20.0391 21.7893 20.4142 21.4142C20.7893 21.0391 21 20.5304 21 20V2" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
                <path d="M9 6H15" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
                <path d="M9 10H15" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
            </svg>`,
            '交通': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M5 17H19V20H5V17Z" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M19 17V10L17 6H7L5 10V17" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="7.5" cy="17.5" r="1.5" fill="rgba(255,255,255,0.6)"/>
                <circle cx="16.5" cy="17.5" r="1.5" fill="rgba(255,255,255,0.6)"/>
            </svg>`,
            '购物': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M6 2L3 6V20C3 20.5304 3.21071 21.0391 3.58579 21.4142C3.96086 21.7893 4.46957 22 5 22H19C19.5304 22 20.0391 21.7893 20.4142 21.4142C20.7893 21.0391 21 20.5304 21 20V6L18 2H6Z" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M3 6H21" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
                <path d="M16 10C16 11.0609 15.5786 12.0783 14.8284 12.8284C14.0783 13.5786 13.0609 14 12 14C10.9391 14 9.92172 13.5786 9.17157 12.8284C8.42143 12.0783 8 11.0609 8 10" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
            </svg>`,
            '娱乐': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="2" y="6" width="20" height="12" rx="2" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>
                <circle cx="12" cy="12" r="3" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>
                <path d="M6 12H4" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
                <path d="M20 12H18" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
            </svg>`,
            '医疗': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 6V18M6 12H18" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
                <circle cx="12" cy="12" r="9" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>
            </svg>`,
            '教育': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 14L3 10L12 6L21 10L12 14Z" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M5 10.5V17C5 18.1046 5.89543 19 7 19H9" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M19 10.5V17C19 18.1046 18.1046 19 17 19H15" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,
            '住房': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M3 21V10L12 3L21 10V21H15V14H9V21H3Z" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,
            '通讯': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="5" y="2" width="14" height="20" rx="2" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>
                <circle cx="12" cy="18" r="1" fill="rgba(255,255,255,0.6)"/>
                <path d="M9 6H15" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
            </svg>`,
            '日用': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 3C12 3 8 7 8 12C8 14.2091 9.79086 16 12 16C14.2091 16 16 14.2091 16 12C16 7 12 3 12 3Z" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M8 21H16" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
                <path d="M12 16V21" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
            </svg>`,
            '运动': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="12" cy="12" r="9" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>
                <path d="M12 7V12L15 15" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
            </svg>`,
            '旅行': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M21 10H17L14 16L10 10H3" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M21 10V17C21 18.1046 20.1046 19 19 19H17" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
                <circle cx="7" cy="18" r="2" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>
                <circle cx="17" cy="18" r="2" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>
            </svg>`,
            '其他': `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="12" cy="12" r="9" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>
                <path d="M9 12H15" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
            </svg>`
        };
        return icons[category] || icons['其他'];
    }

    // ========== 日期选择（已由 generateDateRail 中的事件处理） ==========
    // 注意：日期项的点击事件已在 generateDateRail 中绑定

    // ========== 月份切换 ==========
    prevMonthBtn.addEventListener('click', function() {
        currentMonth.setMonth(currentMonth.getMonth() - 1);
        updateMonthDisplay();
        generateDateRail();
        updateBudgetProgress();
        vibrate([20]);
    });

    nextMonthBtn.addEventListener('click', function() {
        currentMonth.setMonth(currentMonth.getMonth() + 1);
        updateMonthDisplay();
        generateDateRail();
        updateBudgetProgress();
        vibrate([20]);
    });

    // ========== 返回按钮 ==========
    backBtn.addEventListener('click', function() {
        vibrate([30]);
        window.location.href = 'interaction.html';
    });

    // ========== 键盘导航 ==========
    document.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const currentIndex = dateItems.findIndex(item => item.classList.contains('active'));

            if (e.key === 'ArrowUp' && currentIndex > 0) {
                dateItems[currentIndex].classList.remove('active');
                dateItems[currentIndex - 1].classList.add('active');
                selectedDate = dateItems[currentIndex - 1].getAttribute('data-date');
                updateExpenseHeader(selectedDate);
                renderExpenses();
                vibrate([20]);
            } else if (e.key === 'ArrowDown' && currentIndex < dateItems.length - 1) {
                dateItems[currentIndex].classList.remove('active');
                dateItems[currentIndex + 1].classList.add('active');
                selectedDate = dateItems[currentIndex + 1].getAttribute('data-date');
                updateExpenseHeader(selectedDate);
                renderExpenses();
                vibrate([20]);
            }
        }
    });

    // ========== FAB 添加按钮 ==========
    addExpenseBtn.addEventListener('click', () => {
        vibrate([20]);
        showExpenseModal('add');
    });

    // ========== 操作菜单按钮 ==========
    editExpenseBtn.addEventListener('click', () => {
        vibrate([20]);
        showExpenseModal('edit', selectedExpense);
    });

    deleteExpenseBtn.addEventListener('click', () => {
        removeExpense();
    });

    // ========== 点击其他区域隐藏操作菜单 ==========
    document.addEventListener('click', (e) => {
        if (actionMenu.classList.contains('active') && !actionMenu.contains(e.target)) {
            hideActionMenu();
        }
    });

    // ========== Modal 事件 ==========
    closeExpenseModal.addEventListener('click', () => {
        vibrate([20]);
        hideExpenseModal();
    });

    cancelExpenseBtn.addEventListener('click', () => {
        vibrate([20]);
        hideExpenseModal();
    });

    expenseModal.addEventListener('click', (e) => {
        if (e.target === expenseModal) {
            hideExpenseModal();
        }
    });

    saveExpenseBtn.addEventListener('click', () => {
        vibrate([20]);
        if (selectedExpense) {
            updateExpense();
        } else {
            addExpense();
        }
    });

    // ========== 预算长按编辑 ==========
    let budgetLongPressTimer = null;

    budgetAmount.addEventListener('touchstart', (e) => {
        budgetLongPressTimer = setTimeout(() => {
            vibrate([50]);
            showBudgetModal();
        }, 250);
    }, { passive: true });

    budgetAmount.addEventListener('touchend', () => {
        if (budgetLongPressTimer) {
            clearTimeout(budgetLongPressTimer);
            budgetLongPressTimer = null;
        }
    });

    budgetAmount.addEventListener('touchmove', () => {
        if (budgetLongPressTimer) {
            clearTimeout(budgetLongPressTimer);
            budgetLongPressTimer = null;
        }
    });

    // 鼠标长按（桌面测试）
    budgetAmount.addEventListener('mousedown', (e) => {
        budgetLongPressTimer = setTimeout(() => {
            vibrate([50]);
            showBudgetModal();
        }, 250);
    });

    budgetAmount.addEventListener('mouseup', () => {
        if (budgetLongPressTimer) {
            clearTimeout(budgetLongPressTimer);
            budgetLongPressTimer = null;
        }
    });

    budgetAmount.addEventListener('mouseleave', () => {
        if (budgetLongPressTimer) {
            clearTimeout(budgetLongPressTimer);
            budgetLongPressTimer = null;
        }
    });

    // ========== 预算 Modal ==========
    function showBudgetModal() {
        budgetInput.value = getMonthlyBudget();
        budgetModal.classList.add('active');
    }

    function hideBudgetModal() {
        budgetModal.classList.remove('active');
        budgetInput.value = '';
    }

    closeBudgetModal.addEventListener('click', () => {
        vibrate([20]);
        hideBudgetModal();
    });

    cancelBudgetBtn.addEventListener('click', () => {
        vibrate([20]);
        hideBudgetModal();
    });

    budgetModal.addEventListener('click', (e) => {
        if (e.target === budgetModal) {
            hideBudgetModal();
        }
    });

    saveBudgetBtn.addEventListener('click', () => {
        const newBudget = parseFloat(budgetInput.value) || 6000;
        if (newBudget <= 0) {
            alert('请输入有效金额');
            return;
        }
        setMonthlyBudget(newBudget);
        budgetAmount.textContent = formatCurrency(newBudget);
        updateBudgetProgress();
        vibrate([30]);
        hideBudgetModal();
    });

    // ========== 初始化 ==========
    updateMonthDisplay();
    generateDateRail();
    updateExpenseHeader(selectedDate);
    // 立即显示预算，不等待 API
    budgetAmount.textContent = formatCurrency(getMonthlyBudget());
    updateBudgetProgress();
    await loadExpenses();

    console.log('Expense View 已初始化');
    console.log('本月预算:', getMonthlyBudget());
});
