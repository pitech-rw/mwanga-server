import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/** Body for **POST /swaps/nfc-tap**: the token read from the rider's NFC card. */
export class NfcTapDto {
  @ApiProperty({
    description: 'Token read from the tapped NFC card (`NfcCard.token`).',
    example: '04A2B3C4D5E680',
    minLength: 1,
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  nfcToken: string;
}
