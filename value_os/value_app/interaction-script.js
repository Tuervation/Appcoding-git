/**
 * Interaction Script - Claude/DeepSeek 风格对话交互
 * 负责智能录入功能
 */

// ========== ChatManager Class ==========
class ChatManager {
    constructor() {
        this.messages = [];
        this.isProcessing = false;
        this.currentSessionId = null;
        this.chatStream = document.getElementById('chatStream');
        this.welcomeMessage = document.getElementById('welcomeMessage');
    }

    // 添加用户消息
    addUserMessage(text) {
        this.hideWelcome();
        const html = `
            <div class="message user" role="listitem">
                <div class="message-avatar" aria-hidden="true">👤</div>
                <div class="message-content text" role="log" aria-label="用户消息" aria-live="assertive">${this.escapeHtml(text)}</div>
            </div>
        `;
        this.appendMessage(html);
    }

    // 添加 AI 消息
    addAssistantMessage(content) {
        const html = `
            <div class="message assistant" role="listitem">
                <div class="message-avatar" aria-hidden="true">🤖</div>
                <div class="message-content text" role="log" aria-label="助手消息" aria-live="polite">${content}</div>
            </div>
        `;
        this.appendMessage(html);
    }

    // 添加思考过程
    addThinkingBlock(thinkingContent) {
        this.hideWelcome();
        const blockId = 'thinkingBlock_' + Date.now();
        const html = `
            <div class="message assistant" role="listitem">
                <div class="message-avatar" aria-hidden="true">🤖</div>
                <div class="thinking-block" id="${blockId}" role="status" aria-label="AI 思考中" aria-live="polite">
                    <div class="thinking-indicator">
                        <div class="thinking-dots">
                            <span></span><span></span><span></span>
                        </div>
                        <span>正在思考...</span>
                    </div>
                    <div class="thinking-content">
                        ${thinkingContent}
                    </div>
                </div>
            </div>
        `;
        this.appendMessage(html);
        const block = document.getElementById(blockId);
        console.log('[DEBUG] addThinkingBlock, blockId:', blockId, 'found:', !!block);
        return block;
    }

    // 更新思考内容
    updateThinkingContent(content) {
        const blocks = this.chatStream.querySelectorAll('.thinking-block');
        const block = blocks[blocks.length - 1]; // 获取最后一个
        console.log('[DEBUG] updateThinkingContent, blocks count:', blocks.length, 'last block:', block?.id);

        if (!block) return;

        const contentEl = block.querySelector('.thinking-content');
        const indicatorEl = block.querySelector('.thinking-indicator');

        if (contentEl) {
            contentEl.innerHTML = content;
            console.log('[DEBUG] content updated');
        }
        // 隐藏思考动画指示器
        if (indicatorEl) {
            indicatorEl.style.display = 'none';
            console.log('[DEBUG] indicator hidden');
        }
    }

    // 添加确认卡片
    addConfirmCard(data, sessionId, intent) {
        this.hideWelcome();

        // 将 intent 合并到 data 中
        const dataWithIntent = { ...data, intent };
        // 使用 data-* 属性存储，避免内联 JavaScript
        const dataAttr = `data-card-data="${encodeURIComponent(JSON.stringify(dataWithIntent))}"`;
        const sessionIdAttr = `data-session-id="${sessionId}"`;
        const intentAttr = `data-intent="${intent}"`;

        let cardContent = '';

        if (intent === 'TASK') {
            const priorityLabels = { 1: '高', 2: '中', 3: '低' };
            const priorityClass = { 1: 'priority-high', 2: 'priority-medium', 3: 'priority-low' };
            const priority = data.priority || 2;
            const dateStr = data.datetime ? this.formatDateTime(data.datetime) : '未设定时间';

            cardContent = `
                <div class="confirm-card" ${sessionIdAttr} ${intentAttr} ${dataAttr}>
                    <div class="confirm-card-header">
                        <span class="icon">📋</span>
                        <span>已为您解析以下内容：</span>
                    </div>
                    <div class="todo-item">
                        <div class="todo-checkbox checked"></div>
                        <div class="todo-info">
                            <div class="todo-title">${this.escapeHtml(data.title || '')}</div>
                            <div class="todo-meta">
                                <span class="todo-meta-item">
                                    <span class="icon">📅</span>
                                    <span>${dateStr}</span>
                                </span>
                                <span class="todo-meta-item ${priorityClass[priority]}">
                                    <span class="icon">🔴</span>
                                    <span>${priorityLabels[priority]}优先级</span>
                                </span>
                            </div>
                        </div>
                    </div>
                    <div class="todo-actions">
                        <button class="btn-confirm" aria-label="确认创建任务">✓ 确认</button>
                        <button class="btn-edit" aria-label="修改任务内容">✎ 修改</button>
                    </div>
                </div>
            `;
        } else if (intent === 'EXPENSE') {
            const amount = data.amount || 0;
            const category = data.category || '其他';
            const currency = data.currency || '¥';
            const dateStr = data.datetime ? this.formatDate(data.datetime) : '今天';

            cardContent = `
                <div class="confirm-card" ${sessionIdAttr} ${intentAttr} ${dataAttr}>
                    <div class="confirm-card-header">
                        <span class="icon">💰</span>
                        <span>已记录费用：</span>
                    </div>
                    <div class="todo-item">
                        <div class="todo-checkbox checked"></div>
                        <div class="todo-info">
                            <div class="todo-title">${currency}${amount} - ${this.escapeHtml(category)}</div>
                            <div class="todo-meta">
                                <span class="todo-meta-item">
                                    <span class="icon">📁</span>
                                    <span>${this.escapeHtml(data.content || '')}</span>
                                </span>
                                <span class="todo-meta-item">
                                    <span class="icon">📅</span>
                                    <span>${dateStr}</span>
                                </span>
                            </div>
                        </div>
                    </div>
                    <div class="todo-actions">
                        <button class="btn-confirm" aria-label="确认记录费用">✓ 确认</button>
                        <button class="btn-edit" aria-label="修改费用信息">✎ 修改</button>
                    </div>
                </div>
            `;
        } else if (intent === 'NOTE') {
            const title = data.title || '无标题';
            const tags = data.tags ? data.tags.join(', ') : '';

            cardContent = `
                <div class="confirm-card" ${sessionIdAttr} ${intentAttr} ${dataAttr}>
                    <div class="confirm-card-header">
                        <span class="icon">📝</span>
                        <span>已保存笔记：</span>
                    </div>
                    <div class="todo-item">
                        <div class="todo-checkbox checked"></div>
                        <div class="todo-info">
                            <div class="todo-title">${this.escapeHtml(title)}</div>
                            <div class="todo-meta">
                                <span class="todo-meta-item">
                                    <span class="icon">🏷️</span>
                                    <span>${tags || '无标签'}</span>
                                </span>
                            </div>
                        </div>
                    </div>
                    <div class="todo-actions">
                        <button class="btn-confirm" aria-label="确认保存笔记">✓ 确认</button>
                        <button class="btn-edit" aria-label="修改笔记内容">✎ 修改</button>
                    </div>
                </div>
            `;
        }

        this.appendMessage(`<div class="message assistant">${cardContent}</div>`);
    }

    // 事件处理：确认卡片按钮点击（使用事件委托）
    handleCardAction(event) {
        const btn = event.target.closest('button');
        if (!btn) return;

        const card = btn.closest('.confirm-card');
        if (!card) return;

        const sessionId = card.dataset.sessionId;
        const intent = card.dataset.intent;
        const dataStr = decodeURIComponent(card.dataset.cardData);
        const data = JSON.parse(dataStr);

        if (btn.classList.contains('btn-confirm')) {
            this.handleConfirm(sessionId, true);
        } else if (btn.classList.contains('btn-edit')) {
            this.handleEdit(sessionId, data);
        }
    }

    // 处理确认
    async handleConfirm(sessionId, confirmed, modifiedData = null) {
        // 找到卡片并设置加载状态
        const card = document.querySelector(`[data-session-id="${sessionId}"]`);
        const actions = card?.querySelector('.todo-actions');

        if (actions) {
            actions.innerHTML = '<span style="color: var(--text-tertiary);">处理中...</span>';
        }

        try {
            const result = await Api.confirmIngest(sessionId, confirmed, modifiedData);

            // 更新卡片状态
            if (card) {
                const actionsEl = card.querySelector('.todo-actions');
                if (actionsEl) {
                    actionsEl.innerHTML = '<span style="color: var(--accent-green);">✓ 已确认</span>';
                }
            }

            if (confirmed) {
                this.addAssistantMessage('✅ 已确认创建');
            } else {
                this.addAssistantMessage('已取消');
            }
        } catch (error) {
            // 恢复按钮状态
            if (actions) {
                actions.innerHTML = `
                    <button class="btn-confirm">✓ 确认</button>
                    <button class="btn-edit">✎ 修改</button>
                `;
            }
            this.addAssistantMessage('操作失败：' + error.message);
        }
    }

    // 处理编辑
    handleEdit(sessionId, data) {
        const intent = data.intent || 'TASK';
        let formContent = '';

        if (intent === 'TASK') {
            formContent = `
                <div class="edit-form-group">
                    <label>标题</label>
                    <input type="text" id="editTitle" value="${this.escapeHtml(data.title || '')}" required placeholder="请输入任务标题">
                </div>
                <div class="edit-form-group">
                    <label>时间</label>
                    <input type="datetime-local" id="editDateTime" value="${data.datetime ? data.datetime.slice(0, 16) : ''}">
                </div>
                <div class="edit-form-group">
                    <label>优先级 (1=高, 2=中, 3=低)</label>
                    <input type="number" id="editPriority" min="1" max="3" value="${data.priority || 2}" required>
                </div>
            `;
        } else if (intent === 'EXPENSE') {
            formContent = `
                <div class="edit-form-group">
                    <label>金额</label>
                    <input type="number" id="editAmount" value="${data.amount || 0}" min="0" step="0.01" required placeholder="请输入金额">
                </div>
                <div class="edit-form-group">
                    <label>分类</label>
                    <input type="text" id="editCategory" value="${this.escapeHtml(data.category || '')}" required placeholder="请输入分类">
                </div>
                <div class="edit-form-group">
                    <label>备注</label>
                    <input type="text" id="editRemark" value="${this.escapeHtml(data.content || '')}">
                </div>
            `;
        } else if (intent === 'NOTE') {
            formContent = `
                <div class="edit-form-group">
                    <label>标题</label>
                    <input type="text" id="editTitle" value="${this.escapeHtml(data.title || '')}" required placeholder="请输入笔记标题">
                </div>
                <div class="edit-form-group">
                    <label>内容</label>
                    <textarea id="editContent" rows="3" placeholder="请输入笔记内容">${this.escapeHtml(data.content || '')}</textarea>
                </div>
                <div class="edit-form-group">
                    <label>标签（逗号分隔）</label>
                    <input type="text" id="editTags" value="${(data.tags || []).join(', ')}" placeholder="标签1, 标签2">
                </div>
            `;
        }

        const dialogHtml = `
            <div class="edit-dialog" id="editDialog" role="dialog" aria-modal="true" aria-labelledby="editDialogTitle">
                <div class="edit-dialog-content">
                    <div class="edit-dialog-header">
                        <h3 id="editDialogTitle">修改内容</h3>
                        <button class="edit-dialog-close" aria-label="关闭对话框">✕</button>
                    </div>
                    <form id="editForm">
                        ${formContent}
                        <div class="edit-dialog-actions">
                            <button type="button" class="btn-cancel">取消</button>
                            <button type="submit" class="btn-save">保存</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', dialogHtml);

        // 绑定事件
        const dialog = document.getElementById('editDialog');
        const closeBtn = dialog.querySelector('.edit-dialog-close');
        const cancelBtn = dialog.querySelector('.btn-cancel');
        const form = dialog.querySelector('#editForm');

        closeBtn.addEventListener('click', () => this.closeEditDialog());
        cancelBtn.addEventListener('click', () => this.closeEditDialog());
        form.addEventListener('submit', (e) => this.submitEdit(e, sessionId, intent));

        // 焦点陷阱
        this.trapFocus(dialog);

        // 打开对话框时聚焦到第一个输入框
        const firstInput = dialog.querySelector('input, textarea');
        if (firstInput) {
            setTimeout(() => firstInput.focus(), 100);
        }
    }

    // 焦点陷阱
    trapFocus(element) {
        const focusableSelectors = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
        const focusableElements = element.querySelectorAll(focusableSelectors);
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        const handleTabKey = (e) => {
            if (e.key !== 'Tab') return;

            if (e.shiftKey) {
                if (document.activeElement === firstElement) {
                    e.preventDefault();
                    lastElement.focus();
                }
            } else {
                if (document.activeElement === lastElement) {
                    e.preventDefault();
                    firstElement.focus();
                }
            }
        };

        element.addEventListener('keydown', handleTabKey);

        // ESC 关闭对话框
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                element.removeEventListener('keydown', handleEsc);
                this.closeEditDialog();
            }
        };
        element.addEventListener('keydown', handleEsc);
    }

    closeEditDialog() {
        const dialog = document.getElementById('editDialog');
        if (dialog) {
            // 关闭前保存当前焦点元素
            const prevFocus = document.activeElement;
            dialog.remove();
            // 恢复焦点
            if (prevFocus && typeof prevFocus.focus === 'function') {
                prevFocus.focus();
            }
        }
    }

    submitEdit(event, sessionId, intent) {
        event.preventDefault();

        let modifiedData = { intent };

        if (intent === 'TASK') {
            const title = document.getElementById('editTitle').value.trim();
            const priority = parseInt(document.getElementById('editPriority').value) || 2;
            const datetime = document.getElementById('editDateTime').value;

            if (!title) {
                this.showEditError('editTitle', '请输入任务标题');
                return;
            }
            if (priority < 1 || priority > 3) {
                this.showEditError('editPriority', '优先级必须为 1、2 或 3');
                return;
            }

            modifiedData.title = title;
            modifiedData.datetime = datetime;
            modifiedData.priority = priority;
        } else if (intent === 'EXPENSE') {
            const amount = parseFloat(document.getElementById('editAmount').value);
            const category = document.getElementById('editCategory').value.trim();

            if (isNaN(amount) || amount < 0) {
                this.showEditError('editAmount', '金额必须为非负数');
                return;
            }
            if (!category) {
                this.showEditError('editCategory', '请输入分类');
                return;
            }

            modifiedData.amount = amount;
            modifiedData.category = category;
            modifiedData.content = document.getElementById('editRemark').value;
        } else if (intent === 'NOTE') {
            const title = document.getElementById('editTitle').value.trim();

            if (!title) {
                this.showEditError('editTitle', '请输入笔记标题');
                return;
            }

            modifiedData.title = title;
            modifiedData.content = document.getElementById('editContent').value;
            modifiedData.tags = document.getElementById('editTags').value.split(',').map(t => t.trim()).filter(t => t);
        }

        this.closeEditDialog();
        this.handleConfirm(sessionId, true, modifiedData);
    }

    // 显示编辑表单错误提示
    showEditError(inputId, message) {
        const input = document.getElementById(inputId);
        if (!input) return;

        // 移除已有的错误提示
        const existingError = input.parentNode.querySelector('.edit-error');
        if (existingError) existingError.remove();

        input.style.borderColor = 'var(--accent-red)';
        const errorEl = document.createElement('div');
        errorEl.className = 'edit-error';
        errorEl.style.cssText = 'color: var(--accent-red); font-size: 12px; margin-top: 4px;';
        errorEl.textContent = message;
        input.parentNode.appendChild(errorEl);

        input.addEventListener('input', function handler() {
            input.style.borderColor = '';
            const err = input.parentNode.querySelector('.edit-error');
            if (err) err.remove();
            input.removeEventListener('input', handler);
        });
    }

    // 隐藏欢迎消息
    hideWelcome() {
        if (this.welcomeMessage) {
            this.welcomeMessage.style.display = 'none';
        }
    }

    // 滚动到底部
    scrollToBottom() {
        this.chatStream.scrollTop = this.chatStream.scrollHeight;
    }

    // 追加消息
    appendMessage(html) {
        this.chatStream.insertAdjacentHTML('beforeend', html);
        this.scrollToBottom();
    }

    // HTML 转义
    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // 格式化日期时间
    formatDateTime(isoString) {
        if (!isoString) return '';
        const date = new Date(isoString);
        const month = date.getMonth() + 1;
        const day = date.getDate();
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        return `${month}月${day}日 ${hours}:${minutes}`;
    }

    // 格式化日期
    formatDate(isoString) {
        if (!isoString) return '';
        const date = new Date(isoString);
        const month = date.getMonth() + 1;
        const day = date.getDate();
        return `${month}月${day}日`;
    }
}

// ========== Global Variables ==========
let chatManager;
let isRecording = false;
let mediaRecorder = null;
let audioChunks = [];

// ========== DOM Ready ==========
document.addEventListener('DOMContentLoaded', function() {
    chatManager = new ChatManager();

    // DOM 元素
    const chatInput = document.getElementById('chatInput');
    const sendBtn = document.getElementById('sendBtn');
    const voiceBtn = document.getElementById('voiceBtn');
    const menuBtn = document.getElementById('menuBtn');
    const settingsBtn = document.getElementById('settingsBtn');
    const sideMenu = document.getElementById('sideMenu');
    const menuOverlay = document.getElementById('menuOverlay');
    const closeMenu = document.getElementById('closeMenu');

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

    // ========== 菜单功能 ==========
    function openMenu() {
        sideMenu.classList.add('open');
        menuOverlay.classList.add('active');
        vibrate([30]);
    }

    function closeMenuFn() {
        sideMenu.classList.remove('open');
        menuOverlay.classList.remove('active');
        vibrate([20]);
    }

    menuBtn.addEventListener('click', openMenu);
    closeMenu.addEventListener('click', closeMenuFn);
    menuOverlay.addEventListener('click', closeMenuFn);

    // ========== 设置按钮 ==========
    settingsBtn.addEventListener('click', function() {
        vibrate([30]);
        window.location.href = 'settings.html';
    });

    // ========== 输入框自动调整高度 ==========
    chatInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = Math.min(this.scrollHeight, 120) + 'px';
    });

    // ========== 快捷操作 ==========
    document.querySelectorAll('.quick-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const text = this.getAttribute('data-text');
            if (text) {
                chatInput.value = text;
                chatInput.focus();
                sendMessage();
            }
        });
    });

    // ========== 发送消息 ==========
    async function sendMessage() {
        const text = chatInput.value.trim();
        if (!text || chatManager.isProcessing) return;

        chatManager.isProcessing = true;
        sendBtn.disabled = true;

        // 1. 清空输入框
        chatInput.value = '';
        chatInput.style.height = 'auto';

        // 2. 添加用户消息
        chatManager.addUserMessage(text);

        // 3. 显示思考过程
        const startTime = Date.now();
        chatManager.addThinkingBlock(`
            <div class="line"><span class="label">📝 收到输入:</span><span class="value">${chatManager.escapeHtml(text.substring(0, 50))}${text.length > 50 ? '...' : ''}</span></div>
        `);

        try {
            // 4. 调用 API
            const result = await Api.ingestText(text, chatManager.currentSessionId);
            handleAIResponse(result, startTime);
        } catch (error) {
            chatManager.updateThinkingContent(`<div class="line"><span class="label" style="color: var(--accent-red);">❌ 错误:</span><span class="value">${error.message}</span></div>`);
            setTimeout(() => {
                chatManager.addAssistantMessage('抱歉，处理时出现了错误：' + error.message);
            }, 1000);
        } finally {
            chatManager.isProcessing = false;
            sendBtn.disabled = false;
        }
    }

    // ========== 发送按钮点击 ==========
    sendBtn.addEventListener('click', sendMessage);

    // ========== 输入框键盘事件 ==========
    chatInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    // ========== 语音输入 ==========
    voiceBtn.addEventListener('click', async function() {
        if (isRecording) {
            stopRecording();
        } else {
            await startRecording();
        }
    });

    async function startRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];

            mediaRecorder.ondataavailable = (e) => {
                audioChunks.push(e.data);
            };

            mediaRecorder.onstop = async () => {
                const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                stream.getTracks().forEach(track => track.stop());
                await uploadAudio(audioBlob);
            };

            mediaRecorder.start();
            isRecording = true;
            voiceBtn.classList.add('recording');
            voiceBtn.textContent = '⏹';
            vibrate([50]);

        } catch (error) {
            console.error('无法访问麦克风:', error);
            chatManager.addAssistantMessage('无法访问麦克风，请检查权限设置');
        }
    }

    function stopRecording() {
        if (mediaRecorder && isRecording) {
            mediaRecorder.stop();
            isRecording = false;
            voiceBtn.classList.remove('recording');
            voiceBtn.textContent = '🎤';
            vibrate([50]);
        }
    }

    async function uploadAudio(blob) {
        chatManager.addUserMessage('🎤 语音输入处理中...');
        const startTime = Date.now();
        chatManager.addThinkingBlock(`
            <div class="line"><span class="label">🎤 正在识别语音...</span></div>
        `);

        try {
            const result = await Api.ingestAudio(blob);
            const transcript = result.data?.transcript || '';

            // 更新用户消息为转写文本
            chatManager.addAssistantMessage(`🎤 转写结果: ${transcript}`);

            if (transcript) {
                handleAIResponse(result, startTime);
            }
        } catch (error) {
            chatManager.updateThinkingContent(`<div class="line"><span class="label" style="color: var(--accent-red);">❌ 识别失败:</span><span class="value">${error.message}</span></div>`);
        }
    }

    // ========== AI 响应处理 ==========
    function handleAIResponse(result, startTime) {
        const elapsed = Math.round((Date.now() - startTime) / 100) / 10;
        const { intent, data, need_confirmation, session_id, parsed_data } = result.data;

        // 当 need_confirmation 为 true 时，数据在 parsed_data 中
        const actualData = need_confirmation ? parsed_data : data;
        chatManager.currentSessionId = session_id;

        if (need_confirmation) {
            // 需要确认 - 显示确认卡片
            const thinkingHtml = `
                <div class="line"><span class="label">✅ 解析完成</span><span class="value" style="color: var(--text-tertiary);">(${elapsed}s)</span></div>
                <div class="line"><span class="label">📋 意图:</span><span class="value">${getIntentLabel(intent)}</span></div>
            `;
            chatManager.updateThinkingContent(thinkingHtml);

            setTimeout(() => {
                chatManager.addConfirmCard(actualData, session_id, intent);
            }, 500);
        } else {
            // 不需要确认 - 直接创建并显示结果
            const thinkingHtml = `
                <div class="line"><span class="label">✅ 已完成</span><span class="value" style="color: var(--text-tertiary);">(${elapsed}s)</span></div>
            `;
            chatManager.updateThinkingContent(thinkingHtml);

            setTimeout(() => {
                chatManager.addAssistantMessage(formatSuccessMessage(intent, actualData));
            }, 500);
        }
    }

    function getIntentLabel(intent) {
        const labels = {
            'TASK': '任务',
            'EXPENSE': '费用',
            'NOTE': '笔记',
            'UNKNOWN': '未知'
        };
        return labels[intent] || intent;
    }

    function formatSuccessMessage(intent, data) {
        switch (intent) {
            case 'TASK':
                const dateStr = data.due_date ? chatManager.formatDateTime(data.due_date) : '未设定时间';
                return `✅ 已创建任务「${data.title}」\n📅 ${dateStr}`;
            case 'EXPENSE':
                return `💰 已记录费用「${data.category}」${data.currency || '¥'}${data.amount}`;
            case 'NOTE':
                return `📝 已保存笔记「${data.title}」`;
            default:
                return '已处理完成';
        }
    }

    // ========== 确认卡片事件委托 ==========
    document.getElementById('chatStream').addEventListener('click', (e) => {
        chatManager.handleCardAction(e);
    });

    // ========== 虚拟键盘处理 ==========
    function handleVisualViewport() {
        const viewport = window.visualViewport;
        if (!viewport) return;

        const chatInputArea = document.querySelector('.chat-input-area');
        if (!chatInputArea) return;

        // 键盘弹出时，visualViewport.height 会变小
        const viewportHeight = viewport.height;
        const offsetTop = viewport.offsetTop;

        // 设置 padding-bottom 来避免输入框被键盘遮挡
        const keyboardHeight = window.innerHeight - viewportHeight - offsetTop;
        if (keyboardHeight > 0) {
            chatInputArea.style.paddingBottom = `${keyboardHeight + 12}px`;
            chatInputArea.style.position = 'relative';
            chatInputArea.style.zIndex = '10';
        } else {
            chatInputArea.style.paddingBottom = '';
            chatInputArea.style.position = '';
            chatInputArea.style.zIndex = '';
        }
    }

    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', handleVisualViewport);
        window.visualViewport.addEventListener('scroll', handleVisualViewport);
    }

    // ========== 初始化 ==========
    chatInput.focus();

    console.log('ValueOS Interaction Page initialized');
    console.log('当前用户:', Auth.getUser());
});
