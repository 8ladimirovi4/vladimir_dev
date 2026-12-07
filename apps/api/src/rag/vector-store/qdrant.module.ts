import { Module } from '@nestjs/common';
import { QdrantService } from './qdrant.service';
import { QdrantVectorStore } from './qdrant-vector-store';
import { VECTOR_STORE } from './vector-store.port';

@Module({
  providers: [
    QdrantService,
    QdrantVectorStore,
    { provide: VECTOR_STORE, useExisting: QdrantVectorStore },
  ],
  exports: [QdrantService, VECTOR_STORE],
})
export class QdrantModule {}
