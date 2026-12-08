import { Module } from '@nestjs/common';
import { GeminiService } from './gemini.service';
import { AiResponseCacheService } from './ai-response-cache.service';

@Module({
  providers: [GeminiService, AiResponseCacheService],
  exports: [GeminiService, AiResponseCacheService],
})
export class AiModule {}
