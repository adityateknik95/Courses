import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdateProgressDto {
  @IsInt()
  @Min(0)
  @Max(24 * 3600)
  positionSec: number;

  @IsOptional()
  @IsBoolean()
  completed?: boolean;
}

export class QuizAttemptDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  answers: number[];
}
