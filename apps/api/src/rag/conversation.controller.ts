import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { ConversationService } from './conversation.service';
import { DeleteConversationsDto } from './dto/delete-conversations.dto';

@ApiTags('AI')
@Controller('ai/conversations')
export class ConversationController {
  constructor(private readonly conversations: ConversationService) {}

  @Public()
  @Post('delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Body() dto: DeleteConversationsDto): void {
    this.conversations.deleteMany(dto.conversationIds);
  }
}
