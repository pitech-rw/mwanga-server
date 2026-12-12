import { IsInt, Min } from 'class-validator';

export class RegisterRiderDto {
  /** Existing user account with type rider (created under Users first). */
  @IsInt()
  @Min(1)
  userId: number;

  /** Fleet owner the rider operates under. */
  @IsInt()
  @Min(1)
  ownerId: number;
}
