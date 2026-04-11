/**
 * [@MODULE: AUTH_MIDDLEWARE_START]
 * JWT 认证中间件
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';

const JWT_SECRET = config.jwt.secret;

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
}

export interface JWTPayload {
  user_id: string;
  email: string;
  iat?: number;
  exp?: number;
}

/**
 * 验证 JWT token
 */
export const verifyToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    res.status(401).json({ error: '未提供认证令牌' });
    return;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    res.status(401).json({ error: '令牌格式无效' });
    return;
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
    req.userId = decoded.user_id;
    req.userEmail = decoded.email;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: '令牌已过期' });
      return;
    }
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ error: '令牌无效' });
      return;
    }
    res.status(401).json({ error: '认证失败' });
  }
};

/**
 * 可选的认证中间件 - 不强制要求登录
 */
export const optionalAuth = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    next();
    return;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    next();
    return;
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
    req.userId = decoded.user_id;
    req.userEmail = decoded.email;
  } catch (error) {
    // 忽略无效token，继续处理
  }

  next();
};

/**
 * 生成 JWT token
 */
export const generateToken = (userId: string, email: string): string => {
  return jwt.sign(
    { user_id: userId, email },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// [@MODULE: AUTH_MIDDLEWARE_END]
