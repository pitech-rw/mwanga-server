import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { configureSwagger } from './configure-swagger.js';
import { HttpExceptionFilter } from './errors/http-exception.filter.js';
import { NEXT_CURSOR_HEADER } from './pagination/pagination.js';
import { validationExceptionFactory } from './validation/validation-exception.factory.js';

export function configureApp(app: INestApplication) {
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableCors({
    origin: true,
    credentials: true,
    // Browsers hide non-standard response headers from scripts unless they are exposed.
    exposedHeaders: [NEXT_CURSOR_HEADER],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      stopAtFirstError: true,
      exceptionFactory: validationExceptionFactory,
    }),
  );
  configureSwagger(app);
}
