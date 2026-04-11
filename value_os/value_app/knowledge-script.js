/**
 * Knowledge Script - 知识管理页面脚本
 * 负责笔记列表加载、显示、搜索、创建、编辑和删除
 */

document.addEventListener('DOMContentLoaded', async function() {
    // ========== DOM 元素 ==========
    const tagSlider = document.getElementById('tagSlider');
    const backBtn = document.getElementById('backBtn');
    const searchBtn = document.getElementById('searchBtn');
    const masonryGrid = document.getElementById('masonryGrid');
    const addNoteBtn = document.getElementById('addNoteBtn');

    // ========== 状态 ==========
    let currentTag = 'all';
    let allNotes = [];
    let tagItems = [];
    let isLoading = false;
    let searchMode = false;
    let searchResults = [];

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

    // ========== HTML 转义 ==========
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ========== 显示加载状态 ==========
    function showLoading() {
        masonryGrid.innerHTML = `
            <div class="loading-state">
                <div class="loading-spinner"></div>
                <span class="loading-text">加载中...</span>
            </div>
        `;
    }

    // ========== 显示错误状态 ==========
    function showError(message, onRetry) {
        masonryGrid.innerHTML = `
            <div class="error-state">
                <div class="error-icon">😔</div>
                <div class="error-title">加载失败</div>
                <div class="error-message">${escapeHtml(message || '请检查网络连接')}</div>
                ${onRetry ? '<button class="btn-retry" id="retryBtn">重试</button>' : ''}
            </div>
        `;
        if (onRetry) {
            const retryBtn = document.getElementById('retryBtn');
            retryBtn?.addEventListener('click', onRetry);
        }
    }

    // ========== 加载笔记列表（分页） ==========
    async function loadNotes(showLoadingState = true) {
        if (isLoading) return;
        isLoading = true;

        if (showLoadingState) {
            showLoading();
        }

        const maxRetries = 3;
        let retryCount = 0;

        while (retryCount < maxRetries) {
            try {
                const notes = [];
                let cursor = undefined;

                while (true) {
                    const params = {};
                    if (cursor) params.cursor = cursor;
                    if (!cursor) params.take = 100;

                    const res = await Api.getNotes(params);
                    const data = res.data?.data || [];
                    notes.push(...data);

                    if (!res.data?.hasMore || !res.data?.nextCursor) break;
                    cursor = res.data.nextCursor;
                }

                allNotes = notes;
                console.log('加载笔记数:', allNotes.length);
                searchMode = false;
                searchResults = [];
                generateTags();
                renderNotes();
                isLoading = false;
                return;

            } catch (error) {
                retryCount++;
                console.error(`加载笔记失败 (尝试 ${retryCount}/${maxRetries}):`, error);

                if (retryCount >= maxRetries) {
                    isLoading = false;
                    showError(error.message, () => loadNotes(true));
                    return;
                }

                await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
            }
        }
    }

    // ========== 生成标签 ==========
    function generateTags() {
        const tagSet = new Set();
        allNotes.forEach(note => {
            if (note.tags && Array.isArray(note.tags)) {
                note.tags.forEach(tag => tagSet.add(tag));
            }
        });

        tagSlider.innerHTML = '';
        tagItems = [];

        // 全部标签
        const allTag = createTagElement('all', '全部', currentTag === 'all');
        tagSlider.appendChild(allTag);

        // 其他标签
        Array.from(tagSet).sort().forEach(tag => {
            const el = createTagElement(tag, `#${tag}`, currentTag === tag);
            tagSlider.appendChild(el);
        });
    }

    function createTagElement(tag, label, isActive) {
        const el = document.createElement('div');
        el.className = `tag-item ${isActive ? 'active' : ''}`;
        el.setAttribute('data-tag', tag);
        el.innerHTML = `<span>${escapeHtml(label)}</span>`;
        el.addEventListener('click', () => selectTag(tag, el));
        return el;
    }

    // ========== 选择标签 ==========
    function selectTag(tag, element) {
        tagItems.forEach(t => t.classList.remove('active'));
        element.classList.add('active');
        currentTag = tag;
        searchMode = false;
        searchResults = [];
        renderNotes();
        vibrate([30]);
    }

    // ========== 渲染笔记列表 ==========
    function renderNotes() {
        const displayNotes = searchMode ? searchResults :
            (currentTag === 'all' ? allNotes : allNotes.filter(note =>
                note.tags && note.tags.includes(currentTag)));

        if (displayNotes.length === 0) {
            const emptyMessage = searchMode ? '未找到相关笔记' : '暂无笔记';
            const icon = searchMode ? '🔍' : '📝';
            masonryGrid.innerHTML = `
                <div class="error-state">
                    <div class="error-icon">${icon}</div>
                    <div class="error-title">${emptyMessage}</div>
                    ${searchMode ? '<div class="error-message">尝试其他关键词</div>' : '<div class="error-message">点击右下角按钮创建笔记</div>'}
                </div>
            `;
            return;
        }

        masonryGrid.innerHTML = '';

        displayNotes.forEach((note, index) => {
            const card = document.createElement('div');
            card.className = 'note-card';
            card.style.setProperty('--index', index);

            const date = note.created_at ? new Date(note.created_at) : new Date();
            const dateStr = `${date.getMonth() + 1}月${date.getDate()}日`;
            const wordCount = note.content ? note.content.length : 0;

            card.innerHTML = `
                <div class="note-content">
                    <h3 class="note-title">${escapeHtml(note.title || '无标题')}</h3>
                    <p class="note-summary">${escapeHtml(note.summary || note.content?.substring(0, 80) || '')}</p>
                </div>
                <div class="note-footer">
                    <span class="note-date">${dateStr}</span>
                    <div class="note-meta">
                        <span class="word-count">${wordCount} 字</span>
                    </div>
                </div>
            `;

            // 短按查看详情
            let pressTimer;
            let isLongPress = false;

            card.addEventListener('touchstart', (e) => {
                isLongPress = false;
                pressTimer = setTimeout(() => {
                    isLongPress = true;
                    vibrate([50]);
                    showNoteMenu(note, card);
                }, 500);
            });

            card.addEventListener('touchend', (e) => {
                clearTimeout(pressTimer);
                if (!isLongPress) {
                    showNoteDetail(note);
                }
            });

            card.addEventListener('touchmove', () => clearTimeout(pressTimer));

            // 鼠标
            card.addEventListener('mousedown', (e) => {
                if (e.button !== 0) return;
                isLongPress = false;
                pressTimer = setTimeout(() => {
                    isLongPress = true;
                    vibrate([50]);
                    showNoteMenu(note, card);
                }, 500);
            });

            card.addEventListener('mouseup', (e) => {
                clearTimeout(pressTimer);
                if (!isLongPress) {
                    showNoteDetail(note);
                }
            });

            card.addEventListener('mouseleave', () => clearTimeout(pressTimer));
            card.addEventListener('contextmenu', (e) => e.preventDefault());

            masonryGrid.appendChild(card);
        });
    }

    // ========== 显示笔记详情 ==========
    function showNoteDetail(note) {
        const modal = document.createElement('div');
        modal.className = 'note-modal-overlay';
        modal.innerHTML = `
            <div class="note-modal">
                <div class="modal-header">
                    <button class="modal-close" id="closeNoteDetail">✕</button>
                </div>
                <div class="modal-body">
                    <h1 class="note-detail-title">${escapeHtml(note.title || '无标题')}</h1>
                    <div class="note-detail-meta">
                        <span class="note-date">${new Date(note.created_at).toLocaleDateString()}</span>
                        <span class="word-count">${note.content?.length || 0} 字</span>
                    </div>
                    ${note.tags && note.tags.length > 0 ? `
                        <div class="note-detail-tags">
                            ${note.tags.map(tag => `<span class="tag">#${escapeHtml(tag)}</span>`).join('')}
                        </div>
                    ` : ''}
                    <div class="note-detail-content">${escapeHtml(note.content || '').replace(/\n/g, '<br>')}</div>
                </div>
                <div class="modal-footer">
                    <button class="btn-edit" id="editNoteBtn">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                        编辑
                    </button>
                    <button class="btn-delete" id="deleteNoteBtn">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                        删除
                    </button>
                </div>
            </div>
        `;

        addModalStyles();
        document.body.appendChild(modal);

        // 关闭
        modal.querySelector('#closeNoteDetail').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        // 编辑
        modal.querySelector('#editNoteBtn').addEventListener('click', () => {
            closeModal(modal);
            showEditNoteModal(note);
        });

        // 删除
        modal.querySelector('#deleteNoteBtn').addEventListener('click', () => {
            closeModal(modal);
            deleteNote(note);
        });
    }

    // ========== 显示笔记操作菜单 ==========
    function showNoteMenu(note, cardElement) {
        const menu = document.createElement('div');
        menu.className = 'task-menu-overlay';
        menu.innerHTML = `
            <div class="task-menu">
                <div class="task-menu-header">
                    <span class="task-menu-title">${escapeHtml(note.title || '无标题')}</span>
                </div>
                <div class="task-menu-actions">
                    <button class="task-menu-item" data-action="edit">
                        <span class="menu-icon">✏️</span>
                        <span>编辑</span>
                    </button>
                    <button class="task-menu-item danger" data-action="delete">
                        <span class="menu-icon">🗑️</span>
                        <span>删除</span>
                    </button>
                </div>
                <button class="task-menu-cancel">取消</button>
            </div>
        `;

        addMenuStyles();
        document.body.appendChild(menu);

        menu.addEventListener('click', (e) => { if (e.target === menu) closeMenu(); });
        menu.querySelector('.task-menu-cancel').addEventListener('click', closeMenu);

        menu.querySelectorAll('.task-menu-item').forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.dataset.action;
                closeMenu();
                if (action === 'edit') {
                    showEditNoteModal(note);
                } else if (action === 'delete') {
                    deleteNote(note);
                }
            });
        });

        function closeMenu() {
            menu.style.opacity = '0';
            setTimeout(() => menu.remove(), 200);
        }
    }

    // ========== 创建笔记 ==========
    function showCreateNoteModal() {
        const modal = document.createElement('div');
        modal.className = 'note-modal-overlay';
        modal.innerHTML = `
            <div class="note-modal">
                <div class="modal-header">
                    <span class="modal-title">新建笔记</span>
                    <button class="modal-close" id="closeCreateNote">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>标题</label>
                        <input type="text" id="noteTitle" placeholder="输入笔记标题" maxlength="200">
                    </div>
                    <div class="form-group">
                        <label>标签（用逗号分隔）</label>
                        <input type="text" id="noteTags" placeholder="如: 工作, 生活, 想法">
                    </div>
                    <div class="form-group">
                        <label>内容</label>
                        <textarea id="noteContent" placeholder="输入笔记内容..." rows="8"></textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelCreateNote">取消</button>
                    <button class="btn-save" id="confirmCreateNote">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        modal.querySelector('#closeCreateNote').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelCreateNote').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#confirmCreateNote').addEventListener('click', async () => {
            const title = modal.querySelector('#noteTitle').value.trim();
            const tagsStr = modal.querySelector('#noteTags').value.trim();
            const content = modal.querySelector('#noteContent').value.trim();

            if (!title && !content) {
                alert('请输入标题或内容');
                return;
            }

            try {
                const tags = tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : [];
                await Api.createNote({
                    title: title || content.substring(0, 50),
                    content,
                    tags
                });
                vibrate([30]);
                closeModal(modal);
                await loadNotes(false);
            } catch (error) {
                alert('创建失败: ' + error.message);
            }
        });
    }

    // ========== 编辑笔记 ==========
    function showEditNoteModal(note) {
        const modal = document.createElement('div');
        modal.className = 'note-modal-overlay';
        modal.innerHTML = `
            <div class="note-modal">
                <div class="modal-header">
                    <span class="modal-title">编辑笔记</span>
                    <button class="modal-close" id="closeEditNote">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>标题</label>
                        <input type="text" id="noteTitle" placeholder="输入笔记标题" maxlength="200" value="${escapeHtml(note.title || '')}">
                    </div>
                    <div class="form-group">
                        <label>标签（用逗号分隔）</label>
                        <input type="text" id="noteTags" placeholder="如: 工作, 生活, 想法" value="${escapeHtml((note.tags || []).join(', '))}">
                    </div>
                    <div class="form-group">
                        <label>内容</label>
                        <textarea id="noteContent" placeholder="输入笔记内容..." rows="8">${escapeHtml(note.content || '')}</textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelEditNote">取消</button>
                    <button class="btn-save" id="confirmEditNote">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        modal.querySelector('#closeEditNote').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelEditNote').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#confirmEditNote').addEventListener('click', async () => {
            const title = modal.querySelector('#noteTitle').value.trim();
            const tagsStr = modal.querySelector('#noteTags').value.trim();
            const content = modal.querySelector('#noteContent').value.trim();

            if (!title && !content) {
                alert('请输入标题或内容');
                return;
            }

            try {
                const tags = tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : [];
                await Api.updateNote(note.note_id, {
                    title: title || content.substring(0, 50),
                    content,
                    tags
                });
                vibrate([30]);
                closeModal(modal);
                await loadNotes(false);
            } catch (error) {
                alert('保存失败: ' + error.message);
            }
        });
    }

    // ========== 删除笔记 ==========
    async function deleteNote(note) {
        if (!confirm(`确定要删除笔记 "${note.title || '无标题'}" 吗？`)) return;

        try {
            await Api.deleteNote(note.note_id);
            vibrate([30, 30, 30]);
            await loadNotes(false);
        } catch (error) {
            alert('删除失败: ' + error.message);
        }
    }

    // ========== 搜索 ==========
    function showSearchModal() {
        const modal = document.createElement('div');
        modal.className = 'note-modal-overlay';
        modal.innerHTML = `
            <div class="note-modal" style="max-height: 90vh;">
                <div class="modal-header">
                    <span class="modal-title">搜索笔记</span>
                    <button class="modal-close" id="closeSearch">✕</button>
                </div>
                <div class="modal-body" style="padding: 0;">
                    <div class="search-input-wrapper">
                        <input type="text" id="searchInput" placeholder="输入关键词搜索..." autofocus>
                    </div>
                    <div class="search-results" id="searchResults">
                        <div class="search-hint">输入关键词开始搜索</div>
                    </div>
                </div>
            </div>
        `;

        addSearchModalStyles();
        document.body.appendChild(modal);

        const searchInput = modal.querySelector('#searchInput');
        const searchResults = modal.querySelector('#searchResults');

        let searchTimeout;

        searchInput.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            const keyword = searchInput.value.trim();

            if (!keyword) {
                searchResults.innerHTML = '<div class="search-hint">输入关键词开始搜索</div>';
                return;
            }

            searchTimeout = setTimeout(async () => {
                searchResults.innerHTML = '<div class="search-loading">搜索中...</div>';

                try {
                    const res = await Api.search({ keyword, type: 'note' });
                    const notes = res.data?.data || [];

                    if (notes.length === 0) {
                        searchResults.innerHTML = '<div class="search-hint">未找到相关笔记</div>';
                        return;
                    }

                    searchResults.innerHTML = '';
                    notes.forEach(note => {
                        const item = document.createElement('div');
                        item.className = 'search-result-item';
                        item.innerHTML = `
                            <div class="search-result-title">${escapeHtml(note.title || '无标题')}</div>
                            <div class="search-result-content">${escapeHtml(note.content?.substring(0, 100) || '')}...</div>
                        `;
                        item.addEventListener('click', () => {
                            closeModal(modal);
                            showNoteDetail(note);
                        });
                        searchResults.appendChild(item);
                    });

                } catch (error) {
                    searchResults.innerHTML = '<div class="search-hint">搜索失败，请重试</div>';
                }
            }, 300);
        });

        modal.querySelector('#closeSearch').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        setTimeout(() => searchInput.focus(), 100);
    }

    // ========== 关闭模态框 ==========
    function closeModal(modal) {
        modal.style.opacity = '0';
        setTimeout(() => modal.remove(), 200);
    }

    // ========== 样式注入 ==========
    function addModalStyles() {
        if (document.getElementById('note-detail-styles')) return;
        const styles = document.createElement('style');
        styles.id = 'note-detail-styles';
        styles.textContent = `
            .note-modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.6);
                display: flex;
                align-items: flex-end;
                justify-content: center;
                z-index: 1000;
                transition: opacity 0.2s ease;
            }
            .note-modal {
                background: var(--bg-secondary);
                border-radius: 16px 16px 0 0;
                width: 100%;
                max-width: 480px;
                max-height: 85vh;
                display: flex;
                flex-direction: column;
                transition: transform 0.3s ease;
            }
            .modal-header {
                display: flex;
                align-items: center;
                justify-content: flex-end;
                padding: 12px 16px;
                border-bottom: 1px solid var(--separator);
            }
            .modal-close {
                width: 32px;
                height: 32px;
                border-radius: 50%;
                border: none;
                background: var(--bg-tertiary);
                color: var(--text-primary);
                cursor: pointer;
                font-size: 16px;
            }
            .modal-body {
                flex: 1;
                padding: 20px;
                overflow-y: auto;
            }
            .note-detail-title {
                font-size: 20px;
                font-weight: 700;
                margin-bottom: 12px;
            }
            .note-detail-meta {
                display: flex;
                gap: 12px;
                font-size: 13px;
                color: var(--text-tertiary);
                margin-bottom: 12px;
            }
            .note-detail-tags {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                margin-bottom: 16px;
            }
            .note-detail-tags .tag {
                padding: 4px 10px;
                background: var(--accent-blue-soft);
                color: var(--accent-blue);
                border-radius: 12px;
                font-size: 12px;
            }
            .note-detail-content {
                font-size: 15px;
                line-height: 1.7;
                color: var(--text-secondary);
            }
            .modal-footer {
                display: flex;
                gap: 12px;
                padding: 16px 20px;
                border-top: 1px solid var(--separator);
            }
            .btn-edit, .btn-delete {
                flex: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                padding: 12px;
                border-radius: 8px;
                border: none;
                font-size: 15px;
                font-weight: 500;
                cursor: pointer;
            }
            .btn-edit {
                background: var(--bg-tertiary);
                color: var(--text-primary);
            }
            .btn-delete {
                background: rgba(255, 69, 58, 0.15);
                color: var(--accent-red);
            }
        `;
        document.head.appendChild(styles);
    }

    function addMenuStyles() {
        if (document.getElementById('note-menu-styles')) return;
        const styles = document.createElement('style');
        styles.id = 'note-menu-styles';
        styles.textContent = `
            .task-menu-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: flex-end;
                justify-content: center;
                z-index: 1000;
                transition: opacity 0.2s ease;
            }
            .task-menu {
                background: var(--bg-secondary);
                border-radius: 16px 16px 0 0;
                width: 100%;
                max-width: 400px;
            }
            .task-menu-header {
                padding: 16px 20px;
                border-bottom: 1px solid var(--separator);
            }
            .task-menu-title {
                font-size: 16px;
                font-weight: 600;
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
                color: var(--text-primary);
                font-size: 16px;
                cursor: pointer;
            }
            .task-menu-item:active {
                background: rgba(255, 255, 255, 0.08);
            }
            .task-menu-item.danger {
                color: var(--accent-red);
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
                background: var(--bg-tertiary);
                border: none;
                border-radius: 12px;
                color: var(--text-primary);
                font-size: 16px;
                cursor: pointer;
            }
        `;
        document.head.appendChild(styles);
    }

    function addFormModalStyles() {
        if (document.getElementById('form-modal-styles')) return;
        const styles = document.createElement('style');
        styles.id = 'form-modal-styles';
        styles.textContent = `
            .note-modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.6);
                display: flex;
                align-items: flex-end;
                justify-content: center;
                z-index: 1000;
                transition: opacity 0.2s ease;
            }
            .note-modal {
                background: var(--bg-secondary);
                border-radius: 16px 16px 0 0;
                width: 100%;
                max-width: 480px;
                max-height: 90vh;
                display: flex;
                flex-direction: column;
            }
            .modal-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 16px 20px;
                border-bottom: 1px solid var(--separator);
            }
            .modal-title {
                font-size: 17px;
                font-weight: 600;
            }
            .modal-close {
                width: 28px;
                height: 28px;
                border-radius: 50%;
                border: none;
                background: var(--bg-tertiary);
                color: var(--text-primary);
                cursor: pointer;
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
                color: var(--text-secondary);
                margin-bottom: 6px;
            }
            .form-group input,
            .form-group textarea {
                width: 100%;
                padding: 12px;
                border-radius: 8px;
                border: 1px solid var(--separator);
                background: var(--bg-tertiary);
                color: var(--text-primary);
                font-size: 16px;
                font-family: inherit;
                resize: none;
            }
            .form-group input:focus,
            .form-group textarea:focus {
                outline: none;
                border-color: var(--accent-blue);
            }
            .modal-footer {
                display: flex;
                gap: 12px;
                padding: 16px 20px;
                border-top: 1px solid var(--separator);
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
                background: var(--bg-tertiary);
                color: var(--text-primary);
            }
            .btn-save {
                background: var(--accent-red);
                color: white;
            }
        `;
        document.head.appendChild(styles);
    }

    function addSearchModalStyles() {
        if (document.getElementById('search-modal-styles')) return;
        const styles = document.createElement('style');
        styles.id = 'search-modal-styles';
        styles.textContent = `
            .note-modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.6);
                display: flex;
                align-items: flex-end;
                justify-content: center;
                z-index: 1000;
            }
            .note-modal {
                background: var(--bg-secondary);
                border-radius: 16px 16px 0 0;
                width: 100%;
                max-width: 480px;
                max-height: 90vh;
                display: flex;
                flex-direction: column;
            }
            .modal-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 16px 20px;
                border-bottom: 1px solid var(--separator);
            }
            .modal-title {
                font-size: 17px;
                font-weight: 600;
            }
            .modal-close {
                width: 28px;
                height: 28px;
                border-radius: 50%;
                border: none;
                background: var(--bg-tertiary);
                color: var(--text-primary);
                cursor: pointer;
            }
            .search-input-wrapper {
                padding: 16px 20px;
                border-bottom: 1px solid var(--separator);
            }
            .search-input-wrapper input {
                width: 100%;
                padding: 12px;
                border-radius: 8px;
                border: 1px solid var(--separator);
                background: var(--bg-tertiary);
                color: var(--text-primary);
                font-size: 16px;
            }
            .search-input-wrapper input:focus {
                outline: none;
                border-color: var(--accent-blue);
            }
            .search-results {
                flex: 1;
                overflow-y: auto;
                padding: 8px 0;
            }
            .search-hint {
                padding: 40px 20px;
                text-align: center;
                color: var(--text-tertiary);
                font-size: 14px;
            }
            .search-loading {
                padding: 40px 20px;
                text-align: center;
                color: var(--text-tertiary);
                font-size: 14px;
            }
            .search-result-item {
                padding: 12px 20px;
                cursor: pointer;
            }
            .search-result-item:active {
                background: var(--bg-tertiary);
            }
            .search-result-title {
                font-size: 15px;
                font-weight: 500;
                margin-bottom: 4px;
            }
            .search-result-content {
                font-size: 13px;
                color: var(--text-tertiary);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
        `;
        document.head.appendChild(styles);
    }

    // ========== 事件绑定 ==========
    backBtn.addEventListener('click', () => {
        vibrate([30]);
        window.location.href = 'interaction.html';
    });

    searchBtn.addEventListener('click', () => {
        vibrate([20]);
        showSearchModal();
    });

    addNoteBtn.addEventListener('click', () => {
        vibrate([30]);
        showCreateNoteModal();
    });

    // ========== 初始化 ==========
    await loadNotes();

    console.log('Knowledge View 已初始化');
    console.log('当前用户:', Auth.getUser());
});
