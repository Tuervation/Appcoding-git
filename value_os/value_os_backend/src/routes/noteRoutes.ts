/**
 * [@MODULE: NOTE_ROUTES_START]
 * 笔记 CRUD 接口
 */

import { Router } from 'express';
import { storage, prisma } from '../shared/storage';
import { verifyToken, AuthRequest } from '../middleware/auth';
import { validateNoteInput } from '../middleware/validation';
import { asyncHandler } from '../middleware/errorHandler';
import { NotFoundError, ForbiddenError } from '../errors/AppError';
import { success, successPaginated } from '../utils/response';
import { log } from '../utils/logger';

const router = Router();

router.use(verifyToken);

/**
 * @openapi
 * /api/notes:
 *   get:
 *     tags:
 *       - Notes
 *     summary: 获取笔记列表
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: skip
 *         in: query
 *         schema:
 *           type: integer
 *       - name: take
 *         in: query
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: 成功获取笔记列表
 */
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();

  log.debug('NOTE', 'GET_ALL', 'Fetching notes', {
    requestId: req.requestId,
    userId: req.userId,
  });

  const { skip, take, cursor } = req.query;
  const result = await storage.getNotes(req.userId!, {
    skip: skip ? parseInt(skip as string, 10) : undefined,
    take: take ? parseInt(take as string, 10) : undefined,
    cursor: cursor as string | undefined,
  });

  log.info('NOTE', 'GET_ALL', `Notes fetched successfully`, {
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
 * /api/notes:
 *   post:
 *     tags:
 *       - Notes
 *     summary: 创建笔记
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - content
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 200
 *                 example: 会议纪要
 *               content:
 *                 type: string
 *                 example: 讨论了项目进度...
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["工作", "会议"]
 *     responses:
 *       201:
 *         description: 笔记创建成功
 */
router.post('/', validateNoteInput, asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const noteData = { ...req.body, user_id: req.userId };
  const note = await storage.addNote(noteData);

  log.info('NOTE', 'CREATE', 'Note created successfully', {
    requestId: req.requestId,
    userId: req.userId,
    noteId: note.note_id,
    title: note.title,
    duration: Date.now() - startTime,
  });

  res.status(201).json(success(note, '笔记创建成功'));
}));

/**
 * @openapi
 * /api/notes/{id}:
 *   get:
 *     tags:
 *       - Notes
 *     summary: 获取单个笔记详情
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
 *         description: 成功获取笔记详情
 *       404:
 *         description: 笔记不存在
 */
router.get('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  log.debug('NOTE', 'GET_ONE', 'Fetching note by ID', {
    requestId: req.requestId,
    noteId: id,
  });

  const note = await prisma.note.findUnique({
    where: { note_id: id },
  });

  if (!note) {
    log.warn('NOTE', 'GET_ONE', 'Note not found', { requestId: req.requestId, noteId: id });
    throw new NotFoundError('笔记');
  }

  if (note.user_id !== req.userId) {
    log.warn('NOTE', 'GET_ONE', 'Unauthorized access attempt', {
      requestId: req.requestId,
      noteId: id,
    });
    throw new ForbiddenError('无权访问此笔记');
  }

  log.info('NOTE', 'GET_ONE', 'Note fetched successfully', {
    requestId: req.requestId,
    noteId: id,
    duration: Date.now() - startTime,
  });

  res.json(success(note));
}));

/**
 * @openapi
 * /api/notes/{id}:
 *   patch:
 *     tags:
 *       - Notes
 *     summary: 更新笔记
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
 *             properties:
 *               title:
 *                 type: string
 *               content:
 *                 type: string
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.patch('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  const existing = await prisma.note.findUnique({
    where: { note_id: id },
  });

  if (!existing) {
    log.warn('NOTE', 'UPDATE', 'Note not found', { requestId: req.requestId, noteId: id });
    throw new NotFoundError('笔记');
  }

  if (existing.user_id !== req.userId) {
    log.warn('NOTE', 'UPDATE', 'Unauthorized update attempt', {
      requestId: req.requestId,
      noteId: id,
    });
    throw new ForbiddenError('无权修改此笔记');
  }

  const note = await prisma.note.update({
    where: { note_id: id },
    data: req.body,
  });

  log.info('NOTE', 'UPDATE', 'Note updated successfully', {
    requestId: req.requestId,
    noteId: id,
    duration: Date.now() - startTime,
  });

  res.json(success(note, '笔记更新成功'));
}));

/**
 * @openapi
 * /api/notes/{id}:
 *   delete:
 *     tags:
 *       - Notes
 *     summary: 删除笔记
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

  const existing = await prisma.note.findUnique({
    where: { note_id: id },
  });

  if (!existing) {
    log.warn('NOTE', 'DELETE', 'Note not found', { requestId: req.requestId, noteId: id });
    throw new NotFoundError('笔记');
  }

  if (existing.user_id !== req.userId) {
    log.warn('NOTE', 'DELETE', 'Unauthorized delete attempt', {
      requestId: req.requestId,
      noteId: id,
    });
    throw new ForbiddenError('无权删除此笔记');
  }

  await prisma.note.delete({
    where: { note_id: id },
  });

  log.info('NOTE', 'DELETE', 'Note deleted successfully', {
    requestId: req.requestId,
    noteId: id,
    duration: Date.now() - startTime,
  });

  res.status(204).send();
}));

export default router;

// [@MODULE: NOTE_ROUTES_END]
