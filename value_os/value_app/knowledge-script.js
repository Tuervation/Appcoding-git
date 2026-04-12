/**
 * Knowledge Script - 知识管理页面脚本
 * 支持 5 种内容类型：笔记、链接、截图、高亮、总结
 */

document.addEventListener('DOMContentLoaded', async function() {
    // ========== DOM 元素 ==========
    const backBtn = document.getElementById('backBtn');
    const searchBtn = document.getElementById('searchBtn');
    const typeFilter = document.getElementById('typeFilter');
    const tagSlider = document.getElementById('tagSlider');
    const masonryGrid = document.getElementById('masonryGrid');
    const addBtn = document.getElementById('addBtn');
    const typeSelectModal = document.getElementById('typeSelectModal');
    const closeTypeSelect = document.getElementById('closeTypeSelect');

    // ========== 状态 ==========
    let currentType = 'all';
    let currentTag = 'all';
    let allItems = [];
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

    // ========== 日期格式化 ==========
    function formatDate(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return `${date.getMonth() + 1}月${date.getDate()}日`;
    }

    function formatMonth(monthStr) {
        if (!monthStr) return '';
        const [year, month] = monthStr.split('-');
        return `${year}年${parseInt(month)}月`;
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
            document.getElementById('retryBtn')?.addEventListener('click', onRetry);
        }
    }

    // ========== 加载知识条目列表 ==========
    async function loadItems(showLoadingState = true) {
        if (isLoading) return;
        isLoading = true;

        if (showLoadingState) showLoading();

        const maxRetries = 3;
        let retryCount = 0;

        while (retryCount < maxRetries) {
            try {
                const items = [];
                let cursor = undefined;

                while (true) {
                    const params = { take: 100 };
                    if (cursor) params.cursor = cursor;
                    if (currentType !== 'all') params.item_type = currentType;

                    const res = await Api.getKnowledge(params);
                    const data = res.data?.data || [];
                    items.push(...data);

                    if (!res.data?.hasMore || !res.data?.nextCursor) break;
                    cursor = res.data.nextCursor;
                }

                allItems = items;
                searchMode = false;
                searchResults = [];
                generateTags();
                renderItems();
                isLoading = false;
                return;

            } catch (error) {
                retryCount++;
                console.error(`加载失败 (尝试 ${retryCount}/${maxRetries}):`, error);

                if (retryCount >= maxRetries) {
                    isLoading = false;
                    showError(error.message, () => loadItems(true));
                    return;
                }
                await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
            }
        }
    }

    // ========== 生成标签 ==========
    function generateTags() {
        const tagSet = new Set();
        allItems.forEach(item => {
            if (item.tags && Array.isArray(item.tags)) {
                item.tags.forEach(tag => tagSet.add(tag));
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

    // ========== 选择类型 ==========
    function selectType(type, btn) {
        typeFilter.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentType = type;
        loadItems();
        vibrate([30]);
    }

    // ========== 选择标签 ==========
    function selectTag(tag, element) {
        tagSlider.querySelectorAll('.tag-item').forEach(t => t.classList.remove('active'));
        element.classList.add('active');
        currentTag = tag;
        searchMode = false;
        searchResults = [];
        renderItems();
        vibrate([30]);
    }

    // ========== 渲染知识条目 ==========
    function renderItems() {
        let displayItems = searchMode ? searchResults : allItems;

        // 类型筛选
        if (currentType !== 'all') {
            displayItems = displayItems.filter(item => item.item_type === currentType);
        }

        // 标签筛选
        if (currentTag !== 'all') {
            displayItems = displayItems.filter(item =>
                item.tags && item.tags.includes(currentTag)
            );
        }

        if (displayItems.length === 0) {
            const emptyMessage = searchMode ? '未找到相关内容' : '暂无内容';
            const icon = searchMode ? '🔍' : '📚';
            masonryGrid.innerHTML = `
                <div class="error-state">
                    <div class="error-icon">${icon}</div>
                    <div class="error-title">${emptyMessage}</div>
                    ${searchMode ? '<div class="error-message">尝试其他关键词</div>' : '<div class="error-message">点击右下角按钮添加内容</div>'}
                </div>
            `;
            return;
        }

        masonryGrid.innerHTML = '';

        displayItems.forEach((item, index) => {
            const card = createCard(item, index);
            masonryGrid.appendChild(card);
        });
    }

    // ========== 创建卡片 ==========
    function createCard(item, index) {
        const card = document.createElement('div');
        card.className = `knowledge-card ${item.item_type}-card`;
        card.style.setProperty('--index', index);

        const date = formatDate(item.created_at);
        const icon = getTypeIcon(item.item_type);
        const typeLabel = getTypeLabel(item.item_type);

        let cardHTML = `
            <div class="card-header">
                <span class="card-icon">${icon}</span>
                <span class="card-title">${escapeHtml(item.title || getDefaultTitle(item))}</span>
            </div>
        `;

        // 根据类型添加不同内容
        switch (item.item_type) {
            case 'note':
                cardHTML += `
                    <div class="card-content">${escapeHtml(item.content || '')}</div>
                `;
                break;

            case 'link':
                cardHTML += `
                    ${item.site_name ? `<div class="card-source">🔗 ${escapeHtml(item.site_name)}</div>` : ''}
                    ${item.summary ? `<div class="ai-summary">🤖 ${escapeHtml(item.summary)}</div>` : ''}
                `;
                break;

            case 'screenshot':
                cardHTML += `
                    ${item.thumbnail_url ? `
                        <div class="card-image">
                            <img src="${escapeHtml(item.thumbnail_url)}" alt="截图" loading="lazy">
                        </div>
                    ` : ''}
                    ${item.summary ? `<div class="ai-summary">🤖 ${escapeHtml(item.summary)}</div>` : ''}
                `;
                break;

            case 'highlight':
                cardHTML += `
                    <div class="highlight-quote">"${escapeHtml(item.content || '')}"</div>
                    ${item.source_title ? `<div class="card-source">── ${escapeHtml(item.source_title)}</div>` : ''}
                `;
                break;

            case 'summary':
                cardHTML += `
                    <div class="summary-list">
                        ${(item.content || '').split('\n').filter(line => line.trim()).slice(0, 3).map(line => `<li>${escapeHtml(line)}</li>`).join('')}
                    </div>
                `;
                break;
        }

        // 标签
        if (item.tags && item.tags.length > 0) {
            cardHTML += `
                <div class="card-tags">
                    ${item.tags.slice(0, 3).map(tag => `<span class="card-tag">#${escapeHtml(tag)}</span>`).join('')}
                </div>
            `;
        }

        // 底部
        cardHTML += `
            <div class="card-footer">
                <span class="card-date">${date}</span>
            </div>
        `;

        card.innerHTML = cardHTML;

        // 点击事件
        let pressTimer;
        let isLongPress = false;

        const handlePressStart = (e) => {
            isLongPress = false;
            pressTimer = setTimeout(() => {
                isLongPress = true;
                vibrate([50]);
                showItemMenu(item, card);
            }, 500);
        };

        const handlePressEnd = (e) => {
            clearTimeout(pressTimer);
            if (!isLongPress) {
                showItemDetail(item);
            }
        };

        card.addEventListener('touchstart', handlePressStart);
        card.addEventListener('touchend', handlePressEnd);
        card.addEventListener('touchmove', () => clearTimeout(pressTimer));
        card.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            isLongPress = false;
            pressTimer = setTimeout(() => {
                isLongPress = true;
                vibrate([50]);
                showItemMenu(item, card);
            }, 500);
        });
        card.addEventListener('mouseup', handlePressEnd);
        card.addEventListener('mouseleave', () => clearTimeout(pressTimer));
        card.addEventListener('contextmenu', (e) => e.preventDefault());

        return card;
    }

    // ========== 获取类型图标 ==========
    function getTypeIcon(type) {
        const icons = {
            note: '📝',
            link: '🔗',
            screenshot: '📸',
            highlight: '💬',
            summary: '📋'
        };
        return icons[type] || '📄';
    }

    // ========== 获取类型标签 ==========
    function getTypeLabel(type) {
        const labels = {
            note: '笔记',
            link: '链接',
            screenshot: '截图',
            highlight: '高亮',
            summary: '总结'
        };
        return labels[type] || '未知';
    }

    // ========== 获取默认标题 ==========
    function getDefaultTitle(item) {
        switch (item.item_type) {
            case 'note':
                return '无标题笔记';
            case 'link':
                return item.url || '链接收藏';
            case 'screenshot':
                return '截图';
            case 'highlight':
                return '高亮摘录';
            case 'summary':
                return formatMonth(item.summary_month) + '总结';
            default:
                return '未知内容';
        }
    }

    // ========== 显示内容详情 ==========
    function showItemDetail(item) {
        const modal = document.createElement('div');
        modal.className = 'detail-modal-overlay';
        modal.innerHTML = `
            <div class="detail-modal">
                <div class="modal-header">
                    <button class="modal-close" id="closeDetail">✕</button>
                </div>
                <div class="modal-body">
                    <div class="detail-type">${getTypeIcon(item.item_type)} ${getTypeLabel(item.item_type)}</div>
                    <h1 class="detail-title">${escapeHtml(item.title || getDefaultTitle(item))}</h1>
                    <div class="detail-meta">
                        <span>${new Date(item.created_at).toLocaleDateString()}</span>
                    </div>
                    ${item.tags && item.tags.length > 0 ? `
                        <div class="detail-tags">
                            ${item.tags.map(tag => `<span class="detail-tag">#${escapeHtml(tag)}</span>`).join('')}
                        </div>
                    ` : ''}
                    <div class="detail-content">
                        ${renderDetailContent(item)}
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-edit" id="editItemBtn">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                        编辑
                    </button>
                    <button class="btn-delete" id="deleteItemBtn">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                        删除
                    </button>
                </div>
            </div>
        `;

        addDetailModalStyles();
        document.body.appendChild(modal);

        modal.querySelector('#closeDetail').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#editItemBtn').addEventListener('click', () => {
            closeModal(modal);
            showEditModal(item);
        });

        modal.querySelector('#deleteItemBtn').addEventListener('click', () => {
            closeModal(modal);
            deleteItem(item);
        });
    }

    // ========== 渲染详情内容 ==========
    function renderDetailContent(item) {
        switch (item.item_type) {
            case 'note':
                return escapeHtml(item.content || '').replace(/\n/g, '<br>');

            case 'link':
                let linkHTML = '';
                if (item.summary) linkHTML += `<div class="detail-section"><h3>🤖 AI 摘要</h3><p>${escapeHtml(item.summary)}</p></div>`;
                if (item.url) linkHTML += `<div class="detail-section"><h3>🔗 链接</h3><a href="${escapeHtml(item.url)}" target="_blank">${escapeHtml(item.url)}</a></div>`;
                return linkHTML;

            case 'screenshot':
                let screenshotHTML = '';
                if (item.image_url) screenshotHTML += `<div class="detail-section"><img src="${escapeHtml(item.image_url)}" alt="截图" style="max-width:100%;border-radius:8px;"></div>`;
                if (item.ocr_text) screenshotHTML += `<div class="detail-section"><h3>📝 OCR 文字</h3><p>${escapeHtml(item.ocr_text)}</p></div>`;
                if (item.summary) screenshotHTML += `<div class="detail-section"><h3>🤖 AI 摘要</h3><p>${escapeHtml(item.summary)}</p></div>`;
                return screenshotHTML;

            case 'highlight':
                let highlightHTML = `<div class="detail-quote">"${escapeHtml(item.content || '')}"</div>`;
                if (item.source_title) highlightHTML += `<div class="detail-source">── ${escapeHtml(item.source_title)}</div>`;
                if (item.source_author) highlightHTML += `<div class="detail-author">${escapeHtml(item.source_author)}</div>`;
                if (item.source_url) highlightHTML += `<div class="detail-section"><a href="${escapeHtml(item.source_url)}" target="_blank">原文链接</a></div>`;
                return highlightHTML;

            case 'summary':
                return item.content ? `<div class="detail-summary">${escapeHtml(item.content).replace(/\n/g, '<br>')}</div>` : '';

            default:
                return '';
        }
    }

    // ========== 显示操作菜单 ==========
    function showItemMenu(item, cardElement) {
        const menu = document.createElement('div');
        menu.className = 'item-menu-overlay';
        menu.innerHTML = `
            <div class="item-menu">
                <div class="item-menu-header">
                    <span class="item-menu-title">${escapeHtml(item.title || getDefaultTitle(item))}</span>
                </div>
                <div class="item-menu-actions">
                    <button class="item-menu-item" data-action="edit">
                        <span class="menu-icon">✏️</span>
                        <span>编辑</span>
                    </button>
                    <button class="item-menu-item danger" data-action="delete">
                        <span class="menu-icon">🗑️</span>
                        <span>删除</span>
                    </button>
                </div>
                <button class="item-menu-cancel">取消</button>
            </div>
        `;

        addMenuStyles();
        document.body.appendChild(menu);

        menu.addEventListener('click', (e) => { if (e.target === menu) closeMenu(); });
        menu.querySelector('.item-menu-cancel').addEventListener('click', closeMenu);

        menu.querySelectorAll('.item-menu-item').forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.dataset.action;
                closeMenu();
                if (action === 'edit') {
                    showEditModal(item);
                } else if (action === 'delete') {
                    deleteItem(item);
                }
            });
        });

        function closeMenu() {
            menu.style.opacity = '0';
            setTimeout(() => menu.remove(), 200);
        }
    }

    // ========== 新增内容 ==========
    function showTypeSelect() {
        typeSelectModal.classList.add('show');
        vibrate([20]);
    }

    function hideTypeSelect() {
        typeSelectModal.classList.remove('show');
    }

    function showCreateModal(type) {
        hideTypeSelect();

        switch (type) {
            case 'note':
                showCreateNoteModal();
                break;
            case 'link':
                showCreateLinkModal();
                break;
            case 'screenshot':
                showCreateScreenshotModal();
                break;
            case 'highlight':
                showCreateHighlightModal();
                break;
            case 'summary':
                showCreateSummaryModal();
                break;
        }
    }

    // ========== 创建笔记 ==========
    function showCreateNoteModal() {
        const modal = document.createElement('div');
        modal.className = 'form-modal-overlay';
        modal.innerHTML = `
            <div class="form-modal">
                <div class="modal-header">
                    <span class="modal-title">📝 新建笔记</span>
                    <button class="modal-close" id="closeForm">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>标题</label>
                        <input type="text" id="itemTitle" placeholder="输入笔记标题" maxlength="200">
                    </div>
                    <div class="form-group">
                        <label>标签（用逗号分隔）</label>
                        <input type="text" id="itemTags" placeholder="如: 工作, 生活, 灵感">
                    </div>
                    <div class="form-group">
                        <label>内容</label>
                        <textarea id="itemContent" placeholder="输入笔记内容..." rows="8"></textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelBtn">取消</button>
                    <button class="btn-save" id="saveBtn">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        modal.querySelector('#closeForm').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelBtn').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#saveBtn').addEventListener('click', async () => {
            const title = modal.querySelector('#itemTitle').value.trim();
            const tagsStr = modal.querySelector('#itemTags').value.trim();
            const content = modal.querySelector('#itemContent').value.trim();

            if (!title && !content) {
                alert('请输入标题或内容');
                return;
            }

            try {
                await Api.createKnowledge({
                    item_type: 'note',
                    title: title || content.substring(0, 50),
                    content,
                    tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : []
                });
                vibrate([30]);
                closeModal(modal);
                await loadItems(false);
            } catch (error) {
                alert('创建失败: ' + error.message);
            }
        });
    }

    // ========== 创建链接 ==========
    function showCreateLinkModal() {
        const modal = document.createElement('div');
        modal.className = 'form-modal-overlay';
        modal.innerHTML = `
            <div class="form-modal">
                <div class="modal-header">
                    <span class="modal-title">🔗 收藏链接</span>
                    <button class="modal-close" id="closeForm">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>网址</label>
                        <input type="url" id="itemUrl" placeholder="https://...">
                    </div>
                    <div class="form-group">
                        <label>标签（用逗号分隔）</label>
                        <input type="text" id="itemTags" placeholder="如: 学习, 工具">
                    </div>
                    <div class="form-tip">
                        🤖 AI 将自动提取网页标题和核心内容（100字以内）
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelBtn">取消</button>
                    <button class="btn-save" id="saveBtn">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        modal.querySelector('#closeForm').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelBtn').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#saveBtn').addEventListener('click', async () => {
            const url = modal.querySelector('#itemUrl').value.trim();
            const tagsStr = modal.querySelector('#itemTags').value.trim();

            if (!url) {
                alert('请输入网址');
                return;
            }

            const saveBtn = modal.querySelector('#saveBtn');
            saveBtn.disabled = true;
            saveBtn.textContent = '处理中...';

            try {
                // 调用 AI 提取接口
                const res = await Api.processLink(url);
                await Api.createKnowledge({
                    item_type: 'link',
                    url,
                    title: res.data?.title || url,
                    summary: res.data?.summary,
                    tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : [],
                    site_name: res.data?.site_name,
                    cover_url: res.data?.cover_url
                });
                vibrate([30]);
                closeModal(modal);
                await loadItems(false);
            } catch (error) {
                // 如果 AI 提取失败，至少保存链接
                try {
                    await Api.createKnowledge({
                        item_type: 'link',
                        url,
                        title: url,
                        tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : []
                    });
                    vibrate([30]);
                    closeModal(modal);
                    await loadItems(false);
                } catch (err) {
                    alert('保存失败: ' + err.message);
                }
            } finally {
                saveBtn.disabled = false;
                saveBtn.textContent = '保存';
            }
        });
    }

    // ========== 创建截图 ==========
    function showCreateScreenshotModal() {
        const modal = document.createElement('div');
        modal.className = 'form-modal-overlay';
        modal.innerHTML = `
            <div class="form-modal">
                <div class="modal-header">
                    <span class="modal-title">📸 上传截图</span>
                    <button class="modal-close" id="closeForm">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>选择图片</label>
                        <input type="file" id="itemImage" accept="image/*" capture="environment">
                    </div>
                    <div class="form-group">
                        <label>标签（用逗号分隔）</label>
                        <input type="text" id="itemTags" placeholder="如: 工作, 进度">
                    </div>
                    <div class="form-preview" id="imagePreview" style="display:none;">
                        <img id="previewImg" style="max-width:100%;border-radius:8px;">
                    </div>
                    <div class="form-tip">
                        🤖 AI 将识别截图文字并提取核心内容（50字以内）
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelBtn">取消</button>
                    <button class="btn-save" id="saveBtn">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        const imageInput = modal.querySelector('#itemImage');
        const preview = modal.querySelector('#imagePreview');
        const previewImg = modal.querySelector('#previewImg');

        imageInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    previewImg.src = e.target.result;
                    preview.style.display = 'block';
                };
                reader.readAsDataURL(file);
            }
        });

        modal.querySelector('#closeForm').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelBtn').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#saveBtn').addEventListener('click', async () => {
            const file = imageInput.files[0];
            const tagsStr = modal.querySelector('#itemTags').value.trim();

            if (!file) {
                alert('请选择图片');
                return;
            }

            const saveBtn = modal.querySelector('#saveBtn');
            saveBtn.disabled = true;
            saveBtn.textContent = '处理中...';

            try {
                // 上传截图，AI 提取
                const res = await Api.uploadScreenshot(file);
                await Api.createKnowledge({
                    item_type: 'screenshot',
                    image_url: res.data?.image_url,
                    thumbnail_url: res.data?.thumbnail_url,
                    summary: res.data?.summary,
                    ocr_text: res.data?.ocr_text,
                    tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : []
                });
                vibrate([30]);
                closeModal(modal);
                await loadItems(false);
            } catch (error) {
                alert('上传失败: ' + error.message);
            } finally {
                saveBtn.disabled = false;
                saveBtn.textContent = '保存';
            }
        });
    }

    // ========== 创建高亮 ==========
    function showCreateHighlightModal() {
        const modal = document.createElement('div');
        modal.className = 'form-modal-overlay';
        modal.innerHTML = `
            <div class="form-modal">
                <div class="modal-header">
                    <span class="modal-title">💬 添加高亮</span>
                    <button class="modal-close" id="closeForm">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>摘录文字</label>
                        <textarea id="itemContent" placeholder="输入高亮文字..." rows="4"></textarea>
                    </div>
                    <div class="form-group">
                        <label>来源标题</label>
                        <input type="text" id="sourceTitle" placeholder="文章/书籍名称">
                    </div>
                    <div class="form-group">
                        <label>作者</label>
                        <input type="text" id="sourceAuthor" placeholder="作者姓名">
                    </div>
                    <div class="form-group">
                        <label>来源链接</label>
                        <input type="url" id="sourceUrl" placeholder="https://...">
                    </div>
                    <div class="form-group">
                        <label>标签（用逗号分隔）</label>
                        <input type="text" id="itemTags" placeholder="如: 读书, 灵感">
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelBtn">取消</button>
                    <button class="btn-save" id="saveBtn">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        modal.querySelector('#closeForm').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelBtn').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#saveBtn').addEventListener('click', async () => {
            const content = modal.querySelector('#itemContent').value.trim();
            const sourceTitle = modal.querySelector('#sourceTitle').value.trim();
            const sourceAuthor = modal.querySelector('#sourceAuthor').value.trim();
            const sourceUrl = modal.querySelector('#sourceUrl').value.trim();
            const tagsStr = modal.querySelector('#itemTags').value.trim();

            if (!content) {
                alert('请输入摘录文字');
                return;
            }

            try {
                await Api.createKnowledge({
                    item_type: 'highlight',
                    content,
                    source_title: sourceTitle || undefined,
                    source_author: sourceAuthor || undefined,
                    source_url: sourceUrl || undefined,
                    tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : []
                });
                vibrate([30]);
                closeModal(modal);
                await loadItems(false);
            } catch (error) {
                alert('创建失败: ' + error.message);
            }
        });
    }

    // ========== 创建总结 ==========
    function showCreateSummaryModal() {
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        const modal = document.createElement('div');
        modal.className = 'form-modal-overlay';
        modal.innerHTML = `
            <div class="form-modal">
                <div class="modal-header">
                    <span class="modal-title">📋 月度总结</span>
                    <button class="modal-close" id="closeForm">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>月份</label>
                        <input type="month" id="summaryMonth" value="${currentMonth}">
                    </div>
                    <div class="form-group">
                        <label>总结内容</label>
                        <textarea id="itemContent" placeholder="1. 完成项目重构&#10;2. 学习新技术&#10;3. ..." rows="8"></textarea>
                    </div>
                    <div class="form-group">
                        <label>标签（用逗号分隔）</label>
                        <input type="text" id="itemTags" value="月度, 里程碑" placeholder="如: 月度, 里程碑">
                    </div>
                    <button class="btn-ai" id="generateSummaryBtn" type="button">
                        🤖 AI 辅助生成
                    </button>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelBtn">取消</button>
                    <button class="btn-save" id="saveBtn">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        const generateBtn = modal.querySelector('#generateSummaryBtn');
        const contentArea = modal.querySelector('#itemContent');

        generateBtn.addEventListener('click', async () => {
            const month = modal.querySelector('#summaryMonth').value;
            generateBtn.disabled = true;
            generateBtn.textContent = '生成中...';

            try {
                const res = await Api.generateSummary(month);
                contentArea.value = res.data?.content || '';
            } catch (error) {
                alert('生成失败: ' + error.message);
            } finally {
                generateBtn.disabled = false;
                generateBtn.textContent = '🤖 AI 辅助生成';
            }
        });

        modal.querySelector('#closeForm').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelBtn').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#saveBtn').addEventListener('click', async () => {
            const month = modal.querySelector('#summaryMonth').value;
            const content = modal.querySelector('#itemContent').value.trim();
            const tagsStr = modal.querySelector('#itemTags').value.trim();

            if (!content) {
                alert('请输入总结内容');
                return;
            }

            try {
                await Api.createKnowledge({
                    item_type: 'summary',
                    summary_month: month,
                    title: formatMonth(month) + '总结',
                    content,
                    tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : []
                });
                vibrate([30]);
                closeModal(modal);
                await loadItems(false);
            } catch (error) {
                alert('创建失败: ' + error.message);
            }
        });
    }

    // ========== 编辑内容 ==========
    function showEditModal(item) {
        // 根据类型显示不同的编辑表单
        switch (item.item_type) {
            case 'note':
                showEditNoteModal(item);
                break;
            case 'link':
                showEditLinkModal(item);
                break;
            case 'highlight':
                showEditHighlightModal(item);
                break;
            case 'summary':
                showEditSummaryModal(item);
                break;
            default:
                alert('该类型暂不支持编辑');
        }
    }

    function showEditNoteModal(item) {
        const modal = document.createElement('div');
        modal.className = 'form-modal-overlay';
        modal.innerHTML = `
            <div class="form-modal">
                <div class="modal-header">
                    <span class="modal-title">📝 编辑笔记</span>
                    <button class="modal-close" id="closeForm">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>标题</label>
                        <input type="text" id="itemTitle" placeholder="输入笔记标题" maxlength="200" value="${escapeHtml(item.title || '')}">
                    </div>
                    <div class="form-group">
                        <label>标签（用逗号分隔）</label>
                        <input type="text" id="itemTags" placeholder="如: 工作, 生活" value="${escapeHtml((item.tags || []).join(', '))}">
                    </div>
                    <div class="form-group">
                        <label>内容</label>
                        <textarea id="itemContent" placeholder="输入笔记内容..." rows="8">${escapeHtml(item.content || '')}</textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelBtn">取消</button>
                    <button class="btn-save" id="saveBtn">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        modal.querySelector('#closeForm').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelBtn').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#saveBtn').addEventListener('click', async () => {
            const title = modal.querySelector('#itemTitle').value.trim();
            const tagsStr = modal.querySelector('#itemTags').value.trim();
            const content = modal.querySelector('#itemContent').value.trim();

            if (!title && !content) {
                alert('请输入标题或内容');
                return;
            }

            try {
                await Api.updateKnowledge(item.item_id, {
                    title: title || content.substring(0, 50),
                    content,
                    tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : []
                });
                vibrate([30]);
                closeModal(modal);
                await loadItems(false);
            } catch (error) {
                alert('保存失败: ' + error.message);
            }
        });
    }

    function showEditLinkModal(item) {
        const modal = document.createElement('div');
        modal.className = 'form-modal-overlay';
        modal.innerHTML = `
            <div class="form-modal">
                <div class="modal-header">
                    <span class="modal-title">🔗 编辑链接</span>
                    <button class="modal-close" id="closeForm">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>标题</label>
                        <input type="text" id="itemTitle" placeholder="链接标题" value="${escapeHtml(item.title || '')}">
                    </div>
                    <div class="form-group">
                        <label>网址</label>
                        <input type="url" id="itemUrl" placeholder="https://..." value="${escapeHtml(item.url || '')}">
                    </div>
                    <div class="form-group">
                        <label>AI 摘要</label>
                        <textarea id="itemSummary" placeholder="AI 提取的核心内容" rows="3">${escapeHtml(item.summary || '')}</textarea>
                    </div>
                    <div class="form-group">
                        <label>标签（用逗号分隔）</label>
                        <input type="text" id="itemTags" placeholder="如: 学习" value="${escapeHtml((item.tags || []).join(', '))}">
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelBtn">取消</button>
                    <button class="btn-save" id="saveBtn">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        modal.querySelector('#closeForm').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelBtn').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#saveBtn').addEventListener('click', async () => {
            const title = modal.querySelector('#itemTitle').value.trim();
            const url = modal.querySelector('#itemUrl').value.trim();
            const summary = modal.querySelector('#itemSummary').value.trim();
            const tagsStr = modal.querySelector('#itemTags').value.trim();

            try {
                await Api.updateKnowledge(item.item_id, {
                    title: title || url,
                    url,
                    summary,
                    tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : []
                });
                vibrate([30]);
                closeModal(modal);
                await loadItems(false);
            } catch (error) {
                alert('保存失败: ' + error.message);
            }
        });
    }

    function showEditHighlightModal(item) {
        const modal = document.createElement('div');
        modal.className = 'form-modal-overlay';
        modal.innerHTML = `
            <div class="form-modal">
                <div class="modal-header">
                    <span class="modal-title">💬 编辑高亮</span>
                    <button class="modal-close" id="closeForm">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>摘录文字</label>
                        <textarea id="itemContent" placeholder="高亮文字" rows="4">${escapeHtml(item.content || '')}</textarea>
                    </div>
                    <div class="form-group">
                        <label>来源标题</label>
                        <input type="text" id="sourceTitle" placeholder="文章/书籍名称" value="${escapeHtml(item.source_title || '')}">
                    </div>
                    <div class="form-group">
                        <label>作者</label>
                        <input type="text" id="sourceAuthor" placeholder="作者" value="${escapeHtml(item.source_author || '')}">
                    </div>
                    <div class="form-group">
                        <label>标签</label>
                        <input type="text" id="itemTags" placeholder="标签" value="${escapeHtml((item.tags || []).join(', '))}">
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelBtn">取消</button>
                    <button class="btn-save" id="saveBtn">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        modal.querySelector('#closeForm').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelBtn').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#saveBtn').addEventListener('click', async () => {
            const content = modal.querySelector('#itemContent').value.trim();
            const sourceTitle = modal.querySelector('#sourceTitle').value.trim();
            const sourceAuthor = modal.querySelector('#sourceAuthor').value.trim();
            const tagsStr = modal.querySelector('#itemTags').value.trim();

            try {
                await Api.updateKnowledge(item.item_id, {
                    content,
                    source_title: sourceTitle || undefined,
                    source_author: sourceAuthor || undefined,
                    tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : []
                });
                vibrate([30]);
                closeModal(modal);
                await loadItems(false);
            } catch (error) {
                alert('保存失败: ' + error.message);
            }
        });
    }

    function showEditSummaryModal(item) {
        const modal = document.createElement('div');
        modal.className = 'form-modal-overlay';
        modal.innerHTML = `
            <div class="form-modal">
                <div class="modal-header">
                    <span class="modal-title">📋 编辑总结</span>
                    <button class="modal-close" id="closeForm">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>月份</label>
                        <input type="month" id="summaryMonth" value="${item.summary_month || ''}">
                    </div>
                    <div class="form-group">
                        <label>总结内容</label>
                        <textarea id="itemContent" placeholder="总结内容" rows="8">${escapeHtml(item.content || '')}</textarea>
                    </div>
                    <div class="form-group">
                        <label>标签</label>
                        <input type="text" id="itemTags" placeholder="标签" value="${escapeHtml((item.tags || []).join(', '))}">
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" id="cancelBtn">取消</button>
                    <button class="btn-save" id="saveBtn">保存</button>
                </div>
            </div>
        `;

        addFormModalStyles();
        document.body.appendChild(modal);

        modal.querySelector('#closeForm').addEventListener('click', () => closeModal(modal));
        modal.querySelector('#cancelBtn').addEventListener('click', () => closeModal(modal));
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });

        modal.querySelector('#saveBtn').addEventListener('click', async () => {
            const month = modal.querySelector('#summaryMonth').value;
            const content = modal.querySelector('#itemContent').value.trim();
            const tagsStr = modal.querySelector('#itemTags').value.trim();

            try {
                await Api.updateKnowledge(item.item_id, {
                    summary_month: month,
                    title: formatMonth(month) + '总结',
                    content,
                    tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : []
                });
                vibrate([30]);
                closeModal(modal);
                await loadItems(false);
            } catch (error) {
                alert('保存失败: ' + error.message);
            }
        });
    }

    // ========== 删除内容 ==========
    async function deleteItem(item) {
        if (!confirm(`确定要删除 "${item.title || getDefaultTitle(item)}" 吗？`)) return;

        try {
            await Api.deleteKnowledge(item.item_id);
            vibrate([30, 30, 30]);
            await loadItems(false);
        } catch (error) {
            alert('删除失败: ' + error.message);
        }
    }

    // ========== 关闭模态框 ==========
    function closeModal(modal) {
        modal.style.opacity = '0';
        setTimeout(() => modal.remove(), 200);
    }

    // ========== 样式注入 ==========
    function addDetailModalStyles() {
        if (document.getElementById('detail-modal-styles')) return;
        const styles = document.createElement('style');
        styles.id = 'detail-modal-styles';
        styles.textContent = `
            .detail-modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.6);
                display: flex;
                align-items: flex-end;
                justify-content: center;
                z-index: 1000;
                transition: opacity 0.2s ease;
            }
            .detail-modal {
                background: var(--bg-secondary);
                border-radius: 16px 16px 0 0;
                width: 100%;
                max-width: 480px;
                max-height: 85vh;
                display: flex;
                flex-direction: column;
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
            .detail-type {
                font-size: 13px;
                color: var(--text-tertiary);
                margin-bottom: 8px;
            }
            .detail-title {
                font-size: 20px;
                font-weight: 700;
                margin-bottom: 12px;
            }
            .detail-meta {
                display: flex;
                gap: 12px;
                font-size: 13px;
                color: var(--text-tertiary);
                margin-bottom: 12px;
            }
            .detail-tags {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                margin-bottom: 16px;
            }
            .detail-tag {
                padding: 4px 10px;
                background: var(--accent-blue-soft);
                color: var(--accent-blue);
                border-radius: 12px;
                font-size: 12px;
            }
            .detail-content {
                font-size: 15px;
                line-height: 1.7;
                color: var(--text-secondary);
            }
            .detail-section {
                margin-bottom: 16px;
            }
            .detail-section h3 {
                font-size: 13px;
                color: var(--text-tertiary);
                margin-bottom: 6px;
            }
            .detail-section p {
                color: var(--text-secondary);
            }
            .detail-section a {
                color: var(--accent-blue);
                word-break: break-all;
            }
            .detail-quote {
                font-size: 16px;
                color: var(--text-primary);
                font-style: italic;
                padding: 16px;
                background: var(--bg-tertiary);
                border-radius: 8px;
                border-left: 3px solid var(--accent-yellow);
                margin-bottom: 12px;
            }
            .detail-source {
                font-size: 14px;
                color: var(--text-tertiary);
                margin-bottom: 4px;
            }
            .detail-author {
                font-size: 13px;
                color: var(--text-tertiary);
                margin-bottom: 12px;
            }
            .detail-summary {
                font-size: 15px;
                line-height: 1.8;
            }
            .detail-summary li {
                list-style: none;
                position: relative;
                padding-left: 16px;
                margin-bottom: 8px;
            }
            .detail-summary li::before {
                content: "•";
                position: absolute;
                left: 0;
                color: var(--accent-purple);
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
        if (document.getElementById('item-menu-styles')) return;
        const styles = document.createElement('style');
        styles.id = 'item-menu-styles';
        styles.textContent = `
            .item-menu-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: flex-end;
                justify-content: center;
                z-index: 1000;
                transition: opacity 0.2s ease;
            }
            .item-menu {
                background: var(--bg-secondary);
                border-radius: 16px 16px 0 0;
                width: 100%;
                max-width: 400px;
            }
            .item-menu-header {
                padding: 16px 20px;
                border-bottom: 1px solid var(--separator);
            }
            .item-menu-title {
                font-size: 16px;
                font-weight: 600;
                display: block;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .item-menu-actions {
                padding: 8px 0;
            }
            .item-menu-item {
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
            .item-menu-item:active {
                background: rgba(255, 255, 255, 0.08);
            }
            .item-menu-item.danger {
                color: var(--accent-red);
            }
            .menu-icon {
                width: 28px;
                font-size: 18px;
                margin-right: 12px;
            }
            .item-menu-cancel {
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
            .form-modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.6);
                display: flex;
                align-items: flex-end;
                justify-content: center;
                z-index: 1000;
                transition: opacity 0.2s ease;
            }
            .form-modal {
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
            .form-group input[type="file"] {
                padding: 10px;
                font-size: 14px;
            }
            .form-tip {
                font-size: 13px;
                color: var(--accent-blue);
                background: var(--accent-blue-soft);
                padding: 10px 12px;
                border-radius: 8px;
                margin-top: 12px;
            }
            .form-preview {
                margin-top: 12px;
            }
            .btn-ai {
                width: 100%;
                padding: 12px;
                border-radius: 8px;
                border: 1px solid var(--accent-purple);
                background: rgba(191, 90, 242, 0.1);
                color: var(--accent-purple);
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                margin-top: 12px;
            }
            .btn-ai:active {
                background: rgba(191, 90, 242, 0.2);
            }
            .btn-ai:disabled {
                opacity: 0.5;
                cursor: not-allowed;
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
            .btn-save:disabled {
                opacity: 0.5;
                cursor: not-allowed;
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
        // TODO: 实现搜索功能
        alert('搜索功能开发中...');
    });

    addBtn.addEventListener('click', showTypeSelect);

    closeTypeSelect.addEventListener('click', hideTypeSelect);

    typeSelectModal.addEventListener('click', (e) => {
        if (e.target === typeSelectModal) hideTypeSelect();
    });

    // 类型选择
    typeFilter.querySelectorAll('.type-btn').forEach(btn => {
        btn.addEventListener('click', () => selectType(btn.dataset.type, btn));
    });

    // 新增内容类型选择
    typeSelectModal.querySelectorAll('.type-select-item').forEach(item => {
        item.addEventListener('click', () => showCreateModal(item.dataset.type));
    });

    // ========== 初始化 ==========
    await loadItems();

    console.log('Knowledge View 已初始化');
    console.log('当前用户:', Auth.getUser());
});
