export class GeminiRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super('Gemini request budget is exhausted');
    this.name = 'GeminiRateLimitError';
  }
}

export class GeminiUnavailableError extends Error {
  constructor(public readonly statusCode?: number) {
    super('Gemini service is unavailable');
    this.name = 'GeminiUnavailableError';
  }
}

export class GeminiGenerationError extends Error {
  constructor(public readonly finishReason?: string) {
    super('Gemini could not generate a usable answer');
    this.name = 'GeminiGenerationError';
  }
}
