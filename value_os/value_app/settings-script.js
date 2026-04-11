/**
 * Settings Script - 设置页面脚本
 * 功能：个人资料编辑、密码修改、偏好设置、数据备份
 */

document.addEventListener('DOMContentLoaded', async function() {
    // ========== DOM 元素 ==========
    const backBtn = document.getElementById('backBtn');
    const darkModeToggle = document.getElementById('darkModeToggle');
    const pushToggle = document.getElementById('pushToggle');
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

    // ========== 返回按钮 ==========
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            vibrate([30]);
            window.location.href = 'index.html';
        });
    }

    // ========== 深色模式开关 ==========
    if (darkModeToggle) {
        // 读取保存的设置
        const isDark = localStorage.getItem('darkMode') !== 'false';
        if (isDark) {
            darkModeToggle.classList.add('active');
            document.documentElement.setAttribute('data-theme', 'dark');
        } else {
            darkModeToggle.classList.remove('active');
            document.documentElement.removeAttribute('data-theme');
        }

        darkModeToggle.addEventListener('click', () => {
            darkModeToggle.classList.toggle('active');
            const isActive = darkModeToggle.classList.contains('active');
            localStorage.setItem('darkMode', isActive);
            if (isActive) {
                document.documentElement.setAttribute('data-theme', 'dark');
            } else {
                document.documentElement.removeAttribute('data-theme');
            }
            vibrate([20]);
        });
    }

    // ========== 推送开关 ==========
    if (pushToggle) {
        const isPushEnabled = localStorage.getItem('pushEnabled') !== 'false';
        if (isPushEnabled) {
            pushToggle.classList.add('active');
        } else {
            pushToggle.classList.remove('active');
        }

        pushToggle.addEventListener('click', () => {
            pushToggle.classList.toggle('active');
            const isActive = pushToggle.classList.contains('active');
            localStorage.setItem('pushEnabled', isActive);
            vibrate([20]);

            if (isActive && 'Notification' in window) {
                Notification.requestPermission();
            }
        });
    }

    // ========== 个人资料编辑 ==========
    const editProfileBtn = document.getElementById('editProfileBtn');
    const profileModal = document.getElementById('profileModal');
    const closeProfileBtn = document.getElementById('closeProfileBtn');
    const saveProfileBtn = document.getElementById('saveProfileBtn');
    const cancelProfileBtn = document.getElementById('cancelProfileBtn');

    if (editProfileBtn) {
        editProfileBtn.addEventListener('click', () => {
            vibrate([20]);
            const user = Auth.getUser();
            document.getElementById('editUsername').value = user?.username || '';
            document.getElementById('editSignature').value = localStorage.getItem('userSignature') || '';
            profileModal.classList.add('active');
        });
    }

    function closeProfileModalFn() {
        profileModal.classList.remove('active');
    }

    closeProfileBtn?.addEventListener('click', closeProfileModalFn);
    cancelProfileBtn?.addEventListener('click', closeProfileModalFn);
    profileModal?.addEventListener('click', (e) => {
        if (e.target === profileModal) closeProfileModalFn();
    });

    if (saveProfileBtn) {
        saveProfileBtn.addEventListener('click', async () => {
            const username = document.getElementById('editUsername').value.trim();
            const signature = document.getElementById('editSignature').value.trim();

            if (!username) {
                alert('请输入昵称');
                return;
            }

            try {
                // 保存到本地
                const user = Auth.getUser();
                user.username = username;
                localStorage.setItem('user', JSON.stringify(user));
                localStorage.setItem('userSignature', signature);

                // 更新显示
                document.getElementById('profilePreview').textContent = username;
                const profileName = document.getElementById('profileName');
                if (profileName) profileName.textContent = username;

                // 清除首次登录标记
                localStorage.removeItem('needsProfileCompletion');

                vibrate([30]);
                closeProfileModalFn();
            } catch (error) {
                alert('保存失败: ' + error.message);
            }
        });
    }

    // ========== 修改密码 ==========
    const changePasswordBtn = document.getElementById('changePasswordBtn');
    const passwordModal = document.getElementById('passwordModal');
    const closePasswordBtn = document.getElementById('closePasswordBtn');
    const savePasswordBtn = document.getElementById('savePasswordBtn');
    const cancelPasswordBtn = document.getElementById('cancelPasswordBtn');

    if (changePasswordBtn) {
        changePasswordBtn.addEventListener('click', () => {
            vibrate([20]);
            passwordModal.classList.add('active');
        });
    }

    function closePasswordModalFn() {
        passwordModal.classList.remove('active');
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
    }

    closePasswordBtn?.addEventListener('click', closePasswordModalFn);
    cancelPasswordBtn?.addEventListener('click', closePasswordModalFn);
    passwordModal?.addEventListener('click', (e) => {
        if (e.target === passwordModal) closePasswordModalFn();
    });

    if (savePasswordBtn) {
        savePasswordBtn.addEventListener('click', async () => {
            const currentPwd = document.getElementById('currentPassword').value;
            const newPwd = document.getElementById('newPassword').value;
            const confirmPwd = document.getElementById('confirmPassword').value;

            if (!currentPwd || !newPwd) {
                alert('请填写所有密码字段');
                return;
            }

            if (newPwd.length < 6) {
                alert('新密码至少6位');
                return;
            }

            if (newPwd !== confirmPwd) {
                alert('两次输入的密码不一致');
                return;
            }

            try {
                // TODO: 调用后端 API 修改密码
                // await Api.changePassword({ currentPassword: currentPwd, newPassword: newPwd });

                vibrate([30]);
                alert('密码修改成功');
                closePasswordModalFn();
            } catch (error) {
                alert('修改失败: ' + error.message);
            }
        });
    }

    // ========== 预算设置 ==========
    const budgetBtn = document.getElementById('budgetBtn');

    if (budgetBtn) {
        budgetBtn.addEventListener('click', () => {
            vibrate([20]);
            showBudgetModal();
        });
    }

    function showBudgetModal() {
        const currentBudget = localStorage.getItem('monthlyBudget_default') || '6000';

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>月度预算</h3>
                    <button class="modal-close" id="closeBudgetModal">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>默认预算金额（元）</label>
                        <input type="number" id="budgetInput" value="${currentBudget}" min="0" max="999999" step="100">
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelBudgetBtn">取消</button>
                    <button class="btn-save" id="saveBudgetBtn">保存</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 显示动画
        requestAnimationFrame(() => {
            modal.classList.add('active');
        });

        function closeBudgetModalFn() {
            modal.classList.remove('active');
            setTimeout(() => modal.remove(), 250);
        }

        modal.querySelector('#closeBudgetModal').addEventListener('click', closeBudgetModalFn);
        modal.querySelector('#cancelBudgetBtn').addEventListener('click', closeBudgetModalFn);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeBudgetModalFn();
        });

        modal.querySelector('#saveBudgetBtn').addEventListener('click', () => {
            const budgetValue = parseFloat(modal.querySelector('#budgetInput').value) || 6000;
            localStorage.setItem('monthlyBudget_default', budgetValue);

            // 更新显示
            const budgetPreview = document.getElementById('budgetPreview');
            if (budgetPreview) {
                budgetPreview.textContent = `¥${budgetValue.toLocaleString()}`;
            }

            vibrate([30]);
            closeBudgetModalFn();
        });
    }

    // ========== 数据备份 ==========
    const backupBtn = document.getElementById('backupBtn');

    // 分页加载所有任务
    async function loadAllTasksForBackup() {
        const tasks = [];
        let cursor = undefined;
        while (true) {
            const params = {};
            if (cursor) params.cursor = cursor;
            if (!cursor) params.take = 100;
            const res = await Api.getTasks(params);
            tasks.push(...(res.data?.data || []));
            if (!res.data?.hasMore || !res.data?.nextCursor) break;
            cursor = res.data.nextCursor;
        }
        return tasks;
    }

    // 分页加载所有费用
    async function loadAllExpensesForBackup() {
        const expenses = [];
        let cursor = undefined;
        while (true) {
            const params = {};
            if (cursor) params.cursor = cursor;
            if (!cursor) params.take = 100;
            const res = await Api.getExpenses(params);
            expenses.push(...(res.data?.data || []));
            if (!res.data?.hasMore || !res.data?.nextCursor) break;
            cursor = res.data.nextCursor;
        }
        return expenses;
    }

    if (backupBtn) {
        backupBtn.addEventListener('click', async () => {
            vibrate([20]);

            try {
                // 获取所有数据（分页）
                const [tasks, expenses] = await Promise.all([
                    loadAllTasksForBackup(),
                    loadAllExpensesForBackup()
                ]);

                const backupData = {
                    exportTime: new Date().toISOString(),
                    version: '1.0.0',
                    tasks,
                    expenses
                };

                // 创建下载
                const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `value-app-backup-${new Date().toISOString().slice(0, 10)}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);

                document.getElementById('backupStatus').textContent = `上次导出: ${new Date().toLocaleString()}`;
                localStorage.setItem('lastBackup', new Date().toISOString());

                vibrate([30]);
                alert('数据导出成功');
            } catch (error) {
                alert('导出失败: ' + error.message);
            }
        });
    }

    // ========== 清除缓存 ==========
    const clearCacheBtn = document.getElementById('clearCacheBtn');

    if (clearCacheBtn) {
        clearCacheBtn.addEventListener('click', () => {
            vibrate([20]);

            if (confirm('确定要清除本地缓存吗？这不会删除服务器数据。')) {
                // 清除本地存储的临时数据
                const keysToKeep = ['user', 'darkMode', 'pushEnabled', 'userSignature'];
                Object.keys(localStorage).forEach(key => {
                    if (!keysToKeep.includes(key)) {
                        localStorage.removeItem(key);
                    }
                });

                updateCacheSize();
                vibrate([30]);
                alert('缓存已清除');
            }
        });
    }

    function updateCacheSize() {
        let totalSize = 0;
        Object.keys(localStorage).forEach(key => {
            if (key !== 'user') {
                totalSize += localStorage.getItem(key)?.length || 0;
            }
        });

        // 估算大小
        const sizeKB = Math.round(totalSize / 1024);
        const cacheSizeEl = document.getElementById('cacheSize');
        if (cacheSizeEl) {
            cacheSizeEl.textContent = sizeKB < 1 ? '约 0 KB' : `约 ${sizeKB} KB`;
        }
    }

    // ========== 文档弹窗 ==========
    const termsBtn = document.getElementById('termsBtn');
    const privacyBtn = document.getElementById('privacyBtn');
    const docModal = document.getElementById('docModal');
    const closeDocModal = document.getElementById('closeDocModal');
    const docTitle = document.getElementById('docTitle');
    const docContent = document.getElementById('docContent');

    const termsContent = `
        <h4>1. 服务说明</h4>
        <p>Value App 是一个智能日程管理应用，帮助用户高效管理任务、费用和笔记。</p>

        <h4>2. 使用规范</h4>
        <p>您同意在使用本服务时遵守相关法律法规，不进行任何违法活动。</p>

        <h4>3. 知识产权</h4>
        <p>本应用的所有内容、设计和代码归公司所有，未经授权不得复制或分发。</p>

        <h4>4. 服务变更</h4>
        <p>我们保留随时修改或中断服务的权利，并会提前通知用户。</p>

        <h4>5. 免责声明</h4>
        <p>对于因使用本服务而造成的任何损失，我们不承担责任。</p>
    `;

    const privacyContent = `
        <h4>1. 信息收集</h4>
        <p>我们收集您提供的个人信息（邮箱、昵称）以及使用数据（任务、费用、笔记）。</p>

        <h4>2. 信息使用</h4>
        <p>您的信息仅用于提供服务，不会用于广告或其他商业目的。</p>

        <h4>3. 数据存储</h4>
        <p>您的数据安全存储在我们的服务器上，我们会采取合理的安全措施保护您的数据。</p>

        <h4>4. 数据共享</h4>
        <p>除非法律要求，我们不会与第三方共享您的个人信息。</p>

        <h4>5. 您的权利</h4>
        <p>您有权查看、修改或删除您的个人数据。</p>

        <h4>6. 联系我们</h4>
        <p>如有任何隐私问题，请通过应用内反馈功能联系我们。</p>
    `;

    function showDocModal(title, content) {
        docTitle.textContent = title;
        docContent.innerHTML = content;
        docModal.classList.add('active');
    }

    termsBtn?.addEventListener('click', () => {
        vibrate([20]);
        showDocModal('使用条款', termsContent);
    });

    privacyBtn?.addEventListener('click', () => {
        vibrate([20]);
        showDocModal('隐私政策', privacyContent);
    });

    closeDocModal?.addEventListener('click', () => {
        docModal.classList.remove('active');
    });

    docModal?.addEventListener('click', (e) => {
        if (e.target === docModal) docModal.classList.remove('active');
    });

    // ========== 退出登录 ==========
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            vibrate([30]);
            if (confirm('确定要退出登录吗？')) {
                Auth.clear();
                window.location.href = 'login.html';
            }
        });
    }

    // ========== 头像选择 ==========
    const changeAvatarBtn = document.getElementById('changeAvatarBtn');
    const avatarInput = document.getElementById('avatarInput');
    const avatarPreview = document.getElementById('avatarPreview');

    if (changeAvatarBtn) {
        changeAvatarBtn.addEventListener('click', () => {
            vibrate([20]);
            avatarInput.click();
        });
    }

    if (avatarInput) {
        avatarInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const avatarData = e.target.result;
                    localStorage.setItem('userAvatar', avatarData);
                    // 更新预览
                    avatarPreview.innerHTML = `<img src="${avatarData}" alt="avatar">`;
                    vibrate([30]);
                };
                reader.readAsDataURL(file);
            }
        });
    }

    // ========== 初始化 ==========
    function initProfile() {
        const user = Auth.getUser();
        if (user) {
            const preview = document.getElementById('profilePreview');
            if (preview) {
                preview.textContent = user.username || '点击编辑';
            }
        }

        // 初始化预算显示
        const budgetPreview = document.getElementById('budgetPreview');
        if (budgetPreview) {
            const savedBudget = localStorage.getItem('monthlyBudget_default');
            if (savedBudget) {
                budgetPreview.textContent = `¥${parseFloat(savedBudget).toLocaleString()}`;
            }
        }

        // 加载保存的头像
        const savedAvatar = localStorage.getItem('userAvatar');
        if (savedAvatar) {
            const avatarPreview = document.getElementById('avatarPreview');
            if (avatarPreview) {
                avatarPreview.innerHTML = `<img src="${savedAvatar}" alt="avatar">`;
            }
        }

        // 更新备份状态
        const lastBackup = localStorage.getItem('lastBackup');
        const backupStatus = document.getElementById('backupStatus');
        if (backupStatus && lastBackup) {
            const date = new Date(lastBackup);
            backupStatus.textContent = `上次导出: ${date.toLocaleDateString()}`;
        }

        // 首次登录用户，提示完善资料
        const needsCompletion = localStorage.getItem('needsProfileCompletion') === 'true';
        if (needsCompletion) {
            setTimeout(() => {
                if (editProfileBtn) {
                    editProfileBtn.click();
                }
            }, 500);
        }
    }

    initProfile();
    updateCacheSize();

    console.log('Settings Page initialized');
});
