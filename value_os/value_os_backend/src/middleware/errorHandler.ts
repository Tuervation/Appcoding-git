/**
 * [@MODULE: ERROR_HANDLER_START]
 * 统一全局错误处理中间件
 */

import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { AppError, ErrorCode } from '../errors/AppError';
import { fail, internalError, ErrorDetails } from '../utils/response';
import { log } from '../utils/logger';
import { config } from '../config';

/**
 * 统一错误处理中间件
 */
export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  log.error('HTTP', 'ERROR', `Request error: ${req.method} ${req.path}`, err, {
    method: req.method,
    path: req.path,
    name: err.name,
    message: err.message,
    stack: config.mode.env !== 'production' ? err.stack : undefined,
  });

  let statusCode = 500;
  let errorCode = ErrorCode.INTERNAL_ERROR;
  let message = '服务器内部错误';
  let details: ErrorDetails | undefined = undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    errorCode = err.code as ErrorCode;
    message = err.message;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const prismaError = handlePrismaError(err);
    statusCode = prismaError.statusCode;
    errorCode = prismaError.code;
    message = prismaError.message;
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400;
    errorCode = ErrorCode.VALIDATION_ERROR;
    message = '数据验证失败';
    details = { value: err.message };
  }

  if (err instanceof SyntaxError && 'body' in err) {
    statusCode = 400;
    errorCode = ErrorCode.VALIDATION_ERROR;
    message = '请求体格式无效';
  }

  if (err.name === 'UnauthorizedError' || err.message.includes('jwt')) {
    statusCode = 401;
    errorCode = ErrorCode.UNAUTHORIZED;
    message = '认证失败';
  }

  const response = fail(errorCode, message, details);

  res.status(statusCode).json(response);
};

/**
 * 处理 Prisma 数据库错误
 */
function handlePrismaError(err: Prisma.PrismaClientKnownRequestError): {
  statusCode: number;
  code: ErrorCode;
  message: string;
} {
  switch (err.code) {
    case 'P2002':
      return {
        statusCode: 409,
        code: ErrorCode.CONFLICT,
        message: '数据已存在，请勿重复提交',
      };
    case 'P2025':
      return {
        statusCode: 404,
        code: ErrorCode.NOT_FOUND,
        message: '资源不存在',
      };
    case 'P2003':
      return {
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
        message: '关联数据不存在',
      };
    case 'P2014':
      return {
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
        message: '关联关系不正确',
      };
    case 'P2001':
      return {
        statusCode: 404,
        code: ErrorCode.NOT_FOUND,
        message: '查询的记录不存在',
      };
    default:
      return {
        statusCode: 400,
        code: ErrorCode.DATABASE_ERROR,
        message: '数据库操作失败',
      };
  }
}

/**
 * 404 处理中间件
 */
export const notFoundHandler = (req: Request, res: Response): void => {
  const response = fail(ErrorCode.NOT_FOUND, `接口不存在: ${req.path}`);
  res.status(404).json(response);
};

/**
 * 异步路由包装器 - 自动捕获异步错误
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// [@MODULE: ERROR_HANDLER_END]
