/**
 * [@MODULE: LLM_SERVICE_START]
 * LLM 解析服务 - AI 语义理解
 */

import OpenAI from 'openai';
import { v4 as uuidv4 } from 'uuid';
import Tesseract from 'tesseract.js';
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

  // [@SUBMODULE: EXTRACT_LINK_SUMMARY]
  /**
   * 提取链接的核心内容（用于知识管理）
   */
  async extractLinkSummary(content: string): Promise<{ summary: string; tags: string[] }> {
    const startTime = Date.now();

    log.debug('LLM', 'EXTRACT_LINK', 'Extracting link summary', {
      contentLength: content.length,
    });

    if (this.useMock || !this.client) {
      log.debug('LLM', 'EXTRACT_LINK', 'Using mock response');
      return {
        summary: content.substring(0, 100) + (content.length > 100 ? '...' : ''),
        tags: ['链接收藏'],
      };
    }

    const prompt = `请从以下网页内容中提取核心信息，用中文总结，不超过100字。
要求：
1. 抓住文章的核心观点或关键信息
2. 语言简洁精炼
3. 不使用"本文"、"文章"等元描述
4. 同时给出3-5个相关标签

网页内容：
${content.substring(0, 3000)}

请以JSON格式返回：
{
  "summary": "核心内容摘要（不超过100字）",
  "tags": ["标签1", "标签2", "标签3"]
}`;

    try {
      const response = await this.client.chat.completions.create({
        model: config.openai.model,
        messages: [
          { role: 'system', content: '你是一个信息提取专家，擅长从网页内容中提取关键信息。' },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.3,
      });

      const responseContent = response.choices[0]?.message?.content;
      if (!responseContent) {
        throw new Error('No response from LLM');
      }

      const result = JSON.parse(responseContent);

      log.info('LLM', 'EXTRACT_LINK_COMPLETE', 'Link summary extracted', {
        summaryLength: result.summary?.length || 0,
        tagsCount: result.tags?.length || 0,
        duration: Date.now() - startTime,
      });

      return {
        summary: result.summary || content.substring(0, 100),
        tags: result.tags || ['链接收藏'],
      };
    } catch (error: any) {
      log.error('LLM', 'EXTRACT_LINK_FAILED', 'Link extraction failed', error, {
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  // [@SUBMODULE: EXTRACT_SCREENSHOT_SUMMARY]
  /**
   * OCR 识别截图文字并提取核心内容（用于知识管理）
   */
  async extractScreenshotSummary(imagePath: string): Promise<{ ocrText: string; summary: string; tags: string[] }> {
    const startTime = Date.now();

    log.debug('LLM', 'EXTRACT_SCREENSHOT', 'Starting OCR and analysis', {
      imagePath,
    });

    // Step 1: OCR 识别
    let ocrText = '';
    try {
      log.debug('LLM', 'EXTRACT_SCREENSHOT', 'Running OCR');

      const result = await Tesseract.recognize(imagePath, 'eng+chi_sim', {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            log.debug('LLM', 'EXTRACT_SCREENSHOT', `OCR progress: ${Math.round((m.progress || 0) * 100)}%`);
          }
        },
      });

      ocrText = result.data.text.trim();
      log.info('LLM', 'EXTRACT_SCREENSHOT', 'OCR completed', {
        textLength: ocrText.length,
        confidence: result.data.confidence,
      });
    } catch (ocrError: any) {
      log.warn('LLM', 'EXTRACT_SCREENSHOT', 'OCR failed', {
        error: ocrError?.message,
      });
      ocrText = '';
    }

    // 如果没有识别出文字
    if (!ocrText) {
      return {
        ocrText: '',
        summary: '无法从截图中识别出文字',
        tags: ['截图'],
      };
    }

    // Step 2: AI 提取核心内容（50字以内）
    let summary = '';
    let tags: string[] = [];

    if (this.useMock || !this.client) {
      log.debug('LLM', 'EXTRACT_SCREENSHOT', 'Using mock response');
      summary = ocrText.substring(0, 50) + (ocrText.length > 50 ? '...' : '');
      tags = ['截图'];
    } else {
      try {
        const prompt = `请从以下截图OCR识别文字中提取核心信息，用中文总结，不超过50字。
要求：
1. 抓住最关键的信息
2. 语言极度精炼
3. 如果是数据，保留关键数字
4. 同时给出2-3个相关标签

截图OCR文字：
${ocrText.substring(0, 2000)}

请以JSON格式返回：
{
  "summary": "核心内容摘要（不超过50字）",
  "tags": ["标签1", "标签2"]
}`;

        const response = await this.client.chat.completions.create({
          model: config.openai.model,
          messages: [
            { role: 'system', content: '你是一个信息提取专家，擅长从截图像文字中提取关键信息。' },
            { role: 'user', content: prompt },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.3,
        });

        const responseContent = response.choices[0]?.message?.content;
        if (responseContent) {
          const result = JSON.parse(responseContent);
          summary = result.summary || ocrText.substring(0, 50);
          tags = result.tags || ['截图'];
        } else {
          summary = ocrText.substring(0, 50);
          tags = ['截图'];
        }
      } catch (aiError: any) {
        log.warn('LLM', 'EXTRACT_SCREENSHOT', 'AI analysis failed', {
          error: aiError?.message,
        });
        summary = ocrText.substring(0, 50) + (ocrText.length > 50 ? '...' : '');
        tags = ['截图'];
      }
    }

    log.info('LLM', 'EXTRACT_SCREENSHOT', 'Screenshot analysis completed', {
      ocrTextLength: ocrText.length,
      summaryLength: summary.length,
      tagsCount: tags.length,
      duration: Date.now() - startTime,
    });

    return {
      ocrText,
      summary,
      tags,
    };
  }
}

export { LlmService };

// [@MODULE: LLM_SERVICE_END]
