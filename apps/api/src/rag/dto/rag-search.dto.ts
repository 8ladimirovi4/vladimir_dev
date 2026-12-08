import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsString,
  Max,
  Min,
  Matches,
  ValidateIf,
} from 'class-validator';

export class RagSearchDto {
  @ApiProperty({ minLength: 1, maxLength: 500 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(new RegExp('^.{1,500}$', 'su'))
  query: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 20 })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}
