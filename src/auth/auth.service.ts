// src/auth/auth.service.ts
import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { RegisterDto, LoginDto } from './dto';
import * as bcrypt from 'bcrypt';
import { User } from '@prisma/client';
import type { StringValue } from 'ms';
import { JwtPayload } from './strategies/jwt.strategy';

// Number of salt rounds for bcrypt
const SALT_ROUNDS = 10;

// Type for user response (excludes sensitive data)
export type SafeUser = Omit<User, 'passwordHash'>;

// Token response type
export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

// Login response type
export interface LoginResponse extends TokenResponse {
  user: SafeUser;
}

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {}

  /**
   * Register a new user
   */
  async register(dto: RegisterDto): Promise<SafeUser> {
    // Check if email is already taken
    const emailExists = await this.usersService.isEmailTaken(dto.email);
    if (emailExists) {
      throw new ConflictException('An account with this email already exists');
    }

    // Check if username is already taken
    const usernameExists = await this.usersService.isUsernameTaken(
      dto.username,
    );
    if (usernameExists) {
      throw new ConflictException('This username is already taken');
    }

    // Hash the password
    const passwordHash = await this.hashPassword(dto.password);

    try {
      // Create the user
      const user = await this.usersService.create({
        email: dto.email,
        username: dto.username,
        passwordHash,
        displayName: dto.displayName,
      });

      // Return user without password hash
      return this.excludePassword(user);
    } catch (error) {
      console.error('Registration error:', error);
      throw new InternalServerErrorException(
        'An error occurred during registration. Please try again.',
      );
    }
  }

  /**
   * Login user and return tokens
   */
  async login(dto: LoginDto): Promise<LoginResponse> {
    // Validate credentials
    const user = await this.validateUser(dto.email, dto.password);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Check if user is banned
    const fullUser = await this.usersService.findByEmail(dto.email);
    if (fullUser && fullUser.isBanned) {
      // Auto-unban if temporary ban has expired
      if (fullUser.banExpiresAt && new Date(fullUser.banExpiresAt) < new Date()) {
        await this.usersService.updateProfile(fullUser.id, {});
        // Clear ban fields via direct prisma update
        await this.clearBan(fullUser.id);
      } else {
        throw new ForbiddenException(
          `Your account has been banned. Reason: ${fullUser.banReason || 'No reason provided'}`,
        );
      }
    }

    // Generate tokens
    const tokens = await this.generateTokens(user);

    return {
      ...tokens,
      user,
    };
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshTokens(refreshToken: string): Promise<TokenResponse> {
    try {
      // Verify the refresh token
      const payload = await this.jwtService.verifyAsync<JwtPayload>(
        refreshToken,
        {
          secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        },
      );

      // Check if user still exists
      const user = await this.usersService.findById(payload.sub);

      if (!user) {
        throw new UnauthorizedException('User no longer exists');
      }

      // Check if user is banned
      if (user.isBanned) {
        if (user.banExpiresAt && new Date(user.banExpiresAt) < new Date()) {
          await this.clearBan(user.id);
        } else {
          throw new ForbiddenException(
            `Your account has been banned. Reason: ${user.banReason || 'No reason provided'}`,
          );
        }
      }

      // Generate new tokens
      const safeUser = this.excludePassword(user);
      return this.generateTokens(safeUser);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new UnauthorizedException(
          'Refresh token has expired. Please login again.',
        );
      }
      if (error.name === 'JsonWebTokenError') {
        throw new UnauthorizedException('Invalid refresh token');
      }
      throw new UnauthorizedException('Could not refresh tokens');
    }
  }

  /**
   * Validate user credentials
   */
  async validateUser(
    email: string,
    password: string,
  ): Promise<SafeUser | null> {
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      return null;
    }

    const isPasswordValid = await this.comparePasswords(
      password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      return null;
    }

    return this.excludePassword(user);
  }

  /**
   * Generate access and refresh tokens
   */
  private async generateTokens(user: SafeUser): Promise<TokenResponse> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      username: user.username,
    };

    const [accessToken, refreshToken] = await Promise.all([
      // Access token - short lived
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: this.configService.get<StringValue>(
          'JWT_EXPIRES_IN',
          '15m',
        ),
      }),
      // Refresh token - longer lived
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.configService.get<StringValue>(
          'JWT_REFRESH_EXPIRES_IN',
          '7d',
        ),
      }),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }

  /**
   * Hash a plain text password
   */
  private async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
  }

  /**
   * Compare a plain text password with a hash
   */
  private async comparePasswords(
    plainPassword: string,
    hashedPassword: string,
  ): Promise<boolean> {
    return bcrypt.compare(plainPassword, hashedPassword);
  }

  /**
   * Remove password hash from user object
   */
  private excludePassword(user: User): SafeUser {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, ...safeUser } = user;
    return safeUser;
  }

  /**
   * Clear ban fields for an expired temporary ban
   */
  private async clearBan(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        isBanned: false,
        bannedAt: null,
        banReason: null,
        banExpiresAt: null,
        bannedBy: null,
      },
    });
  }
}
