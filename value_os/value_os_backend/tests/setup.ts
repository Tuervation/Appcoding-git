/**
 * Jest 测试环境设置
 * 在所有测试运行前执行
 */

import { config } from 'dotenv';

// 加载测试环境变量
config({ path: '.env.test' });

// 设置测试超时时间
jest.setTimeout(30000);

// 抑制 console.log（测试时可选）
// global.console = {
//   ...console,
//   log: jest.fn(),
//   debug: jest.fn(),
//   info: jest.fn(),
// };

// 测试开始前的全局设置
beforeAll(() => {
  console.log('\n[TEST SETUP] 测试环境初始化完成');
});

// 测试结束后的全局清理
afterAll(() => {
  console.log('[TEST TEARDOWN] 测试环境清理完成');
});

// 导出测试工具函数
export const testUtils = {
  sleep: (ms: number) => new Promise(resolve => setTimeout(resolve, ms)),
  
  generateMockId: () => `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
  
  createMockUser: (overrides = {}) => ({
    user_id: testUtils.generateMockId(),
    username: 'testuser',
    email: 'test@example.com',
    password: 'hashedpassword',
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  }),
  
  createMockTask: (overrides = {}) => ({
    task_id: testUtils.generateMockId(),
    user_id: 'default-user-id',
    title: '测试任务',
    description: '测试描述',
    priority: 2,
    status: 'todo',
    due_date: null,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  }),
  
  createMockExpense: (overrides = {}) => ({
    expense_id: testUtils.generateMockId(),
    user_id: 'default-user-id',
    amount: 100,
    currency: '¥',
    category: '餐饮',
    remark: '测试费用',
    spent_at: new Date(),
    created_at: new Date(),
    ...overrides,
  }),
  
  createMockNote: (overrides = {}) => ({
    note_id: testUtils.generateMockId(),
    user_id: 'default-user-id',
    title: '测试笔记',
    content: '测试内容',
    tags: ['测试'],
    created_at: new Date(),
    ...overrides,
  }),
};
