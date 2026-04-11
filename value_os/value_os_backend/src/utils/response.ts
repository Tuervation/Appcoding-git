/**
 * [@MODULE: RESPONSE_UTIL_START]
 * 统一 API 响应格式工具
 */

import { ErrorCode } from '../errors/AppError';

/**
 * 错误详情结构
 */
export interface ErrorDetails {
  field?: string;
  value?: unknown;
  constraint?: string;
  [key: string]: unknown;
}

/**
 * 统一 API 响应格式
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: ErrorDetails;
  };
  message?: string;
  timestamp: string;
}

/**
 * 分页响应数据格式
 */
export interface PaginatedData<T> {
  data: T[];
  total: number;
  hasMore: boolean;
  nextCursor?: string;
}

/**
 * 成功响应
 */
export const success = <T>(data: T, message?: string): ApiResponse<T> => ({
  success: true,
  data,
  message,
  timestamp: new Date().toISOString(),
});

/**
 * 成功响应（无数据，仅消息）
 */
export const successMessage = (message: string): ApiResponse<never> => ({
  success: true,
  message,
  timestamp: new Date().toISOString(),
});

/**
 * 成功响应（分页数据）
 */
export const successPaginated = <T>(result: PaginatedData<T>): ApiResponse<PaginatedData<T>> => ({
  success: true,
  data: result,
  timestamp: new Date().toISOString(),
});

/**
 * 失败响应
 */
export const fail = (
  code: string,
  message: string,
  details?: ErrorDetails
): ApiResponse<never> => ({
  success: false,
  error: {
    code,
    message,
    details,
  },
  timestamp: new Date().toISOString(),
});

/**
 * 快捷错误响应方法
 */
export const notFound = (resource: string = '资源'): ApiResponse<never> =>
  fail(ErrorCode.NOT_FOUND, `${resource}不存在`);

export const unauthorized = (message: string = '未授权，请先登录'): ApiResponse<never> =>
  fail(ErrorCode.UNAUTHORIZED, message);

export const forbidden = (message: string = '无权访问此资源'): ApiResponse<never> =>
  fail(ErrorCode.FORBIDDEN, message);

export const badRequest = (message: string, details?: ErrorDetails): ApiResponse<never> =>
  fail(ErrorCode.VALIDATION_ERROR, message, details);

export const conflict = (message: string): ApiResponse<never> =>
  fail(ErrorCode.CONFLICT, message);

export const internalError = (message: string = '服务器内部错误'): ApiResponse<never> =>
  fail(ErrorCode.INTERNAL_ERROR, message);

export const serviceUnavailable = (service: string): ApiResponse<never> =>
  fail(ErrorCode.SERVICE_UNAVAILABLE, `${service}服务暂不可用`);

// [@MODULE: RESPONSE_UTIL_END]
