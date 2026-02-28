// src/prisma/prisma.service.ts
// Prisma Service for NestJS - Prisma v7 with PostgreSQL

import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    // Create the PostgreSQL adapter with the database URL
    const adapter = new PrismaPg({
      connectionString: process.env.DATABASE_URL,
    });

    // Initialize PrismaClient with the adapter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    super({ adapter });
  }
}
