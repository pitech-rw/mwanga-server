import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export const TRANSFER_MAX_ITEMS = 200;

export class TransferInventoryDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(TRANSFER_MAX_ITEMS)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  itemIds: number[];

  @IsInt()
  @Min(1)
  toWarehouseId: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
