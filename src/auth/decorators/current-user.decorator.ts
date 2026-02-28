// src/auth/decorators/current-user.decorator.ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

// User type from JWT payload
export interface CurrentUserPayload {
  id: string;
  email: string;
  username: string;
  role: 'USER' | 'ADMIN';
}

/**
 * Custom decorator to extract the current user from the request
 * Usage: @CurrentUser() user: CurrentUserPayload
 */
export const CurrentUser = createParamDecorator(
  (
    data: keyof CurrentUserPayload | undefined,
    ctx: ExecutionContext,
  ): CurrentUserPayload | any => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as CurrentUserPayload;

    // If a specific property is requested, return just that
    if (data) {
      return user?.[data];
    }

    // Otherwise return the whole user object
    return user;
  },
);
