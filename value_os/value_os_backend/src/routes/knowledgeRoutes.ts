/**
 * [@MODULE: KNOWLEDGE_ROUTES_START]
 * 知识管理 CRUD 接口
 */

import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { storage, prisma, KnowledgeItemInput } from '../shared/storage';
import { verifyToken, AuthRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { NotFoundError, ForbiddenError } from '../errors/AppError';
import { success, successPaginated } from '../utils/response';
import { log } from '../utils/logger';
import { LlmService } from '../services/LlmService';
import { config } from '../config';

const llmService = new LlmService();

const router = Router();

// 文件上传配置
const uploadDir = path.join(__dirname, '../../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const imageStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'screenshot-' + uniqueSuffix + path.extname(file.originalname));
  },
});

const uploadImage = multer({
  storage: imageStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['.png', '.jpg', '.jpeg', '.gif', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的图片格式'));
    }
  },
});

router.use(verifyToken);

/**
 * @openapi
 * /api/knowledge:
 *   get:
 *     tags:
 *       - Knowledge
 *     summary: 获取知识条目列表
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: item_type
 *         in: query
 *         schema:
 *           type: string
 *           enum: [note, link, screenshot, highlight, summary]
 *       - name: cursor
 *         in: query
 *         schema:
 *           type: string
 *       - name: take
 *         in: query
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: 成功获取知识条目列表
 */
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();

  log.debug('KNOWLEDGE', 'GET_ALL', 'Fetching knowledge items', {
    requestId: req.requestId,
    userId: req.userId,
  });

  const { skip, take, cursor, item_type } = req.query;
  const result = await storage.getKnowledgeItems(req.userId!, {
    skip: skip ? parseInt(skip as string, 10) : undefined,
    take: take ? parseInt(take as string, 10) : undefined,
    cursor: cursor as string | undefined,
    item_type: item_type as string | undefined,
  });

  log.info('KNOWLEDGE', 'GET_ALL', `Knowledge items fetched successfully`, {
    requestId: req.requestId,
    userId: req.userId,
    total: result.total,
    count: result.data.length,
    duration: Date.now() - startTime,
  });

  res.json(successPaginated(result));
}));

/**
 * @openapi
 * /api/knowledge/{id}:
 *   get:
 *     tags:
 *       - Knowledge
 *     summary: 获取单个知识条目详情
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 成功获取知识条目详情
 *       404:
 *         description: 知识条目不存在
 */
router.get('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  log.debug('KNOWLEDGE', 'GET_ONE', 'Fetching knowledge item by ID', {
    requestId: req.requestId,
    itemId: id,
  });

  const item = await storage.getKnowledgeItemById(id);

  if (!item) {
    log.warn('KNOWLEDGE', 'GET_ONE', 'Knowledge item not found', { requestId: req.requestId, itemId: id });
    throw new NotFoundError('知识条目');
  }

  if (item.user_id !== req.userId) {
    log.warn('KNOWLEDGE', 'GET_ONE', 'Unauthorized access attempt', {
      requestId: req.requestId,
      itemId: id,
    });
    throw new ForbiddenError('无权访问此知识条目');
  }

  log.info('KNOWLEDGE', 'GET_ONE', 'Knowledge item fetched successfully', {
    requestId: req.requestId,
    itemId: id,
    duration: Date.now() - startTime,
  });

  res.json(success(item));
}));

/**
 * @openapi
 * /api/knowledge:
 *   post:
 *     tags:
 *       - Knowledge
 *     summary: 创建知识条目
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - item_type
 *             properties:
 *               item_type:
 *                 type: string
 *                 enum: [note, link, screenshot, highlight, summary]
 *               title:
 *                 type: string
 *               content:
 *                 type: string
 *               summary:
 *                 type: string
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *               notes:
 *                 type: string
 *               is_starred:
 *                 type: boolean
 *               url:
 *                 type: string
 *               site_name:
 *                 type: string
 *               cover_url:
 *                 type: string
 *               image_url:
 *                 type: string
 *               thumbnail_url:
 *                 type: string
 *               ocr_text:
 *                 type: string
 *               source_title:
 *                 type: string
 *               source_url:
 *                 type: string
 *               source_author:
 *                 type: string
 *               summary_month:
 *                 type: string
 *     responses:
 *       201:
 *         description: 知识条目创建成功
 */
router.post('/', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const itemData: KnowledgeItemInput = { ...req.body, user_id: req.userId };

  log.debug('KNOWLEDGE', 'CREATE', 'Creating knowledge item', {
    requestId: req.requestId,
    userId: req.userId,
    itemType: itemData.item_type,
  });

  const item = await storage.addKnowledgeItem(itemData);

  log.info('KNOWLEDGE', 'CREATE', 'Knowledge item created successfully', {
    requestId: req.requestId,
    userId: req.userId,
    itemId: item.item_id,
    itemType: item.item_type,
    duration: Date.now() - startTime,
  });

  res.status(201).json(success(item, '知识条目创建成功'));
}));

/**
 * @openapi
 * /api/knowledge/{id}:
 *   patch:
 *     tags:
 *       - Knowledge
 *     summary: 更新知识条目
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.patch('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  const existing = await storage.getKnowledgeItemById(id);

  if (!existing) {
    log.warn('KNOWLEDGE', 'UPDATE', 'Knowledge item not found', { requestId: req.requestId, itemId: id });
    throw new NotFoundError('知识条目');
  }

  if (existing.user_id !== req.userId) {
    log.warn('KNOWLEDGE', 'UPDATE', 'Unauthorized update attempt', {
      requestId: req.requestId,
      itemId: id,
    });
    throw new ForbiddenError('无权修改此知识条目');
  }

  const item = await storage.updateKnowledgeItem(id, req.body);

  log.info('KNOWLEDGE', 'UPDATE', 'Knowledge item updated successfully', {
    requestId: req.requestId,
    itemId: id,
    duration: Date.now() - startTime,
  });

  res.json(success(item, '知识条目更新成功'));
}));

/**
 * @openapi
 * /api/knowledge/{id}:
 *   delete:
 *     tags:
 *       - Knowledge
 *     summary: 删除知识条目
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: 删除成功
 */
router.delete('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  const existing = await storage.getKnowledgeItemById(id);

  if (!existing) {
    log.warn('KNOWLEDGE', 'DELETE', 'Knowledge item not found', { requestId: req.requestId, itemId: id });
    throw new NotFoundError('知识条目');
  }

  if (existing.user_id !== req.userId) {
    log.warn('KNOWLEDGE', 'DELETE', 'Unauthorized delete attempt', {
      requestId: req.requestId,
      itemId: id,
    });
    throw new ForbiddenError('无权删除此知识条目');
  }

  await storage.deleteKnowledgeItem(id);

  log.info('KNOWLEDGE', 'DELETE', 'Knowledge item deleted successfully', {
    requestId: req.requestId,
    itemId: id,
    duration: Date.now() - startTime,
  });

  res.status(204).send();
}));

/**
 * @openapi
 * /api/knowledge/summary/{month}:
 *   get:
 *     tags:
 *       - Knowledge
 *     summary: 获取月度总结
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: month
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           example: "2026-04"
 *     responses:
 *       200:
 *         description: 成功获取月度总结
 */
router.get('/summary/:month', asyncHandler(async (req: AuthRequest, res) => {
  const { month } = req.params;

  const summary = await storage.getKnowledgeSummaryByMonth(req.userId!, month);

  if (!summary) {
    res.json(success(null, '未找到该月总结'));
    return;
  }

  res.json(success(summary));
}));

/**
 * @openapi
 * /api/knowledge/summary/generate:
 *   post:
 *     tags:
 *       - Knowledge
 *     summary: AI 辅助生成月度总结
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - summary_month
 *             properties:
 *               summary_month:
 *                 type: string
 *                 example: "2026-04"
 *     responses:
 *       200:
 *         description: 生成成功
 */
router.post('/summary/generate', asyncHandler(async (req: AuthRequest, res) => {
  const { summary_month } = req.body;

  if (!summary_month) {
    res.status(400).json({ error: { message: '缺少 summary_month 参数' } });
    return;
  }

  // 获取当月的任务、费用、笔记数据用于生成总结
  const [tasks, expenses, notes] = await Promise.all([
    storage.getTasks(req.userId!, { take: 100 }),
    storage.getExpenses(req.userId!, { take: 100 }),
    storage.getNotes(req.userId!, { take: 100 }),
  ]);

  // 简单的总结生成逻辑（实际项目中应该调用 LLM）
  const taskSummary = tasks.data
    .filter(t => t.status === 'done')
    .slice(0, 5)
    .map((t, i) => `${i + 1}. 完成: ${t.title}`)
    .join('\n');

  const expenseSummary = expenses.data
    .slice(0, 3)
    .map((e, i) => `${i + 1}. ${e.category}: ¥${e.amount}`)
    .join('\n');

  const content = `本月完成事项:\n${taskSummary || '暂无'}\n\n主要支出:\n${expenseSummary || '暂无'}`;

  log.info('KNOWLEDGE', 'GENERATE_SUMMARY', 'Summary generated', {
    requestId: req.requestId,
    userId: req.userId,
    month: summary_month,
  });

  res.json(success({ content }, '总结已生成'));
}));

/**
 * @openapi
 * /api/knowledge/link:
 *   post:
 *     tags:
 *       - Knowledge
 *     summary: 收藏链接（AI 提取元数据）
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - url
 *             properties:
 *               url:
 *                 type: string
 *                 example: "https://example.com/article"
 *     responses:
 *       200:
 *         description: 链接处理成功
 */
router.post('/link', asyncHandler(async (req: AuthRequest, res) => {
  const { url } = req.body;

  if (!url) {
    res.status(400).json({ error: { message: '缺少 url 参数' } });
    return;
  }

  try {
    const urlObj = new URL(url);
    const siteName = urlObj.hostname.replace('www.', '');

    log.info('KNOWLEDGE', 'PROCESS_LINK', 'Fetching URL content', {
      requestId: req.requestId,
      userId: req.userId,
      url,
    });

    // 抓取网页内容
    let pageContent = '';
    let pageTitle = '';

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; ValueOS/1.0; +https://valueos.app)',
          'Accept': 'text/html,application/xhtml+xml',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const html = await response.text();

        // 提取标题
        const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
        pageTitle = titleMatch ? titleMatch[1].trim() : siteName;

        // 提取 meta 描述
        const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
        const metaDesc = descMatch ? descMatch[1].trim() : '';

        // 提取 OG 内容
        const ogTitleMatch = html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
        const ogDescMatch = html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i);

        pageContent = ogDescMatch ? ogDescMatch[1] : (ogTitleMatch ? ogTitleMatch[1] : metaDesc);

        // 如果都没有，尝试提取 body 文本
        if (!pageContent) {
          const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
          if (bodyMatch) {
            pageContent = bodyMatch[1]
              .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
              .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .trim()
              .substring(0, 5000); // 限制内容长度
          }
        }
      }
    } catch (fetchError: any) {
      log.warn('KNOWLEDGE', 'PROCESS_LINK', 'Failed to fetch URL content', {
        requestId: req.requestId,
        error: fetchError?.message,
      });
    }

    // 使用 AI 提取核心内容（100字以内）
    let summary = '';
    let tags: string[] = [];

    if (pageContent && config.mode.mock === false) {
      try {
        const aiResult = await llmService.extractLinkSummary(pageContent);
        summary = aiResult.summary;
        tags = aiResult.tags;
      } catch (aiError: any) {
        log.warn('KNOWLEDGE', 'PROCESS_LINK', 'AI extraction failed', {
          requestId: req.requestId,
          error: aiError?.message,
        });
      }
    }

    // 如果 AI 提取失败，使用降级方案
    if (!summary) {
      if (pageContent) {
        summary = pageContent.substring(0, 100) + (pageContent.length > 100 ? '...' : '');
      } else {
        summary = `来自 ${siteName} 的链接收藏`;
      }
    }

    const resultData = {
      title: pageTitle || url,
      summary: summary,
      site_name: siteName,
      cover_url: null,
      tags: tags.length > 0 ? tags : ['链接收藏'],
    };

    log.info('KNOWLEDGE', 'PROCESS_LINK', 'Link processed successfully', {
      requestId: req.requestId,
      userId: req.userId,
      url,
      titleLength: resultData.title.length,
      summaryLength: resultData.summary.length,
    });

    res.json(success(resultData, '链接处理成功'));
  } catch (error: any) {
    log.error('KNOWLEDGE', 'PROCESS_LINK', 'Link processing failed', error, {
      requestId: req.requestId,
    });
    res.status(400).json({ error: { message: '无效的 URL' } });
  }
}));

/**
 * @openapi
 * /api/knowledge/screenshot:
 *   post:
 *     tags:
 *       - Knowledge
 *     summary: 上传截图（OCR + AI 摘要）
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: 截图处理成功
 */
router.post('/screenshot', verifyToken, uploadImage.single('image'), asyncHandler(async (req: AuthRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: { message: '请上传图片' } });
    return;
  }

  const file = req.file;
  const imageUrl = `/uploads/${file.filename}`;
  const thumbnailUrl = imageUrl;
  const filePath = file.path;

  log.info('KNOWLEDGE', 'UPLOAD_SCREENSHOT', 'Processing screenshot', {
    requestId: req.requestId,
    userId: req.userId,
    filename: file.filename,
  });

  // OCR + AI 提取
  const analysisResult = await llmService.extractScreenshotSummary(filePath);

  const resultData = {
    image_url: imageUrl,
    thumbnail_url: thumbnailUrl,
    ocr_text: analysisResult.ocrText,
    summary: analysisResult.summary,
    tags: analysisResult.tags,
  };

  log.info('KNOWLEDGE', 'UPLOAD_SCREENSHOT', 'Screenshot processed successfully', {
    requestId: req.requestId,
    userId: req.userId,
    filename: file.filename,
    ocrTextLength: analysisResult.ocrText.length,
    summaryLength: analysisResult.summary.length,
  });

  res.json(success(resultData, '截图处理成功'));
}));

export default router;

// [@MODULE: KNOWLEDGE_ROUTES_END]
