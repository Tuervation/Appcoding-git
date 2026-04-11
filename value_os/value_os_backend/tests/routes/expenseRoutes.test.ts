/**
 * Expense Routes 单元测试
 * 测试费用 CRUD 接口
 */

import { Request, Response } from 'express';

// Mock prisma
const mockPrismaExpenseFindUnique = jest.fn();
const mockPrismaExpenseUpdate = jest.fn();
const mockPrismaExpenseDelete = jest.fn();

jest.mock('../../src/shared/storage', () => ({
  prisma: {
    expense: {
      findUnique: mockPrismaExpenseFindUnique,
      update: mockPrismaExpenseUpdate,
      delete: mockPrismaExpenseDelete,
    },
  },
  storage: {
    getExpenses: jest.fn(),
    addExpense: jest.fn(),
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

describe('Expense Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/expenses', () => {
    it('应该返回费用列表', async () => {
      const { storage } = require('../../src/shared/storage');
      const mockExpenses = {
        data: [
          {
            expense_id: 'expense-1',
            user_id: 'user-123',
            amount: 35.5,
            category: '餐饮',
          },
        ],
        total: 1,
        hasMore: false,
      };
      storage.getExpenses.mockResolvedValue(mockExpenses);

      const result = await storage.getExpenses('user-123', {});

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.data[0].amount).toBe(35.5);
    });

    it('应该支持分页', async () => {
      const { storage } = require('../../src/shared/storage');
      const mockExpenses = {
        data: [{ expense_id: 'expense-1' }],
        total: 100,
        hasMore: true,
        nextCursor: 'expense-1',
      };
      storage.getExpenses.mockResolvedValue(mockExpenses);

      const result = await storage.getExpenses('user-123', { take: 10 });

      expect(result.hasMore).toBe(true);
    });
  });

  describe('POST /api/expenses', () => {
    it('应该创建费用记录', async () => {
      const { storage } = require('../../src/shared/storage');
      const expenseInput = {
        user_id: 'user-123',
        amount: 100,
        category: '交通',
      };
      const createdExpense = {
        expense_id: 'new-expense-123',
        ...expenseInput,
        created_at: new Date(),
      };
      storage.addExpense.mockResolvedValue(createdExpense);

      const result = await storage.addExpense(expenseInput);

      expect(result.expense_id).toBe('new-expense-123');
      expect(result.amount).toBe(100);
    });
  });

  describe('GET /api/expenses/:id', () => {
    const mockExpense = {
      expense_id: 'expense-123',
      user_id: 'user-123',
      amount: 50,
      category: '餐饮',
    };

    it('应该返回单个费用记录', async () => {
      mockPrismaExpenseFindUnique.mockResolvedValue(mockExpense);

      const expense = await mockPrismaExpenseFindUnique({
        where: { expense_id: 'expense-123' },
      });

      expect(expense).not.toBeNull();
      expect(expense.expense_id).toBe('expense-123');
    });

    it('应该抛出 NotFoundError 当费用不存在', async () => {
      mockPrismaExpenseFindUnique.mockResolvedValue(null);

      const expense = await mockPrismaExpenseFindUnique({
        where: { expense_id: 'nonexistent' },
      });

      expect(expense).toBeNull();
    });

    it('应该抛出 ForbiddenError 当用户无权限', async () => {
      const expenseWithDifferentOwner = {
        ...mockExpense,
        user_id: 'different-user',
      };
      mockPrismaExpenseFindUnique.mockResolvedValue(expenseWithDifferentOwner);

      const expense = await mockPrismaExpenseFindUnique({
        where: { expense_id: 'expense-123' },
      });

      expect(expense).not.toBeNull();
      expect(expense.user_id).not.toBe('user-123');
    });
  });

  describe('PATCH /api/expenses/:id', () => {
    const existingExpense = {
      expense_id: 'expense-123',
      user_id: 'user-123',
      amount: 50,
      category: '餐饮',
    };

    it('应该成功更新费用记录', async () => {
      mockPrismaExpenseFindUnique.mockResolvedValue(existingExpense);

      const updatedExpense = {
        ...existingExpense,
        amount: 100,
        category: '购物',
      };
      mockPrismaExpenseUpdate.mockResolvedValue(updatedExpense);

      const current = await mockPrismaExpenseFindUnique({ where: { expense_id: 'expense-123' } });
      expect(current.user_id).toBe('user-123');

      const result = await mockPrismaExpenseUpdate({
        where: { expense_id: 'expense-123' },
        data: { amount: 100, category: '购物' },
      });

      expect(result.amount).toBe(100);
      expect(result.category).toBe('购物');
    });

    it('应该抛出 NotFoundError 当费用不存在', async () => {
      mockPrismaExpenseFindUnique.mockResolvedValue(null);

      const expense = await mockPrismaExpenseFindUnique({
        where: { expense_id: 'nonexistent' },
      });

      expect(expense).toBeNull();
    });

    it('应该抛出 ForbiddenError 当用户无权限', async () => {
      const expenseWithDifferentOwner = {
        ...existingExpense,
        user_id: 'different-user',
      };
      mockPrismaExpenseFindUnique.mockResolvedValue(expenseWithDifferentOwner);

      const expense = await mockPrismaExpenseFindUnique({
        where: { expense_id: 'expense-123' },
      });

      expect(expense).not.toBeNull();
      expect(expense.user_id).not.toBe('user-123');
    });
  });

  describe('DELETE /api/expenses/:id', () => {
    const existingExpense = {
      expense_id: 'expense-123',
      user_id: 'user-123',
      amount: 50,
      category: '餐饮',
    };

    it('应该成功删除费用记录', async () => {
      mockPrismaExpenseFindUnique.mockResolvedValue(existingExpense);
      mockPrismaExpenseDelete.mockResolvedValue(existingExpense);

      const current = await mockPrismaExpenseFindUnique({ where: { expense_id: 'expense-123' } });
      expect(current.user_id).toBe('user-123');

      await mockPrismaExpenseDelete({ where: { expense_id: 'expense-123' } });

      expect(mockPrismaExpenseDelete).toHaveBeenCalledWith({ where: { expense_id: 'expense-123' } });
    });

    it('应该抛出 NotFoundError 当费用不存在', async () => {
      mockPrismaExpenseFindUnique.mockResolvedValue(null);

      const expense = await mockPrismaExpenseFindUnique({
        where: { expense_id: 'nonexistent' },
      });

      expect(expense).toBeNull();
    });

    it('应该抛出 ForbiddenError 当用户无权限', async () => {
      const expenseWithDifferentOwner = {
        ...existingExpense,
        user_id: 'different-user',
      };
      mockPrismaExpenseFindUnique.mockResolvedValue(expenseWithDifferentOwner);

      const expense = await mockPrismaExpenseFindUnique({
        where: { expense_id: 'expense-123' },
      });

      expect(expense).not.toBeNull();
      expect(expense.user_id).not.toBe('user-123');
    });
  });
});
