import { Module } from '@nestjs/common';
import { AskController } from './ask.controller';
import { AskService } from './ask.service';
import { AiModule } from '../ai/ai.module';
import { QdrantModule } from './vector-store/qdrant.module';
import { RagController } from './rag.controller';
import { RagIndexService } from './rag-index.service';
import { RagRetrievalService } from './rag-retrieval.service';
import { LexicalSearchService } from './lexical-search.service';
import { HybridMergeService } from './hybrid-merge.service';
import { RerankService } from './rerank.service';
import { ConversationService } from './conversation.service';
import { ConversationController } from './conversation.controller';

@Module({
  imports: [AiModule, QdrantModule],
  controllers: [AskController, RagController, ConversationController],
  providers: [
    AskService,
    RagIndexService,
    RagRetrievalService,
    LexicalSearchService,
    HybridMergeService,
    RerankService,
    ConversationService,
  ],
  exports: [RagIndexService],
})
export class RagModule {}
