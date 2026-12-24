import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './setup-app';

async function bootstrap() {
  // rawBody: keep the exact bytes of each request too, so the payment
  // webhook can check its signature (Phase 25).
  const app = await NestFactory.create(AppModule, { rawBody: true });
  configureApp(app); // helmet + CORS (Phase 26)

  // API docs at /api. Off in production unless SWAGGER=true: a full map of
  // the API helps attackers more than users there.
  if (process.env.NODE_ENV !== 'production' || process.env.SWAGGER === 'true') {
    const config = new DocumentBuilder()
      .setTitle('TUCF API')
      .setDescription('Jobs, resumes, ATS, portfolio, roadmaps and plans')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api', app, SwaggerModule.createDocument(app, config));
  }

  await app.listen(Number(process.env.PORT) || 3000);
}
void bootstrap();
