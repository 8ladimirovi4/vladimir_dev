import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  GatewayTimeoutException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RagIndexService } from './rag-index.service';
import { RagIndexDto } from './dto/rag-index.dto';
import { RagRetrievalService } from './rag-retrieval.service';
import { RagSearchDto } from './dto/rag-search.dto';

@ApiBearerAuth('access-token')
@ApiTags('RAG indexing')
@Controller('rag')
export class RagController {
  constructor(
    private readonly indexer: RagIndexService,
    private readonly retrieval: RagRetrievalService,
  ) {}

  @Post('index')
  @HttpCode(HttpStatus.OK)
  index(@Body() dto: RagIndexDto) {
    return this.indexer.index(dto);
  }

  @Delete('index/documents/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  unindex(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.indexer.unindex(id);
  }

  @Post('search')
  @HttpCode(HttpStatus.OK)
  async search(@Body() dto: RagSearchDto) {
    const signal = AbortSignal.timeout(40_000);
    try {
      const snapshot = await this.retrieval.loadPublishedSnapshot(signal);
      const results = await this.retrieval.search(
        dto.query,
        snapshot,
        signal,
        dto.limit,
      );
      await this.retrieval.assertSnapshotCurrent(snapshot.revision, signal);
      return { results };
    } catch (error) {
      if (signal.aborted)
        throw new GatewayTimeoutException('RAG search timed out');
      throw error;
    }
  }
}
