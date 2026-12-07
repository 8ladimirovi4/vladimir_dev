import { Module } from '@nestjs/common';
import { AskController } from './ask.controller';
import { AskService } from './ask.service';
import { AiModule } from '../ai/ai.module';
import { QdrantModule } from './vector-store/qdrant.module';
import { RagController } from './rag.controller';
import { RagIndexService } from './rag-index.service';

@Module({
  imports: [AiModule, QdrantModule],
  controllers: [AskController, RagController],
  providers: [AskService, RagIndexService],
  exports: [RagIndexService],
})
export class RagModule {}
