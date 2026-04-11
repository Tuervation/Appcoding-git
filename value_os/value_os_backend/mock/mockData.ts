/**
 * [@MODULE: MOCK_DATA_START]
 * 影子环境调试数据
 */

import { AIParseResult, EntityType, Priority, TaskStatus } from '../src/shared/types';

const USE_MOCK = process.env.USE_MOCK === 'true';

// [@SUBMODULE: MOCK_AI_RESPONSES]
export const mockAIResponses: Record<string, AIParseResult> = {
  // 中文关键词
  '开会': {
    intent: EntityType.TASK,
    action: 'CREATE',
    confidence_score: 0.95,
    data: {
      title: '和王总开会',
      content: '讨论 Q2 产品规划',
      datetime: '2026-03-28T15:00:00',
      priority: Priority.HIGH
    },
    need_confirmation: false,
    session_id: 'sess_001'
  },
  '吃饭': {
    intent: EntityType.EXPENSE,
    action: 'CREATE',
    confidence_score: 0.92,
    data: {
      title: '午餐',
      amount: 50,
      currency: '¥',
      category: '餐饮'
    },
    need_confirmation: false,
    session_id: 'sess_002'
  },
  '记录': {
    intent: EntityType.NOTE,
    action: 'CREATE',
    confidence_score: 0.88,
    data: {
      title: '临时记录',
      tags: ['灵感']
    },
    need_confirmation: false,
    session_id: 'sess_003'
  },
  // 测试用英文关键词
  'meeting': {
    intent: EntityType.TASK,
    action: 'CREATE',
    confidence_score: 0.95,
    data: {
      title: 'Team Meeting',
      content: 'Weekly sync',
      datetime: '2026-03-28T10:00:00',
      priority: Priority.HIGH
    },
    need_confirmation: false,
    session_id: 'sess_004'
  },
  'lunch': {
    intent: EntityType.EXPENSE,
    action: 'CREATE',
    confidence_score: 0.92,
    data: {
      title: 'Lunch',
      amount: 30,
      currency: '¥',
      category: '餐饮'
    },
    need_confirmation: false,
    session_id: 'sess_005'
  },
  'note': {
    intent: EntityType.NOTE,
    action: 'CREATE',
    confidence_score: 0.88,
    data: {
      title: 'Quick Note',
      tags: ['idea']
    },
    need_confirmation: false,
    session_id: 'sess_006'
  },
  'default': {
    intent: EntityType.UNKNOWN,
    action: 'QUERY',
    confidence_score: 0.5,
    data: {
      title: ''
    },
    need_confirmation: true,
    follow_up_question: '请告诉我这是任务、费用还是笔记？'
  }
};

// [@SUBMODULE: MOCK_DELAY]
export const mockDelay = (ms: number = 500): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

// [@SUBMODULE: GET_MOCK_AI_RESPONSE]
export const getMockAIResponse = async (text: string): Promise<AIParseResult> => {
  await mockDelay(800);
  
  const searchText = text.toLowerCase();
  
  // 先检查精确关键词
  for (const [key, response] of Object.entries(mockAIResponses)) {
    if (searchText.includes(key)) {
      console.log(`[MOCK] [HIT: ${key}]`);
      return response;
    }
  }
  
  // 检查中文关键词（不转小写）
  for (const [key, response] of Object.entries(mockAIResponses)) {
    if (text.includes(key)) {
      console.log(`[MOCK] [HIT: ${key}]`);
      return response;
    }
  }
  
  return mockAIResponses['default'];
};

// [@SUBMODULE: EXPORT_FLAG]
export const isMockEnabled = (): boolean => USE_MOCK;

// [@MODULE: MOCK_DATA_END]
