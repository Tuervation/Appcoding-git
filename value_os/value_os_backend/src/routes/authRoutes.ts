/**
 * [@MODULE: AUTH_ROUTES_START]
 * 认证接口 - 注册和登录
 */

import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { prisma } from '../shared/storage';
import { validateRegisterInput, validateLoginInput, validatePhoneInput, validateCodeInput, validateSetPasswordInput } from '../middleware/validation';
import { asyncHandler } from '../middleware/errorHandler';
import { ValidationError, ConflictError, UnauthorizedError } from '../errors/AppError';
import { success } from '../utils/response';
import { log } from '../utils/logger';
import { config } from '../config';
import { AuthRequest } from '../middleware/auth';
import { sendSmsCode, verifySmsCode } from '../services/SmsService';

const router = Router();

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     tags:
 *       - Auth
 *     summary: 用户注册
 *     description: 创建新用户账户
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - email
 *               - password
 *             properties:
 *               username:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *                 description: 用户名
 *                 example: testuser
 *               email:
 *                 type: string
 *                 format: email
 *                 description: 邮箱地址
 *                 example: test@example.com
 *               password:
 *                 type: string
 *                 minLength: 6
 *                 maxLength: 100
 *                 description: 密码（至少6位）
 *                 example: password123
 *     responses:
 *       201:
 *         description: 注册成功
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               success: true
 *               data:
 *                 user:
 *                   user_id: "uuid"
 *                   username: "testuser"
 *                   email: "test@example.com"
 *                 token: "jwt_token"
 *               message: "注册成功"
 *       400:
 *         description: 参数验证失败
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       409:
 *         description: 邮箱或用户名已存在
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/register', validateRegisterInput, asyncHandler(async (req, res) => {
  const startTime = Date.now();
  const { username, email, password } = req.body;

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ email }, { username }],
    },
  });

  if (existingUser) {
    if (existingUser.email === email) {
      log.warn('AUTH', 'REGISTER', 'Registration failed: email already exists', { requestId: req.requestId, email });
      throw new ConflictError('该邮箱已被注册');
    }
    log.warn('AUTH', 'REGISTER', 'Registration failed: username already exists', { requestId: req.requestId, username });
    throw new ConflictError('该用户名已被使用');
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      username,
      email,
      password: hashedPassword,
    },
    select: {
      user_id: true,
      username: true,
      email: true,
      created_at: true,
    },
  });

  const token = jwt.sign({ user_id: user.user_id }, config.jwt.secret, { expiresIn: '7d' });

  log.info('AUTH', 'REGISTER', 'User registered successfully', {
    requestId: req.requestId,
    userId: user.user_id,
    email: user.email,
    duration: Date.now() - startTime,
  });

  res.status(201).json(success({
    user,
    token,
  }, '注册成功'));
}));

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags:
 *       - Auth
 *     summary: 用户登录
 *     description: 使用邮箱和密码登录，返回 JWT Token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: 邮箱地址
 *                 example: test@example.com
 *               password:
 *                 type: string
 *                 description: 密码
 *                 example: password123
 *     responses:
 *       200:
 *         description: 登录成功
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               success: true
 *               data:
 *                 user:
 *                   user_id: "uuid"
 *                   username: "testuser"
 *                   email: "test@example.com"
 *                 token: "jwt_token"
 *               message: "登录成功"
 *       401:
 *         description: 邮箱或密码错误
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/login', validateLoginInput, asyncHandler(async (req, res) => {
  const startTime = Date.now();
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    log.warn('AUTH', 'LOGIN', 'Login failed: user not found', { requestId: req.requestId, email });
    throw new UnauthorizedError('邮箱或密码错误');
  }

  if (!user.password) {
    log.warn('AUTH', 'LOGIN', 'Login failed: password not set', { requestId: req.requestId, userId: user.user_id });
    throw new UnauthorizedError('请使用手机验证码登录');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    log.warn('AUTH', 'LOGIN', 'Login failed: invalid password', { requestId: req.requestId, userId: user.user_id });
    throw new UnauthorizedError('邮箱或密码错误');
  }

  const token = jwt.sign({ user_id: user.user_id }, config.jwt.secret, { expiresIn: '7d' });

  log.info('AUTH', 'LOGIN', 'User logged in successfully', {
    requestId: req.requestId,
    userId: user.user_id,
    email: user.email,
    duration: Date.now() - startTime,
  });

  res.json(success({
    user: {
      user_id: user.user_id,
      username: user.username,
      email: user.email,
    },
    token,
  }, '登录成功'));
}));

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     tags:
 *       - Auth
 *     summary: 获取当前用户信息
 *     description: 根据 Token 获取当前登录用户的详细信息
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 成功获取用户信息
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               success: true
 *               data:
 *                 user_id: "uuid"
 *                 username: "testuser"
 *                 email: "test@example.com"
 *                 created_at: "2024-01-15T10:30:00.000Z"
 *       401:
 *         description: 未授权或 Token 无效
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/me', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('请先登录');
  }

  const token = authHeader.split(' ')[1];

  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
  } catch (error) {
    log.warn('AUTH', 'ME', 'Token verification failed', { requestId: req.requestId });
    throw new UnauthorizedError('登录已过期，请重新登录');
  }

  const user = await prisma.user.findUnique({
    where: { user_id: decoded.user_id },
    select: {
      user_id: true,
      username: true,
      email: true,
      created_at: true,
    },
  });

  if (!user) {
    log.warn('AUTH', 'ME', 'User not found', { requestId: req.requestId, userId: decoded.user_id });
    throw new UnauthorizedError('用户不存在');
  }

  log.info('AUTH', 'ME', 'User profile retrieved', {
    requestId: req.requestId,
    userId: user.user_id,
    duration: Date.now() - startTime,
  });

  res.json(success(user));
}));

/**
 * @openapi
 * /api/auth/send-code:
 *   post:
 *     tags:
 *       - Auth
 *     summary: 发送手机验证码
 *     description: 向指定手机号发送6位数字验证码
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone
 *             properties:
 *               phone:
 *                 type: string
 *                 description: 手机号（中国大陆手机号）
 *                 example: "13800138000"
 *     responses:
 *       200:
 *         description: 验证码发送成功
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               success: true
 *               data:
 *                 is_new_user: true
 *               message: "验证码已发送"
 *       400:
 *         description: 参数验证失败
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/send-code', validatePhoneInput, asyncHandler(async (req, res) => {
  const startTime = Date.now();
  const { phone } = req.body;

  const result = await sendSmsCode(phone);

  if (!result.success) {
    throw new ValidationError(result.error || '发送失败');
  }

  log.info('AUTH', 'SEND_CODE', 'Code sent successfully', {
    requestId: req.requestId,
    phone: phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
    isNewUser: result.isNewUser,
    duration: Date.now() - startTime,
  });

  res.json(success({
    is_new_user: result.isNewUser,
  }, '验证码已发送'));
}));

/**
 * @openapi
 * /api/auth/verify-code:
 *   post:
 *     tags:
 *       - Auth
 *     summary: 验证手机验证码
 *     description: 验证用户输入的验证码，验证成功则自动登录或注册
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone
 *               - code
 *             properties:
 *               phone:
 *                 type: string
 *                 description: 手机号
 *                 example: "13800138000"
 *               code:
 *                 type: string
 *                 description: 6位验证码
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: 验证成功
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               success: true
 *               data:
 *                 user:
 *                   user_id: "uuid"
 *                   username: "用户8000"
 *                   phone: "13800138000"
 *                   password_set: false
 *                 token: "jwt_token"
 *                 is_new_user: true
 *               message: "验证成功"
 *       400:
 *         description: 验证码错误或已过期
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/verify-code', validateCodeInput, asyncHandler(async (req, res) => {
  const startTime = Date.now();
  const { phone, code } = req.body;

  const result = await verifySmsCode(phone, code);

  if (!result.success) {
    log.warn('AUTH', 'VERIFY_CODE', 'Verification failed', {
      requestId: req.requestId,
      phone: phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
      error: result.error,
    });
    throw new ValidationError(result.error || '验证失败');
  }

  log.info('AUTH', 'VERIFY_CODE', 'Verification successful', {
    requestId: req.requestId,
    userId: result.user?.user_id,
    phone: phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
    isNewUser: result.isNewUser,
    duration: Date.now() - startTime,
  });

  res.json(success({
    user: result.user,
    token: result.token,
    is_new_user: result.isNewUser,
  }, '验证成功'));
}));

/**
 * @openapi
 * /api/auth/set-password:
 *   post:
 *     tags:
 *       - Auth
 *     summary: 设置密码
 *     description: 首次注册后设置密码（需要已验证手机号并登录）
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone
 *               - password
 *             properties:
 *               phone:
 *                 type: string
 *                 description: 手机号
 *                 example: "13800138000"
 *               password:
 *                 type: string
 *                 minLength: 6
 *                 description: 新密码（至少6位）
 *                 example: "password123"
 *     responses:
 *       200:
 *         description: 密码设置成功
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *             example:
 *               success: true
 *               data:
 *                 user:
 *                   user_id: "uuid"
 *                   username: "用户8000"
 *                   phone: "13800138000"
 *                   password_set: true
 *               message: "密码设置成功"
 *       400:
 *         description: 参数验证失败
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: 未授权
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/set-password', validateSetPasswordInput, asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { phone, password } = req.body;

  // 获取当前登录用户
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('请先登录');
  }

  const token = authHeader.split(' ')[1];
  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
  } catch (error) {
    throw new UnauthorizedError('登录已过期，请重新验证');
  }

  // 验证手机号匹配
  const user = await prisma.user.findUnique({
    where: { user_id: decoded.user_id },
  });

  if (!user) {
    throw new UnauthorizedError('用户不存在');
  }

  if (user.phone !== phone) {
    throw new UnauthorizedError('手机号不匹配');
  }

  // 加密密码
  const hashedPassword = await bcrypt.hash(password, 10);

  // 更新用户密码
  const updatedUser = await prisma.user.update({
    where: { user_id: user.user_id },
    data: {
      password: hashedPassword,
      password_set: true,
    },
    select: {
      user_id: true,
      username: true,
      email: true,
      phone: true,
      password_set: true,
    },
  });

  log.info('AUTH', 'SET_PASSWORD', 'Password set successfully', {
    requestId: req.requestId,
    userId: user.user_id,
    phone: phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
    duration: Date.now() - startTime,
  });

  res.json(success({
    user: updatedUser,
  }, '密码设置成功'));
}));

export default router;

// [@MODULE: AUTH_ROUTES_END]
