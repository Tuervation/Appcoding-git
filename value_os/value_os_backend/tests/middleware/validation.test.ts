/**
 * Validation Middleware 单元测试
 * 测试请求参数验证
 */

import { Request, Response } from 'express';
import {
  validateTaskInput,
  validateExpenseInput,
  validateNoteInput,
  validateRegisterInput,
  validateLoginInput,
} from '../../src/middleware/validation';
import { fail } from '../../src/utils/response';

// Mock response 工具
jest.mock('../../src/utils/response', () => ({
  fail: jest.fn((code, message) => ({ success: false, error: { code, message } })),
}));

describe('Validation Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: jest.Mock;

  beforeEach(() => {
    console.log('[TEST] Validation 测试开始');
    mockRequest = {
      body: {},
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
    jest.clearAllMocks();
  });

  afterEach(() => {
    console.log('[TEST] Validation 测试结束');
  });

  describe('validateTaskInput', () => {
    it('应该通过有效的任务输入', () => {
      console.log('[TEST] 测试: 有效任务输入');
      
      mockRequest.body = {
        title: '测试任务',
        priority: 2,
        status: 'todo',
      };

      validateTaskInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      expect(mockResponse.status).not.toHaveBeenCalled();
      
      console.log('[TEST] ✅ 有效任务输入测试通过');
    });

    it('应该拒绝空标题', () => {
      console.log('[TEST] 测试: 拒绝空标题');
      
      mockRequest.body = {
        title: '',
      };

      validateTaskInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '标题不能为空');
      
      console.log('[TEST] ✅ 拒绝空标题测试通过');
    });

    it('应该拒绝过长的标题', () => {
      console.log('[TEST] 测试: 拒绝过长标题');
      
      mockRequest.body = {
        title: 'a'.repeat(501),
      };

      validateTaskInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '标题过长（最多500字符）');
      
      console.log('[TEST] ✅ 拒绝过长标题测试通过');
    });

    it('应该拒绝无效的优先级', () => {
      console.log('[TEST] 测试: 拒绝无效优先级');
      
      mockRequest.body = {
        title: '测试任务',
        priority: 5,
      };

      validateTaskInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalled();
      
      console.log('[TEST] ✅ 拒绝无效优先级测试通过');
    });

    it('应该拒绝无效的状态', () => {
      console.log('[TEST] 测试: 拒绝无效状态');
      
      mockRequest.body = {
        title: '测试任务',
        status: 'invalid_status',
      };

      validateTaskInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalled();
      
      console.log('[TEST] ✅ 拒绝无效状态测试通过');
    });

    it('应该拒绝无效的日期格式', () => {
      console.log('[TEST] 测试: 拒绝无效日期');
      
      mockRequest.body = {
        title: '测试任务',
        due_date: 'invalid-date',
      };

      validateTaskInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '日期格式无效');
      
      console.log('[TEST] ✅ 拒绝无效日期测试通过');
    });
  });

  describe('validateExpenseInput', () => {
    it('应该通过有效的费用输入', () => {
      console.log('[TEST] 测试: 有效费用输入');
      
      mockRequest.body = {
        amount: 35.5,
        category: '餐饮',
        currency: '¥',
      };

      validateExpenseInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      
      console.log('[TEST] ✅ 有效费用输入测试通过');
    });

    it('应该拒绝缺少金额', () => {
      console.log('[TEST] 测试: 拒绝缺少金额');
      
      mockRequest.body = {
        category: '餐饮',
      };

      validateExpenseInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '金额必须为非负数字');
      
      console.log('[TEST] ✅ 拒绝缺少金额测试通过');
    });

    it('应该拒绝负数金额', () => {
      console.log('[TEST] 测试: 拒绝负数金额');
      
      mockRequest.body = {
        amount: -10,
      };

      validateExpenseInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '金额必须为非负数字');
      
      console.log('[TEST] ✅ 拒绝负数金额测试通过');
    });

    it('应该拒绝过大的金额', () => {
      console.log('[TEST] 测试: 拒绝过大金额');
      
      mockRequest.body = {
        amount: 9999999999,
      };

      validateExpenseInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '金额过大');
      
      console.log('[TEST] ✅ 拒绝过大金额测试通过');
    });
  });

  describe('validateNoteInput', () => {
    it('应该通过有效的笔记输入', () => {
      console.log('[TEST] 测试: 有效笔记输入');
      
      mockRequest.body = {
        title: '测试笔记',
        content: '测试内容',
        tags: ['测试', '笔记'],
      };

      validateNoteInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      
      console.log('[TEST] ✅ 有效笔记输入测试通过');
    });

    it('应该拒绝空标题', () => {
      console.log('[TEST] 测试: 拒绝空笔记标题');
      
      mockRequest.body = {
        content: '测试内容',
      };

      validateNoteInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '标题不能为空');
      
      console.log('[TEST] ✅ 拒绝空笔记标题测试通过');
    });

    it('应该拒绝过长的标题', () => {
      console.log('[TEST] 测试: 拒绝过长笔记标题');
      
      mockRequest.body = {
        title: 'a'.repeat(201),
      };

      validateNoteInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '标题过长（最多200字符）');
      
      console.log('[TEST] ✅ 拒绝过长笔记标题测试通过');
    });

    it('应该拒绝无效的标签格式', () => {
      console.log('[TEST] 测试: 拒绝无效标签格式');
      
      mockRequest.body = {
        title: '测试笔记',
        tags: 'not-an-array',
      };

      validateNoteInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '标签必须为数组');
      
      console.log('[TEST] ✅ 拒绝无效标签格式测试通过');
    });

    it('应该拒绝标签中的非字符串元素', () => {
      console.log('[TEST] 测试: 拒绝标签中的非字符串');
      
      mockRequest.body = {
        title: '测试笔记',
        tags: ['有效', 123, '标签'],
      };

      validateNoteInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '每个标签必须为字符串');
      
      console.log('[TEST] ✅ 拒绝标签中的非字符串测试通过');
    });
  });

  describe('validateRegisterInput', () => {
    it('应该通过有效的注册输入', () => {
      console.log('[TEST] 测试: 有效注册输入');
      
      mockRequest.body = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
      };

      validateRegisterInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      
      console.log('[TEST] ✅ 有效注册输入测试通过');
    });

    it('应该拒绝空用户名', () => {
      console.log('[TEST] 测试: 拒绝空用户名');
      
      mockRequest.body = {
        username: '',
        email: 'test@example.com',
        password: 'password123',
      };

      validateRegisterInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '用户名不能为空');
      
      console.log('[TEST] ✅ 拒绝空用户名测试通过');
    });

    it('应该拒绝过短的用户名', () => {
      console.log('[TEST] 测试: 拒绝过短用户名');
      
      mockRequest.body = {
        username: 'a',
        email: 'test@example.com',
        password: 'password123',
      };

      validateRegisterInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '用户名长度必须在2-50字符之间');
      
      console.log('[TEST] ✅ 拒绝过短用户名测试通过');
    });

    it('应该拒绝无效的邮箱格式', () => {
      console.log('[TEST] 测试: 拒绝无效邮箱');
      
      mockRequest.body = {
        username: 'testuser',
        email: 'invalid-email',
        password: 'password123',
      };

      validateRegisterInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '邮箱格式无效');
      
      console.log('[TEST] ✅ 拒绝无效邮箱测试通过');
    });

    it('应该拒绝过短的密码', () => {
      console.log('[TEST] 测试: 拒绝过短密码');
      
      mockRequest.body = {
        username: 'testuser',
        email: 'test@example.com',
        password: '12345',
      };

      validateRegisterInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '密码至少6位');
      
      console.log('[TEST] ✅ 拒绝过短密码测试通过');
    });
  });

  describe('validateLoginInput', () => {
    it('应该通过有效的登录输入', () => {
      console.log('[TEST] 测试: 有效登录输入');
      
      mockRequest.body = {
        email: 'test@example.com',
        password: 'password123',
      };

      validateLoginInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      
      console.log('[TEST] ✅ 有效登录输入测试通过');
    });

    it('应该拒绝空邮箱', () => {
      console.log('[TEST] 测试: 拒绝空登录邮箱');
      
      mockRequest.body = {
        password: 'password123',
      };

      validateLoginInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '邮箱不能为空');
      
      console.log('[TEST] ✅ 拒绝空登录邮箱测试通过');
    });

    it('应该拒绝空密码', () => {
      console.log('[TEST] 测试: 拒绝空登录密码');
      
      mockRequest.body = {
        email: 'test@example.com',
      };

      validateLoginInput(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).not.toHaveBeenCalled();
      expect(fail).toHaveBeenCalledWith('VALIDATION_ERROR', '密码不能为空');
      
      console.log('[TEST] ✅ 拒绝空登录密码测试通过');
    });
  });
});
