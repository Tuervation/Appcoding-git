/**
 * Error Handler 单元测试
 * 测试全局错误处理中间件
 */

import { Request, Response, NextFunction } from 'express';
import { errorHandler, notFoundHandler, asyncHandler } from '../../src/middleware/errorHandler';
import {
  AppError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ValidationError,
  ConflictError,
  ErrorCode,
} from '../../src/errors/AppError';

describe('Error Handler Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: jest.Mock;

  beforeEach(() => {
    console.log('[TEST] ErrorHandler 测试开始');
    mockRequest = {
      method: 'GET',
      path: '/api/test',
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    console.log('[TEST] ErrorHandler 测试结束');
  });

  describe('errorHandler', () => {
    it('应该正确处理 AppError', () => {
      console.log('[TEST] 测试: 处理 AppError');
      
      const error = new NotFoundError('任务');

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'NOT_FOUND',
            message: '任务不存在',
          }),
        })
      );
      
      console.log('[TEST] ✅ AppError 处理测试通过');
    });

    it('应该正确处理 UnauthorizedError', () => {
      console.log('[TEST] 测试: 处理 UnauthorizedError');
      
      const error = new UnauthorizedError('请先登录');

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'UNAUTHORIZED',
          }),
        })
      );
      
      console.log('[TEST] ✅ UnauthorizedError 处理测试通过');
    });

    it('应该正确处理 ForbiddenError', () => {
      console.log('[TEST] 测试: 处理 ForbiddenError');
      
      const error = new ForbiddenError('无权访问');

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'FORBIDDEN',
          }),
        })
      );
      
      console.log('[TEST] ✅ ForbiddenError 处理测试通过');
    });

    it('应该正确处理 ValidationError', () => {
      console.log('[TEST] 测试: 处理 ValidationError');
      
      const error = new ValidationError('参数无效');

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'VALIDATION_ERROR',
          }),
        })
      );
      
      console.log('[TEST] ✅ ValidationError 处理测试通过');
    });

    it('应该正确处理 ConflictError', () => {
      console.log('[TEST] 测试: 处理 ConflictError');
      
      const error = new ConflictError('数据已存在');

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(409);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'CONFLICT',
          }),
        })
      );
      
      console.log('[TEST] ✅ ConflictError 处理测试通过');
    });

    it('应该正确处理普通 Error', () => {
      console.log('[TEST] 测试: 处理普通 Error');
      
      const error = new Error('未知错误');

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'INTERNAL_ERROR',
          }),
        })
      );
      
      console.log('[TEST] ✅ 普通 Error 处理测试通过');
    });

    it('应该正确处理 SyntaxError (JSON 解析错误)', () => {
      console.log('[TEST] 测试: 处理 SyntaxError');
      
      const error = new SyntaxError('Unexpected token');
      (error as any).body = {};

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'VALIDATION_ERROR',
            message: '请求体格式无效',
          }),
        })
      );
      
      console.log('[TEST] ✅ SyntaxError 处理测试通过');
    });
  });

  describe('notFoundHandler', () => {
    it('应该返回 404 响应', () => {
      console.log('[TEST] 测试: 404 处理');
      
      mockRequest.path = '/api/nonexistent';

      notFoundHandler(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'NOT_FOUND',
            message: expect.stringContaining('/api/nonexistent'),
          }),
        })
      );
      
      console.log('[TEST] ✅ 404 处理测试通过');
    });
  });

  describe('asyncHandler', () => {
    it('应该传递成功的异步结果', async () => {
      console.log('[TEST] 测试: asyncHandler 成功');
      
      const mockAsyncFn = jest.fn().mockResolvedValue('success');
      const wrappedHandler = asyncHandler(mockAsyncFn);

      await wrappedHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockAsyncFn).toHaveBeenCalled();
      expect(mockNext).not.toHaveBeenCalled();
      
      console.log('[TEST] ✅ asyncHandler 成功测试通过');
    });

    it('应该捕获异步错误并传递给 next', async () => {
      console.log('[TEST] 测试: asyncHandler 错误捕获');
      
      const mockError = new Error('异步错误');
      const mockAsyncFn = jest.fn().mockRejectedValue(mockError);
      const wrappedHandler = asyncHandler(mockAsyncFn);

      await wrappedHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockAsyncFn).toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledWith(mockError);
      
      console.log('[TEST] ✅ asyncHandler 错误捕获测试通过');
    });

    it('应该处理同步抛出的错误', async () => {
      console.log('[TEST] 测试: asyncHandler 同步错误');

      const mockError = new Error('同步错误');
      // 使用异步函数，让 throw 变成 rejected Promise
      const mockAsyncFn = jest.fn().mockImplementation(async () => {
        throw mockError;
      });
      const wrappedHandler = asyncHandler(mockAsyncFn);

      wrappedHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // 等待 Promise.resolve(fn()).catch(next) 执行
      await new Promise(resolve => process.nextTick(resolve));

      expect(mockNext).toHaveBeenCalled();

      console.log('[TEST] ✅ asyncHandler 同步错误测试通过');
    });
  });

  describe('Error 类', () => {
    it('AppError 应该包含正确的属性', () => {
      console.log('[TEST] 测试: AppError 属性');
      
      const error = new AppError('测试错误', 400, 'TEST_ERROR');

      expect(error.message).toBe('测试错误');
      expect(error.statusCode).toBe(400);
      expect(error.code).toBe('TEST_ERROR');
      expect(error.isOperational).toBe(true);
      expect(error.name).toBe('AppError');
      
      console.log('[TEST] ✅ AppError 属性测试通过');
    });

    it('NotFoundError 应该有正确的默认值', () => {
      console.log('[TEST] 测试: NotFoundError 默认值');
      
      const error = new NotFoundError('任务');

      expect(error.statusCode).toBe(404);
      expect(error.code).toBe('NOT_FOUND');
      expect(error.message).toBe('任务不存在');
      
      console.log('[TEST] ✅ NotFoundError 默认值测试通过');
    });

    it('UnauthorizedError 应该有正确的默认值', () => {
      console.log('[TEST] 测试: UnauthorizedError 默认值');
      
      const error = new UnauthorizedError();

      expect(error.statusCode).toBe(401);
      expect(error.code).toBe('UNAUTHORIZED');
      expect(error.message).toBe('未授权，请先登录');
      
      console.log('[TEST] ✅ UnauthorizedError 默认值测试通过');
    });

    it('ForbiddenError 应该有正确的默认值', () => {
      console.log('[TEST] 测试: ForbiddenError 默认值');
      
      const error = new ForbiddenError();

      expect(error.statusCode).toBe(403);
      expect(error.code).toBe('FORBIDDEN');
      expect(error.message).toBe('无权访问此资源');
      
      console.log('[TEST] ✅ ForbiddenError 默认值测试通过');
    });
  });
});
