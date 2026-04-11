/**
 * [@MODULE: DISPATCHER_SERVICE_START]
 * 分发控制器 - 将 AI 解析结果分发到对应服务
 */

import { AIParseResult, EntityType, SearchResult, Task, Expense, Note } from '../shared/types';
import { storage, prisma } from '../shared/storage';
import { log } from '../utils/logger';

class DispatcherService {

  async dispatch(parseResult: AIParseResult, userId: string): Promise<Task | Expense | Note | SearchResult | null> {
    log.debug('DISPATCH', 'ROUTE', 'Routing intent to service', {
      intent: parseResult.intent,
      userId,
    });

    switch (parseResult.intent) {
      case EntityType.TASK:
        return await this.createTask(parseResult, userId);

      case EntityType.EXPENSE:
        return await this.createExpense(parseResult, userId);

      case EntityType.NOTE:
        return await this.createNote(parseResult, userId);

      case EntityType.SEARCH:
        return await this.handleSearch(parseResult.data, userId);

      default:
        log.warn('DISPATCH', 'UNKNOWN_INTENT', 'Unknown intent received', {
          intent: parseResult.intent,
        });
        return null;
    }
  }

  private async createTask(parseResult: AIParseResult, userId: string): Promise<Task> {
    const startTime = Date.now();
    const { data } = parseResult;
    const hasSubtasks = data.subtasks && data.subtasks.length > 0;

    if (hasSubtasks) {
      const result = await prisma.$transaction(async (tx) => {
        const task = await tx.task.create({
          data: {
            user_id: userId,
            title: data.title,
            description: data.content || undefined,
            priority: data.priority || 2,
            status: 'todo',
            due_date: data.datetime ? new Date(data.datetime) : null,
            raw_text: undefined,
            ai_metadata: {
              confidence_score: parseResult.confidence_score,
              subtasks: data.subtasks || [],
            },
          },
        });

        log.info('DISPATCH', 'TASK_CREATED', 'Task with subtasks created', {
          taskId: task.task_id,
          title: task.title,
          subtaskCount: data.subtasks?.length || 0,
          userId,
          duration: Date.now() - startTime,
        });

        await tx.task.createMany({
          data: data.subtasks!.map(subtask => ({
            user_id: userId,
            parent_id: task.task_id,
            title: subtask.title,
            priority: 2,
            status: subtask.status || 'todo',
            due_date: data.datetime ? new Date(data.datetime) : null,
          })),
        });

        return task;
      });

      return result;
    } else {
      const task = await storage.addTask({
        user_id: userId,
        title: data.title,
        description: data.content || undefined,
        priority: data.priority || 2,
        status: 'todo',
        due_date: data.datetime || undefined,
        raw_text: undefined,
        ai_metadata: {
          confidence_score: parseResult.confidence_score,
          subtasks: [],
        },
      });

      log.info('DISPATCH', 'TASK_CREATED', 'Task created', {
        taskId: task.task_id,
        title: task.title,
        userId,
        duration: Date.now() - startTime,
      });

      return task;
    }
  }

  private async createExpense(parseResult: AIParseResult, userId: string): Promise<Expense> {
    const startTime = Date.now();
    const { data } = parseResult;

    const expense = await storage.addExpense({
      user_id: userId,
      amount: data.amount || 0,
      currency: data.currency || '¥',
      category: data.category || '其他',
      is_budget: false,
      remark: data.content || undefined,
      spent_at: data.datetime ? new Date(data.datetime).toISOString() : new Date().toISOString(),
    });

    log.info('DISPATCH', 'EXPENSE_CREATED', 'Expense created', {
      expenseId: expense.expense_id,
      amount: expense.amount,
      category: expense.category,
      userId,
      duration: Date.now() - startTime,
    });

    return expense;
  }

  private async createNote(parseResult: AIParseResult, userId: string): Promise<Note> {
    const startTime = Date.now();
    const { data } = parseResult;

    const note = await storage.addNote({
      user_id: userId,
      title: data.title,
      content: data.content || '',
      tags: data.tags || [],
    });

    log.info('DISPATCH', 'NOTE_CREATED', 'Note created', {
      noteId: note.note_id,
      title: note.title,
      userId,
      duration: Date.now() - startTime,
    });

    return note;
  }

  /**
   * 处理搜索意图
   */
  private async handleSearch(data: any, userId: string): Promise<SearchResult> {
    const startTime = Date.now();

    log.info('DISPATCH', 'SEARCH', 'Processing search request', {
      keyword: data.keyword,
      type: data.type,
      userId,
    });

    const results: SearchResult = {
      tasks: [],
      expenses: [],
      notes: [],
      total: 0,
    };

    const { keyword, type, status, priority, category, tags, startDate, endDate } = data;

    // 搜索任务
    if (!type || type === 'task' || type === 'all') {
      const tasks = await prisma.task.findMany({
        where: {
          user_id: userId,
          parent_id: null,
          ...(keyword && {
            OR: [
              { title: { contains: keyword, mode: 'insensitive' } },
              { description: { contains: keyword, mode: 'insensitive' } },
            ],
          }),
          ...(status && { status }),
          ...(priority && { priority }),
          ...(startDate && { due_date: { gte: new Date(startDate) } }),
          ...(endDate && { due_date: { lte: new Date(endDate) } }),
        },
        include: {
          subtasks: true,
        },
        take: 20,
        orderBy: { created_at: 'desc' },
      });
      results.tasks = tasks;
      results.total += tasks.length;
    }

    // 搜索费用
    if (!type || type === 'expense' || type === 'all') {
      const expenses = await prisma.expense.findMany({
        where: {
          user_id: userId,
          ...(keyword && {
            OR: [
              { remark: { contains: keyword, mode: 'insensitive' } },
              { category: { contains: keyword, mode: 'insensitive' } },
            ],
          }),
          ...(category && { category }),
          ...(startDate && { spent_at: { gte: new Date(startDate) } }),
          ...(endDate && { spent_at: { lte: new Date(endDate) } }),
        },
        take: 20,
        orderBy: { spent_at: 'desc' },
      });
      results.expenses = expenses;
      results.total += expenses.length;
    }

    // 搜索笔记
    if (!type || type === 'note' || type === 'all') {
      const notes = await prisma.note.findMany({
        where: {
          user_id: userId,
          ...(keyword && {
            OR: [
              { title: { contains: keyword, mode: 'insensitive' } },
              { content: { contains: keyword, mode: 'insensitive' } },
              { tags: { has: keyword } },
            ],
          }),
          ...(tags && { tags: { has: tags } }),
          ...(startDate && { created_at: { gte: new Date(startDate) } }),
          ...(endDate && { created_at: { lte: new Date(endDate) } }),
        },
        take: 20,
        orderBy: { created_at: 'desc' },
      });
      results.notes = notes;
      results.total += notes.length;
    }

    log.info('DISPATCH', 'SEARCH_COMPLETE', 'Search completed', {
      total: results.total,
      userId,
      duration: Date.now() - startTime,
    });

    return results;
  }
}

export { DispatcherService };

// [@MODULE: DISPATCHER_SERVICE_END]
