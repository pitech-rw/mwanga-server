import { type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configureSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Mwanga API')
    .setDescription('Battery swap and fleet management REST API')
    .setVersion('0.0.1')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Obtain a token from POST /auth/login',
      },
      'JWT-auth',
    )
    .addTag('App', 'Root and health checks')
    .addTag('Auth', 'Sign in, current profile (GET/PATCH /auth/me), and password reset')
    .addTag(
      'Batteries',
      'Battery inventory. **GET /batteries/serial/:serial** resolves a pack by barcode; use for incoming pack confirmation before **POST /swaps/assign**.',
    )
    .addTag('Bikes')
    .addTag('Owners', 'Fleet buyers — wallet, bikes, and riders')
    .addTag('Cards', 'NFC cards')
    .addTag('Roles')
    .addTag(
      'Stations',
      'Swap stations. **GET /stations/:id/available-batteries** lists shelf packs for the operator assign flow.',
    )
    .addTag(
      'Swaps',
      [
        'Operator flow (operator-read SOC, not BMS): serial lookup → available batteries',
        '→ **POST /swaps/assign** (`incomingSoc`, provisional fee)',
        '→ **POST /swaps/:id/battery-percentage** (`file` + `outgoingSoc`, final fee)',
        '→ complete steps. Env: **SWAP_FULL_BATTERY_FEE**, **SWAP_MAX_INCOMING_SOC** (README).',
      ].join(' '),
    )
    .addTag('Users')
    .addTag('Wallets')
    .addTag('Company accounts', 'Company bank accounts (assets) for float collection')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    jsonDocumentUrl: 'api/docs-json',
  });
}
