import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

/** Only operational metadata is editable; status and money move through the swap workflow / ledger. */
export class UpdateSwapDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  swapperId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
