/**
 * SttService 单元测试
 * 测试语音转文字服务
 */

import { SttService } from '../../src/services/SttService';
import fs from 'fs';
import { spawn } from 'child_process';

jest.mock('fs');
jest.mock('child_process');
jest.mock('../../src/utils/logger', () => ({
  log: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock('../../src/config', () => ({
  config: {
    stt: {
      useLocal: true,
      pythonPath: 'python3',
      scriptPath: '../python_stt/stt_server.py',
      hfEndpoint: 'https://hf-mirror.com',
      whisperModel: 'medium',
      whisperDevice: 'cpu',
      whisperCompute: 'float32',
    },
    openai: {
      apiKey: 'test-api-key',
    },
  },
}));

const mockFs = fs as jest.Mocked<typeof fs>;
const mockSpawn = spawn as jest.MockedFunction<typeof spawn>;

describe('SttService', () => {
  let sttService: SttService;

  beforeEach(() => {
    jest.clearAllMocks();
    console.log('[TEST] SttService 测试开始');
    sttService = new SttService();
  });

  afterEach(() => {
    console.log('[TEST] SttService 测试结束');
  });

  describe('validateAudio', () => {
    it('应该验证存在的音频文件', () => {
      console.log('[TEST] 测试: 验证存在的音频文件');
      
      mockFs.existsSync.mockReturnValue(true);
      mockFs.statSync.mockReturnValue({ size: 1024 * 1024 } as fs.Stats);

      const result = sttService.validateAudio('/test/audio.mp3');

      expect(result.valid).toBe(true);
      console.log('[TEST] ✅ 验证存在的音频文件测试通过');
    });

    it('应该拒绝不存在的文件', () => {
      console.log('[TEST] 测试: 拒绝不存在的文件');
      
      mockFs.existsSync.mockReturnValue(false);

      const result = sttService.validateAudio('/test/nonexistent.mp3');

      expect(result.valid).toBe(false);
      expect(result.error).toBe('File not found');
      console.log('[TEST] ✅ 拒绝不存在的文件测试通过');
    });

    it('应该拒绝过大的文件', () => {
      console.log('[TEST] 测试: 拒绝过大的文件');
      
      mockFs.existsSync.mockReturnValue(true);
      mockFs.statSync.mockReturnValue({ size: 30 * 1024 * 1024 } as fs.Stats);

      const result = sttService.validateAudio('/test/large.mp3');

      expect(result.valid).toBe(false);
      expect(result.error).toContain('too large');
      console.log('[TEST] ✅ 拒绝过大的文件测试通过');
    });

    it('应该接受刚好 25MB 的文件', () => {
      console.log('[TEST] 测试: 接受刚好 25MB 的文件');
      
      mockFs.existsSync.mockReturnValue(true);
      mockFs.statSync.mockReturnValue({ size: 25 * 1024 * 1024 } as fs.Stats);

      const result = sttService.validateAudio('/test/exactly25mb.mp3');

      expect(result.valid).toBe(true);
      console.log('[TEST] ✅ 接受刚好 25MB 的文件测试通过');
    });

    it('应该拒绝空文件路径', () => {
      console.log('[TEST] 测试: 拒绝空文件路径');
      
      mockFs.existsSync.mockReturnValue(false);

      const result = sttService.validateAudio('');

      expect(result.valid).toBe(false);
      console.log('[TEST] ✅ 拒绝空文件路径测试通过');
    });
  });

  describe('transcribe (本地模式)', () => {
    it('应该成功转录音频文件', async () => {
      console.log('[TEST] 测试: 本地模式成功转录');
      
      const mockProcess = {
        stdout: { on: jest.fn() },
        stderr: { on: jest.fn() },
        on: jest.fn((event: string, callback: any) => {
          if (event === 'close') {
            const stdoutCallback = mockProcess.stdout.on.mock.calls.find(
              call => call[0] === 'data'
            )?.[1];
            if (stdoutCallback) {
              stdoutCallback(Buffer.from(JSON.stringify({ success: true, text: '测试转录文本' })));
            }
            callback(0);
          }
        }),
      };

      mockSpawn.mockReturnValue(mockProcess as any);
      mockFs.existsSync.mockReturnValue(true);
      mockFs.unlinkSync.mockReturnValue();

      const result = await sttService.transcribe('/test/audio.mp3');

      expect(result).toBe('测试转录文本');
      console.log('[TEST] ✅ 本地模式成功转录测试通过');
    });

    it('应该处理 Python 脚本错误', async () => {
      console.log('[TEST] 测试: Python 脚本错误处理');
      
      const mockProcess = {
        stdout: { on: jest.fn() },
        stderr: { on: jest.fn((event: string, callback: any) => {
          if (event === 'data') {
            callback(Buffer.from('Python error'));
          }
        }) },
        on: jest.fn((event: string, callback: any) => {
          if (event === 'close') {
            callback(1);
          }
        }),
      };

      mockSpawn.mockReturnValue(mockProcess as any);
      mockFs.existsSync.mockReturnValue(true);

      await expect(sttService.transcribe('/test/audio.mp3')).rejects.toThrow('STT process failed');
      console.log('[TEST] ✅ Python 脚本错误处理测试通过');
    });

    it('应该处理无效的 JSON 响应', async () => {
      console.log('[TEST] 测试: 无效 JSON 响应处理');
      
      const mockProcess = {
        stdout: { on: jest.fn((event: string, callback: any) => {
          if (event === 'data') {
            callback(Buffer.from('invalid json'));
          }
        }) },
        stderr: { on: jest.fn() },
        on: jest.fn((event: string, callback: any) => {
          if (event === 'close') {
            callback(0);
          }
        }),
      };

      mockSpawn.mockReturnValue(mockProcess as any);
      mockFs.existsSync.mockReturnValue(true);

      await expect(sttService.transcribe('/test/audio.mp3')).rejects.toThrow('Failed to parse STT result');
      console.log('[TEST] ✅ 无效 JSON 响应处理测试通过');
    });

    it('应该处理转录失败的结果', async () => {
      console.log('[TEST] 测试: 转录失败结果处理');
      
      const mockProcess = {
        stdout: { on: jest.fn((event: string, callback: any) => {
          if (event === 'data') {
            callback(Buffer.from(JSON.stringify({ success: false, error: 'Model not found' })));
          }
        }) },
        stderr: { on: jest.fn() },
        on: jest.fn((event: string, callback: any) => {
          if (event === 'close') {
            callback(0);
          }
        }),
      };

      mockSpawn.mockReturnValue(mockProcess as any);
      mockFs.existsSync.mockReturnValue(true);

      await expect(sttService.transcribe('/test/audio.mp3')).rejects.toThrow('Model not found');
      console.log('[TEST] ✅ 转录失败结果处理测试通过');
    });

    it('应该处理进程启动失败', async () => {
      console.log('[TEST] 测试: 进程启动失败处理');
      
      const mockProcess = {
        stdout: { on: jest.fn() },
        stderr: { on: jest.fn() },
        on: jest.fn((event: string, callback: any) => {
          if (event === 'error') {
            callback(new Error('Failed to spawn process'));
          }
        }),
      };

      mockSpawn.mockReturnValue(mockProcess as any);
      mockFs.existsSync.mockReturnValue(true);

      await expect(sttService.transcribe('/test/audio.mp3')).rejects.toThrow('Failed to spawn process');
      console.log('[TEST] ✅ 进程启动失败处理测试通过');
    });

    it('应该正确清理音频文件', async () => {
      console.log('[TEST] 测试: 清理音频文件');
      
      const mockProcess = {
        stdout: { on: jest.fn((event: string, callback: any) => {
          if (event === 'data') {
            callback(Buffer.from(JSON.stringify({ success: true, text: '测试' })));
          }
        }) },
        stderr: { on: jest.fn() },
        on: jest.fn((event: string, callback: any) => {
          if (event === 'close') {
            callback(0);
          }
        }),
      };

      mockSpawn.mockReturnValue(mockProcess as any);
      mockFs.existsSync.mockReturnValue(true);
      mockFs.unlinkSync.mockReturnValue();

      await sttService.transcribe('/test/audio.mp3');

      expect(mockFs.unlinkSync).toHaveBeenCalledWith('/test/audio.mp3');
      console.log('[TEST] ✅ 清理音频文件测试通过');
    });
  });

  describe('配置测试', () => {
    it('应该使用配置中的 Python 路径和脚本路径', async () => {
      console.log('[TEST] 测试: Python 路径和脚本路径配置');
      
      const mockProcess = {
        stdout: { on: jest.fn((event: string, callback: any) => {
          if (event === 'data') {
            callback(Buffer.from(JSON.stringify({ success: true, text: '测试' })));
          }
        }) },
        stderr: { on: jest.fn() },
        on: jest.fn((event: string, callback: any) => {
          if (event === 'close') {
            callback(0);
          }
        }),
      };

      mockSpawn.mockReturnValue(mockProcess as any);
      mockFs.existsSync.mockReturnValue(true);

      await sttService.transcribe('/test/audio.mp3');

      expect(mockSpawn).toHaveBeenCalledWith(
        'python3',
        ['../python_stt/stt_server.py', '/test/audio.mp3', 'zh'],
        expect.objectContaining({
          env: expect.objectContaining({
            HF_ENDPOINT: 'https://hf-mirror.com',
            WHISPER_MODEL: 'medium',
          }),
        })
      );
      console.log('[TEST] ✅ Python 路径和脚本路径配置测试通过');
    });

    it('应该传递正确的环境变量', async () => {
      console.log('[TEST] 测试: 环境变量传递');
      
      let capturedEnv: any = null;
      
      const mockProcess = {
        stdout: { on: jest.fn((event: string, callback: any) => {
          if (event === 'data') {
            callback(Buffer.from(JSON.stringify({ success: true, text: '测试' })));
          }
        }) },
        stderr: { on: jest.fn() },
        on: jest.fn((event: string, callback: any) => {
          if (event === 'close') {
            callback(0);
          }
        }),
      };

      mockSpawn.mockImplementation((cmd: string, args: string[], options: any) => {
        capturedEnv = options?.env;
        return mockProcess as any;
      });
      
      mockFs.existsSync.mockReturnValue(true);

      await sttService.transcribe('/test/audio.mp3');

      expect(capturedEnv).toBeDefined();
      expect(capturedEnv.HF_ENDPOINT).toBe('https://hf-mirror.com');
      expect(capturedEnv.WHISPER_MODEL).toBe('medium');
      expect(capturedEnv.WHISPER_DEVICE).toBe('cpu');
      expect(capturedEnv.WHISPER_COMPUTE).toBe('float32');
      console.log('[TEST] ✅ 环境变量传递测试通过');
    });
  });

  describe('边界情况', () => {
    it('应该处理特殊字符文件名', () => {
      console.log('[TEST] 测试: 特殊字符文件名');
      
      mockFs.existsSync.mockReturnValue(true);
      mockFs.statSync.mockReturnValue({ size: 1024 } as fs.Stats);

      const result = sttService.validateAudio('/test/音频-测试_01.mp3');
      expect(result.valid).toBe(true);
      
      console.log('[TEST] ✅ 特殊字符文件名测试通过');
    });

    it('应该处理清理失败的情况', async () => {
      console.log('[TEST] 测试: 清理失败处理');
      
      const mockProcess = {
        stdout: { on: jest.fn((event: string, callback: any) => {
          if (event === 'data') {
            callback(Buffer.from(JSON.stringify({ success: true, text: '测试' })));
          }
        }) },
        stderr: { on: jest.fn() },
        on: jest.fn((event: string, callback: any) => {
          if (event === 'close') {
            callback(0);
          }
        }),
      };

      mockSpawn.mockReturnValue(mockProcess as any);
      mockFs.existsSync.mockReturnValue(true);
      mockFs.unlinkSync.mockImplementation(() => {
        throw new Error('Permission denied');
      });

      const result = await sttService.transcribe('/test/audio.mp3');
      expect(result).toBe('测试');
      
      console.log('[TEST] ✅ 清理失败处理测试通过');
    });
  });
});
