/**
 * [@MODULE: STT_SERVICE_START]
 * 语音转文字服务 - 支持 OpenAI Whisper API 和本地 Faster-Whisper
 */

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger';
import { config } from '../config';

// [@SUBMODULE: STT_CONFIG]
class SttService {
  private useLocal: boolean;
  private pythonPath: string;
  private sttScriptPath: string;

  constructor() {
    this.useLocal = config.stt.useLocal;
    this.pythonPath = config.stt.pythonPath;
    this.sttScriptPath = config.stt.scriptPath;

    log.info('STT', 'INIT', `STT service initialized`, {
      mode: this.useLocal ? 'LOCAL' : 'API',
      scriptPath: this.sttScriptPath,
      pythonPath: this.pythonPath,
    });
  }

  // [@SUBMODULE: TRANSCRIBE]
  /**
   * 将音频转录为文字
   */
  async transcribe(audioPath: string): Promise<string> {
    const startTime = Date.now();

    log.debug('STT', 'TRANSCRIBE', 'Starting transcription', {
      mode: this.useLocal ? 'LOCAL' : 'API',
      audioPath,
    });

    if (this.useLocal) {
      return this.transcribeLocal(audioPath, startTime);
    } else {
      return this.transcribeApi(audioPath, startTime);
    }
  }

  // [@SUBMODULE: TRANSCRIBE_LOCAL]
  /**
   * 本地 Faster-Whisper 转录
   */
  private async transcribeLocal(audioPath: string, startTime: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const args = [this.sttScriptPath, audioPath, 'zh'];

      // 设置环境变量
      const env = {
        ...process.env,
        HF_ENDPOINT: config.stt.hfEndpoint,
        WHISPER_MODEL: config.stt.whisperModel,
        WHISPER_DEVICE: config.stt.whisperDevice,
        WHISPER_COMPUTE: config.stt.whisperCompute,
      };

      log.debug('STT', 'LOCAL_SPAWN', 'Spawning Python process', {
        WHISPER_MODEL: env.WHISPER_MODEL,
        WHISPER_DEVICE: env.WHISPER_DEVICE,
      });

      const proc = spawn(this.pythonPath, args, { env });

      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      proc.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      proc.on('close', (code) => {
        log.debug('STT', 'LOCAL_STDERR', 'Python process stderr', { stderr });

        if (code !== 0) {
          log.error('STT', 'LOCAL_FAILED', 'STT process failed', undefined, {
            exitCode: code,
            stderr,
            duration: Date.now() - startTime,
          });
          this.cleanup(audioPath);
          reject(new Error(`STT process failed: ${stderr}`));
          return;
        }

        try {
          const result = JSON.parse(stdout.trim());
          if (result.success) {
            log.info('STT', 'LOCAL_SUCCESS', 'Local transcription completed', {
              textLength: result.text.length,
              duration: Date.now() - startTime,
            });
            this.cleanup(audioPath);
            resolve(result.text);
          } else {
            log.error('STT', 'LOCAL_FAILED', 'Local transcription failed', new Error(result.error), {
              error: result.error,
              duration: Date.now() - startTime,
            });
            reject(new Error(result.error || 'Unknown error'));
          }
        } catch (e) {
          log.error('STT', 'PARSE_FAILED', 'Failed to parse STT result', e as Error, {
            stdout,
            duration: Date.now() - startTime,
          });
          reject(new Error(`Failed to parse STT result: ${stdout}`));
        }
      });

      proc.on('error', (err) => {
        log.error('STT', 'SPAWN_FAILED', 'Failed to spawn Python process', err, {
          error: err.message,
        });
        reject(err);
      });
    });
  }

  // [@SUBMODULE: TRANSCRIBE_API]
  /**
   * OpenAI Whisper API 转录
   */
  private async transcribeApi(audioPath: string, startTime: number): Promise<string> {
    const OpenAI = (await import('openai')).default;

    const client = new OpenAI({
      apiKey: config.openai.apiKey,
    });

    try {
      const response = await client.audio.transcriptions.create({
        file: fs.createReadStream(audioPath),
        model: 'whisper-1',
        language: 'zh',
        response_format: 'json',
      });

      const text = response.text;

      log.info('STT', 'API_SUCCESS', 'API transcription completed', {
        textLength: text.length,
        duration: Date.now() - startTime,
      });

      this.cleanup(audioPath);

      return text;
    } catch (error: any) {
      log.error('STT', 'API_FAILED', 'API transcription failed', error, {
        error: error.message,
        duration: Date.now() - startTime,
      });
      this.cleanup(audioPath);
      throw new Error(`STT API failed: ${error.message}`);
    }
  }

  // [@SUBMODULE: VALIDATE_AUDIO]
  /**
   * 验证音频文件
   */
  validateAudio(audioPath: string): { valid: boolean; error?: string } {
    const maxSize = 25 * 1024 * 1024; // 25MB

    if (!fs.existsSync(audioPath)) {
      log.warn('STT', 'VALIDATE', 'Audio file not found', { audioPath });
      return { valid: false, error: 'File not found' };
    }

    const stats = fs.statSync(audioPath);
    if (stats.size > maxSize) {
      log.warn('STT', 'VALIDATE', 'Audio file too large', { audioPath, size: stats.size, maxSize });
      return { valid: false, error: 'File too large (max 25MB)' };
    }

    return { valid: true };
  }

  // [@SUBMODULE: CLEANUP]
  private cleanup(audioPath: string) {
    try {
      if (fs.existsSync(audioPath)) {
        fs.unlinkSync(audioPath);
        log.debug('STT', 'CLEANUP', 'Audio file cleaned up', { audioPath });
      }
    } catch (error) {
      log.warn('STT', 'CLEANUP_FAILED', 'Failed to cleanup audio file', { audioPath });
    }
  }
}

export { SttService };

// [@MODULE: STT_SERVICE_END]
