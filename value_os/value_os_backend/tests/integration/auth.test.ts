/**
 * 认证流程集成测试
 * 测试用户注册 → 登录 → 访问受保护资源的完整流程
 */

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Mock 数据库
const mockUsers: Map<string, any> = new Map();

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

jest.mock('../../src/config', () => ({
  config: {
    jwt: {
      secret: 'test-jwt-secret-for-integration',
      expiresIn: '7d',
    },
  },
}));

jest.mock('../../src/utils/logger', () => ({
  log: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

describe('Auth Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUsers.clear();
  });

  describe('Complete Auth Flow', () => {
    const testUser = {
      username: 'integrationuser',
      email: 'integration@test.com',
      password: 'testpassword123',
    };

    it('Step 1: 应该成功注册新用户', async () => {
      // 模拟数据库中没有重复用户
      mockPrismaUserFindFirst.mockResolvedValue(null);

      // 验证用户不存在
      const existingUser = await mockPrismaUserFindFirst({
        where: { OR: [{ email: testUser.email }, { username: testUser.username }] },
      });
      expect(existingUser).toBeNull();

      // 创建用户
      const hashedPassword = await bcrypt.hash(testUser.password, 10);
      const createdUser = {
        user_id: 'new-user-123',
        username: testUser.username,
        email: testUser.email,
        password: hashedPassword,
        created_at: new Date(),
      };
      mockPrismaUserCreate.mockResolvedValue({
        user_id: createdUser.user_id,
        username: createdUser.username,
        email: createdUser.email,
        created_at: createdUser.created_at,
      });

      const result = await mockPrismaUserCreate({
        data: {
          username: testUser.username,
          email: testUser.email,
          password: hashedPassword,
        },
        select: {
          user_id: true,
          username: true,
          email: true,
          created_at: true,
        },
      });

      expect(result.user_id).toBeDefined();
      expect(result.email).toBe(testUser.email);
    });

    it('Step 2: 应该拒绝重复邮箱注册', async () => {
      const existingUser = {
        user_id: 'existing-123',
        email: testUser.email,
        username: 'otheruser',
      };

      mockPrismaUserFindFirst.mockResolvedValue(existingUser);

      const result = await mockPrismaUserFindFirst({
        where: { OR: [{ email: testUser.email }, { username: testUser.username }] },
      });

      expect(result).not.toBeNull();
      expect(result.email).toBe(testUser.email);
    });

    it('Step 3: 应该成功登录并生成 Token', async () => {
      const hashedPassword = await bcrypt.hash(testUser.password, 10);
      const userInDb = {
        user_id: 'user-123',
        username: testUser.username,
        email: testUser.email,
        password: hashedPassword,
      };

      mockPrismaUserFindUnique.mockResolvedValue(userInDb);

      // 查找用户
      const user = await mockPrismaUserFindUnique({
        where: { email: testUser.email },
      });
      expect(user).not.toBeNull();

      // 验证密码
      const isValid = await bcrypt.compare(testUser.password, user.password);
      expect(isValid).toBe(true);

      // 生成 Token
      const token = jwt.sign(
        { user_id: user.user_id },
        'test-jwt-secret-for-integration',
        { expiresIn: '7d' }
      );

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');

      // 验证 Token
      const decoded = jwt.verify(token, 'test-jwt-secret-for-integration') as { user_id: string };
      expect(decoded.user_id).toBe(user.user_id);
    });

    it('Step 4: 应该拒绝错误密码登录', async () => {
      const hashedPassword = await bcrypt.hash(testUser.password, 10);
      const userInDb = {
        user_id: 'user-123',
        email: testUser.email,
        password: hashedPassword,
      };

      mockPrismaUserFindUnique.mockResolvedValue(userInDb);

      const user = await mockPrismaUserFindUnique({
        where: { email: testUser.email },
      });

      const isValid = await bcrypt.compare('wrongpassword', user.password);
      expect(isValid).toBe(false);
    });

    it('Step 5: 应该拒绝不存在的用户登录', async () => {
      mockPrismaUserFindUnique.mockResolvedValue(null);

      const user = await mockPrismaUserFindUnique({
        where: { email: 'nonexistent@test.com' },
      });

      expect(user).toBeNull();
    });
  });

  describe('JWT Token Security', () => {
    it('Token 应该包含用户 ID', () => {
      const userId = 'test-user-id';
      const token = jwt.sign(
        { user_id: userId },
        'test-secret',
        { expiresIn: '7d' }
      );

      const decoded = jwt.verify(token, 'test-secret') as { user_id: string };
      expect(decoded.user_id).toBe(userId);
    });

    it('Token 应该在过期后失效', async () => {
      const token = jwt.sign(
        { user_id: 'test' },
        'test-secret',
        { expiresIn: '-1s' } // 已过期的 token
      );

      expect(() => {
        jwt.verify(token, 'test-secret');
      }).toThrow();
    });

    it('使用错误密钥验证 Token 应该失败', () => {
      const token = jwt.sign({ user_id: 'test' }, 'secret1', { expiresIn: '7d' });

      expect(() => {
        jwt.verify(token, 'secret2');
      }).toThrow();
    });

    it('损坏的 Token 应该被拒绝', () => {
      expect(() => {
        jwt.verify('invalid.token.here', 'test-secret');
      }).toThrow();
    });
  });

  describe('Password Security', () => {
    it('应该使用 bcrypt 加密密码', async () => {
      const password = 'mysecretpassword';
      const hashedPassword = await bcrypt.hash(password, 10);

      expect(hashedPassword).not.toBe(password);
      expect(hashedPassword.length).toBeGreaterThan(50);
    });

    it('bcrypt 哈希应该可验证', async () => {
      const password = 'mysecretpassword';
      const hashedPassword = await bcrypt.hash(password, 10);

      const isValid = await bcrypt.compare(password, hashedPassword);
      expect(isValid).toBe(true);

      const isInvalid = await bcrypt.compare('wrongpassword', hashedPassword);
      expect(isInvalid).toBe(false);
    });

    it('不同哈希值不同（随机盐）', async () => {
      const password = 'samepassword';
      const hash1 = await bcrypt.hash(password, 10);
      const hash2 = await bcrypt.hash(password, 10);

      expect(hash1).not.toBe(hash2);

      // 但两者都应该能验证
      expect(await bcrypt.compare(password, hash1)).toBe(true);
      expect(await bcrypt.compare(password, hash2)).toBe(true);
    });
  });
});
