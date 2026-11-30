import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';

export class CompleteSwapDto {
  @ApiPropertyOptional({
    description: 'Override swapper recorded on the swap (must be a valid swapper user)',
    example: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  swapperId?: number;
}
