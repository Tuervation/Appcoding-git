/**
 * API - 后端 API 请求封装
 * 所有 API 调用通过此模块
 */

const API_BASE = 'http://localhost:3000/api';

const Api = {
    /**
     * 通用请求方法
     */
    async request(endpoint, options = {}) {
        const url = `${API_BASE}${endpoint}`;
        const token = Auth.getToken();

        const headers = {
            'Content-Type': 'application/json',
            ...options.headers,
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        try {
            const response = await fetch(url, {
                ...options,
                headers,
            });

            // 处理 204 No Content 等空响应
            const text = await response.text();
            let data = null;
            if (text) {
                try {
                    data = JSON.parse(text);
                } catch {
                    // JSON 解析失败，但响应不是空的
                    data = { raw: text };
                }
            }

            if (!response.ok) {
                // 401 时清除登录状态
                if (response.status === 401) {
                    Auth.clear();
                    window.location.href = 'login.html';
                }
                throw new Error(data?.error?.message || data?.error || '请求失败');
            }

            return data || { success: true };
        } catch (error) {
            console.error(`API Error [${endpoint}]:`, error);
            throw error;
        }
    },

    // ========== 认证相关 ==========

    /**
     * 发送验证码
     */
    async sendCode(phone) {
        return this.request('/auth/send-code', {
            method: 'POST',
            body: JSON.stringify({ phone }),
        });
    },

    /**
     * 验证验证码
     */
    async verifyCode(phone, code) {
        return this.request('/auth/verify-code', {
            method: 'POST',
            body: JSON.stringify({ phone, code }),
        });
    },

    /**
     * 设置密码
     */
    async setPassword(phone, password) {
        return this.request('/auth/set-password', {
            method: 'POST',
            body: JSON.stringify({ phone, password }),
        });
    },

    /**
     * 登录 (旧方式保留兼容)
     */
    async login(email, password) {
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
    },

    /**
     * 注册 (旧方式保留兼容)
     */
    async register(email, password, username) {
        return this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ email, password, username }),
        });
    },

    /**
     * 获取当前用户信息
     */
    async getCurrentUser() {
        return this.request('/auth/me');
    },

    // ========== 任务相关 ==========

    /**
     * 获取任务列表
     */
    async getTasks(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request(`/tasks${query ? '?' + query : ''}`);
    },

    /**
     * 获取单个任务
     */
    async getTask(taskId) {
        return this.request(`/tasks/${taskId}`);
    },

    /**
     * 创建任务
     */
    async createTask(taskData) {
        return this.request('/tasks', {
            method: 'POST',
            body: JSON.stringify(taskData),
        });
    },

    /**
     * 更新任务
     */
    async updateTask(taskId, taskData) {
        return this.request(`/tasks/${taskId}`, {
            method: 'PATCH',
            body: JSON.stringify(taskData),
        });
    },

    /**
     * 删除任务
     */
    async deleteTask(taskId) {
        return this.request(`/tasks/${taskId}`, {
            method: 'DELETE',
        });
    },

    // ========== 费用相关 ==========

    /**
     * 获取费用列表
     */
    async getExpenses(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request(`/expenses${query ? '?' + query : ''}`);
    },

    /**
     * 创建费用
     */
    async createExpense(expenseData) {
        return this.request('/expenses', {
            method: 'POST',
            body: JSON.stringify(expenseData),
        });
    },

    /**
     * 更新费用
     */
    async updateExpense(expenseId, expenseData) {
        return this.request(`/expenses/${expenseId}`, {
            method: 'PATCH',
            body: JSON.stringify(expenseData),
        });
    },

    /**
     * 删除费用
     */
    async deleteExpense(expenseId) {
        return this.request(`/expenses/${expenseId}`, {
            method: 'DELETE',
        });
    },

    // ========== 笔记相关 ==========

    /**
     * 获取笔记列表
     */
    async getNotes(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request(`/notes${query ? '?' + query : ''}`);
    },

    /**
     * 创建笔记
     */
    async createNote(noteData) {
        return this.request('/notes', {
            method: 'POST',
            body: JSON.stringify(noteData),
        });
    },

    /**
     * 更新笔记
     */
    async updateNote(noteId, noteData) {
        return this.request(`/notes/${noteId}`, {
            method: 'PATCH',
            body: JSON.stringify(noteData),
        });
    },

    /**
     * 删除笔记
     */
    async deleteNote(noteId) {
        return this.request(`/notes/${noteId}`, {
            method: 'DELETE',
        });
    },

    // ========== 智能录入相关 ==========

    /**
     * 文本智能录入
     */
    async ingestText(text, sessionId = null) {
        return this.request('/ingest', {
            method: 'POST',
            body: JSON.stringify({
                text,
                ...(sessionId && { session_id: sessionId }),
            }),
        });
    },

    /**
     * 语音智能录入（返回 Promise）
     */
    async ingestAudio(audioBlob, fileName = 'audio.webm') {
        const token = Auth.getToken();
        const formData = new FormData();
        formData.append('audio', audioBlob, fileName);

        const response = await fetch(`${API_BASE}/ingest/audio`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
            },
            body: formData,
        });

        const data = await response.json();

        if (!response.ok) {
            if (response.status === 401) {
                Auth.clear();
                window.location.href = 'login.html';
            }
            throw new Error(data.error?.message || data.error || '语音识别失败');
        }

        return data;
    },

    // ========== 搜索相关 ==========

    /**
     * 搜索
     */
    async search(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request(`/search${query ? '?' + query : ''}`);
    },

    /**
     * 确认智能录入结果
     */
    async confirmIngest(sessionId, confirmed, modifiedData = null) {
        return this.request('/ingest/confirm', {
            method: 'POST',
            body: JSON.stringify({
                session_id: sessionId,
                confirmed: confirmed,
                modified_data: modifiedData,
            }),
        });
    },

    // ========== 知识管理相关 ==========

    /**
     * 获取知识条目列表
     * @param {Object} params - 查询参数 { item_type, tag, cursor, take }
     */
    async getKnowledge(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request(`/knowledge${query ? '?' + query : ''}`);
    },

    /**
     * 获取单个知识条目
     */
    async getKnowledgeItem(id) {
        return this.request(`/knowledge/${id}`);
    },

    /**
     * 创建知识条目
     */
    async createKnowledge(itemData) {
        return this.request('/knowledge', {
            method: 'POST',
            body: JSON.stringify(itemData),
        });
    },

    /**
     * 更新知识条目
     */
    async updateKnowledge(id, itemData) {
        return this.request(`/knowledge/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(itemData),
        });
    },

    /**
     * 删除知识条目
     */
    async deleteKnowledge(id) {
        return this.request(`/knowledge/${id}`, {
            method: 'DELETE',
        });
    },

    /**
     * 收藏链接（AI提取元数据+摘要）
     */
    async processLink(url) {
        return this.request('/knowledge/link', {
            method: 'POST',
            body: JSON.stringify({ url }),
        });
    },

    /**
     * 上传截图（OCR+AI摘要）
     */
    async uploadScreenshot(file) {
        const token = Auth.getToken();
        const formData = new FormData();
        formData.append('image', file);

        const response = await fetch(`${API_BASE}/knowledge/screenshot`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
            },
            body: formData,
        });

        const data = await response.json();

        if (!response.ok) {
            if (response.status === 401) {
                Auth.clear();
                window.location.href = 'login.html';
            }
            throw new Error(data.error?.message || data.error || '上传失败');
        }

        return data;
    },

    /**
     * 获取月度总结
     */
    async getSummary(month) {
        return this.request(`/knowledge/summary/${month}`);
    },

    /**
     * AI辅助生成月度总结
     */
    async generateSummary(month) {
        return this.request('/knowledge/summary/generate', {
            method: 'POST',
            body: JSON.stringify({ summary_month: month }),
        });
    },
};

// 导出给全局使用
window.Api = Api;
