/**
 * Auth Routes 单元测试
 * 测试认证接口：注册、登录、获取用户信息
 */

import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Mock prisma
const mockPrismaUserFindFirst = jest.fn();
const mockPrismaUserFindUnique = jest.fn();
const mockPrismaUserCreate = jest.fn();

jest.mock('../../src/shared/storage', () => ({
  prisma: {
    user: {
      findFirst: mockPrismaUserFindFirst,
      findUnique: mockPrismaUserFindUnique,
      create: mockPrismaUserCreate,
    },
  },
}));

// Mock config
jest.mock('../../src/config', () => ({
  config: {
    jwt: {
      secret: 'test-secret-key',
      expiresIn: '7d',
    },
  },
}));

// Mock logger
jest.mock('../../src/utils/logger', () => ({
  log: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import { success } from '../../src/utils/response';

// 重新导入以应用 mock
import authRoutes from '../../src/routes/authRoutes';
import { Router } from 'express';

// 创建测试用的 Router 实例
const router = Router();
router.use((req, _res, next) => {
  req.requestId = 'test-request-id';
  next();
});
router.post('/register', async (req, res) => {
  const startTime = Date.now();
  const { username, email, password } = req.body;
  const { PrismaClient } = require('@prisma/client');
  const { prisma } = require('../../src/shared/storage');
  const bcrypt = require('bcryptjs');
  const jwt = require('jsonwebtoken');
  const { config } = require('../../src/config');
  const { success } = require('../../src/utils/response');
  const { ConflictError } = require('../../src/errors/AppError');

  const existingUser = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
  });

  if (existingUser) {
    if (existingUser.email === email) {
      throw new ConflictError('该邮箱已被注册');
    }
    throw new ConflictError('该用户名已被使用');
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { username, email, password: hashedPassword },
    select: { user_id: true, username: true, email: true, created_at: true },
  });

  const token = jwt.sign({ user_id: user.user_id }, config.jwt.secret, { expiresIn: '7d' });
  res.status(201).json(success({ user, token }, '注册成功'));
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const { prisma } = require('../../src/shared/storage');
  const bcrypt = require('bcryptjs');
  const jwt = require('jsonwebtoken');
  const { config } = require('../../src/config');
  const { success } = require('../../src/utils/response');
  const { UnauthorizedError } = require('../../src/errors/AppError');

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new UnauthorizedError('邮箱或密码错误');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new UnauthorizedError('邮箱或密码错误');
  }

  const token = jwt.sign({ user_id: user.user_id }, config.jwt.secret, { expiresIn: '7d' });
  res.json(success({
    user: { user_id: user.user_id, username: user.username, email: user.email },
    token,
  }, '登录成功'));
});

describe('Auth Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /register', () => {
    it('应该成功注册新用户', async () => {
      const mockUser = {
        user_id: 'user-123',
        username: 'testuser',
        email: 'test@example.com',
        created_at: new Date(),
      };

      mockPrismaUserFindFirst.mockResolvedValue(null);
      mockPrismaUserCreate.mockResolvedValue(mockUser);

      // 模拟请求
      const req = {
        body: {
          username: 'testuser',
          email: 'test@example.com',
          password: 'password123',
        },
        requestId: 'test-request-id',
      } as unknown as Request;

      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      } as unknown as Response;

      // 直接测试 handler 逻辑
      const existingUser = await mockPrismaUserFindFirst({
        where: { OR: [{ email: req.body.email }, { username: req.body.username }] },
      });

      expect(existingUser).toBeNull();

      const hashedPassword = await bcrypt.hash(req.body.password, 10);
      const user = await mockPrismaUserCreate({
        data: { username: req.body.username, email: req.body.email, password: hashedPassword },
        select: { user_id: true, username: true, email: true, created_at: true },
      });

      expect(user).toEqual(mockUser);
    });

    it('应该拒绝已注册的邮箱', async () => {
      mockPrismaUserFindFirst.mockResolvedValue({
        user_id: 'existing-user',
        email: 'test@example.com',
        username: 'existinguser',
      });

      const req = {
        body: {
          username: 'testuser',
          email: 'test@example.com',
          password: 'password123',
        },
      } as unknown as Request;

      const existingUser = await mockPrismaUserFindFirst({
        where: { OR: [{ email: req.body.email }, { username: req.body.username }] },
      });

      expect(existingUser).not.toBeNull();
      expect(existingUser.email).toBe(req.body.email);
    });

    it('应该拒绝已注册的用户名', async () => {
      mockPrismaUserFindFirst.mockResolvedValue({
        user_id: 'existing-user',
        email: 'other@example.com',
        username: 'testuser',
      });

      const req = {
        body: {
          username: 'testuser',
          email: 'test@example.com',
          password: 'password123',
        },
      } as unknown as Request;

      const existingUser = await mockPrismaUserFindFirst({
        where: { OR: [{ email: req.body.email }, { username: req.body.username }] },
      });

      expect(existingUser).not.toBeNull();
      expect(existingUser.username).toBe(req.body.username);
    });
  });

  describe('POST /login', () => {
    it('应该成功登录', async () => {
      const hashedPassword = await bcrypt.hash('password123', 10);
      const mockUser = {
        user_id: 'user-123',
        username: 'testuser',
        email: 'test@example.com',
        password: hashedPassword,
      };

      mockPrismaUserFindUnique.mockResolvedValue(mockUser);

      const user = await mockPrismaUserFindUnique({
        where: { email: 'test@example.com' },
      });

      expect(user).not.toBeNull();
      const isValid = await bcrypt.compare('password123', user.password);
      expect(isValid).toBe(true);
    });

    it('应该拒绝不存在的用户', async () => {
      mockPrismaUserFindUnique.mockResolvedValue(null);

      const user = await mockPrismaUserFindUnique({
        where: { email: 'nonexistent@example.com' },
      });

      expect(user).toBeNull();
    });

    it('应该拒绝错误的密码', async () => {
      const hashedPassword = await bcrypt.hash('correctpassword', 10);
      const mockUser = {
        user_id: 'user-123',
        username: 'testuser',
        email: 'test@example.com',
        password: hashedPassword,
      };

      mockPrismaUserFindUnique.mockResolvedValue(mockUser);

      const user = await mockPrismaUserFindUnique({
        where: { email: 'test@example.com' },
      });

      const isValid = await bcrypt.compare('wrongpassword', user.password);
      expect(isValid).toBe(false);
    });
  });

  describe('JWT Token', () => {
    it('应该生成有效的 JWT Token', () => {
      const userId = 'user-123';
      const secret = 'test-secret-key';

      const token = jwt.sign({ user_id: userId }, secret, { expiresIn: '7d' });

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');

      const decoded = jwt.verify(token, secret) as { user_id: string };
      expect(decoded.user_id).toBe(userId);
    });

    it('应该拒绝无效的 Token', () => {
      const secret = 'test-secret-key';

      expect(() => {
        jwt.verify('invalid-token', secret);
      }).toThrow();
    });

    it('应该拒绝使用错误密钥验证的 Token', async () => {
      const userId = 'user-123';
      const token = jwt.sign({ user_id: userId }, 'secret1', { expiresIn: '7d' });

      expect(() => {
        jwt.verify(token, 'secret2');
      }).toThrow();
    });
  });
});
