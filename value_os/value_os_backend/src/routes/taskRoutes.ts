/**
 * [@MODULE: TASK_ROUTES_START]
 * 任务 CRUD 接口
 */

import { Router } from 'express';
import { storage } from '../shared/storage';
import { verifyToken, AuthRequest } from '../middleware/auth';
import { validateTaskInput } from '../middleware/validation';
import { asyncHandler } from '../middleware/errorHandler';
import { NotFoundError, ForbiddenError } from '../errors/AppError';
import { success, successPaginated } from '../utils/response';
import { log } from '../utils/logger';

const router = Router();

router.use(verifyToken);

/**
 * @openapi
 * /api/tasks:
 *   get:
 *     tags:
 *       - Tasks
 *     summary: 获取任务列表
 *     description: 获取当前用户的所有任务，支持分页
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: skip
 *         in: query
 *         schema:
 *           type: integer
 *           default: 0
 *         description: 跳过的记录数
 *       - name: take
 *         in: query
 *         schema:
 *           type: integer
 *           default: 50
 *         description: 返回的记录数
 *       - name: cursor
 *         in: query
 *         schema:
 *           type: string
 *         description: 游标（用于游标分页）
 *     responses:
 *       200:
 *         description: 成功获取任务列表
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
 *                     data:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Task'
 *                     total:
 *                       type: integer
 *                     hasMore:
 *                       type: boolean
 *                     nextCursor:
 *                       type: string
 *       401:
 *         description: 未授权
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { skip, take, cursor } = req.query;

  log.debug('TASK', 'GET_ALL', 'Fetching tasks', {
    requestId: req.requestId,
    userId: req.userId,
    skip,
    take,
    cursor,
  });

  const result = await storage.getTasks(req.userId!, {
    skip: skip ? parseInt(skip as string, 10) : undefined,
    take: take ? parseInt(take as string, 10) : undefined,
    cursor: cursor as string | undefined,
  });

  log.info('TASK', 'GET_ALL', `Tasks fetched successfully`, {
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
 * /api/tasks/{id}:
 *   get:
 *     tags:
 *       - Tasks
 *     summary: 获取单个任务详情
 *     description: 根据 ID 获取任务详情，包含子任务
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: 任务 ID
 *     responses:
 *       200:
 *         description: 成功获取任务详情
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       403:
 *         description: 无权访问此任务
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: 任务不存在
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  log.debug('TASK', 'GET_ONE', 'Fetching task by ID', {
    requestId: req.requestId,
    userId: req.userId,
    taskId: id,
  });

  const task = await storage.getTaskWithSubtasks(id);

  if (!task) {
    log.warn('TASK', 'GET_ONE', 'Task not found', { requestId: req.requestId, taskId: id });
    throw new NotFoundError('任务');
  }

  if (task.user_id !== req.userId) {
    log.warn('TASK', 'GET_ONE', 'Unauthorized access attempt', {
      requestId: req.requestId,
      taskId: id,
      userId: req.userId,
      ownerId: task.user_id,
    });
    throw new ForbiddenError('无权访问此任务');
  }

  log.info('TASK', 'GET_ONE', 'Task fetched successfully', {
    requestId: req.requestId,
    taskId: id,
    duration: Date.now() - startTime,
  });

  res.json(success(task));
}));

/**
 * @openapi
 * /api/tasks:
 *   post:
 *     tags:
 *       - Tasks
 *     summary: 创建任务
 *     description: 创建新任务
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
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 500
 *                 description: 任务标题
 *                 example: 完成项目报告
 *               description:
 *                 type: string
 *                 description: 任务描述
 *                 example: 需要在周五前完成
 *               priority:
 *                 type: integer
 *                 enum: [1, 2, 3]
 *                 description: 优先级：1=高, 2=中, 3=低
 *                 example: 2
 *               status:
 *                 type: string
 *                 enum: [todo, in_progress, done, archived]
 *                 description: 任务状态
 *                 example: todo
 *               due_date:
 *                 type: string
 *                 format: date-time
 *                 description: 截止日期
 *                 example: "2024-01-20T15:00:00.000Z"
 *     responses:
 *       201:
 *         description: 任务创建成功
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: 参数验证失败
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: 未授权
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/', validateTaskInput, asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const taskData = { ...req.body, user_id: req.userId };
  const task = await storage.addTask(taskData);

  log.info('TASK', 'CREATE', 'Task created successfully', {
    requestId: req.requestId,
    userId: req.userId,
    taskId: task.task_id,
    title: task.title,
    duration: Date.now() - startTime,
  });

  res.status(201).json(success(task, '任务创建成功'));
}));

/**
 * @openapi
 * /api/tasks/{id}:
 *   patch:
 *     tags:
 *       - Tasks
 *     summary: 更新任务
 *     description: 更新任务信息
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: 任务 ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 500
 *                 description: 任务标题
 *               description:
 *                 type: string
 *                 description: 任务描述
 *               priority:
 *                 type: integer
 *                 enum: [1, 2, 3]
 *                 description: 优先级
 *               status:
 *                 type: string
 *                 enum: [todo, in_progress, done, archived]
 *                 description: 任务状态
 *               due_date:
 *                 type: string
 *                 format: date-time
 *                 description: 截止日期
 *     responses:
 *       200:
 *         description: 任务更新成功
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       403:
 *         description: 无权操作此任务
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: 任务不存在
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.patch('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  log.debug('TASK', 'UPDATE', 'Updating task', {
    requestId: req.requestId,
    taskId: id,
    updates: Object.keys(req.body),
  });

  const existing = await storage.getTaskById(id);

  if (!existing) {
    log.warn('TASK', 'UPDATE', 'Task not found', { requestId: req.requestId, taskId: id });
    throw new NotFoundError('任务');
  }

  if (existing.user_id !== req.userId) {
    log.warn('TASK', 'UPDATE', 'Unauthorized update attempt', {
      requestId: req.requestId,
      taskId: id,
      userId: req.userId,
    });
    throw new ForbiddenError('无权操作此任务');
  }

  const task = await storage.updateTask(id, req.body);

  log.info('TASK', 'UPDATE', 'Task updated successfully', {
    requestId: req.requestId,
    taskId: id,
    duration: Date.now() - startTime,
  });

  res.json(success(task, '任务更新成功'));
}));

/**
 * @openapi
 * /api/tasks/{id}:
 *   delete:
 *     tags:
 *       - Tasks
 *     summary: 删除任务
 *     description: 删除任务及其所有关联数据（子任务、费用、笔记），使用事务保证数据一致性
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: 任务 ID
 *     responses:
 *       204:
 *         description: 任务删除成功
 *       403:
 *         description: 无权删除此任务
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: 任务不存在
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  log.info('TASK', 'DELETE', 'Starting task deletion', {
    requestId: req.requestId,
    userId: req.userId,
    taskId: id,
  });

  await storage.deleteTaskWithRelations(id, req.userId!);

  log.info('TASK', 'DELETE', 'Task deleted successfully', {
    requestId: req.requestId,
    taskId: id,
    duration: Date.now() - startTime,
  });

  res.status(204).send();
}));

export default router;

// [@MODULE: TASK_ROUTES_END]
