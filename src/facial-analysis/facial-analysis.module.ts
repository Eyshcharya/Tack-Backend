// src/facial-analysis/facial-analysis.module.ts
import { Module, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FacialAnalysisController } from './facial-analysis.controller';
import { FacialAnalysisService } from './facial-analysis.service';
import { AnthropicService } from './anthropic.service';
import { OpenAIService } from './openai.service';
import { UsersModule } from '../users/users.module';
import { UploadModule } from '../upload/upload.module';

@Module({
  imports: [forwardRef(() => UsersModule), UploadModule],
  controllers: [FacialAnalysisController],
  providers: [
    FacialAnalysisService,
    {
      provide: AnthropicService,
      useFactory: (
        configService: ConfigService,
      ): AnthropicService | OpenAIService => {
        const provider = (
          configService.get<string>('AI_PROVIDER') ?? 'openai'
        ).toLowerCase();

        if (provider === 'anthropic') {
          return new AnthropicService(configService);
        }

        if (provider === 'openai') {
          return new OpenAIService(configService);
        }

        throw new Error(
          `Unsupported AI_PROVIDER value "${provider}". Expected "openai" or "anthropic".`,
        );
      },
      inject: [ConfigService],
    },
  ],
  exports: [FacialAnalysisService, AnthropicService],
})
export class FacialAnalysisModule {}
