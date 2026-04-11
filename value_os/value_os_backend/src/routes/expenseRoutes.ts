/**
 * [@MODULE: EXPENSE_ROUTES_START]
 * 费用 CRUD 接口
 */

import { Router } from 'express';
import { storage, prisma } from '../shared/storage';
import { verifyToken, AuthRequest } from '../middleware/auth';
import { validateExpenseInput } from '../middleware/validation';
import { asyncHandler } from '../middleware/errorHandler';
import { NotFoundError, ForbiddenError } from '../errors/AppError';
import { success, successPaginated } from '../utils/response';
import { log } from '../utils/logger';

const router = Router();

router.use(verifyToken);

/**
 * @openapi
 * /api/expenses:
 *   get:
 *     tags:
 *       - Expenses
 *     summary: 获取费用列表
 *     description: 获取当前用户的所有费用记录，支持分页
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: skip
 *         in: query
 *         schema:
 *           type: integer
 *           default: 0
 *       - name: take
 *         in: query
 *         schema:
 *           type: integer
 *           default: 50
 *       - name: cursor
 *         in: query
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 成功获取费用列表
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
 *                         $ref: '#/components/schemas/Expense'
 *                     total:
 *                       type: integer
 *                     hasMore:
 *                       type: boolean
 *       401:
 *         description: 未授权
 */
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { skip, take, cursor } = req.query;

  log.debug('EXPENSE', 'GET_ALL', 'Fetching expenses', {
    requestId: req.requestId,
    userId: req.userId,
  });

  const result = await storage.getExpenses(req.userId!, {
    skip: skip ? parseInt(skip as string, 10) : undefined,
    take: take ? parseInt(take as string, 10) : undefined,
    cursor: cursor as string | undefined,
  });

  log.info('EXPENSE', 'GET_ALL', `Expenses fetched successfully`, {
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
 * /api/expenses:
 *   post:
 *   tags:
 *     - Expenses
 *   summary: 创建费用记录
 *   description: 创建新的费用记录
 *   security:
 *     - bearerAuth: []
 *   requestBody:
 *     required: true
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - amount
 *           properties:
 *             amount:
 *               type: number
 *               minimum: 0
 *               description: 金额
 *               example: 35.5
 *             currency:
 *               type: string
 *               description: 货币符号
 *               example: ¥
 *             category:
 *               type: string
 *               description: 分类
 *               example: 餐饮
 *             remark:
 *               type: string
 *               description: 备注
 *               example: 午饭
 *             spent_at:
 *               type: string
 *               format: date-time
 *               description: 消费时间
 *   responses:
 *     201:
 *       description: 费用记录创建成功
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Success'
 *     400:
 *       description: 参数验证失败
 */
router.post('/', validateExpenseInput, asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const expenseData = { ...req.body, user_id: req.userId };
  const expense = await storage.addExpense(expenseData);

  log.info('EXPENSE', 'CREATE', 'Expense created successfully', {
    requestId: req.requestId,
    userId: req.userId,
    expenseId: expense.expense_id,
    amount: expense.amount,
    category: expense.category,
    duration: Date.now() - startTime,
  });

  res.status(201).json(success(expense, '费用记录创建成功'));
}));

/**
 * @openapi
 * /api/expenses/{id}:
 *   get:
 *     tags:
 *       - Expenses
 *     summary: 获取单个费用详情
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: 成功获取费用详情
 *       403:
 *         description: 无权访问
 *       404:
 *         description: 费用记录不存在
 */
router.get('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  log.debug('EXPENSE', 'GET_ONE', 'Fetching expense by ID', {
    requestId: req.requestId,
    expenseId: id,
  });

  const expense = await prisma.expense.findUnique({
    where: { expense_id: id },
  });

  if (!expense) {
    log.warn('EXPENSE', 'GET_ONE', 'Expense not found', { requestId: req.requestId, expenseId: id });
    throw new NotFoundError('费用记录');
  }

  if (expense.user_id !== req.userId) {
    log.warn('EXPENSE', 'GET_ONE', 'Unauthorized access attempt', {
      requestId: req.requestId,
      expenseId: id,
    });
    throw new ForbiddenError('无权访问此费用记录');
  }

  log.info('EXPENSE', 'GET_ONE', 'Expense fetched successfully', {
    requestId: req.requestId,
    expenseId: id,
    duration: Date.now() - startTime,
  });

  res.json(success(expense));
}));

/**
 * @openapi
 * /api/expenses/{id}:
 *   patch:
 *     tags:
 *       - Expenses
 *     summary: 更新费用记录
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
 *               amount:
 *                 type: number
 *               category:
 *                 type: string
 *               remark:
 *                 type: string
 *     responses:
 *       200:
 *         description: 更新成功
 *       403:
 *         description: 无权修改
 *       404:
 *         description: 费用记录不存在
 */
router.patch('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  const existing = await prisma.expense.findUnique({
    where: { expense_id: id },
  });

  if (!existing) {
    log.warn('EXPENSE', 'UPDATE', 'Expense not found', { requestId: req.requestId, expenseId: id });
    throw new NotFoundError('费用记录');
  }

  if (existing.user_id !== req.userId) {
    log.warn('EXPENSE', 'UPDATE', 'Unauthorized update attempt', {
      requestId: req.requestId,
      expenseId: id,
    });
    throw new ForbiddenError('无权修改此费用记录');
  }

  const expense = await prisma.expense.update({
    where: { expense_id: id },
    data: req.body,
  });

  log.info('EXPENSE', 'UPDATE', 'Expense updated successfully', {
    requestId: req.requestId,
    expenseId: id,
    duration: Date.now() - startTime,
  });

  res.json(success(expense, '费用记录更新成功'));
}));

/**
 * @openapi
 * /api/expenses/{id}:
 *   delete:
 *     tags:
 *       - Expenses
 *     summary: 删除费用记录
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
 *       403:
 *         description: 无权删除
 *       404:
 *         description: 费用记录不存在
 */
router.delete('/:id', asyncHandler(async (req: AuthRequest, res) => {
  const startTime = Date.now();
  const { id } = req.params;

  const existing = await prisma.expense.findUnique({
    where: { expense_id: id },
  });

  if (!existing) {
    log.warn('EXPENSE', 'DELETE', 'Expense not found', { requestId: req.requestId, expenseId: id });
    throw new NotFoundError('费用记录');
  }

  if (existing.user_id !== req.userId) {
    log.warn('EXPENSE', 'DELETE', 'Unauthorized delete attempt', {
      requestId: req.requestId,
      expenseId: id,
    });
    throw new ForbiddenError('无权删除此费用记录');
  }

  await prisma.expense.delete({
    where: { expense_id: id },
  });

  log.info('EXPENSE', 'DELETE', 'Expense deleted successfully', {
    requestId: req.requestId,
    expenseId: id,
    duration: Date.now() - startTime,
  });

  res.status(204).send();
}));

export default router;

// [@MODULE: EXPENSE_ROUTES_END]
