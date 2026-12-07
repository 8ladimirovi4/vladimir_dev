import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RagIndexService } from './rag-index.service';
import { RagIndexDto } from './dto/rag-index.dto';

@ApiBearerAuth('access-token')
@ApiTags('RAG indexing')
@Controller('rag')
export class RagController {
  constructor(private readonly indexer: RagIndexService) {}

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
}
