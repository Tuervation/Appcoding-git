/**
 * Search Routes 单元测试
 * 测试搜索 API
 */

import request from 'supertest';
import express from 'express';

// Mock Prisma
const mockTaskFindMany = jest.fn();
const mockExpenseFindMany = jest.fn();
const mockNoteFindMany = jest.fn();

jest.mock('../../src/shared/storage', () => ({
  prisma: {
    task: {
      findMany: mockTaskFindMany,
    },
    expense: {
      findMany: mockExpenseFindMany,
    },
    note: {
      findMany: mockNoteFindMany,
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
}));

import searchRoutes from '../../src/routes/searchRoutes';

describe('Search Routes', () => {
  let app: express.Application;

  beforeEach(() => {
    jest.clearAllMocks();
    console.log('[TEST] Search Routes 测试开始');

    app = express();
    app.use(express.json());
    app.use((req: any, res, next) => {
      req.requestId = 'test-request-id';
      next();
    });
    app.use('/api/search', searchRoutes);
  });

  afterEach(() => {
    console.log('[TEST] Search Routes 测试结束');
  });

  describe('GET /api/search', () => {
    it('应该搜索所有类型的数据', async () => {
      console.log('[TEST] 测试: 搜索所有类型');

      mockTaskFindMany.mockResolvedValueOnce([
        { task_id: 'task-1', title: '测试任务', user_id: 'test-user-id' },
      ]);
      mockExpenseFindMany.mockResolvedValueOnce([
        { expense_id: 'exp-1', category: '餐饮', user_id: 'test-user-id' },
      ]);
      mockNoteFindMany.mockResolvedValueOnce([
        { note_id: 'note-1', title: '测试笔记', user_id: 'test-user-id' },
      ]);

      const response = await request(app)
        .get('/api/search')
        .query({ keyword: '测试' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.total).toBe(3);
      expect(response.body.data.tasks).toHaveLength(1);
      expect(response.body.data.expenses).toHaveLength(1);
      expect(response.body.data.notes).toHaveLength(1);

      console.log('[TEST] ✅ 搜索所有类型测试通过');
    });

    it('应该只搜索任务类型', async () => {
      console.log('[TEST] 测试: 只搜索任务');

      mockTaskFindMany.mockResolvedValueOnce([
        { task_id: 'task-1', title: '会议任务' },
        { task_id: 'task-2', title: '另一个会议' },
      ]);

      const response = await request(app)
        .get('/api/search')
        .query({ keyword: '会议', type: 'task' });

      expect(response.status).toBe(200);
      expect(response.body.data.tasks).toHaveLength(2);
      expect(response.body.data.expenses).toHaveLength(0);
      expect(response.body.data.notes).toHaveLength(0);
      expect(mockExpenseFindMany).not.toHaveBeenCalled();
      expect(mockNoteFindMany).not.toHaveBeenCalled();

      console.log('[TEST] ✅ 只搜索任务测试通过');
    });

    it('应该只搜索费用类型', async () => {
      console.log('[TEST] 测试: 只搜索费用');

      mockExpenseFindMany.mockResolvedValueOnce([
        { expense_id: 'exp-1', category: '餐饮', amount: 50 },
      ]);

      const response = await request(app)
        .get('/api/search')
        .query({ type: 'expense' });

      expect(response.status).toBe(200);
      expect(response.body.data.expenses).toHaveLength(1);
      expect(mockTaskFindMany).not.toHaveBeenCalled();
      expect(mockNoteFindMany).not.toHaveBeenCalled();

      console.log('[TEST] ✅ 只搜索费用测试通过');
    });

    it('应该只搜索笔记类型', async () => {
      console.log('[TEST] 测试: 只搜索笔记');

      mockNoteFindMany.mockResolvedValueOnce([
        { note_id: 'note-1', title: '测试笔记' },
      ]);

      const response = await request(app)
        .get('/api/search')
        .query({ type: 'note' });

      expect(response.status).toBe(200);
      expect(response.body.data.notes).toHaveLength(1);
      expect(mockTaskFindMany).not.toHaveBeenCalled();
      expect(mockExpenseFindMany).not.toHaveBeenCalled();

      console.log('[TEST] ✅ 只搜索笔记测试通过');
    });

    it('应该支持按状态筛选', async () => {
      console.log('[TEST] 测试: 按状态筛选');

      mockTaskFindMany.mockResolvedValueOnce([]);

      await request(app)
        .get('/api/search')
        .query({ type: 'task', status: 'todo' });

      expect(mockTaskFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'todo',
          }),
        })
      );

      console.log('[TEST] ✅ 按状态筛选测试通过');
    });

    it('应该支持按优先级筛选', async () => {
      console.log('[TEST] 测试: 按优先级筛选');

      mockTaskFindMany.mockResolvedValueOnce([]);

      await request(app)
        .get('/api/search')
        .query({ type: 'task', priority: 1 });

      expect(mockTaskFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            priority: 1,
          }),
        })
      );

      console.log('[TEST] ✅ 按优先级筛选测试通过');
    });

    it('应该支持按分类筛选费用', async () => {
      console.log('[TEST] 测试: 按分类筛选费用');

      mockExpenseFindMany.mockResolvedValueOnce([]);

      await request(app)
        .get('/api/search')
        .query({ type: 'expense', category: '餐饮' });

      expect(mockExpenseFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            category: '餐饮',
          }),
        })
      );

      console.log('[TEST] ✅ 按分类筛选费用测试通过');
    });

    it('应该支持按标签筛选笔记', async () => {
      console.log('[TEST] 测试: 按标签筛选笔记');

      mockNoteFindMany.mockResolvedValueOnce([]);

      await request(app)
        .get('/api/search')
        .query({ type: 'note', tags: '工作' });

      expect(mockNoteFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tags: { has: '工作' },
          }),
        })
      );

      console.log('[TEST] ✅ 按标签筛选笔记测试通过');
    });

    it('应该支持日期范围筛选', async () => {
      console.log('[TEST] 测试: 日期范围筛选');

      mockTaskFindMany.mockResolvedValueOnce([]);
      mockExpenseFindMany.mockResolvedValueOnce([]);
      mockNoteFindMany.mockResolvedValueOnce([]);

      await request(app)
        .get('/api/search')
        .query({
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        });

      expect(mockTaskFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            due_date: expect.any(Object),
          }),
        })
      );

      console.log('[TEST] ✅ 日期范围筛选测试通过');
    });

    it('应该支持分页参数', async () => {
      console.log('[TEST] 测试: 分页参数');

      mockTaskFindMany.mockResolvedValueOnce([]);
      mockExpenseFindMany.mockResolvedValueOnce([]);
      mockNoteFindMany.mockResolvedValueOnce([]);

      await request(app)
        .get('/api/search')
        .query({ pageSize: 10 });

      expect(mockTaskFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 10,
        })
      );

      console.log('[TEST] ✅ 分页参数测试通过');
    });

    it('应该返回空的搜索结果', async () => {
      console.log('[TEST] 测试: 空搜索结果');

      mockTaskFindMany.mockResolvedValueOnce([]);
      mockExpenseFindMany.mockResolvedValueOnce([]);
      mockNoteFindMany.mockResolvedValueOnce([]);

      const response = await request(app)
        .get('/api/search')
        .query({ keyword: '不存在的关键词' });

      expect(response.status).toBe(200);
      expect(response.body.data.total).toBe(0);
      expect(response.body.data.tasks).toHaveLength(0);
      expect(response.body.data.expenses).toHaveLength(0);
      expect(response.body.data.notes).toHaveLength(0);

      console.log('[TEST] ✅ 空搜索结果测试通过');
    });

    it('应该处理无参数搜索', async () => {
      console.log('[TEST] 测试: 无参数搜索');

      mockTaskFindMany.mockResolvedValueOnce([{ task_id: 'task-1' }]);
      mockExpenseFindMany.mockResolvedValueOnce([{ expense_id: 'exp-1' }]);
      mockNoteFindMany.mockResolvedValueOnce([{ note_id: 'note-1' }]);

      const response = await request(app)
        .get('/api/search');

      expect(response.status).toBe(200);
      expect(response.body.data.total).toBe(3);

      console.log('[TEST] ✅ 无参数搜索测试通过');
    });

    it('应该包含子任务', async () => {
      console.log('[TEST] 测试: 包含子任务');

      mockTaskFindMany.mockResolvedValueOnce([
        {
          task_id: 'task-1',
          title: '主任务',
          subtasks: [
            { task_id: 'sub-1', title: '子任务1' },
          ],
        },
      ]);
      mockExpenseFindMany.mockResolvedValueOnce([]);
      mockNoteFindMany.mockResolvedValueOnce([]);

      const response = await request(app)
        .get('/api/search')
        .query({ type: 'task' });

      expect(response.status).toBe(200);
      expect(mockTaskFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: { subtasks: true },
        })
      );

      console.log('[TEST] ✅ 包含子任务测试通过');
    });
  });

  describe('边界情况', () => {
    it('应该处理特殊字符关键词', async () => {
      console.log('[TEST] 测试: 特殊字符关键词');

      mockTaskFindMany.mockResolvedValueOnce([]);
      mockExpenseFindMany.mockResolvedValueOnce([]);
      mockNoteFindMany.mockResolvedValueOnce([]);

      const response = await request(app)
        .get('/api/search')
        .query({ keyword: '测试<script>' });

      expect(response.status).toBe(200);

      console.log('[TEST] ✅ 特殊字符关键词测试通过');
    });

    it('应该处理无效的 pageSize', async () => {
      console.log('[TEST] 测试: 无效 pageSize');

      mockTaskFindMany.mockResolvedValueOnce([]);
      mockExpenseFindMany.mockResolvedValueOnce([]);
      mockNoteFindMany.mockResolvedValueOnce([]);

      await request(app)
        .get('/api/search')
        .query({ pageSize: 'invalid' });

      // 应该使用默认值 20
      expect(mockTaskFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 20,
        })
      );

      console.log('[TEST] ✅ 无效 pageSize 测试通过');
    });

    it('应该处理数据库错误', async () => {
      console.log('[TEST] 测试: 数据库错误');

      mockTaskFindMany.mockRejectedValueOnce(new Error('Database error'));

      const response = await request(app)
        .get('/api/search')
        .query({ type: 'task' });

      expect(response.status).toBe(500);

      console.log('[TEST] ✅ 数据库错误测试通过');
    });
  });
});
