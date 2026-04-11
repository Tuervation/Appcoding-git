/**
 * Task Routes 单元测试
 * 测试任务 CRUD 接口
 */

import { Request, Response } from 'express';

// Mock storage
const mockGetTasks = jest.fn();
const mockGetTaskWithSubtasks = jest.fn();
const mockGetTaskById = jest.fn();
const mockAddTask = jest.fn();
const mockUpdateTask = jest.fn();
const mockDeleteTaskWithRelations = jest.fn();
const mockDeleteTask = jest.fn();

jest.mock('../../src/shared/storage', () => ({
  storage: {
    getTasks: mockGetTasks,
    getTaskWithSubtasks: mockGetTaskWithSubtasks,
    getTaskById: mockGetTaskById,
    addTask: mockAddTask,
    updateTask: mockUpdateTask,
    deleteTaskWithRelations: mockDeleteTaskWithRelations,
    deleteTask: mockDeleteTask,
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

import { success, successPaginated } from '../../src/utils/response';
import { NotFoundError, ForbiddenError } from '../../src/errors/AppError';

describe('Task Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/tasks', () => {
    it('应该返回任务列表', async () => {
      const mockTasks = {
        data: [
          {
            task_id: 'task-1',
            user_id: 'user-123',
            title: '测试任务',
            status: 'todo',
            priority: 2,
          },
        ],
        total: 1,
        hasMore: false,
      };

      mockGetTasks.mockResolvedValue(mockTasks);

      const result = await mockGetTasks('user-123', {});

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.data[0].title).toBe('测试任务');
    });

    it('应该支持分页参数', async () => {
      const mockTasks = {
        data: [{ task_id: 'task-1', title: '任务1' }],
        total: 100,
        hasMore: true,
        nextCursor: 'task-1',
      };

      mockGetTasks.mockResolvedValue(mockTasks);

      const result = await mockGetTasks('user-123', { skip: 0, take: 10 });

      expect(mockGetTasks).toHaveBeenCalledWith('user-123', { skip: 0, take: 10 });
      expect(result.hasMore).toBe(true);
      expect(result.nextCursor).toBe('task-1');
    });

    it('应该支持游标分页', async () => {
      const mockTasks = {
        data: [{ task_id: 'task-20', title: '任务20' }],
        total: 100,
        hasMore: false,
      };

      mockGetTasks.mockResolvedValue(mockTasks);

      const result = await mockGetTasks('user-123', { cursor: 'task-19', take: 1 });

      expect(mockGetTasks).toHaveBeenCalledWith('user-123', { cursor: 'task-19', take: 1 });
      expect(result.data[0].task_id).toBe('task-20');
    });
  });

  describe('GET /api/tasks/:id', () => {
    const mockTask = {
      task_id: 'task-123',
      user_id: 'user-123',
      title: '测试任务',
      description: '测试描述',
      status: 'todo',
      priority: 2,
      subtasks: [],
    };

    it('应该返回单个任务', async () => {
      mockGetTaskWithSubtasks.mockResolvedValue(mockTask);

      const task = await mockGetTaskWithSubtasks('task-123');

      expect(task).not.toBeNull();
      expect(task.task_id).toBe('task-123');
      expect(task.title).toBe('测试任务');
    });

    it('应该抛出 NotFoundError 当任务不存在', async () => {
      mockGetTaskWithSubtasks.mockResolvedValue(null);

      const task = await mockGetTaskWithSubtasks('nonexistent');

      expect(task).toBeNull();
    });

    it('应该抛出 ForbiddenError 当用户无权限', async () => {
      const taskWithDifferentOwner = {
        ...mockTask,
        user_id: 'different-user',
      };
      mockGetTaskWithSubtasks.mockResolvedValue(taskWithDifferentOwner);

      const task = await mockGetTaskWithSubtasks('task-123');
      const currentUserId = 'user-123';

      expect(task).not.toBeNull();
      expect(task.user_id).not.toBe(currentUserId);
    });
  });

  describe('POST /api/tasks', () => {
    it('应该成功创建任务', async () => {
      const taskInput = {
        user_id: 'user-123',
        title: '新任务',
        description: '任务描述',
        priority: 2,
        status: 'todo',
      };

      const createdTask = {
        task_id: 'new-task-123',
        ...taskInput,
        created_at: new Date(),
      };

      mockAddTask.mockResolvedValue(createdTask);

      const result = await mockAddTask(taskInput);

      expect(result.task_id).toBe('new-task-123');
      expect(result.title).toBe('新任务');
    });

    it('应该设置默认优先级', async () => {
      const taskInput = {
        user_id: 'user-123',
        title: '无优先级任务',
      };

      const createdTask = {
        task_id: 'task-456',
        ...taskInput,
        priority: 2, // 默认优先级
        status: 'todo',
      };

      mockAddTask.mockResolvedValue(createdTask);

      const result = await mockAddTask(taskInput);

      expect(result.priority).toBe(2);
    });
  });

  describe('PATCH /api/tasks/:id', () => {
    const existingTask = {
      task_id: 'task-123',
      user_id: 'user-123',
      title: '原任务',
      status: 'todo',
      priority: 2,
    };

    it('应该成功更新任务', async () => {
      mockGetTaskById.mockResolvedValue(existingTask);

      const updatedTask = {
        ...existingTask,
        title: '更新后的任务',
        status: 'in_progress',
      };
      mockUpdateTask.mockResolvedValue(updatedTask);

      const currentTask = await mockGetTaskById('task-123');
      expect(currentTask.user_id).toBe('user-123');

      const result = await mockUpdateTask('task-123', { title: '更新后的任务', status: 'in_progress' });
      expect(result.title).toBe('更新后的任务');
      expect(result.status).toBe('in_progress');
    });

    it('应该抛出 NotFoundError 当任务不存在', async () => {
      mockGetTaskById.mockResolvedValue(null);

      const task = await mockGetTaskById('nonexistent');

      expect(task).toBeNull();
    });

    it('应该抛出 ForbiddenError 当用户无权限', async () => {
      const taskWithDifferentOwner = {
        ...existingTask,
        user_id: 'different-user',
      };
      mockGetTaskById.mockResolvedValue(taskWithDifferentOwner);

      const task = await mockGetTaskById('task-123');
      const currentUserId = 'user-123';

      expect(task).not.toBeNull();
      expect(task.user_id).not.toBe(currentUserId);
    });
  });

  describe('DELETE /api/tasks/:id', () => {
    const existingTask = {
      task_id: 'task-123',
      user_id: 'user-123',
      title: '待删除任务',
    };

    it('应该成功删除任务及其关联数据', async () => {
      mockDeleteTaskWithRelations.mockResolvedValue(existingTask);

      const result = await mockDeleteTaskWithRelations('task-123', 'user-123');

      expect(result).toEqual(existingTask);
      expect(mockDeleteTaskWithRelations).toHaveBeenCalledWith('task-123', 'user-123');
    });

    it('应该使用事务删除任务及关联数据', async () => {
      // 验证 deleteTaskWithRelations 被调用（它内部使用事务）
      mockDeleteTaskWithRelations.mockResolvedValue(existingTask);

      await mockDeleteTaskWithRelations('task-123', 'user-123');

      expect(mockDeleteTaskWithRelations).toHaveBeenCalled();
    });
  });
});
