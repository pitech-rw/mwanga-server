import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/** Bike registered against a new owner (ownerId is set server-side). */
export class CreateOwnerBikeDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  plateNumber?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  chassisNumber: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  model: string;
}