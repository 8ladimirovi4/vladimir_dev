import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
} from 'class-validator';
import { DocumentSection, DocumentStatus } from '../../storage/domain.types';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class CreateDocumentDto {
  @ApiPropertyOptional({
    pattern: SLUG_PATTERN.source,
    example: 'about-me',
    description: 'Generated automatically when omitted',
  })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @Matches(SLUG_PATTERN, {
    message: 'slug must be kebab-case (lowercase letters, digits and dashes)',
  })
  slug?: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  content: string;

  @IsEnum(DocumentSection)
  section: DocumentSection;

  @IsOptional()
  @IsEnum(DocumentStatus)
  status?: DocumentStatus;
}
