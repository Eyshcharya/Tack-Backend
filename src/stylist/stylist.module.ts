// src/stylist/stylist.module.ts
import { Module } from '@nestjs/common';
import { StylistController } from './stylist.controller';
import { StylistService } from './stylist.service';
import { FacialAnalysisModule } from '../facial-analysis/facial-analysis.module';

@Module({
  imports: [FacialAnalysisModule],
  controllers: [StylistController],
  providers: [StylistService],
  exports: [StylistService],
})
export class StylistModule {}
