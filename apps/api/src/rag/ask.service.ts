import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AskDto } from './dto/ask.dto';

@Injectable()
export class AskService {
  private readonly logger = new Logger(AskService.name);

  ask({ question, conversationId }: AskDto) {
    if (process.env.NODE_ENV !== 'production') {
      this.logger.log(JSON.stringify({ question }));
    }

    return {
      answer: 'Test response from NestJS.',
      sources: [],
      conversationId: conversationId ?? randomUUID(),
    };
  }
}
