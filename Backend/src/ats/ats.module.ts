import { Module } from '@nestjs/common';
import { AtsController } from './ats.controller';
import { AtsService } from './ats.service';
import { PdfTextService } from './pdf-text.service';

@Module({
  controllers: [AtsController],
  providers: [AtsService, PdfTextService],
})
export class AtsModule {}
