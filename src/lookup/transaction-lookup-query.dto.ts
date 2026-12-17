import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class TransactionLookupQueryDto {
  @ApiProperty({
    description:
      'A top-up receipt number (TU-…), sale number (SL-…), ledger reference (ltx_…), or the mobile money, bank or cash receipt reference recorded with a payment. Case does not matter for TU, SL and ltx_.',
    example: 'TU-2026-000026',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 100)
  q!: string;
}
