/**
 * E2E 用户场景测试
 * 测试完整的用户流程
 */

import request from 'supertest';
import express from 'express';
import { EntityType } from '../../src/shared/types';

// Mock 所有服务
const mockParseText = jest.fn();
const mockTranscribe = jest.fn();
const mockDispatch = jest.fn();
const mockTaskFindMany = jest.fn();
const mockTaskCreate = jest.fn();
const mockTaskUpdate = jest.fn();
const mockTaskDelete = jest.fn();
const mockExpenseFindMany = jest.fn();
const mockExpenseCreate = jest.fn();
const mockNoteFindMany = jest.fn();
const mockNoteCreate = jest.fn();
const mockUserFindUnique = jest.fn();
const mockUserCreate = jest.fn();

jest.mock('../../src/services/LlmService', () => ({
  LlmService: jest.fn().mockImplementation(() => ({
    parseText: mockParseText,
  })),
}));

jest.mock('../../src/services/SttService', () => ({
  SttService: jest.fn().mockImplementation(() => ({
    transcribe: mockTranscribe,
  })),
}));

jest.mock('../../src/services/DispatcherService', () => ({
  DispatcherService: jest.fn().mockImplementation(() => ({
    dispatch: mockDispatch,
  })),
}));

jest.mock('../../src/shared/storage', () => ({
  prisma: {
    task: {
      findMany: mockTaskFindMany,
      create: mockTaskCreate,
      update: mockTaskUpdate,
      delete: mockTaskDelete,
    },
    expense: {
      findMany: mockExpenseFindMany,
      create: mockExpenseCreate,
    },
    note: {
      findMany: mockNoteFindMany,
      create: mockNoteCreate,
    },
    user: {
      findUnique: mockUserFindUnique,
      create: mockUserCreate,
    },
  },
}));

jest.mock('../../src/utils/logger', () => ({
  log: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// Mock 认证中间件
jest.mock('../../src/middleware/auth', () => ({
  verifyToken: (req: any, res: any, next: any) => {
    req.userId = 'test-user-id';
    req.userEmail = 'test@example.com';
    next();
  },
  generateToken: jest.fn().mockReturnValue('mock-jwt-token'),
}));

import taskRoutes from '../../src/routes/taskRoutes';
import expenseRoutes from '../../src/routes/expenseRoutes';
import noteRoutes from '../../src/routes/noteRoutes';
import ingestRoutes from '../../src/routes/ingestRoutes';
import searchRoutes from '../../src/routes/searchRoutes';

describe('E2E 用户场景测试', () => {
  let app: express.Application;
  const userId = 'test-user-id';

  beforeEach(() => {
    jest.clearAllMocks();
    console.log('[TEST] E2E 测试开始');

    app = express();
    app.use(express.json());
    app.use((req: any, res, next) => {
      req.requestId = 'test-request-id';
      next();
    });

    app.use('/api/tasks', taskRoutes);
    app.use('/api/expenses', expenseRoutes);
    app.use('/api/notes', noteRoutes);
    app.use('/api/ingest', ingestRoutes);
    app.use('/api/search', searchRoutes);

    app.use((err: any, req: any, res: any, next: any) => {
      const status = err.statusCode || 500;
      res.status(status).json({
        success: false,
        error: {
          code: err.code || 'INTERNAL_ERROR',
          message: err.message,
        },
      });
    });
  });

  afterEach(() => {
    console.log('[TEST] E2E 测试结束');
  });

  describe('场景1: 任务管理完整流程', () => {
    it('用户可以创建、查看、更新、删除任务', async () => {
      console.log('[TEST] 场景1: 任务管理完整流程');

      // 1. 创建任务
      mockTaskCreate.mockResolvedValueOnce({
        task_id: 'task-1',
        user_id: userId,
        title: '测试任务',
        priority: 2,
        status: 'todo',
        created_at: new Date(),
      });

      const createResponse = await request(app)
        .post('/api/tasks')
        .send({
          title: '测试任务',
          priority: 2,
        });

      expect(createResponse.status).toBe(201);
      expect(createResponse.body.data.title).toBe('测试任务');
      console.log('[TEST] 步骤1: 创建任务成功');

      // 2. 查看任务列表
      mockTaskFindMany.mockResolvedValueOnce([
        { task_id: 'task-1', title: '测试任务', user_id: userId },
      ]);

      const listResponse = await request(app)
        .get('/api/tasks');

      expect(listResponse.status).toBe(200);
      expect(listResponse.body.data.data).toHaveLength(1);
      console.log('[TEST] 步骤2: 查看任务列表成功');

      // 3. 更新任务状态
      mockTaskUpdate.mockResolvedValueOnce({
        task_id: 'task-1',
        status: 'done',
      });

      const updateResponse = await request(app)
        .patch('/api/tasks/task-1')
        .send({ status: 'done' });

      expect(updateResponse.status).toBe(200);
      console.log('[TEST] 步骤3: 更新任务状态成功');

      // 4. 删除任务
      mockTaskDelete.mockResolvedValueOnce({ task_id: 'task-1' });

      const deleteResponse = await request(app)
        .delete('/api/tasks/task-1');

      expect(deleteResponse.status).toBe(200);
      console.log('[TEST] 步骤4: 删除任务成功');

      console.log('[TEST] ✅ 任务管理完整流程测试通过');
    });
  });

  describe('场景2: 智能录入流程', () => {
    it('用户可以通过文本创建任务', async () => {
      console.log('[TEST] 场景2: 文本智能录入');

      mockParseText.mockResolvedValueOnce({
        intent: EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.95,
        data: {
          title: '明天下午3点开会',
          priority: 2,
        },
        need_confirmation: false,
      });

      mockDispatch.mockResolvedValueOnce({
        task_id: 'task-new',
        title: '明天下午3点开会',
      });

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '明天下午3点开会' });

      expect(response.status).toBe(200);
      expect(response.body.data.intent).toBe(EntityType.TASK);
      expect(mockParseText).toHaveBeenCalledWith('明天下午3点开会', undefined);
      expect(mockDispatch).toHaveBeenCalled();

      console.log('[TEST] ✅ 文本智能录入测试通过');
    });

    it('用户可以通过文本创建费用', async () => {
      console.log('[TEST] 场景2b: 费用智能录入');

      mockParseText.mockResolvedValueOnce({
        intent: EntityType.EXPENSE,
        action: 'CREATE',
        confidence_score: 0.92,
        data: {
          amount: 35,
          category: '餐饮',
          remark: '午饭',
        },
        need_confirmation: false,
      });

      mockDispatch.mockResolvedValueOnce({
        expense_id: 'exp-new',
        amount: 35,
      });

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '午饭花了35块' });

      expect(response.status).toBe(200);
      expect(response.body.data.intent).toBe(EntityType.EXPENSE);

      console.log('[TEST] ✅ 费用智能录入测试通过');
    });

    it('用户可以处理需要确认的情况', async () => {
      console.log('[TEST] 场景2c: 多轮对话确认');

      // 第一次输入，需要确认
      mockParseText.mockResolvedValueOnce({
        intent: EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.65,
        data: { title: '开会' },
        need_confirmation: true,
        follow_up_question: '请问是具体什么时间开会？',
        session_id: 'session-123',
      });

      const firstResponse = await request(app)
        .post('/api/ingest')
        .send({ text: '开会' });

      expect(firstResponse.status).toBe(200);
      expect(firstResponse.body.data.need_confirmation).toBe(true);
      expect(mockDispatch).not.toHaveBeenCalled();

      // 用户确认
      mockDispatch.mockResolvedValueOnce({
        task_id: 'task-confirmed',
        title: '确认的任务',
      });

      const confirmResponse = await request(app)
        .post('/api/ingest/confirm')
        .send({
          session_id: 'session-123',
          confirmed: true,
          modified_data: {
            intent: EntityType.TASK,
            data: { title: '明天下午开会' },
          },
        });

      expect(confirmResponse.status).toBe(200);
      expect(confirmResponse.body.success).toBe(true);

      console.log('[TEST] ✅ 多轮对话确认测试通过');
    });
  });

  describe('场景3: 搜索功能', () => {
    it('用户可以搜索所有类型的数据', async () => {
      console.log('[TEST] 场景3: 搜索功能');

      mockTaskFindMany.mockResolvedValueOnce([
        { task_id: 'task-1', title: '会议任务' },
      ]);
      mockExpenseFindMany.mockResolvedValueOnce([
        { expense_id: 'exp-1', remark: '会议支出' },
      ]);
      mockNoteFindMany.mockResolvedValueOnce([
        { note_id: 'note-1', title: '会议笔记' },
      ]);

      const response = await request(app)
        .get('/api/search')
        .query({ keyword: '会议' });

      expect(response.status).toBe(200);
      expect(response.body.data.total).toBe(3);
      expect(response.body.data.tasks).toHaveLength(1);
      expect(response.body.data.expenses).toHaveLength(1);
      expect(response.body.data.notes).toHaveLength(1);

      console.log('[TEST] ✅ 搜索功能测试通过');
    });
  });

  describe('场景4: 错误处理', () => {
    it('应该正确处理无效输入', async () => {
      console.log('[TEST] 场景4: 错误处理');

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);

      console.log('[TEST] ✅ 错误处理测试通过');
    });

    it('应该处理服务错误', async () => {
      console.log('[TEST] 场景4b: 服务错误处理');

      mockParseText.mockRejectedValueOnce(new Error('Service unavailable'));

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '测试' });

      expect(response.status).toBe(500);

      console.log('[TEST] ✅ 服务错误处理测试通过');
    });
  });

  describe('场景5: 并发操作', () => {
    it('应该处理并发请求', async () => {
      console.log('[TEST] 场景5: 并发操作');

      mockTaskFindMany.mockResolvedValue([]);
      mockExpenseFindMany.mockResolvedValue([]);
      mockNoteFindMany.mockResolvedValue([]);

      const requests = Array(10).fill(null).map(() =>
        request(app).get('/api/search')
      );

      const responses = await Promise.all(requests);

      expect(responses.every(r => r.status === 200)).toBe(true);

      console.log('[TEST] ✅ 并发操作测试通过');
    });
  });
});
