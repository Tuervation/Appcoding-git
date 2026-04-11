/**
 * Auth Middleware 单元测试
 * 测试 JWT 认证中间件
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { verifyToken, optionalAuth, generateToken, AuthRequest, JWTPayload } from '../../src/middleware/auth';

jest.mock('jsonwebtoken');
jest.mock('../../src/config', () => ({
  config: {
    jwt: {
      secret: 'test-jwt-secret-key',
      expiresIn: '7d',
    },
  },
}));

const mockJwt = jwt as jest.Mocked<typeof jwt>;

describe('Auth Middleware', () => {
  let mockReq: Partial<AuthRequest>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    console.log('[TEST] Auth Middleware 测试开始');
    
    mockReq = {
      headers: {},
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
  });

  afterEach(() => {
    console.log('[TEST] Auth Middleware 测试结束');
  });

  describe('verifyToken', () => {
    describe('成功场景', () => {
      it('应该接受有效的 Bearer Token', () => {
        console.log('[TEST] 测试: 接受有效 Token');
        
        const mockPayload: JWTPayload = {
          user_id: 'user-123',
          email: 'test@example.com',
          iat: Date.now(),
          exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
        };

        mockReq.headers = {
          authorization: 'Bearer valid-token',
        };

        mockJwt.verify.mockReturnValue(mockPayload as any);

        verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

        expect(mockNext).toHaveBeenCalled();
        expect(mockReq.userId).toBe('user-123');
        expect(mockReq.userEmail).toBe('test@example.com');
        expect(mockRes.status).not.toHaveBeenCalled();
        
        console.log('[TEST] ✅ 接受有效 Token 测试通过');
      });

      it('应该正确设置请求属性', () => {
        console.log('[TEST] 测试: 设置请求属性');
        
        const mockPayload: JWTPayload = {
          user_id: 'user-456',
          email: 'user@test.com',
        };

        mockReq.headers = {
          authorization: 'Bearer token',
        };

        mockJwt.verify.mockReturnValue(mockPayload as any);

        verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

        expect(mockReq.userId).toBe('user-456');
        expect(mockReq.userEmail).toBe('user@test.com');
        
        console.log('[TEST] ✅ 设置请求属性测试通过');
      });
    });

    describe('失败场景', () => {
      it('应该拒绝缺少 Authorization 头的请求', () => {
        console.log('[TEST] 测试: 拒绝缺少 Authorization 头');
        
        mockReq.headers = {};

        verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

        expect(mockRes.status).toHaveBeenCalledWith(401);
        expect(mockRes.json).toHaveBeenCalledWith({ error: '未提供认证令牌' });
        expect(mockNext).not.toHaveBeenCalled();
        
        console.log('[TEST] ✅ 拒绝缺少 Authorization 头测试通过');
      });

      it('应该拒绝格式错误的 Authorization 头', () => {
        console.log('[TEST] 测试: 拒绝格式错误的 Authorization 头');
        
        mockReq.headers = {
          authorization: 'InvalidFormat',
        };

        verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

        expect(mockRes.status).toHaveBeenCalledWith(401);
        expect(mockRes.json).toHaveBeenCalledWith({ error: '令牌格式无效' });
        expect(mockNext).not.toHaveBeenCalled();
        
        console.log('[TEST] ✅ 拒绝格式错误的 Authorization 头测试通过');
      });

      it('应该拒绝非 Bearer 类型的 Token', () => {
        console.log('[TEST] 测试: 拒绝非 Bearer Token');
        
        mockReq.headers = {
          authorization: 'Basic dXNlcjpwYXNz',
        };

        verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

        expect(mockRes.status).toHaveBeenCalledWith(401);
        expect(mockRes.json).toHaveBeenCalledWith({ error: '令牌格式无效' });
        expect(mockNext).not.toHaveBeenCalled();
        
        console.log('[TEST] ✅ 拒绝非 Bearer Token 测试通过');
      });

      it('应该拒绝过期的 Token', () => {
        console.log('[TEST] 测试: 拒绝过期 Token');
        
        mockReq.headers = {
          authorization: 'Bearer expired-token',
        };

        const expiredError = new jwt.TokenExpiredError('jwt expired', new Date());
        mockJwt.verify.mockImplementation(() => {
          throw expiredError;
        });

        verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

        expect(mockRes.status).toHaveBeenCalledWith(401);
        expect(mockRes.json).toHaveBeenCalledWith({ error: '令牌已过期' });
        expect(mockNext).not.toHaveBeenCalled();
        
        console.log('[TEST] ✅ 拒绝过期 Token 测试通过');
      });

      it('应该拒绝无效的 Token', () => {
        console.log('[TEST] 测试: 拒绝无效 Token');
        
        mockReq.headers = {
          authorization: 'Bearer invalid-token',
        };

        const invalidError = new jwt.JsonWebTokenError('invalid signature');
        mockJwt.verify.mockImplementation(() => {
          throw invalidError;
        });

        verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

        expect(mockRes.status).toHaveBeenCalledWith(401);
        expect(mockRes.json).toHaveBeenCalledWith({ error: '令牌无效' });
        expect(mockNext).not.toHaveBeenCalled();
        
        console.log('[TEST] ✅ 拒绝无效 Token 测试通过');
      });

      it('应该处理其他 JWT 错误', () => {
        console.log('[TEST] 测试: 处理其他 JWT 错误');
        
        mockReq.headers = {
          authorization: 'Bearer problematic-token',
        };

        mockJwt.verify.mockImplementation(() => {
          throw new Error('Unknown JWT error');
        });

        verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

        expect(mockRes.status).toHaveBeenCalledWith(401);
        expect(mockRes.json).toHaveBeenCalledWith({ error: '认证失败' });
        expect(mockNext).not.toHaveBeenCalled();
        
        console.log('[TEST] ✅ 处理其他 JWT 错误测试通过');
      });
    });
  });

  describe('optionalAuth', () => {
    it('应该接受有效的 Token 并设置用户信息', () => {
      console.log('[TEST] 测试: optionalAuth 有效 Token');
      
      const mockPayload: JWTPayload = {
        user_id: 'user-789',
        email: 'optional@test.com',
      };

      mockReq.headers = {
        authorization: 'Bearer valid-token',
      };

      mockJwt.verify.mockReturnValue(mockPayload as any);

      optionalAuth(mockReq as AuthRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.userId).toBe('user-789');
      
      console.log('[TEST] ✅ optionalAuth 有效 Token 测试通过');
    });

    it('应该允许没有 Token 的请求通过', () => {
      console.log('[TEST] 测试: optionalAuth 无 Token');
      
      mockReq.headers = {};

      optionalAuth(mockReq as AuthRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.userId).toBeUndefined();
      expect(mockRes.status).not.toHaveBeenCalled();
      
      console.log('[TEST] ✅ optionalAuth 无 Token 测试通过');
    });

    it('应该忽略无效 Token 并继续处理', () => {
      console.log('[TEST] 测试: optionalAuth 无效 Token');
      
      mockReq.headers = {
        authorization: 'Bearer invalid-token',
      };

      mockJwt.verify.mockImplementation(() => {
        throw new jwt.JsonWebTokenError('invalid token');
      });

      optionalAuth(mockReq as AuthRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.userId).toBeUndefined();
      expect(mockRes.status).not.toHaveBeenCalled();
      
      console.log('[TEST] ✅ optionalAuth 无效 Token 测试通过');
    });

    it('应该忽略格式错误的 Authorization 头', () => {
      console.log('[TEST] 测试: optionalAuth 格式错误头');
      
      mockReq.headers = {
        authorization: 'InvalidFormat',
      };

      optionalAuth(mockReq as AuthRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.userId).toBeUndefined();
      
      console.log('[TEST] ✅ optionalAuth 格式错误头测试通过');
    });
  });

  describe('generateToken', () => {
    it('应该生成有效的 JWT', () => {
      console.log('[TEST] 测试: 生成 JWT');
      
      mockJwt.sign.mockReturnValue('generated-token' as any);

      const token = generateToken('user-123', 'test@example.com');

      expect(token).toBe('generated-token');
      expect(mockJwt.sign).toHaveBeenCalledWith(
        { user_id: 'user-123', email: 'test@example.com' },
        'test-jwt-secret-key',
        { expiresIn: '7d' }
      );
      
      console.log('[TEST] ✅ 生成 JWT 测试通过');
    });

    it('应该包含正确的用户信息', () => {
      console.log('[TEST] 测试: JWT 包含正确用户信息');
      
      mockJwt.sign.mockImplementation((payload: any) => {
        expect(payload.user_id).toBe('user-456');
        expect(payload.email).toBe('user@test.com');
        return 'token' as any;
      });

      generateToken('user-456', 'user@test.com');
      
      console.log('[TEST] ✅ JWT 包含正确用户信息测试通过');
    });

    it('应该设置正确的过期时间', () => {
      console.log('[TEST] 测试: JWT 过期时间');
      
      mockJwt.sign.mockImplementation((_payload: any, _secret: any, options: any) => {
        expect(options.expiresIn).toBe('7d');
        return 'token' as any;
      });

      generateToken('user-123', 'test@example.com');
      
      console.log('[TEST] ✅ JWT 过期时间测试通过');
    });

    it('应该为不同用户生成不同 Token', () => {
      console.log('[TEST] 测试: 不同用户不同 Token');
      
      mockJwt.sign
        .mockReturnValueOnce('token-user1' as any)
        .mockReturnValueOnce('token-user2' as any);

      const token1 = generateToken('user-1', 'user1@test.com');
      const token2 = generateToken('user-2', 'user2@test.com');

      expect(token1).toBe('token-user1');
      expect(token2).toBe('token-user2');
      
      console.log('[TEST] ✅ 不同用户不同 Token 测试通过');
    });
  });

  describe('边界情况', () => {
    it('应该处理超长 Token', () => {
      console.log('[TEST] 测试: 超长 Token');
      
      const longToken = 'a'.repeat(10000);
      mockReq.headers = {
        authorization: `Bearer ${longToken}`,
      };

      mockJwt.verify.mockImplementation(() => {
        throw new jwt.JsonWebTokenError('jwt malformed');
      });

      verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      
      console.log('[TEST] ✅ 超长 Token 测试通过');
    });

    it('应该处理包含特殊字符的用户 ID', () => {
      console.log('[TEST] 测试: 特殊字符用户 ID');
      
      const mockPayload: JWTPayload = {
        user_id: 'user-测试-123',
        email: 'test+special@example.com',
      };

      mockReq.headers = {
        authorization: 'Bearer token',
      };

      mockJwt.verify.mockReturnValue(mockPayload as any);

      verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

      expect(mockReq.userId).toBe('user-测试-123');
      expect(mockReq.userEmail).toBe('test+special@example.com');
      
      console.log('[TEST] ✅ 特殊字符用户 ID 测试通过');
    });
  });

  describe('安全性测试', () => {
    it('应该使用正确的密钥验证 Token', () => {
      console.log('[TEST] 测试: 使用正确密钥验证');
      
      mockReq.headers = {
        authorization: 'Bearer token',
      };

      mockJwt.verify.mockReturnValue({ user_id: '1', email: 'a@b.c' } as any);

      verifyToken(mockReq as AuthRequest, mockRes as Response, mockNext);

      expect(mockJwt.verify).toHaveBeenCalledWith('token', 'test-jwt-secret-key');
      
      console.log('[TEST] ✅ 使用正确密钥验证测试通过');
    });

    it('应该使用正确的密钥签名 Token', () => {
      console.log('[TEST] 测试: 使用正确密钥签名');
      
      mockJwt.sign.mockReturnValue('token' as any);

      generateToken('user-1', 'test@example.com');

      expect(mockJwt.sign).toHaveBeenCalledWith(
        expect.any(Object),
        'test-jwt-secret-key',
        expect.any(Object)
      );
      
      console.log('[TEST] ✅ 使用正确密钥签名测试通过');
    });
  });
});
