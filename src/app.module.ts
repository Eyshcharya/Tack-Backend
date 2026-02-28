// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { SupabaseModule } from './supabase/supabase.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { StitchesModule } from './stitches/stitches.module';
import { CommentsModule } from './comments/comments.module';
import { ReactionsModule } from './reactions/reactions.module';
import { TagsModule } from './tags/tags.module';
import { ReportsModule } from './reports/reports.module';
import { FacialAnalysisModule } from './facial-analysis/facial-analysis.module';
import { SupportModule } from './support/support.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AdminModule } from './admin/admin.module';
import { StylistModule } from './stylist/stylist.module';

@Module({
  imports: [
    // Load environment variables globally
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // Database
    PrismaModule,
    SupabaseModule,

    // Feature modules
    AuthModule,
    UsersModule,
    StitchesModule,
    CommentsModule,
    ReactionsModule,
    TagsModule,
    ReportsModule,
    FacialAnalysisModule,
    SupportModule,
    NotificationsModule,
    AdminModule,
    StylistModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
