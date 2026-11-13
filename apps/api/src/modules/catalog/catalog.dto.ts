import { CourseLevel, LessonType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class ListCoursesQuery {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  query?: string;

  /** Category slug */
  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsEnum(CourseLevel)
  level?: CourseLevel;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize = 20;
}

export class CreateCourseDto {
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  description?: string;

  /** Price in paise. 0 = free. */
  @IsInt()
  @Min(0)
  pricePaise: number;

  @IsOptional()
  @IsEnum(CourseLevel)
  level?: CourseLevel;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  language?: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;
}

export class UpdateCourseDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  pricePaise?: number;

  @IsOptional()
  @IsEnum(CourseLevel)
  level?: CourseLevel;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  language?: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsString()
  thumbnailUrl?: string;
}

export class CreateSectionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title: string;
}

export class CreateLessonDto {
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title: string;

  @IsEnum(LessonType)
  type: LessonType;

  @IsOptional()
  @IsBoolean()
  isPreview?: boolean;

  /** Markdown body for ARTICLE lessons. */
  @IsOptional()
  @IsString()
  @MaxLength(100_000)
  body?: string;
}
