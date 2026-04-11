/**
 * [@MODULE: INGEST_ROUTES_START]
 * 智能录入接口 - 接收用户输入，调用 AI 解析并分发
 */

import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { verifyToken, AuthRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { LlmService } from '../services/LlmService';
import { SttService } from '../services/SttService';
import { DispatcherService } from '../services/DispatcherService';
import { ValidationError, ServiceUnavailableError } from '../errors/AppError';
import { success } from '../utils/response';
import { AIParseResult } from '../shared/types';
import { log } from '../utils/logger';
import { storage } from '../shared/storage';

const router = Router();
const llmService = new LlmService();
const sttService = new SttService();
const dispatcherService = new DispatcherService();

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const multerStorage = multer.diskStorage({
  destination: uploadDir,
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'audio-' + uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage: multerStorage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['.mp3', '.mp4', '.mpeg', '.mpga', '.m4a', '.wav', '.webm'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的音频格式'));
    }
  },
});

router.use(verifyToken);

/**
 * @openapi
 * /api/ingest:
 *   post:
 *     tags:
 *       - Ingest
 *     summary: 文本智能录入
 *     description: 接收文本输入，使用 AI 解析意图并创建对应数据
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - text
 *             properties:
 *               text:
 *                 type: string
 *                 maxLength: 10000
 *                 description: 用户输入的文本
 *                 example: 明天下午3点开会讨论项目
 *               session_id:
 *                 type: string
 *                 description: 会话ID（多轮对话时使用）
 *     responses:
 *       200:
 *         description: 解析成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     intent:
 *                       type: string
 *                       enum: [TASK, EXPENSE, NOTE, SEARCH, UNKNOWN]
 *                     data:
 *                       type: object
 *                     confidence:
 *                       type: number
 *       400:
 *         description: 参数验证失败
 */
router.post('/', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { text, session_id } = req.body;

  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    throw new ValidationError('请输入有效文本');
  }

  log.info('INGEST', 'TEXT_INPUT', 'Received text input', {
    requestId: req.requestId,
    userId: req.userId,
    textLength: text.length,
    hasSessionId: !!session_id,
  });

  const parseResult = await llmService.parseText(text.trim(), session_id);

  log.info('INGEST', 'PARSE_COMPLETE', 'Text parsed successfully', {
    requestId: req.requestId,
    userId: req.userId,
    intent: parseResult.intent,
    confidence: parseResult.confidence_score,
    needConfirmation: parseResult.need_confirmation,
    duration: Date.now() - startTime,
  });

  if (parseResult.need_confirmation) {
    // 保存会话数据以便后续继续
    await storage.createSession(req.userId!, {
      intent: parseResult.intent,
      data: parseResult.data,
      follow_up_question: parseResult.follow_up_question,
    }, parseResult.session_id);

    return res.json(success({
      need_confirmation: true,
      question: parseResult.follow_up_question,
      session_id: parseResult.session_id,
      intent: parseResult.intent,
      parsed_data: parseResult.data,
    }, '需要确认'));
  }

  const result = await dispatcherService.dispatch(parseResult, req.userId!);

  log.info('INGEST', 'DISPATCH_COMPLETE', 'Entity dispatched successfully', {
    requestId: req.requestId,
    userId: req.userId,
    intent: parseResult.intent,
    duration: Date.now() - startTime,
  });

  res.json(success({
    intent: parseResult.intent,
    data: result,
    confidence: parseResult.confidence_score,
  }, '处理成功'));
}));

/**
 * @openapi
 * /api/ingest/audio:
 *   post:
 *     tags:
 *       - Ingest
 *     summary: 语音智能录入
 *     description: 接收音频文件，使用 Whisper 转文字后解析意图
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - audio
 *             properties:
 *               audio:
 *                 type: string
 *                 format: binary
 *                 description: 音频文件（支持 mp3, wav, m4a, webm 等，最大 25MB）
 *     responses:
 *       200:
 *         description: 解析成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     transcript:
 *                       type: string
 *                       description: 语音转文字结果
 *                     intent:
 *                       type: string
 *                     data:
 *                       type: object
 *       400:
 *         description: 未上传音频文件
 *       503:
 *         description: 语音识别服务不可用
 */
router.post('/audio', upload.single('audio'), asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();

  if (!req.file) {
    throw new ValidationError('请上传音频文件');
  }

  log.info('INGEST', 'AUDIO_INPUT', 'Received audio input', {
    requestId: req.requestId,
    userId: req.userId,
    filename: req.file.filename,
    fileSize: req.file.size,
  });

  let transcript: string;

  try {
    transcript = await sttService.transcribe(req.file.path);
    log.info('INGEST', 'STT_COMPLETE', 'Speech to text completed', {
      requestId: req.requestId,
      transcriptLength: transcript.length,
      duration: Date.now() - startTime,
    });
  } catch (error: any) {
    log.error('INGEST', 'STT_FAILED', 'Speech to text failed', error, {
      requestId: req.requestId,
      error: error.message,
    });
    throw new ServiceUnavailableError('语音识别');
  } finally {
    fs.unlink(req.file.path, (err) => {
      if (err) {
        log.warn('INGEST', 'FILE_CLEANUP', 'Failed to cleanup audio file', {
          requestId: req.requestId,
          error: err.message,
        });
      }
    });
  }

  if (!transcript || transcript.trim().length === 0) {
    log.warn('INGEST', 'STT_EMPTY', 'Transcription is empty', { requestId: req.requestId });
    throw new ValidationError('无法识别语音内容');
  }

  const parseResult = await llmService.parseText(transcript.trim());

  log.info('INGEST', 'PARSE_COMPLETE', 'Audio parsed successfully', {
    requestId: req.requestId,
    intent: parseResult.intent,
    confidence: parseResult.confidence_score,
    duration: Date.now() - startTime,
  });

  if (parseResult.need_confirmation) {
    return res.json(success({
      transcript,
      need_confirmation: true,
      question: parseResult.follow_up_question,
      session_id: parseResult.session_id,
      intent: parseResult.intent,
      parsed_data: parseResult.data,
    }, '需要确认'));
  }

  const result = await dispatcherService.dispatch(parseResult, req.userId!);

  log.info('INGEST', 'DISPATCH_COMPLETE', 'Entity dispatched successfully', {
    requestId: req.requestId,
    intent: parseResult.intent,
    duration: Date.now() - startTime,
  });

  res.json(success({
    transcript,
    intent: parseResult.intent,
    data: result,
    confidence: parseResult.confidence_score,
  }, '处理成功'));
}));

/**
 * @openapi
 * /api/ingest/confirm:
 *   post:
 *     tags:
 *       - Ingest
 *     summary: 确认 AI 解析结果
 *     description: 用户确认或修改 AI 解析结果后提交
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - session_id
 *               - confirmed
 *             properties:
 *               session_id:
 *                 type: string
 *                 description: 会话ID
 *               confirmed:
 *                 type: boolean
 *                 description: 是否确认
 *               modified_data:
 *                 type: object
 *                 description: 修改后的数据
 *     responses:
 *       200:
 *         description: 处理成功
 */
router.post('/confirm', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { session_id, confirmed, modified_data } = req.body;

  if (!session_id) {
    throw new ValidationError('缺少会话ID');
  }

  log.info('INGEST', 'CONFIRM', 'Received confirmation', {
    requestId: req.requestId,
    userId: req.userId,
    sessionId: session_id,
    confirmed,
  });

  if (!confirmed) {
    log.info('INGEST', 'CONFIRM_CANCELLED', 'User cancelled', {
      requestId: req.requestId,
      sessionId: session_id,
    });
    return res.json(success({ cancelled: true }, '已取消'));
  }

  const parseResult: AIParseResult = {
    intent: modified_data?.intent,
    action: 'CREATE',
    confidence_score: 1.0,
    data: modified_data?.data || modified_data,
    need_confirmation: false,
    session_id,
  };

  const result = await dispatcherService.dispatch(parseResult, req.userId!);

  log.info('INGEST', 'CONFIRM_COMPLETE', 'Confirmation processed', {
    requestId: req.requestId,
    intent: parseResult.intent,
    duration: Date.now() - startTime,
  });

  res.json(success({
    intent: parseResult.intent,
    data: result,
  }, '处理成功'));
}));

export default router;

// [@MODULE: INGEST_ROUTES_END]
