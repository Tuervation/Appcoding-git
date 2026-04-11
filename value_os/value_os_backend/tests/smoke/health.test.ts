/**
 * 冒烟测试 - 核心功能快速验证
 * 在部署前快速检查关键功能是否正常
 */

import { EntityType } from '../../src/shared/types';
import { AppError, NotFoundError, ValidationError, UnauthorizedError } from '../../src/errors/AppError';
import { success, fail } from '../../src/utils/response';

describe('Smoke Tests - Core Functionality', () => {
  describe('Error Classes', () => {
    it('NotFoundError 应该抛出 404', () => {
      const error = new NotFoundError('任务');
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe('任务不存在');
    });

    it('ValidationError 应该抛出 400', () => {
      const error = new ValidationError('参数无效');
      expect(error.statusCode).toBe(400);
      expect(error.message).toBe('参数无效');
    });

    it('UnauthorizedError 应该抛出 401', () => {
      const error = new UnauthorizedError();
      expect(error.statusCode).toBe(401);
    });
  });

  describe('Response Utilities', () => {
    it('success() 应该返回正确格式', () => {
      const data = { id: '123', name: 'test' };
      const response = success(data, '操作成功');

      expect(response.success).toBe(true);
      expect(response.data).toEqual(data);
      expect(response.message).toBe('操作成功');
      expect(response.timestamp).toBeDefined();
    });

    it('fail() 应该返回正确格式', () => {
      const response = fail('VALIDATION_ERROR', '参数无效');

      expect(response.success).toBe(false);
      expect(response.error).toBeDefined();
      expect(response.error!.code).toBe('VALIDATION_ERROR');
      expect(response.error!.message).toBe('参数无效');
    });
  });

  describe('Entity Types', () => {
    it('应该包含所有实体类型', () => {
      expect(EntityType.TASK).toBe('TASK');
      expect(EntityType.EXPENSE).toBe('EXPENSE');
      expect(EntityType.NOTE).toBe('NOTE');
      expect(EntityType.SEARCH).toBe('SEARCH');
      expect(EntityType.UNKNOWN).toBe('UNKNOWN');
    });
  });

  describe('Configuration', () => {
    it('config 模块应该存在', async () => {
      // 动态导入 config 验证它可以加载
      const { config } = await import('../../src/config');
      expect(config).toBeDefined();
      expect(config.jwt).toBeDefined();
      expect(config.jwt.secret).toBeDefined();
    });
  });

  describe('Logger', () => {
    it('logger 应该可以调用', async () => {
      const { log } = await import('../../src/utils/logger');
      expect(log.info).toBeDefined();
      expect(log.warn).toBeDefined();
      expect(log.error).toBeDefined();
      expect(log.debug).toBeDefined();
    });
  });
});
