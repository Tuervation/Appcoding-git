/**
 * [@MODULE: SEARCH_ROUTES_START]
 * 搜索 API - 支持跨类型搜索
 */

import { Router } from 'express';
import { prisma } from '../shared/storage';
import { verifyToken, AuthRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { success } from '../utils/response';
import { SearchResult } from '../shared/types';
import { log } from '../utils/logger';

const router = Router();

router.use(verifyToken);

/**
 * @openapi
 * /api/search:
 *   get:
 *     tags:
 *       - Search
 *     summary: 搜索任务、费用、笔记
 *     description: 跨类型搜索，支持关键词、类型筛选、状态筛选等
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: keyword
 *         in: query
 *         schema:
 *           type: string
 *         description: 搜索关键词
 *         example: 开会
 *       - name: type
 *         in: query
 *         schema:
 *           type: string
 *           enum: [task, expense, note, all]
 *           default: all
 *         description: 搜索类型
 *       - name: status
 *         in: query
 *         schema:
 *           type: string
 *           enum: [todo, in_progress, done, archived]
 *         description: 任务状态筛选
 *       - name: priority
 *         in: query
 *         schema:
 *           type: integer
 *           enum: [1, 2, 3]
 *         description: 优先级筛选
 *       - name: category
 *         in: query
 *         schema:
 *           type: string
 *         description: 费用分类筛选
 *         example: 餐饮
 *       - name: tags
 *         in: query
 *         schema:
 *           type: string
 *         description: 标签筛选
 *         example: 工作
 *       - name: startDate
 *         in: query
 *         schema:
 *           type: string
 *           format: date
 *         description: 开始日期
 *         example: "2024-01-01"
 *       - name: endDate
 *         in: query
 *         schema:
 *           type: string
 *           format: date
 *         description: 结束日期
 *         example: "2024-01-31"
 *       - name: pageSize
 *         in: query
 *         schema:
 *           type: integer
 *           default: 20
 *         description: 每页数量
 *     responses:
 *       200:
 *         description: 搜索成功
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
 *                     tasks:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Task'
 *                     expenses:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Expense'
 *                     notes:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Note'
 *                     total:
 *                       type: integer
 *                 message:
 *                   type: string
 *                   example: 找到 10 条结果
 *       401:
 *         description: 未授权
 */
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const {
    keyword,
    type,
    status,
    priority,
    category,
    tags,
    startDate,
    endDate,
    pageSize = 20,
  } = req.query;

  log.info('SEARCH', 'SEARCH', 'Processing search request', {
    requestId: req.requestId,
    userId: req.userId,
    keyword,
    type,
  });

  const results: SearchResult = {
    tasks: [],
    expenses: [],
    notes: [],
    total: 0,
  };

  const pageSizeNum = parseInt(pageSize as string, 10) || 20;

  // 搜索任务
  if (!type || type === 'task' || type === 'all') {
    const tasks = await prisma.task.findMany({
      where: {
        user_id: req.userId!,
        ...(keyword && {
          OR: [
            { title: { contains: keyword as string, mode: 'insensitive' } },
            { description: { contains: keyword as string, mode: 'insensitive' } },
          ],
        }),
        ...(status && { status: status as string }),
        ...(priority && { priority: parseInt(priority as string, 10) }),
        ...(startDate && { due_date: { gte: new Date(startDate as string) } }),
        ...(endDate && { due_date: { lte: new Date(endDate as string) } }),
        parent_id: null,
      },
      include: {
        subtasks: true,
      },
      take: pageSizeNum,
      orderBy: { created_at: 'desc' },
    });
    results.tasks = tasks;
    results.total += tasks.length;
  }

  // 搜索费用
  if (!type || type === 'expense' || type === 'all') {
    const expenses = await prisma.expense.findMany({
      where: {
        user_id: req.userId!,
        ...(keyword && {
          OR: [
            { remark: { contains: keyword as string, mode: 'insensitive' } },
            { category: { contains: keyword as string, mode: 'insensitive' } },
          ],
        }),
        ...(category && { category: category as string }),
        ...(startDate && { spent_at: { gte: new Date(startDate as string) } }),
        ...(endDate && { spent_at: { lte: new Date(endDate as string) } }),
      },
      take: pageSizeNum,
      orderBy: { spent_at: 'desc' },
    });
    results.expenses = expenses;
    results.total += expenses.length;
  }

  // 搜索笔记
  if (!type || type === 'note' || type === 'all') {
    const notes = await prisma.note.findMany({
      where: {
        user_id: req.userId!,
        ...(keyword && {
          OR: [
            { title: { contains: keyword as string, mode: 'insensitive' } },
            { content: { contains: keyword as string, mode: 'insensitive' } },
            { tags: { has: keyword as string } },
          ],
        }),
        ...(tags && { tags: { has: tags as string } }),
        ...(startDate && { created_at: { gte: new Date(startDate as string) } }),
        ...(endDate && { created_at: { lte: new Date(endDate as string) } }),
      },
      take: pageSizeNum,
      orderBy: { created_at: 'desc' },
    });
    results.notes = notes;
    results.total += notes.length;
  }

  log.info('SEARCH', 'SEARCH_COMPLETE', 'Search completed', {
    requestId: req.requestId,
    userId: req.userId,
    total: results.total,
    duration: Date.now() - startTime,
  });

  res.json(success(results, `找到 ${results.total} 条结果`));
}));

export default router;

// [@MODULE: SEARCH_ROUTES_END]
