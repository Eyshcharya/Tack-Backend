// src/auth/strategies/jwt.strategy.ts
import { Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { PrismaService } from '../../prisma/prisma.service';

// JWT Payload interface - index signature required for jsonwebtoken compatibility
export interface JwtPayload {
  sub: string; // User ID
  email: string;
  username: string;
  iat?: number; // Issued at
  exp?: number; // Expiration
  [key: string]: string | number | undefined;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private configService: ConfigService,
    private usersService: UsersService,
    private prisma: PrismaService,
  ) {
    super({
      // Extract JWT from Authorization header as Bearer token
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      // Don't ignore expiration - reject expired tokens
      ignoreExpiration: false,
      // Secret key for verification
      secretOrKey: configService.get<string>('JWT_SECRET')!,
    });
  }

  /**
   * This method is called after the token is verified
   * The return value is attached to request.user
   */
  async validate(payload: JwtPayload) {
    // Optionally fetch user from database to ensure they still exist
    const user = await this.usersService.findById(payload.sub);

    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }

    // Check if user is banned
    if (user.isBanned) {
      if (user.banExpiresAt && new Date(user.banExpiresAt) < new Date()) {
        // Auto-unban expired temporary bans
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            isBanned: false,
            bannedAt: null,
            banReason: null,
            banExpiresAt: null,
            bannedBy: null,
          },
        });
      } else {
        throw new ForbiddenException(
          `Your account has been banned. Reason: ${user.banReason || 'No reason provided'}`,
        );
      }
    }

    // Return user info that will be available in request.user
    return {
      id: payload.sub,
      email: payload.email,
      username: payload.username,
      role: user.role,
    };
  }
}
