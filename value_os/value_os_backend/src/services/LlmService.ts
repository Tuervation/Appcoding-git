/**
 * [@MODULE: LLM_SERVICE_START]
 * LLM 解析服务 - AI 语义理解
 */

import OpenAI from 'openai';
import { v4 as uuidv4 } from 'uuid';
import { AIParseResult, EntityType, Priority, TaskStatus } from '../shared/types';
import { storage } from '../shared/storage';
import { getMockAIResponse } from '../../mock/mockData';
import { log } from '../utils/logger';
import { config } from '../config';

// [@SUBMODULE: SYSTEM_PROMPT]
const SYSTEM_PROMPT = `你是一个智能任务解析助手。根据用户输入的文本，识别意图并提取结构化信息。

## 重要：时区说明
- 用户位于中国，使用北京时间（UTC+8）
- 所有时间词（明天、下周一、下午3点等）都是指北京时间
- 返回的 datetime 必须使用 ISO 8601 格式的 UTC 时间（即末尾带 Z），不是北京时间

## 支持的意图类型
- TASK: 任务/日程
- EXPENSE: 费用/支出
- NOTE: 笔记/灵感

## 输出格式（JSON）
{
  "intent": "TASK|EXPENSE|NOTE|UNKNOWN",
  "action": "CREATE|UPDATE|DELETE|QUERY",
  "confidence_score": 0.0-1.0,
  "data": {
    "title": "标题",
    "content": "详细描述",
    "datetime": "ISO 8601格式UTC日期时间（末尾带Z）",
    "priority": 1-3,
    "amount": 金额,
    "currency": "货币符号",
    "category": "分类",
    "tags": ["标签"]
  },
  "need_confirmation": true|false,
  "follow_up_question": "追问问题（如果需要确认）"
}

## 规则
1. priority: 1=高, 2=中, 3=低
2. 如果信息不完整，设置 need_confirmation: true 并给出追问问题
3. 时间词（明天、下周一）需要转换为具体的北京时间日期
4. 将北京时间转换为 UTC 时间后返回（北京时间 - 8小时 = UTC）
5. 只返回 JSON，不要其他内容

## 时间转换示例
- 北京时间 "明天15:00" → UTC: "2026-04-09T07:00:00.000Z"
- 北京时间 "今天 09:30" → UTC: "2026-04-08T01:30:00.000Z"
- 北京时间 "下周一10:00" → UTC: "2026-04-13T02:00:00.000Z"`;

// [@SUBMODULE: LLM_SERVICE_CLASS]
class LlmService {
  private client: OpenAI | null = null;
  private useMock: boolean;

  constructor() {
    this.useMock = config.mode.mock;

    if (!this.useMock && config.openai.apiKey) {
      this.client = new OpenAI({
        apiKey: config.openai.apiKey,
        baseURL: config.openai.baseURL,
      });
      log.info('LLM', 'INIT', 'AI client initialized', { model: config.openai.model, baseURL: config.openai.baseURL });
    } else {
      log.info('LLM', 'INIT', 'Using mock mode');
    }
  }

  // [@SUBMODULE: PARSE_TEXT]
  /**
   * 解析文本为结构化数据
   */
  async parseText(text: string, sessionId?: string): Promise<AIParseResult> {
    const startTime = Date.now();

    log.debug('LLM', 'PARSE_TEXT', 'Parsing text input', {
      textLength: text.length,
      textPreview: text.substring(0, 50),
      hasSessionId: !!sessionId,
    });

    if (this.useMock) {
      log.debug('LLM', 'PARSE_TEXT', 'Using mock response');
      return await this.parseWithMock(text);
    }

    // 如果有 sessionId，说明是继续对话，需要检索之前的上下文
    if (sessionId) {
      return await this.continueSession(sessionId, text);
    }

    // 注入当前时间上下文
    const now = new Date().toISOString();
    const userPrompt = `${text}\n\n当前时间: ${now}`;

    if (!this.client) {
      log.error('LLM', 'PARSE_TEXT', 'OpenAI client not initialized');
      throw new Error('OpenAI client not initialized');
    }

    try {
      const response = await this.client.chat.completions.create({
        model: config.openai.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from LLM');
      }

      const result = JSON.parse(content) as AIParseResult;
      result.session_id = sessionId || uuidv4();

      log.info('LLM', 'PARSE_COMPLETE', 'Text parsed successfully', {
        intent: result.intent,
        confidence: result.confidence_score,
        needConfirmation: result.need_confirmation,
        duration: Date.now() - startTime,
      });

      return result;
    } catch (error: any) {
      log.error('LLM', 'PARSE_FAILED', 'LLM parsing failed', error, {
        error: error.message,
        duration: Date.now() - startTime,
      });
      throw new Error(`LLM parsing failed: ${error.message}`);
    }
  }

  // [@SUBMODULE: PARSE_WITH_MOCK]
  /**
   * Mock 模式解析（影子环境）
   */
  async parseWithMock(text: string): Promise<AIParseResult> {
    const startTime = Date.now();

    log.debug('LLM', 'USE_MOCK', 'Using mock response', {
      textPreview: text.substring(0, 50),
    });

    const result = await getMockAIResponse(text);

    log.info('LLM', 'MOCK_COMPLETE', 'Mock response generated', {
      intent: result.intent,
      duration: Date.now() - startTime,
    });

    return result;
  }

  // [@SUBMODULE: CONTINUE_SESSION]
  /**
   * 继续会话（多轮对话）
   */
  async continueSession(sessionId: string, additionalInfo: string): Promise<AIParseResult> {
    log.info('LLM', 'CONTINUE_SESSION', 'Continuing session', {
      sessionId,
      infoLength: additionalInfo.length,
    });

    // 从数据库读取之前的 pending_data
    const session = await storage.getSession(sessionId);
    if (!session) {
      log.warn('LLM', 'CONTINUE_SESSION', 'Session not found', { sessionId });
      // session 过期或不存在，重新解析
      return await this.parseText(additionalInfo, sessionId);
    }

    const pendingData = session.pending_data as { intent?: string; data?: any; follow_up_question?: string };
    log.info('LLM', 'CONTINUE_SESSION', 'Retrieved pending data', {
      sessionId,
      pendingIntent: pendingData?.intent,
    });

    // 构建带有上下文的提示
    const contextPrompt = `上一个问题的上下文：
- 意图：${pendingData?.intent || '未知'}
- 已提取的数据：${JSON.stringify(pendingData?.data || {})}
- 追问问题：${pendingData?.follow_up_question || '无'}

用户新的补充信息：${additionalInfo}

请根据用户的补充信息，更新上面的数据。如果用户明确回答了追问问题，使用用户回答的值更新对应字段。`;

    // 直接调用 AI 解析，不传 sessionId 避免递归
    const result = await this.callAI(contextPrompt);

    // 更新 session 中的 pending_data
    if (result.need_confirmation) {
      await storage.createSession(session.user_id, {
        intent: result.intent,
        data: result.data,
        follow_up_question: result.follow_up_question,
      }, sessionId);
    }

    return result;
  }

  /**
   * 直接调用 AI 解析（不检查 session）
   */
  private async callAI(text: string): Promise<AIParseResult> {
    const now = new Date().toISOString();
    const userPrompt = `${text}\n\n当前时间: ${now}`;

    const response = await this.client!.chat.completions.create({
      model: config.openai.model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from LLM');
    }

    return JSON.parse(content) as AIParseResult;
  }
}

export { LlmService };

// [@MODULE: LLM_SERVICE_END]
