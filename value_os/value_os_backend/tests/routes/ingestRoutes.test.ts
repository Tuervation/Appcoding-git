/**
 * Ingest Routes 集成测试
 * 测试智能录入接口
 */

import request from 'supertest';
import express from 'express';
import { EntityType } from '../../src/shared/types';

// Mock 服务 - 必须在导入路由之前
const mockParseText = jest.fn();
const mockTranscribe = jest.fn();
const mockDispatch = jest.fn();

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
  optionalAuth: (req: any, res: any, next: any) => {
    next();
  },
  generateToken: jest.fn().mockReturnValue('mock-token'),
}));

// 在 Mock 之后导入路由
import ingestRoutes from '../../src/routes/ingestRoutes';

describe('Ingest Routes', () => {
  let app: express.Application;

  const userId = 'test-user-id';

  beforeEach(() => {
    jest.clearAllMocks();
    console.log('[TEST] Ingest Routes 测试开始');

    app = express();
    app.use(express.json());

    // 添加 requestId 中间件
    app.use((req: any, res, next) => {
      req.requestId = 'test-request-id';
      next();
    });

    app.use('/api/ingest', ingestRoutes);

    // 错误处理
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
    console.log('[TEST] Ingest Routes 测试结束');
  });

  describe('POST /api/ingest (文本智能录入)', () => {
    it('应该成功解析并创建任务', async () => {
      console.log('[TEST] 测试: 文本创建任务');

      mockParseText.mockResolvedValueOnce({
        intent: EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.95,
        data: {
          title: '测试任务',
          priority: 2,
        },
        need_confirmation: false,
      });

      mockDispatch.mockResolvedValueOnce({
        task_id: 'task-123',
        title: '测试任务',
      });

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '明天下午3点开会' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.intent).toBe(EntityType.TASK);
      expect(mockParseText).toHaveBeenCalledWith('明天下午3点开会', undefined);

      console.log('[TEST] ✅ 文本创建任务测试通过');
    });

    it('应该成功解析并创建费用', async () => {
      console.log('[TEST] 测试: 文本创建费用');

      mockParseText.mockResolvedValueOnce({
        intent: EntityType.EXPENSE,
        action: 'CREATE',
        confidence_score: 0.92,
        data: {
          amount: 35,
          category: '餐饮',
        },
        need_confirmation: false,
      });

      mockDispatch.mockResolvedValueOnce({
        expense_id: 'expense-123',
        amount: 35,
      });

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '午饭花了35块' });

      expect(response.status).toBe(200);
      expect(response.body.data.intent).toBe(EntityType.EXPENSE);

      console.log('[TEST] ✅ 文本创建费用测试通过');
    });

    it('应该成功解析并创建笔记', async () => {
      console.log('[TEST] 测试: 文本创建笔记');

      mockParseText.mockResolvedValueOnce({
        intent: EntityType.NOTE,
        action: 'CREATE',
        confidence_score: 0.88,
        data: {
          title: '测试笔记',
          content: '测试内容',
        },
        need_confirmation: false,
      });

      mockDispatch.mockResolvedValueOnce({
        note_id: 'note-123',
        title: '测试笔记',
      });

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '记录一个想法：测试内容' });

      expect(response.status).toBe(200);
      expect(response.body.data.intent).toBe(EntityType.NOTE);

      console.log('[TEST] ✅ 文本创建笔记测试通过');
    });

    it('应该处理需要确认的情况', async () => {
      console.log('[TEST] 测试: 需要确认的情况');

      mockParseText.mockResolvedValueOnce({
        intent: EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.65,
        data: {
          title: '开会',
        },
        need_confirmation: true,
        follow_up_question: '请问是具体什么时间开会？',
        session_id: 'session-123',
      });

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '下周开会' });

      expect(response.status).toBe(200);
      expect(response.body.data.need_confirmation).toBe(true);
      expect(response.body.data.question).toBe('请问是具体什么时间开会？');
      expect(mockDispatch).not.toHaveBeenCalled();

      console.log('[TEST] ✅ 需要确认的情况测试通过');
    });

    it('应该拒绝空文本', async () => {
      console.log('[TEST] 测试: 拒绝空文本');

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);

      console.log('[TEST] ✅ 拒绝空文本测试通过');
    });

    it('应该拒绝缺失文本字段', async () => {
      console.log('[TEST] 测试: 拒绝缺失文本字段');

      const response = await request(app)
        .post('/api/ingest')
        .send({});

      expect(response.status).toBe(400);

      console.log('[TEST] ✅ 拒绝缺失文本字段测试通过');
    });

    it('应该支持会话ID参数', async () => {
      console.log('[TEST] 测试: 支持会话ID');

      mockParseText.mockResolvedValueOnce({
        intent: EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.95,
        data: { title: '测试' },
        need_confirmation: false,
      });

      mockDispatch.mockResolvedValueOnce({ task_id: 'task-123' });

      await request(app)
        .post('/api/ingest')
        .send({ text: '测试', session_id: 'existing-session' });

      expect(mockParseText).toHaveBeenCalledWith('测试', 'existing-session');

      console.log('[TEST] ✅ 支持会话ID测试通过');
    });

    it('应该处理纯空格文本', async () => {
      console.log('[TEST] 测试: 拒绝纯空格文本');

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '   ' });

      expect(response.status).toBe(400);

      console.log('[TEST] ✅ 拒绝纯空格文本测试通过');
    });
  });

  describe('POST /api/ingest/audio (语音智能录入)', () => {
    it('应该成功处理音频文件', async () => {
      console.log('[TEST] 测试: 音频文件处理');

      mockTranscribe.mockResolvedValueOnce('明天下午3点开会');
      mockParseText.mockResolvedValueOnce({
        intent: EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.95,
        data: { title: '开会' },
        need_confirmation: false,
      });
      mockDispatch.mockResolvedValueOnce({ task_id: 'task-123' });

      const response = await request(app)
        .post('/api/ingest/audio')
        .attach('audio', Buffer.from('mock audio content'), 'test.mp3');

      expect(response.status).toBe(200);
      expect(response.body.data.transcript).toBe('明天下午3点开会');
      expect(response.body.data.intent).toBe(EntityType.TASK);

      console.log('[TEST] ✅ 音频文件处理测试通过');
    });

    it('应该拒绝未上传音频文件', async () => {
      console.log('[TEST] 测试: 拒绝未上传音频');

      const response = await request(app)
        .post('/api/ingest/audio');

      expect(response.status).toBe(400);

      console.log('[TEST] ✅ 拒绝未上传音频测试通过');
    });

    it('应该处理语音识别失败', async () => {
      console.log('[TEST] 测试: 语音识别失败');

      mockTranscribe.mockRejectedValueOnce(new Error('STT failed'));

      const response = await request(app)
        .post('/api/ingest/audio')
        .attach('audio', Buffer.from('mock audio'), 'test.mp3');

      expect(response.status).toBe(503);

      console.log('[TEST] ✅ 语音识别失败测试通过');
    });

    it('应该处理空转录结果', async () => {
      console.log('[TEST] 测试: 空转录结果');

      mockTranscribe.mockResolvedValueOnce('');

      const response = await request(app)
        .post('/api/ingest/audio')
        .attach('audio', Buffer.from('mock audio'), 'test.mp3');

      expect(response.status).toBe(400);

      console.log('[TEST] ✅ 空转录结果测试通过');
    });

    it('应该处理需要确认的音频转录', async () => {
      console.log('[TEST] 测试: 音频需要确认');

      mockTranscribe.mockResolvedValueOnce('开会');
      mockParseText.mockResolvedValueOnce({
        intent: EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.65,
        data: { title: '开会' },
        need_confirmation: true,
        follow_up_question: '什么时间？',
        session_id: 'session-123',
      });

      const response = await request(app)
        .post('/api/ingest/audio')
        .attach('audio', Buffer.from('mock audio'), 'test.mp3');

      expect(response.status).toBe(200);
      expect(response.body.data.need_confirmation).toBe(true);
      expect(response.body.data.transcript).toBe('开会');

      console.log('[TEST] ✅ 音频需要确认测试通过');
    });

    it('应该拒绝不支持的音频格式', async () => {
      console.log('[TEST] 测试: 拒绝不支持的音频格式');

      const response = await request(app)
        .post('/api/ingest/audio')
        .attach('audio', Buffer.from('mock content'), 'test.txt');

      // Multer fileFilter 错误会被作为 500 错误处理
      expect(response.status).toBe(500);

      console.log('[TEST] ✅ 拒绝不支持的音频格式测试通过');
    });
  });

  describe('POST /api/ingest/confirm (确认解析结果)', () => {
    it('应该成功确认并创建实体', async () => {
      console.log('[TEST] 测试: 确认创建实体');

      mockDispatch.mockResolvedValueOnce({
        task_id: 'task-123',
        title: '确认的任务',
      });

      const response = await request(app)
        .post('/api/ingest/confirm')
        .send({
          session_id: 'session-123',
          confirmed: true,
          modified_data: {
            intent: EntityType.TASK,
            data: { title: '确认的任务' },
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      console.log('[TEST] ✅ 确认创建实体测试通过');
    });

    it('应该处理用户取消', async () => {
      console.log('[TEST] 测试: 用户取消');

      const response = await request(app)
        .post('/api/ingest/confirm')
        .send({
          session_id: 'session-123',
          confirmed: false,
        });

      expect(response.status).toBe(200);
      expect(response.body.data.cancelled).toBe(true);
      expect(mockDispatch).not.toHaveBeenCalled();

      console.log('[TEST] ✅ 用户取消测试通过');
    });

    it('应该拒绝缺少会话ID', async () => {
      console.log('[TEST] 测试: 缺少会话ID');

      const response = await request(app)
        .post('/api/ingest/confirm')
        .send({
          confirmed: true,
        });

      expect(response.status).toBe(400);

      console.log('[TEST] ✅ 缺少会话ID测试通过');
    });

    it('应该支持修改后的数据', async () => {
      console.log('[TEST] 测试: 修改后数据');

      mockDispatch.mockResolvedValueOnce({
        expense_id: 'expense-123',
        amount: 50,
      });

      const response = await request(app)
        .post('/api/ingest/confirm')
        .send({
          session_id: 'session-123',
          confirmed: true,
          modified_data: {
            intent: EntityType.EXPENSE,
            data: { amount: 50, category: '餐饮' },
          },
        });

      expect(response.status).toBe(200);
      expect(mockDispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          intent: EntityType.EXPENSE,
        }),
        userId
      );

      console.log('[TEST] ✅ 修改后数据测试通过');
    });
  });

  describe('边界情况', () => {
    it('应该处理超长文本', async () => {
      console.log('[TEST] 测试: 超长文本');

      const longText = '测试'.repeat(5000);

      mockParseText.mockResolvedValueOnce({
        intent: EntityType.NOTE,
        action: 'CREATE',
        confidence_score: 0.9,
        data: { title: '长文本', content: longText },
        need_confirmation: false,
      });

      mockDispatch.mockResolvedValueOnce({ note_id: 'note-123' });

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: longText });

      expect(response.status).toBe(200);

      console.log('[TEST] ✅ 超长文本测试通过');
    });

    it('应该处理特殊字符文本', async () => {
      console.log('[TEST] 测试: 特殊字符文本');

      const specialText = '测试<script>alert("xss")</script>内容';

      mockParseText.mockResolvedValueOnce({
        intent: EntityType.NOTE,
        action: 'CREATE',
        confidence_score: 0.9,
        data: { title: specialText },
        need_confirmation: false,
      });

      mockDispatch.mockResolvedValueOnce({ note_id: 'note-123' });

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: specialText });

      expect(response.status).toBe(200);

      console.log('[TEST] ✅ 特殊字符文本测试通过');
    });

    it('应该处理 LLM 服务错误', async () => {
      console.log('[TEST] 测试: LLM 服务错误');

      mockParseText.mockRejectedValueOnce(new Error('LLM service unavailable'));

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '测试' });

      expect(response.status).toBe(500);

      console.log('[TEST] ✅ LLM 服务错误测试通过');
    });

    it('应该处理 Dispatcher 服务错误', async () => {
      console.log('[TEST] 测试: Dispatcher 服务错误');

      mockParseText.mockResolvedValueOnce({
        intent: EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.95,
        data: { title: '测试' },
        need_confirmation: false,
      });

      mockDispatch.mockRejectedValueOnce(new Error('Database error'));

      const response = await request(app)
        .post('/api/ingest')
        .send({ text: '测试' });

      expect(response.status).toBe(500);

      console.log('[TEST] ✅ Dispatcher 服务错误测试通过');
    });
  });
});
