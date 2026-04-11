/**
 * [@MODULE: CONFIG_START]
 * 统一配置管理 - 所有配置集中在此模块
 */

import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

// 辅助函数 - 获取必需配置
function getRequired(key: string): string {
  const value = process.env[key];
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

// 辅助函数 - 获取可选配置
function getOptional(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

// 统一配置对象
const config = {
  // 数据库
  database: {
    url: getRequired('DATABASE_URL'),
  },

  // JWT
  jwt: {
    secret: getRequired('JWT_SECRET'),
    expiresIn: '7d',
  },

  // CORS
  cors: {
    origins: process.env.CORS_ORIGINS?.split(',').map(o => o.trim()) || ['http://localhost:3000'],
  },

  // OpenAI / DeepSeek (OpenAI-compatible)
  openai: {
    apiKey: process.env.OPENAI_API_KEY || process.env.DEEPSEEK_API_KEY,
    model: getOptional('LLM_MODEL', 'deepseek-chat'),
    baseURL: process.env.LLM_BASE_URL || 'https://api.deepseek.com',
  },

  // STT (语音转文字)
  stt: {
    useLocal: process.env.USE_LOCAL_STT === 'true' || !process.env.OPENAI_API_KEY,
    pythonPath: getOptional('PYTHON_PATH', 'python3'),
    scriptPath: getOptional('STT_SCRIPT_PATH', path.join(__dirname, '../../python_stt/stt_server.py')),
    whisperModel: getOptional('WHISPER_MODEL', 'medium'),
    whisperDevice: getOptional('WHISPER_DEVICE', 'cpu'),
    whisperCompute: getOptional('WHISPER_COMPUTE', 'float32'),
    hfEndpoint: 'https://hf-mirror.com',
  },

  // 日志
  log: {
    level: getOptional('LOG_LEVEL', process.env.NODE_ENV === 'production' ? 'INFO' : 'DEBUG'),
    dir: getOptional('LOG_DIR', path.join(__dirname, '../../logs')),
    maxDays: parseInt(getOptional('LOG_MAX_DAYS', '7'), 10),
  },

  // 服务模式
  mode: {
    mock: process.env.USE_MOCK === 'true' || (!process.env.OPENAI_API_KEY && !process.env.DEEPSEEK_API_KEY),
    env: getOptional('NODE_ENV', 'development'),
    port: parseInt(getOptional('PORT', '3000'), 10),
  },
};

export { config };

// [@MODULE: CONFIG_END]
