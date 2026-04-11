/**
 * 性能基准测试
 * 测试 API 响应时间和并发处理能力
 */

import request from 'supertest';
import express from 'express';

// Mock 服务和数据
const mockTaskFindMany = jest.fn();
const mockTaskCreate = jest.fn();
const mockExpenseFindMany = jest.fn();
const mockNoteFindMany = jest.fn();
const mockParseText = jest.fn();
const mockDispatch = jest.fn();

jest.mock('../../src/shared/storage', () => ({
  prisma: {
    task: {
      findMany: mockTaskFindMany,
      create: mockTaskCreate,
    },
    expense: {
      findMany: mockExpenseFindMany,
    },
    note: {
      findMany: mockNoteFindMany,
    },
  },
}));

jest.mock('../../src/services/LlmService', () => ({
  LlmService: jest.fn().mockImplementation(() => ({
    parseText: mockParseText,
  })),
}));

jest.mock('../../src/services/DispatcherService', () => ({
  DispatcherService: jest.fn().mockImplementation(() => ({
    dispatch: mockDispatch,
  })),
}));

jest.mock('../../src/services/SttService', () => ({
  SttService: jest.fn().mockImplementation(() => ({
    transcribe: jest.fn(),
  })),
}));

jest.mock('../../src/utils/logger', () => ({
  log: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock('../../src/middleware/auth', () => ({
  verifyToken: (req: any, res: any, next: any) => {
    req.userId = 'test-user-id';
    req.userEmail = 'test@example.com';
    next();
  },
}));

import taskRoutes from '../../src/routes/taskRoutes';
import searchRoutes from '../../src/routes/searchRoutes';
import ingestRoutes from '../../src/routes/ingestRoutes';

describe('性能基准测试', () => {
  let app: express.Application;

  beforeEach(() => {
    jest.clearAllMocks();
    
    app = express();
    app.use(express.json());
    app.use((req: any, res, next) => {
      req.requestId = 'test-request-id';
      next();
    });
    app.use('/api/tasks', taskRoutes);
    app.use('/api/search', searchRoutes);
    app.use('/api/ingest', ingestRoutes);
  });

  describe('响应时间测试', () => {
    const RESPONSE_TIME_THRESHOLD = 200;

    it('任务列表 API 响应时间应小于阈值', async () => {
      console.log('[TEST] 测试: 任务列表响应时间');

      mockTaskFindMany.mockResolvedValueOnce(
        Array(20).fill(null).map((_, i) => ({
          task_id: `task-${i}`,
          title: `任务${i}`,
          user_id: 'test-user-id',
        }))
      );

      const start = Date.now();
      const response = await request(app).get('/api/tasks');
      const duration = Date.now() - start;

      expect(response.status).toBe(200);
      expect(duration).toBeLessThan(RESPONSE_TIME_THRESHOLD);
      console.log(`[TEST] 任务列表响应时间: ${duration}ms`);
      console.log('[TEST] ✅ 任务列表响应时间测试通过');
    });

    it('搜索 API 响应时间应小于阈值', async () => {
      console.log('[TEST] 测试: 搜索响应时间');

      mockTaskFindMany.mockResolvedValueOnce([]);
      mockExpenseFindMany.mockResolvedValueOnce([]);
      mockNoteFindMany.mockResolvedValueOnce([]);

      const start = Date.now();
      const response = await request(app)
        .get('/api/search')
        .query({ keyword: '测试' });
      const duration = Date.now() - start;

      expect(response.status).toBe(200);
      expect(duration).toBeLessThan(RESPONSE_TIME_THRESHOLD);
      console.log(`[TEST] 搜索响应时间: ${duration}ms`);
      console.log('[TEST] ✅ 搜索响应时间测试通过');
    });

    it('智能录入 API 响应时间应小于阈值', async () => {
      console.log('[TEST] 测试: 智能录入响应时间');

      mockParseText.mockResolvedValueOnce({
        intent: 'TASK',
        action: 'CREATE',
        confidence_score: 0.95,
        data: { title: '测试' },
        need_confirmation: false,
      });

      mockDispatch.mockResolvedValueOnce({ task_id: 'task-1' });

      const start = Date.now();
      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '测试任务' });
      const duration = Date.now() - start;

      expect(response.status).toBe(200);
      expect(duration).toBeLessThan(RESPONSE_TIME_THRESHOLD);
      console.log(`[TEST] 智能录入响应时间: ${duration}ms`);
      console.log('[TEST] ✅ 智能录入响应时间测试通过');
    });
  });

  describe('并发处理测试', () => {
    it('应该处理 10 个并发请求', async () => {
      console.log('[TEST] 测试: 10 并发请求');

      mockTaskFindMany.mockResolvedValue([]);

      const requests = Array(10).fill(null).map(() =>
        request(app).get('/api/tasks')
      );

      const start = Date.now();
      const responses = await Promise.all(requests);
      const duration = Date.now() - start;

      expect(responses.every(r => r.status === 200)).toBe(true);
      console.log(`[TEST] 10 并发请求完成时间: ${duration}ms`);
      console.log('[TEST] ✅ 10 并发请求测试通过');
    });

    it('应该处理 50 个并发请求', async () => {
      console.log('[TEST] 测试: 50 并发请求');

      mockTaskFindMany.mockResolvedValue([]);

      const requests = Array(50).fill(null).map(() =>
        request(app).get('/api/tasks')
      );

      const start = Date.now();
      const responses = await Promise.all(requests);
      const duration = Date.now() - start;

      expect(responses.every(r => r.status === 200)).toBe(true);
      console.log(`[TEST] 50 并发请求完成时间: ${duration}ms`);
      console.log('[TEST] ✅ 50 并发请求测试通过');
    });

    it('应该处理 100 个并发请求', async () => {
      console.log('[TEST] 测试: 100 并发请求');

      mockTaskFindMany.mockResolvedValue([]);

      const requests = Array(100).fill(null).map(() =>
        request(app).get('/api/tasks')
      );

      const start = Date.now();
      const responses = await Promise.all(requests);
      const duration = Date.now() - start;

      expect(responses.every(r => r.status === 200)).toBe(true);
      console.log(`[TEST] 100 并发请求完成时间: ${duration}ms`);
      console.log('[TEST] ✅ 100 并发请求测试通过');
    });
  });

  describe('大数据量测试', () => {
    it('应该正确处理 100 条任务数据', async () => {
      console.log('[TEST] 测试: 100 条任务数据');

      mockTaskFindMany.mockResolvedValueOnce(
        Array(100).fill(null).map((_, i) => ({
          task_id: `task-${i}`,
          title: `任务 ${i}`,
          description: `这是任务 ${i} 的描述`,
          priority: (i % 3) + 1,
          status: ['todo', 'in_progress', 'done'][i % 3],
          user_id: 'test-user-id',
        }))
      );

      const start = Date.now();
      const response = await request(app).get('/api/tasks');
      const duration = Date.now() - start;

      expect(response.status).toBe(200);
      expect(response.body.data.data.length).toBe(100);
      console.log(`[TEST] 100 条任务数据处理时间: ${duration}ms`);
      console.log('[TEST] ✅ 100 条任务数据测试通过');
    });

    it('应该正确处理 500 条搜索结果', async () => {
      console.log('[TEST] 测试: 500 条搜索结果');

      mockTaskFindMany.mockResolvedValueOnce(
        Array(200).fill(null).map((_, i) => ({
          task_id: `task-${i}`,
          title: `任务 ${i}`,
        }))
      );
      mockExpenseFindMany.mockResolvedValueOnce(
        Array(150).fill(null).map((_, i) => ({
          expense_id: `exp-${i}`,
          amount: i * 10,
        }))
      );
      mockNoteFindMany.mockResolvedValueOnce(
        Array(150).fill(null).map((_, i) => ({
          note_id: `note-${i}`,
          title: `笔记 ${i}`,
        }))
      );

      const start = Date.now();
      const response = await request(app).get('/api/search');
      const duration = Date.now() - start;

      expect(response.status).toBe(200);
      expect(response.body.data.total).toBe(500);
      console.log(`[TEST] 500 条搜索结果处理时间: ${duration}ms`);
      console.log('[TEST] ✅ 500 条搜索结果测试通过');
    });
  });

  describe('内存使用测试', () => {
    it('多次请求不应导致内存泄漏', async () => {
      console.log('[TEST] 测试: 内存稳定性');

      mockTaskFindMany.mockResolvedValue([]);

      const initialMemory = process.memoryUsage().heapUsed;

      for (let i = 0; i < 100; i++) {
        await request(app).get('/api/tasks');
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;

      console.log(`[TEST] 内存增长: ${(memoryIncrease / 1024 / 1024).toFixed(2)}MB`);
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);
      console.log('[TEST] ✅ 内存稳定性测试通过');
    });
  });

  describe('性能基准记录', () => {
    it('记录各 API 平均响应时间', async () => {
      console.log('[TEST] 测试: 记录性能基准');

      const iterations = 10;
      const results: Record<string, number[]> = {
        'GET /api/tasks': [],
        'GET /api/search': [],
        'POST /api/ingest': [],
      };

      mockTaskFindMany.mockResolvedValue([]);
      mockExpenseFindMany.mockResolvedValue([]);
      mockNoteFindMany.mockResolvedValue([]);
      mockParseText.mockResolvedValue({
        intent: 'TASK',
        action: 'CREATE',
        confidence_score: 0.95,
        data: { title: '测试' },
        need_confirmation: false,
      });
      mockDispatch.mockResolvedValue({ task_id: 'task-1' });

      for (let i = 0; i < iterations; i++) {
        let start = Date.now();
        await request(app).get('/api/tasks');
        results['GET /api/tasks'].push(Date.now() - start);

        start = Date.now();
        await request(app).get('/api/search');
        results['GET /api/search'].push(Date.now() - start);

        start = Date.now();
        await request(app).post('/api/ingest').send({ text: '测试' });
        results['POST /api/ingest'].push(Date.now() - start);
      }

      console.log('\n[TEST] ========== 性能基准报告 ==========');
      for (const [api, times] of Object.entries(results)) {
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        const min = Math.min(...times);
        const max = Math.max(...times);
        console.log(`[TEST] ${api}:`);
        console.log(`[TEST]   平均: ${avg.toFixed(2)}ms`);
        console.log(`[TEST]   最小: ${min}ms`);
        console.log(`[TEST]   最大: ${max}ms`);
      }
      console.log('[TEST] ====================================\n');

      console.log('[TEST] ✅ 性能基准记录测试通过');
    });
  });
});
