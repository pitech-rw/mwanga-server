import { IsInt, IsOptional, Min } from 'class-validator';

export class IssueInventoryBikeDto {
  @IsInt()
  @Min(1)
  ownerId: number;

  /** Battery (id) from warehouse stock to mount on the bike as it is issued. Required to assign a rider. */
  @IsOptional()
  @IsInt()
  @Min(1)
  batteryId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  userId?: number;
}
