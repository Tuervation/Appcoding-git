/**
 * OpenAI Client Mock
 * 用于测试时模拟 OpenAI API 调用
 */

export const mockOpenAIChatCompletion = jest.fn();
export const mockOpenAIAudioTranscription = jest.fn();

export const mockOpenAIClient = {
  chat: {
    completions: {
      create: mockOpenAIChatCompletion,
    },
  },
  audio: {
    transcriptions: {
      create: mockOpenAIAudioTranscription,
    },
  },
};

// 重置所有 Mock
export const resetAllMocks = () => {
  mockOpenAIChatCompletion.mockReset();
  mockOpenAIAudioTranscription.mockReset();
};

// 预设成功的 LLM 响应
export const mockLLMSuccessResponse = (result: any) => {
  mockOpenAIChatCompletion.mockResolvedValue({
    choices: [
      {
        message: {
          content: JSON.stringify(result),
        },
      },
    ],
  });
};

// 预设成功的 STT 响应
export const mockSTTSuccessResponse = (text: string) => {
  mockOpenAIAudioTranscription.mockResolvedValue({ text });
};

// 预设错误响应
export const mockLLMErrorResponse = (error: Error) => {
  mockOpenAIChatCompletion.mockRejectedValue(error);
};

export const mockSTTErrorResponse = (error: Error) => {
  mockOpenAIAudioTranscription.mockRejectedValue(error);
};

export default mockOpenAIClient;
