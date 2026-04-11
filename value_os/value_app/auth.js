/**
 * Auth - JWT Token 管理模块
 * 提供登录状态管理和 Token 自动附加到请求
 */

const Auth = {
    // Storage keys
    TOKEN_KEY: 'value_app_token',
    USER_KEY: 'value_app_user',

    /**
     * 保存 Token
     */
    setToken(token) {
        localStorage.setItem(this.TOKEN_KEY, token);
    },

    /**
     * 获取 Token
     */
    getToken() {
        return localStorage.getItem(this.TOKEN_KEY);
    },

    /**
     * 清除 Token
     */
    clearToken() {
        localStorage.removeItem(this.TOKEN_KEY);
    },

    /**
     * 保存用户信息
     */
    setUser(user) {
        localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    },

    /**
     * 获取用户信息
     */
    getUser() {
        const userStr = localStorage.getItem(this.USER_KEY);
        return userStr ? JSON.parse(userStr) : null;
    },

    /**
     * 清除所有认证信息
     */
    clear() {
        this.clearToken();
        localStorage.removeItem(this.USER_KEY);
    },

    /**
     * 检查是否已登录
     */
    isLoggedIn() {
        return !!this.getToken();
    },

    /**
     * 获取用户 ID
     */
    getUserId() {
        const user = this.getUser();
        return user?.user_id || user?.id || null;
    },

    /**
     * 获取 Authorization Header
     */
    getAuthHeader() {
        const token = this.getToken();
        return token ? `Bearer ${token}` : null;
    }
};

// 导出给全局使用
window.Auth = Auth;
