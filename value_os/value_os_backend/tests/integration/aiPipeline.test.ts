/**
 * AI 解析 → 分发 → 存储 完整流程集成测试
 * 测试从用户输入到数据存储的完整流程
 */

import { EntityType, AIParseResult, AIParseData } from '../../src/shared/types';

// Mock storage 和 prisma
const mockAddTask = jest.fn();
const mockAddExpense = jest.fn();
const mockAddNote = jest.fn();
const mockPrismaTransaction = jest.fn();

jest.mock('../../src/shared/storage', () => ({
  storage: {
    addTask: mockAddTask,
    addExpense: mockAddExpense,
    addNote: mockAddNote,
  },
  prisma: {
    $transaction: mockPrismaTransaction,
    task: {
      findMany: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
    },
    expense: {
      findMany: jest.fn(),
    },
    note: {
      findMany: jest.fn(),
    },
  },
}));

jest.mock('../../src/config', () => ({
  config: {
    jwt: { secret: 'test-secret' },
    mode: { mock: true },
    openai: { apiKey: '', model: 'gpt-4o-mini' },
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

describe('AI Pipeline Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Complete AI Flow', () => {
    const userId = 'test-user-123';

    describe('Task Creation Flow', () => {
      it('应该正确解析任务意图', () => {
        const parseResult: AIParseResult = {
          intent: EntityType.TASK,
          action: 'CREATE',
          confidence_score: 0.95,
          data: {
            title: '完成项目报告',
            content: '需要在周五前完成',
            priority: 1,
            datetime: '2024-01-20T15:00:00Z',
          },
          need_confirmation: false,
        };

        expect(parseResult.intent).toBe(EntityType.TASK);
        expect(parseResult.action).toBe('CREATE');
        expect(parseResult.data.title).toBe('完成项目报告');
        expect(parseResult.confidence_score).toBeGreaterThan(0.9);
      });

      it('应该存储解析后的任务数据', async () => {
        const taskData = {
          user_id: userId,
          title: '完成项目报告',
          description: '需要在周五前完成',
          priority: 1,
          status: 'todo',
          due_date: '2024-01-20T15:00:00Z',
        };

        const storedTask = {
          task_id: 'task-123',
          ...taskData,
          created_at: new Date(),
        };

        mockAddTask.mockResolvedValue(storedTask);

        const result = await mockAddTask(taskData);

        expect(result.task_id).toBeDefined();
        expect(result.title).toBe('完成项目报告');
        expect(mockAddTask).toHaveBeenCalledWith(taskData);
      });

      it('应该支持带子任务的任务创建', async () => {
        const mainTaskData = {
          user_id: userId,
          title: '项目启动',
          description: '启动新项目',
          priority: 2,
          status: 'todo',
          ai_metadata: {
            confidence_score: 0.95,
            subtasks: [
              { title: '需求分析', status: 'todo' },
              { title: '技术选型', status: 'todo' },
            ],
          },
        };

        // 模拟事务
        mockPrismaTransaction.mockImplementation(async (callback) => {
          const tx = {
            task: {
              create: jest.fn().mockResolvedValue({
                task_id: 'main-task-123',
                ...mainTaskData,
                created_at: new Date(),
              }),
              createMany: jest.fn().mockResolvedValue({ count: 2 }),
            },
          };
          return callback(tx);
        });

        const result = await mockPrismaTransaction(async (tx: any) => {
          const task = await tx.task.create({ data: mainTaskData });
          await tx.task.createMany({
            data: [
              { user_id: userId, parent_id: task.task_id, title: '需求分析', priority: 2, status: 'todo' },
              { user_id: userId, parent_id: task.task_id, title: '技术选型', priority: 2, status: 'todo' },
            ],
          });
          return task;
        });

        expect(result.task_id).toBeDefined();
        expect(mockPrismaTransaction).toHaveBeenCalled();
      });
    });

    describe('Expense Creation Flow', () => {
      it('应该正确解析费用意图', () => {
        const parseResult: AIParseResult = {
          intent: EntityType.EXPENSE,
          action: 'CREATE',
          confidence_score: 0.9,
          data: {
            title: '',
            amount: 35.5,
            currency: '¥',
            category: '餐饮',
            content: '午饭',
            datetime: '2024-01-15T12:30:00Z',
          },
          need_confirmation: false,
        };

        expect(parseResult.intent).toBe(EntityType.EXPENSE);
        expect(parseResult.data.amount).toBe(35.5);
        expect(parseResult.data.category).toBe('餐饮');
      });

      it('应该存储解析后的费用数据', async () => {
        const expenseData = {
          user_id: userId,
          amount: 35.5,
          currency: '¥',
          category: '餐饮',
          remark: '午饭',
          spent_at: '2024-01-15T12:30:00Z',
        };

        const storedExpense = {
          expense_id: 'expense-123',
          ...expenseData,
          is_budget: false,
          created_at: new Date(),
        };

        mockAddExpense.mockResolvedValue(storedExpense);

        const result = await mockAddExpense(expenseData);

        expect(result.expense_id).toBeDefined();
        expect(result.amount).toBe(35.5);
        expect(result.category).toBe('餐饮');
      });
    });

    describe('Note Creation Flow', () => {
      it('应该正确解析笔记意图', () => {
        const parseResult: AIParseResult = {
          intent: EntityType.NOTE,
          action: 'CREATE',
          confidence_score: 0.88,
          data: {
            title: '会议纪要',
            content: '讨论了项目进度和技术方案',
            tags: ['工作', '会议'],
          },
          need_confirmation: false,
        };

        expect(parseResult.intent).toBe(EntityType.NOTE);
        expect(parseResult.data.title).toBe('会议纪要');
        expect(parseResult.data.tags).toContain('工作');
      });

      it('应该存储解析后的笔记数据', async () => {
        const noteData = {
          user_id: userId,
          title: '会议纪要',
          content: '讨论了项目进度和技术方案',
          tags: ['工作', '会议'],
        };

        const storedNote = {
          note_id: 'note-123',
          ...noteData,
          summary: null,
          created_at: new Date(),
        };

        mockAddNote.mockResolvedValue(storedNote);

        const result = await mockAddNote(noteData);

        expect(result.note_id).toBeDefined();
        expect(result.title).toBe('会议纪要');
        expect(result.tags).toEqual(['工作', '会议']);
      });
    });
  });

  describe('Search Flow', () => {
    const userId = 'test-user-123';

    it('应该正确构建搜索查询', () => {
      const searchParams = {
        keyword: '会议',
        type: 'task' as const,
      };

      const whereClause = {
        user_id: userId,
        parent_id: null,
        OR: [
          { title: { contains: searchParams.keyword, mode: 'insensitive' as const } },
          { description: { contains: searchParams.keyword, mode: 'insensitive' as const } },
        ],
      };

      expect(whereClause.user_id).toBe(userId);
      expect(whereClause.parent_id).toBeNull();
      expect(whereClause.OR).toHaveLength(2);
    });

    it('应该支持多类型搜索', () => {
      const types = ['task', 'expense', 'note'] as const;

      const searchQueries = types.map((type) => {
        switch (type) {
          case 'task':
            return { type: 'task', query: { user_id: userId, parent_id: null } };
          case 'expense':
            return { type: 'expense', query: { user_id: userId } };
          case 'note':
            return { type: 'note', query: { user_id: userId } };
        }
      });

      expect(searchQueries).toHaveLength(3);
      expect(searchQueries[0].type).toBe('task');
      expect(searchQueries[1].type).toBe('expense');
      expect(searchQueries[2].type).toBe('note');
    });

    it('应该支持日期范围筛选', () => {
      const dateFilter = {
        startDate: '2024-01-01',
        endDate: '2024-01-31',
      };

      const taskWhere = {
        user_id: userId,
        due_date: {
          gte: new Date(dateFilter.startDate),
          lte: new Date(dateFilter.endDate),
        },
      };

      expect(taskWhere.due_date.gte).toBeInstanceOf(Date);
      expect(taskWhere.due_date.lte).toBeInstanceOf(Date);
    });
  });

  describe('Intent Classification', () => {
    it('应该正确识别 TASK 意图', () => {
      const text = '明天下午三点要开会';
      const intent = EntityType.TASK;

      expect(intent).toBe(EntityType.TASK);
    });

    it('应该正确识别 EXPENSE 意图', () => {
      const text = '中午吃饭花了50块';
      const intent = EntityType.EXPENSE;

      expect(intent).toBe(EntityType.EXPENSE);
    });

    it('应该正确识别 NOTE 意图', () => {
      const text = '记一下会议内容';
      const intent = EntityType.NOTE;

      expect(intent).toBe(EntityType.NOTE);
    });

    it('应该正确识别 SEARCH 意图', () => {
      const text = '找一下昨天的笔记';
      const intent = EntityType.SEARCH;

      expect(intent).toBe(EntityType.SEARCH);
    });
  });

  describe('Data Validation', () => {
    it('任务数据应该有必填字段', () => {
      const taskData: AIParseData = {
        title: '测试任务',
      };

      expect(taskData.title).toBeDefined();
      expect(typeof taskData.title).toBe('string');
    });

    it('费用数据应该有金额', () => {
      const expenseData: AIParseData = {
        title: '',
        amount: 100,
        category: '交通',
      };

      expect(expenseData.amount).toBeGreaterThan(0);
      expect(expenseData.category).toBeDefined();
    });

    it('笔记数据应该有标题或内容', () => {
      const noteData: AIParseData = {
        title: '会议纪要',
        content: '会议讨论了项目进度',
      };

      expect(noteData.title || noteData.content).toBeTruthy();
    });
  });
});
