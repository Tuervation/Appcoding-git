/**
 * [@MODULE: MOCK_DATA_START]
 * 影子环境调试数据
 */
import { AIParseResult } from '../src/shared/types';
export declare const mockAIResponses: Record<string, AIParseResult>;
export declare const mockDelay: (ms?: number) => Promise<void>;
export declare const getMockAIResponse: (text: string) => Promise<AIParseResult>;
export declare const isMockEnabled: () => boolean;
//# sourceMappingURL=mockData.d.ts.map