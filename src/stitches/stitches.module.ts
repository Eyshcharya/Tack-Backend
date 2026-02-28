// src/stitches/stitches.module.ts
import { Module, forwardRef } from '@nestjs/common';
import { StitchesController } from './stitches.controller';
import { StitchesService } from './stitches.service';
import { UploadModule } from '../upload/upload.module';
import { ReactionsModule } from '../reactions/reactions.module';
import { TagsModule } from '../tags/tags.module';

@Module({
  imports: [UploadModule, forwardRef(() => ReactionsModule), TagsModule],
  controllers: [StitchesController],
  providers: [StitchesService],
  exports: [StitchesService],
})
export class StitchesModule {}
