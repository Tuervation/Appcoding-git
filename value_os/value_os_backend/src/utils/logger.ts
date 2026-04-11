/**
 * [@MODULE: LOGGER]
 * 统一日志系统 - 支持文件持久化、日志轮转、自动清理
 */

import fs from 'fs';
import path from 'path';
import { Transform } from 'stream';
import { Writable } from 'stream';
import { createWriteStream, existsSync, unlinkSync, readdirSync, statSync } from 'fs';
import { config } from '../config';

// 配置
const LOG_DIR = config.log.dir;
const MAX_DAYS = config.log.maxDays;
const LOG_LEVEL = config.log.level;

enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

const LOG_LEVEL_NAMES: Record<LogLevel, string> = {
  [LogLevel.DEBUG]: 'DEBUG',
  [LogLevel.INFO]: 'INFO',
  [LogLevel.WARN]: 'WARN',
  [LogLevel.ERROR]: 'ERROR',
};

// 颜色码（控制台输出）
const Colors = {
  RESET: '\x1b[0m',
  DEBUG: '\x1b[36m',     // 青色
  INFO: '\x1b[32m',      // 绿色
  WARN: '\x1b[33m',      // 黄色
  ERROR: '\x1b[31m',     // 红色
  MODULE: '\x1b[35m',    // 紫色
  TIME: '\x1b[90m',      // 灰色
};

// 日志选项接口
interface LogOptions {
  duration?: number;
  requestId?: string;
  userId?: string;
  metadata?: Record<string, unknown>;
  [key: string]: unknown;  // 允许额外属性
}

// 日志条目接口
interface LogEntry {
  timestamp: string;
  level: string;
  module: string;
  action: string;
  message: string;
  duration?: number;
  requestId?: string;
  userId?: string;
  metadata?: Record<string, any>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

// 敏感字段（会被过滤）
const SENSITIVE_FIELDS = ['password', 'token', 'authorization', 'apiKey', 'secret', 'accessToken', 'refreshToken'];

/**
 * 过滤敏感信息
 */
function filterSensitive(data: any): any {
  if (!data || typeof data !== 'object') return data;

  const filtered = Array.isArray(data) ? [...data] : { ...data };

  for (const key of Object.keys(filtered)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_FIELDS.some(f => lowerKey.includes(f))) {
      filtered[key] = '***FILTERED***';
    } else if (typeof filtered[key] === 'object') {
      filtered[key] = filterSensitive(filtered[key]);
    }
  }

  return filtered;
}

/**
 * 日志格式化器
 */
class LogFormatter {
  static format(entry: LogEntry, useColor: boolean = false): string {
    const base = {
      timestamp: entry.timestamp,
      level: entry.level,
      module: entry.module,
      action: entry.action,
      message: entry.message,
      duration: entry.duration,
      requestId: entry.requestId,
      userId: entry.userId,
      metadata: entry.metadata ? filterSensitive(entry.metadata) : undefined,
      error: entry.error,
    };

    // 移除 undefined 字段
    const clean = JSON.stringify(base, (k, v) => v === undefined ? undefined : v);

    if (useColor) {
      return this.formatWithColor(entry);
    }

    return clean;
  }

  private static formatWithColor(entry: LogEntry): string {
    const color = entry.level === 'ERROR' ? Colors.ERROR
      : entry.level === 'WARN' ? Colors.WARN
      : entry.level === 'DEBUG' ? Colors.DEBUG
      : Colors.INFO;

    const moduleColor = Colors.MODULE;
    const timeColor = Colors.TIME;
    const reset = Colors.RESET;

    let log = `${timeColor}[${entry.timestamp}]${reset} `;
    log += `${color}${entry.level.padEnd(5)}${reset} `;
    log += `${moduleColor}[${entry.module}]${reset} `;
    log += `${entry.action} `;
    log += `- ${entry.message}`;

    if (entry.duration !== undefined) {
      log += ` ${timeColor}(${entry.duration}ms)${reset}`;
    }

    if (entry.requestId) {
      log += ` ${timeColor}[req:${entry.requestId.substring(0, 8)}]${reset}`;
    }

    if (entry.metadata && Object.keys(entry.metadata).length > 0) {
      log += `\n  ${timeColor}${JSON.stringify(filterSensitive(entry.metadata))}${reset}`;
    }

    if (entry.error) {
      log += `\n  ${Colors.ERROR}${entry.error.stack || entry.error.message}${reset}`;
    }

    return log;
  }
}

/**
 * 日志文件写入器（支持按天轮转）
 */
class DailyRotateFile {
  private logDir: string;
  private writeStream: fs.WriteStream | null = null;
  private currentDate: string = '';
  private maxSize: number = 50 * 1024 * 1024; // 50MB

  constructor(logDir: string) {
    this.logDir = logDir;
    this.ensureLogDir();
  }

  private ensureLogDir(): void {
    if (!existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  private getDateStr(): string {
    return new Date().toISOString().split('T')[0];
  }

  private getFilePath(): string {
    return path.join(this.logDir, `valueos-${this.getDateStr()}.log`);
  }

  private shouldRotate(): boolean {
    // 检查日期是否变化
    if (this.currentDate !== this.getDateStr()) {
      return true;
    }

    // 检查文件大小
    const filePath = this.getFilePath();
    if (existsSync(filePath)) {
      const stats = statSync(filePath);
      return stats.size >= this.maxSize;
    }

    return false;
  }

  private rotate(): void {
    if (this.writeStream) {
      this.writeStream.end();
      this.writeStream = null;
    }
    this.currentDate = this.getDateStr();
    this.writeStream = createWriteStream(this.getFilePath(), { flags: 'a' });
  }

  write(entry: LogEntry): void {
    // 检查是否需要轮转
    if (this.shouldRotate()) {
      this.rotate();
    }

    // 确保流已创建
    if (!this.writeStream) {
      this.rotate();
    }

    // 写入 JSON 行
    this.writeStream!.write(LogFormatter.format(entry, false) + '\n');
  }
}

/**
 * 清理过期日志
 */
function cleanupOldLogs(logDir: string, maxDays: number): void {
  if (!existsSync(logDir)) return;

  const now = Date.now();
  const maxAge = maxDays * 24 * 60 * 60 * 1000;

  try {
    const files = readdirSync(logDir);
    for (const file of files) {
      if (!file.endsWith('.log')) continue;
      const filePath = path.join(logDir, file);
      const stats = statSync(filePath);
      if (now - stats.mtime.getTime() > maxAge) {
        unlinkSync(filePath);
        console.log(`[LOG] Cleaned up old log: ${file}`);
      }
    }
  } catch (error) {
    console.error('[LOG] Cleanup error:', error);
  }
}

/**
 * 日志类
 */
class Logger {
  private fileWriter: DailyRotateFile;
  private consoleOutput: boolean;
  private minLevel: LogLevel;

  constructor() {
    this.fileWriter = new DailyRotateFile(LOG_DIR);
    this.consoleOutput = config.mode.env !== 'test';
    this.minLevel = LogLevel[LOG_LEVEL as keyof typeof LogLevel] || LogLevel.INFO;

    // 启动时清理旧日志
    cleanupOldLogs(LOG_DIR, MAX_DAYS);

    // 每天检查一次清理
    setInterval(() => cleanupOldLogs(LOG_DIR, MAX_DAYS), 24 * 60 * 60 * 1000);
  }

  /**
   * 检查是否应该记录
   */
  private shouldLog(level: LogLevel): boolean {
    return level >= this.minLevel;
  }

  /**
   * 创建日志条目
   */
  private createEntry(
    module: string,
    action: string,
    message: string,
    level: LogLevel,
    options?: {
      duration?: number;
      requestId?: string;
      userId?: string;
      metadata?: Record<string, any>;
      error?: Error;
    }
  ): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: LOG_LEVEL_NAMES[level],
      module,
      action,
      message,
    };

    if (options?.duration !== undefined) {
      entry.duration = options.duration;
    }
    if (options?.requestId) {
      entry.requestId = options.requestId;
    }
    if (options?.userId) {
      entry.userId = options.userId;
    }
    if (options?.metadata) {
      entry.metadata = options.metadata;
    }
    if (options?.error) {
      entry.error = {
        name: options.error.name,
        message: options.error.message,
        stack: options.error.stack,
      };
    }

    return entry;
  }

  /**
   * 输出日志
   */
  private output(entry: LogEntry): void {
    // 文件输出
    this.fileWriter.write(entry);

    // 控制台输出
    if (this.consoleOutput) {
      const isProduction = config.mode.env === 'production';
      console.log(LogFormatter.format(entry, !isProduction));
    }
  }

  /**
   * DEBUG 级别
   */
  debug(module: string, action: string, message: string, metadata?: Record<string, any>): void {
    if (!this.shouldLog(LogLevel.DEBUG)) return;
    const entry = this.createEntry(module, action, message, LogLevel.DEBUG, { metadata });
    this.output(entry);
  }

  /**
   * INFO 级别
   */
  info(module: string, action: string, message: string, options?: LogOptions): void {
    if (!this.shouldLog(LogLevel.INFO)) return;
    const entry = this.createEntry(module, action, message, LogLevel.INFO, options);
    this.output(entry);
  }

  /**
   * WARN 级别
   */
  warn(module: string, action: string, message: string, options?: LogOptions): void {
    if (!this.shouldLog(LogLevel.WARN)) return;
    const entry = this.createEntry(module, action, message, LogLevel.WARN, options);
    this.output(entry);
  }

  /**
   * ERROR 级别
   */
  error(module: string, action: string, message: string, error?: Error, options?: LogOptions): void {
    if (!this.shouldLog(LogLevel.ERROR)) return;
    const entry = this.createEntry(module, action, message, LogLevel.ERROR, { ...options, error });
    this.output(entry);
  }

  /**
   * 性能日志
   */
  performance(module: string, action: string, duration: number, metadata?: Record<string, any>): void {
    this.info(module, action, `${action} completed`, { duration, ...metadata });
  }
}

// 导出单例
export const logger = new Logger();

// 便捷方法
export const log = {
  debug: (module: string, action: string, message: string, metadata?: Record<string, unknown>) =>
    logger.debug(module, action, message, metadata),
  info: (module: string, action: string, message: string, options?: LogOptions) =>
    logger.info(module, action, message, options),
  warn: (module: string, action: string, message: string, options?: LogOptions) =>
    logger.warn(module, action, message, options),
  error: (module: string, action: string, message: string, error?: Error, options?: LogOptions) =>
    logger.error(module, action, message, error, options),
  perf: (module: string, action: string, duration: number, metadata?: Record<string, unknown>) =>
    logger.performance(module, action, duration, metadata),
};
