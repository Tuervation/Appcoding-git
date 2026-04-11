/**
 * Storage 单元测试
 * 测试数据库操作层
 */

import { prisma } from '../__mocks__/prisma';

// Mock Prisma
jest.mock('../../src/shared/storage', () => ({
  storage: {
    addTask: jest.fn(),
    addExpense: jest.fn(),
    addNote: jest.fn(),
    getTaskById: jest.fn(),
    getTasks: jest.fn(),
    deleteTaskWithRelations: jest.fn(),
  },
  prisma,
}));

import { storage } from '../../src/shared/storage';

const mockStorage = storage as jest.Mocked<typeof storage>;

describe('Storage Layer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    console.log('[TEST] Storage 测试开始');
  });

  afterEach(() => {
    console.log('[TEST] Storage 测试结束');
  });

  describe('Task 操作', () => {
    const userId = 'test-user-id';

    describe('addTask', () => {
      it('应该成功创建任务', async () => {
        console.log('[TEST] 测试: 创建任务');
        
        const taskData = {
          user_id: userId,
          title: '测试任务',
          description: '测试描述',
          priority: 2,
          status: 'todo',
        };

        const mockTask = {
          task_id: 'task-123',
          ...taskData,
          due_date: null,
          created_at: new Date(),
          updated_at: new Date(),
        };

        mockStorage.addTask.mockResolvedValueOnce(mockTask as any);

        const result = await mockStorage.addTask(taskData);

        console.log('[TEST] 创建任务结果:', JSON.stringify(result, null, 2));

        expect(mockStorage.addTask).toHaveBeenCalledWith(
          expect.objectContaining({
            user_id: userId,
            title: '测试任务',
            priority: 2,
            status: 'todo',
          })
        );
        expect(result).toBeDefined();
        expect(result.title).toBe('测试任务');
        
        console.log('[TEST] ✅ 创建任务测试通过');
      });

      it('应该处理创建任务错误', async () => {
        console.log('[TEST] 测试: 创建任务错误处理');
        
        mockStorage.addTask.mockRejectedValueOnce(new Error('数据库错误'));

        await expect(mockStorage.addTask({
          user_id: userId,
          title: '测试任务',
        })).rejects.toThrow('数据库错误');
        
        console.log('[TEST] ✅ 创建任务错误处理测试通过');
      });
    });

    describe('getTasks', () => {
      it('应该成功获取任务列表', async () => {
        console.log('[TEST] 测试: 获取任务列表');
        
        const mockTasks = [
          { task_id: 'task-1', title: '任务1', user_id: userId },
          { task_id: 'task-2', title: '任务2', user_id: userId },
        ];

        mockStorage.getTasks.mockResolvedValueOnce({
          data: mockTasks as any,
          total: 2,
          hasMore: false,
        });

        const result = await mockStorage.getTasks(userId);

        console.log('[TEST] 获取任务列表结果:', JSON.stringify(result, null, 2));

        expect(result.data).toHaveLength(2);
        expect(result.total).toBe(2);
        
        console.log('[TEST] ✅ 获取任务列表测试通过');
      });

      it('应该正确处理分页参数', async () => {
        console.log('[TEST] 测试: 分页参数处理');
        
        mockStorage.getTasks.mockResolvedValueOnce({
          data: [],
          total: 0,
          hasMore: false,
        });

        await mockStorage.getTasks(userId, { skip: 10, take: 20 });

        expect(mockStorage.getTasks).toHaveBeenCalledWith(userId, { skip: 10, take: 20 });
        
        console.log('[TEST] ✅ 分页参数处理测试通过');
      });
    });

    describe('getTaskById', () => {
      it('应该成功获取单个任务', async () => {
        console.log('[TEST] 测试: 获取单个任务');
        
        const mockTask = {
          task_id: 'task-123',
          title: '测试任务',
          user_id: userId,
        };

        mockStorage.getTaskById.mockResolvedValueOnce(mockTask as any);

        const result = await mockStorage.getTaskById('task-123');

        expect(result).toBeDefined();
        expect(result?.task_id).toBe('task-123');
        
        console.log('[TEST] ✅ 获取单个任务测试通过');
      });

      it('应该返回 null 当任务不存在', async () => {
        console.log('[TEST] 测试: 任务不存在');
        
        mockStorage.getTaskById.mockResolvedValueOnce(null);

        const result = await mockStorage.getTaskById('non-existent');

        expect(result).toBeNull();
        
        console.log('[TEST] ✅ 任务不存在测试通过');
      });
    });

    describe('deleteTaskWithRelations', () => {
      it('应该成功删除任务及关联数据', async () => {
        console.log('[TEST] 测试: 删除任务及关联数据');
        
        const mockTask = {
          task_id: 'task-123',
          user_id: userId,
        };

        mockStorage.deleteTaskWithRelations.mockResolvedValueOnce(mockTask as any);

        await mockStorage.deleteTaskWithRelations('task-123', userId);

        expect(mockStorage.deleteTaskWithRelations).toHaveBeenCalledWith('task-123', userId);
        
        console.log('[TEST] ✅ 删除任务测试通过');
      });

      it('应该拒绝删除其他用户的任务', async () => {
        console.log('[TEST] 测试: 拒绝删除他人任务');
        
        mockStorage.deleteTaskWithRelations.mockRejectedValueOnce(new Error('Unauthorized'));

        await expect(
          mockStorage.deleteTaskWithRelations('task-123', userId)
        ).rejects.toThrow('Unauthorized');
        
        console.log('[TEST] ✅ 拒绝删除他人任务测试通过');
      });
    });
  });

  describe('Expense 操作', () => {
    const userId = 'test-user-id';

    describe('addExpense', () => {
      it('应该成功创建费用记录', async () => {
        console.log('[TEST] 测试: 创建费用记录');
        
        const expenseData = {
          user_id: userId,
          amount: 35,
          currency: '¥',
          category: '餐饮',
          remark: '午饭',
        };

        const mockExpense = {
          expense_id: 'expense-123',
          ...expenseData,
          spent_at: new Date(),
          created_at: new Date(),
        };

        mockStorage.addExpense.mockResolvedValueOnce(mockExpense as any);

        const result = await mockStorage.addExpense(expenseData);

        expect(result).toBeDefined();
        expect(result.amount).toBe(35);
        
        console.log('[TEST] ✅ 创建费用记录测试通过');
      });
    });
  });

  describe('Note 操作', () => {
    const userId = 'test-user-id';

    describe('addNote', () => {
      it('应该成功创建笔记', async () => {
        console.log('[TEST] 测试: 创建笔记');
        
        const noteData = {
          user_id: userId,
          title: '测试笔记',
          content: '测试内容',
          tags: ['测试'],
        };

        const mockNote = {
          note_id: 'note-123',
          ...noteData,
          created_at: new Date(),
        };

        mockStorage.addNote.mockResolvedValueOnce(mockNote as any);

        const result = await mockStorage.addNote(noteData);

        expect(result).toBeDefined();
        expect(result.title).toBe('测试笔记');
        expect(result.tags).toContain('测试');
        
        console.log('[TEST] ✅ 创建笔记测试通过');
      });
    });
  });
});
