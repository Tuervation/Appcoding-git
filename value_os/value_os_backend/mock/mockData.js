"use strict";
/**
 * [@MODULE: MOCK_DATA_START]
 * 影子环境调试数据
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.isMockEnabled = exports.getMockAIResponse = exports.mockDelay = exports.mockAIResponses = void 0;
const types_1 = require("../src/shared/types");
const USE_MOCK = process.env.USE_MOCK === 'true';
// [@SUBMODULE: MOCK_AI_RESPONSES]
exports.mockAIResponses = {
    // 中文关键词
    '开会': {
        intent: types_1.EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.95,
        data: {
            title: '和王总开会',
            content: '讨论 Q2 产品规划',
            datetime: '2026-03-28T15:00:00',
            priority: types_1.Priority.HIGH
        },
        need_confirmation: false,
        session_id: 'sess_001'
    },
    '吃饭': {
        intent: types_1.EntityType.EXPENSE,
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
        intent: types_1.EntityType.NOTE,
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
        intent: types_1.EntityType.TASK,
        action: 'CREATE',
        confidence_score: 0.95,
        data: {
            title: 'Team Meeting',
            content: 'Weekly sync',
            datetime: '2026-03-28T10:00:00',
            priority: types_1.Priority.HIGH
        },
        need_confirmation: false,
        session_id: 'sess_004'
    },
    'lunch': {
        intent: types_1.EntityType.EXPENSE,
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
        intent: types_1.EntityType.NOTE,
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
        intent: types_1.EntityType.UNKNOWN,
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
const mockDelay = (ms = 500) => {
    return new Promise(resolve => setTimeout(resolve, ms));
};
exports.mockDelay = mockDelay;
// [@SUBMODULE: GET_MOCK_AI_RESPONSE]
const getMockAIResponse = async (text) => {
    await (0, exports.mockDelay)(800);
    const lowerText = text.toLowerCase();
    for (const [key, response] of Object.entries(exports.mockAIResponses)) {
        if (lowerText.includes(key)) {
            console.log(`[MOCK] [HIT: ${key}]`);
            return response;
        }
    }
    return exports.mockAIResponses['default'];
};
exports.getMockAIResponse = getMockAIResponse;
// [@SUBMODULE: EXPORT_FLAG]
const isMockEnabled = () => USE_MOCK;
exports.isMockEnabled = isMockEnabled;
// [@MODULE: MOCK_DATA_END]
//# sourceMappingURL=mockData.js.map