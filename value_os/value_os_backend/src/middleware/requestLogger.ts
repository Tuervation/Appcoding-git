/**
 * [@MODULE: REQUEST_LOGGER]
 * HTTP 请求日志中间件
 */

import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { log } from '../utils/logger';

// 扩展 Request 类型
declare global {
  namespace Express {
    interface Request {
      requestId: string;
      startTime: number;
      userId?: string;
    }
  }
}

/**
 * 请求日志中间件
 * 为每个请求分配唯一 requestId，记录请求/响应信息
 */
export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  // 生成请求ID
  req.requestId = uuidv4();
  req.startTime = Date.now();

  // 记录请求开始
  log.info('HTTP', 'REQUEST', `${req.method} ${req.path}`, {
    requestId: req.requestId,
    method: req.method,
    path: req.path,
    query: Object.keys(req.query).length > 0 ? req.query : undefined,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  // 监听响应完成
  res.on('finish', () => {
    const duration = Date.now() - req.startTime;

    // 获取用户ID（如果已认证）
    const userId = req.userId;

    // 记录响应
    const level = res.statusCode >= 400 ? 'warn' : 'info';
    const logMethod = level === 'warn' ? log.warn : log.info;

    logMethod('HTTP', 'RESPONSE', `${req.method} ${req.path} ${res.statusCode}`, {
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration,
      userId,
    });
  });

  next();
};

/**
 * 性能监控中间件
 * 记录慢请求
 */
export const performanceMonitor = (threshold: number = 1000) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const startTime = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - startTime;

      if (duration > threshold) {
        log.warn('PERF', 'SLOW_REQUEST', `Slow request detected: ${req.method} ${req.path}`, {
          duration,
          threshold,
          requestId: req.requestId,
          method: req.method,
          path: req.path,
        });
      }
    });

    next();
  };
};
