/**
 * [@MODULE: VALIDATION_MIDDLEWARE_START]
 * 请求验证中间件
 */

import { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../errors/AppError';
import { fail } from '../utils/response';

/**
 * 验证任务创建请求
 */
export const validateTaskInput = (req: Request, res: Response, next: NextFunction): void => {
  const { title, priority, status, due_date } = req.body;

  if (!title || typeof title !== 'string' || title.trim().length === 0) {
    res.status(400).json(fail('VALIDATION_ERROR', '标题不能为空'));
    return;
  }

  if (title.length > 500) {
    res.status(400).json(fail('VALIDATION_ERROR', '标题过长（最多500字符）'));
    return;
  }

  if (priority !== undefined && (typeof priority !== 'number' || priority < 1 || priority > 3)) {
    res.status(400).json(fail('VALIDATION_ERROR', '优先级必须为1（高）、2（中）或3（低）'));
    return;
  }

  if (status !== undefined) {
    const validStatuses = ['todo', 'in_progress', 'done', 'archived'];
    if (!validStatuses.includes(status)) {
      res.status(400).json(fail('VALIDATION_ERROR', `状态必须是: ${validStatuses.join(', ')}`));
      return;
    }
  }

  if (due_date !== undefined) {
    const date = new Date(due_date);
    if (isNaN(date.getTime())) {
      res.status(400).json(fail('VALIDATION_ERROR', '日期格式无效'));
      return;
    }
  }

  next();
};

/**
 * 验证费用创建请求
 */
export const validateExpenseInput = (req: Request, res: Response, next: NextFunction): void => {
  const { amount, category, currency, spent_at } = req.body;

  if (amount === undefined || typeof amount !== 'number' || amount < 0) {
    res.status(400).json(fail('VALIDATION_ERROR', '金额必须为非负数字'));
    return;
  }

  if (amount > 999999999) {
    res.status(400).json(fail('VALIDATION_ERROR', '金额过大'));
    return;
  }

  if (category !== undefined && typeof category !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '分类必须为字符串'));
    return;
  }

  if (currency !== undefined && typeof currency !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '货币单位必须为字符串'));
    return;
  }

  if (spent_at !== undefined) {
    const date = new Date(spent_at);
    if (isNaN(date.getTime())) {
      res.status(400).json(fail('VALIDATION_ERROR', '日期格式无效'));
      return;
    }
  }

  next();
};

/**
 * 验证笔记创建请求
 */
export const validateNoteInput = (req: Request, res: Response, next: NextFunction): void => {
  const { title, content, tags } = req.body;

  if (!title || typeof title !== 'string' || title.trim().length === 0) {
    res.status(400).json(fail('VALIDATION_ERROR', '标题不能为空'));
    return;
  }

  if (title.length > 200) {
    res.status(400).json(fail('VALIDATION_ERROR', '标题过长（最多200字符）'));
    return;
  }

  if (content !== undefined && typeof content !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '内容必须为字符串'));
    return;
  }

  if (tags !== undefined) {
    if (!Array.isArray(tags)) {
      res.status(400).json(fail('VALIDATION_ERROR', '标签必须为数组'));
      return;
    }
    for (const tag of tags) {
      if (typeof tag !== 'string') {
        res.status(400).json(fail('VALIDATION_ERROR', '每个标签必须为字符串'));
        return;
      }
    }
  }

  next();
};

/**
 * 验证注册请求
 */
export const validateRegisterInput = (req: Request, res: Response, next: NextFunction): void => {
  const { username, email, password } = req.body;

  if (!username || typeof username !== 'string' || username.trim().length === 0) {
    res.status(400).json(fail('VALIDATION_ERROR', '用户名不能为空'));
    return;
  }

  if (username.length < 2 || username.length > 50) {
    res.status(400).json(fail('VALIDATION_ERROR', '用户名长度必须在2-50字符之间'));
    return;
  }

  if (!email || typeof email !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '邮箱不能为空'));
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json(fail('VALIDATION_ERROR', '邮箱格式无效'));
    return;
  }

  if (!password || typeof password !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '密码不能为空'));
    return;
  }

  if (password.length < 6) {
    res.status(400).json(fail('VALIDATION_ERROR', '密码至少6位'));
    return;
  }

  if (password.length > 100) {
    res.status(400).json(fail('VALIDATION_ERROR', '密码过长（最多100字符）'));
    return;
  }

  next();
};

/**
 * 验证登录请求
 */
export const validateLoginInput = (req: Request, res: Response, next: NextFunction): void => {
  const { email, password } = req.body;

  if (!email || typeof email !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '邮箱不能为空'));
    return;
  }

  if (!password || typeof password !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '密码不能为空'));
    return;
  }

  next();
};

/**
 * 验证手机号格式
 */
export const validatePhoneInput = (req: Request, res: Response, next: NextFunction): void => {
  const { phone } = req.body;

  if (!phone || typeof phone !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '手机号不能为空'));
    return;
  }

  // 中国手机号格式：1开头，11位
  const phoneRegex = /^1[3-9]\d{9}$/;
  if (!phoneRegex.test(phone)) {
    res.status(400).json(fail('VALIDATION_ERROR', '手机号格式不正确'));
    return;
  }

  next();
};

/**
 * 验证验证码格式
 */
export const validateCodeInput = (req: Request, res: Response, next: NextFunction): void => {
  const { phone, code } = req.body;

  if (!phone || typeof phone !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '手机号不能为空'));
    return;
  }

  if (!code || typeof code !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '验证码不能为空'));
    return;
  }

  if (!/^\d{6}$/.test(code)) {
    res.status(400).json(fail('VALIDATION_ERROR', '验证码必须是6位数字'));
    return;
  }

  next();
};

/**
 * 验证设置密码请求
 */
export const validateSetPasswordInput = (req: Request, res: Response, next: NextFunction): void => {
  const { phone, password } = req.body;

  if (!phone || typeof phone !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '手机号不能为空'));
    return;
  }

  if (!password || typeof password !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '密码不能为空'));
    return;
  }

  if (password.length < 6) {
    res.status(400).json(fail('VALIDATION_ERROR', '密码至少6位'));
    return;
  }

  if (password.length > 100) {
    res.status(400).json(fail('VALIDATION_ERROR', '密码过长（最多100字符）'));
    return;
  }

  next();
};

/**
 * 验证摄入文本
 */
export const validateIngestInput = (req: Request, res: Response, next: NextFunction): void => {
  const { text } = req.body;

  if (!text || typeof text !== 'string') {
    res.status(400).json(fail('VALIDATION_ERROR', '文本内容不能为空'));
    return;
  }

  if (text.length > 10000) {
    res.status(400).json(fail('VALIDATION_ERROR', '文本过长（最多10000字符）'));
    return;
  }

  next();
};

// [@MODULE: VALIDATION_MIDDLEWARE_END]
