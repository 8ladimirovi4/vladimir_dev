import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { AskService } from './ask.service';
import { AskDto } from './dto/ask.dto';

@ApiTags('AI')
@Controller('ai')
export class AskController {
  constructor(private readonly askService: AskService) {}

  @Public()
  @Post('ask')
  @HttpCode(HttpStatus.OK)
  ask(@Body() dto: AskDto) {
    return this.askService.ask(dto);
  }
}
