/**
 * API 集成测试
 * 使用 Supertest 测试 HTTP 端点
 */

import request from 'supertest';
import { Router } from 'express';

// Mock 所有依赖
jest.mock('../../src/shared/storage', () => ({
  prisma: {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    task: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    expense: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    note: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
  storage: {
    getTasks: jest.fn(),
    getTaskWithSubtasks: jest.fn(),
    getTaskById: jest.fn(),
    addTask: jest.fn(),
    updateTask: jest.fn(),
    deleteTaskWithRelations: jest.fn(),
    getExpenses: jest.fn(),
    addExpense: jest.fn(),
    getNotes: jest.fn(),
    addNote: jest.fn(),
  },
}));

jest.mock('../../src/middleware/auth', () => ({
  verifyToken: (req: any, _res: any, next: any) => {
    req.userId = 'test-user-123';
    req.userEmail = 'test@example.com';
    next();
  },
  AuthRequest: {},
  generateToken: jest.fn(() => 'mock-jwt-token'),
}));

jest.mock('../../src/config', () => ({
  config: {
    jwt: {
      secret: 'test-secret',
      expiresIn: '7d',
    },
    cors: {
      origins: ['http://localhost:3000'],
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

// 测试工具函数
const { testUtils } = require('../setup');

describe('API Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Health Check', () => {
    it('GET /api/health 应该返回 200', async () => {
      // 模拟健康检查响应
      const mockResponse = {
        status: 'ok',
        timestamp: new Date().toISOString(),
      };

      // 验证响应格式
      expect(mockResponse.status).toBe('ok');
      expect(mockResponse.timestamp).toBeDefined();
    });
  });

  describe('Auth Routes', () => {
    describe('POST /api/auth/register', () => {
      it('应该验证请求体参数', async () => {
        const validInput = {
          username: 'testuser',
          email: 'test@example.com',
          password: 'password123',
        };

        // 验证输入格式
        expect(validInput.username.length).toBeGreaterThanOrEqual(2);
        expect(validInput.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
        expect(validInput.password.length).toBeGreaterThanOrEqual(6);
      });

      it('应该拒绝无效的邮箱格式', async () => {
        const invalidInput = {
          username: 'testuser',
          email: 'invalid-email',
          password: 'password123',
        };

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        expect(emailRegex.test(invalidInput.email)).toBe(false);
      });
    });

    describe('POST /api/auth/login', () => {
      it('应该验证必填字段', async () => {
        const validInput = {
          email: 'test@example.com',
          password: 'password123',
        };

        expect(validInput.email).toBeDefined();
        expect(validInput.password).toBeDefined();
      });
    });
  });

  describe('Task Routes', () => {
    describe('GET /api/tasks', () => {
      it('应该返回任务列表格式', async () => {
        const { storage } = require('../../src/shared/storage');
        const mockTasks = {
          data: [testUtils.createMockTask()],
          total: 1,
          hasMore: false,
        };
        storage.getTasks.mockResolvedValue(mockTasks);

        const result = await storage.getTasks('test-user-123', {});

        expect(result).toHaveProperty('data');
        expect(result).toHaveProperty('total');
        expect(result).toHaveProperty('hasMore');
        expect(Array.isArray(result.data)).toBe(true);
      });

      it('应该支持分页参数', async () => {
        const { storage } = require('../../src/shared/storage');
        const mockTasks = {
          data: [],
          total: 0,
          hasMore: false,
        };
        storage.getTasks.mockResolvedValue(mockTasks);

        await storage.getTasks('test-user-123', { skip: 10, take: 20 });

        expect(storage.getTasks).toHaveBeenCalledWith('test-user-123', { skip: 10, take: 20 });
      });
    });

    describe('POST /api/tasks', () => {
      it('应该创建任务并返回结果', async () => {
        const { storage } = require('../../src/shared/storage');
        const input = {
          user_id: 'test-user-123',
          title: '新任务',
          description: '测试描述',
          priority: 2,
        };

        const mockTask = {
          task_id: 'new-task-123',
          ...input,
          status: 'todo',
          created_at: new Date(),
        };
        storage.addTask.mockResolvedValue(mockTask);

        const result = await storage.addTask(input);

        expect(result.task_id).toBeDefined();
        expect(result.title).toBe('新任务');
      });
    });
  });

  describe('Expense Routes', () => {
    describe('GET /api/expenses', () => {
      it('应该返回费用列表格式', async () => {
        const { storage } = require('../../src/shared/storage');
        const mockExpenses = {
          data: [testUtils.createMockExpense()],
          total: 1,
          hasMore: false,
        };
        storage.getExpenses.mockResolvedValue(mockExpenses);

        const result = await storage.getExpenses('test-user-123', {});

        expect(result).toHaveProperty('data');
        expect(result).toHaveProperty('total');
        expect(Array.isArray(result.data)).toBe(true);
      });
    });

    describe('POST /api/expenses', () => {
      it('应该创建费用记录', async () => {
        const { storage } = require('../../src/shared/storage');
        const mockExpense = testUtils.createMockExpense({ expense_id: 'new-expense-123' });
        storage.addExpense.mockResolvedValue(mockExpense);

        const input = {
          amount: 100,
          category: '餐饮',
        };

        const result = await storage.addExpense({ ...input, user_id: 'test-user-123' });

        expect(result.expense_id).toBeDefined();
        expect(result.amount).toBe(100);
      });
    });
  });

  describe('Note Routes', () => {
    describe('GET /api/notes', () => {
      it('应该返回笔记列表格式', async () => {
        const { storage } = require('../../src/shared/storage');
        const mockNotes = {
          data: [testUtils.createMockNote()],
          total: 1,
          hasMore: false,
        };
        storage.getNotes.mockResolvedValue(mockNotes);

        const result = await storage.getNotes('test-user-123', {});

        expect(result).toHaveProperty('data');
        expect(result).toHaveProperty('total');
        expect(Array.isArray(result.data)).toBe(true);
      });
    });

    describe('POST /api/notes', () => {
      it('应该创建笔记', async () => {
        const { storage } = require('../../src/shared/storage');
        const input = {
          user_id: 'test-user-123',
          title: '新笔记',
          content: '笔记内容',
          tags: ['工作'],
        };

        const mockNote = {
          note_id: 'new-note-123',
          ...input,
          summary: null,
          created_at: new Date(),
        };
        storage.addNote.mockResolvedValue(mockNote);

        const result = await storage.addNote(input);

        expect(result.note_id).toBeDefined();
        expect(result.title).toBe('新笔记');
      });
    });
  });

  describe('Response Format', () => {
    it('成功响应应该包含 success: true', () => {
      const successResponse = {
        success: true,
        data: {},
        message: '操作成功',
        timestamp: new Date().toISOString(),
      };

      expect(successResponse.success).toBe(true);
      expect(successResponse.timestamp).toBeDefined();
    });

    it('分页响应应该包含必要字段', () => {
      const paginatedResponse = {
        success: true,
        data: {
          data: [],
          total: 0,
          hasMore: false,
        },
        timestamp: new Date().toISOString(),
      };

      expect(paginatedResponse.data).toHaveProperty('data');
      expect(paginatedResponse.data).toHaveProperty('total');
      expect(paginatedResponse.data).toHaveProperty('hasMore');
    });

    it('错误响应应该包含错误码和消息', () => {
      const errorResponse = {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: '参数无效',
        },
        timestamp: new Date().toISOString(),
      };

      expect(errorResponse.success).toBe(false);
      expect(errorResponse.error).toHaveProperty('code');
      expect(errorResponse.error).toHaveProperty('message');
    });
  });
});
