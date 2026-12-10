import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsString, IsUUID, Matches, ValidateIf } from 'class-validator';

const MAX_QUESTION_LENGTH = 500;
const QUESTION_LENGTH_PATTERN = new RegExp(
  `^.{1,${MAX_QUESTION_LENGTH}}$`,
  'su',
);
const ASK_LOCALES = ['en', 'ru'] as const;

export class AskDto {
  @ApiProperty({ minLength: 1, maxLength: MAX_QUESTION_LENGTH })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(QUESTION_LENGTH_PATTERN, {
    message: `question must contain between 1 and ${MAX_QUESTION_LENGTH} characters`,
  })
  question: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsUUID('4')
  conversationId?: string;

  @ApiPropertyOptional({ enum: [...ASK_LOCALES] })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsIn(ASK_LOCALES)
  locale?: (typeof ASK_LOCALES)[number];
}
