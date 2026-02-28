// src/users/users.module.ts
import { Module, forwardRef } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { UploadModule } from '../upload/upload.module';
import { FacialAnalysisModule } from '../facial-analysis/facial-analysis.module';

@Module({
  imports: [UploadModule, forwardRef(() => FacialAnalysisModule)],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
