import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Logger } from "@nestjs/common";
import { AppModule } from "./app.module.js";
import { AppExceptionFilter } from "./shared/filter/app-exception.filter.js";

const PORT = process.env.PORT || 3000;

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new AppExceptionFilter());
  await app.listen(PORT);
  new Logger("Bootstrap").log(`Server running on port ${PORT}`);
}

bootstrap();
