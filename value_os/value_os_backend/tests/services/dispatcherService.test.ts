/**
 * DispatcherService 单元测试
 * 测试 AI 解析结果分发功能
 */

import { EntityType, AIParseResult } from '../../src/shared/types';

// Mock storage 模块
const mockAddTask = jest.fn();
const mockAddExpense = jest.fn();
const mockAddNote = jest.fn();

jest.mock('../../src/shared/storage', () => ({
  storage: {
    addTask: mockAddTask,
    addExpense: mockAddExpense,
    addNote: mockAddNote,
  },
  prisma: {
    $transaction: jest.fn((fn) => fn({
      task: {
        create: jest.fn().mockResolvedValue({ task_id: 'task-123', title: '主任务' }),
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        findMany: jest.fn().mockResolvedValue([]),
      },
    })),
    task: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    expense: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    note: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  },
}));

import { DispatcherService } from '../../src/services/DispatcherService';

describe('DispatcherService', () => {
  let dispatcherService: DispatcherService;

  beforeEach(() => {
    jest.clearAllMocks();
    dispatcherService = new DispatcherService();
    console.log('[TEST] DispatcherService 测试开始');
  });

  afterEach(() => {
    console.log('[TEST] DispatcherService 测试结束');
  });

  describe('dispatch', () => {
    const userId = 'test-user-id';

    it('应该正确分发任务意图', async () => {
      console.log('[TEST] 测试: 分发任务意图');
      
      const parseResult: AIParseResult = {
        intent: EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.95,
        data: {
          title: '测试任务',
          description: '测试描述',
          priority: 2,
          datetime: '2024-01-20T15:00:00',
        },
        need_confirmation: false,
      };

      const mockTask = {
        task_id: 'task-123',
        user_id: userId,
        title: '测试任务',
        description: '测试描述',
        priority: 2,
        status: 'todo',
        due_date: new Date('2024-01-20T15:00:00'),
        created_at: new Date(),
      };

      mockAddTask.mockResolvedValueOnce(mockTask);

      const result = await dispatcherService.dispatch(parseResult, userId);

      console.log('[TEST] 分发结果:', JSON.stringify(result, null, 2));

      expect(mockAddTask).toHaveBeenCalled();
      expect(result).toBeDefined();
      expect(result.title).toBe('测试任务');
      
      console.log('[TEST] ✅ 任务分发测试通过');
    });

    it('应该正确分发费用意图', async () => {
      console.log('[TEST] 测试: 分发费用意图');
      
      const parseResult: AIParseResult = {
        intent: EntityType.EXPENSE,
        action: 'CREATE',
        confidence_score: 0.92,
        data: {
          title: '午饭',
          amount: 35,
          currency: '¥',
          category: '餐饮',
          content: '午饭',
        },
        need_confirmation: false,
      };

      const mockExpense = {
        expense_id: 'expense-123',
        user_id: userId,
        amount: 35,
        currency: '¥',
        category: '餐饮',
        remark: '午饭',
        spent_at: new Date(),
        created_at: new Date(),
      };

      mockAddExpense.mockResolvedValueOnce(mockExpense);

      const result = await dispatcherService.dispatch(parseResult, userId);

      console.log('[TEST] 分发结果:', JSON.stringify(result, null, 2));

      expect(mockAddExpense).toHaveBeenCalled();
      expect(result).toBeDefined();
      expect(result.amount).toBe(35);
      
      console.log('[TEST] ✅ 费用分发测试通过');
    });

    it('应该正确分发笔记意图', async () => {
      console.log('[TEST] 测试: 分发笔记意图');
      
      const parseResult: AIParseResult = {
        intent: EntityType.NOTE,
        action: 'CREATE',
        confidence_score: 0.88,
        data: {
          title: '测试笔记',
          content: '测试内容',
          tags: ['测试'],
        },
        need_confirmation: false,
      };

      const mockNote = {
        note_id: 'note-123',
        user_id: userId,
        title: '测试笔记',
        content: '测试内容',
        tags: ['测试'],
        created_at: new Date(),
      };

      mockAddNote.mockResolvedValueOnce(mockNote);

      const result = await dispatcherService.dispatch(parseResult, userId);

      console.log('[TEST] 分发结果:', JSON.stringify(result, null, 2));

      expect(mockAddNote).toHaveBeenCalled();
      expect(result).toBeDefined();
      expect(result.title).toBe('测试笔记');
      
      console.log('[TEST] ✅ 笔记分发测试通过');
    });

    it('应该处理未知意图', async () => {
      console.log('[TEST] 测试: 处理未知意图');
      
      const parseResult: AIParseResult = {
        intent: EntityType.UNKNOWN,
        action: 'CREATE',
        confidence_score: 0.5,
        data: {},
        need_confirmation: false,
      };

      const result = await dispatcherService.dispatch(parseResult, userId);

      console.log('[TEST] 未知意图结果:', result);

      expect(result).toBeNull();
      
      console.log('[TEST] ✅ 未知意图处理测试通过');
    });

    it('应该处理分发错误', async () => {
      console.log('[TEST] 测试: 分发错误处理');
      
      const parseResult: AIParseResult = {
        intent: EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.95,
        data: {
          title: '测试任务',
        },
        need_confirmation: false,
      };

      mockAddTask.mockRejectedValueOnce(new Error('数据库错误'));

      await expect(dispatcherService.dispatch(parseResult, userId)).rejects.toThrow('数据库错误');
      
      console.log('[TEST] ✅ 分发错误处理测试通过');
    });
  });
});
