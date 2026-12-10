import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import type { SignOptions } from 'jsonwebtoken';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RefreshTokenBlacklistService } from './refresh-token-blacklist.service';

@Module({
  imports: [
    ConfigModule,
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            ttl: positiveIntegerOrDefault(
              config.get<string>('AUTH_THROTTLE_TTL_MS'),
              60_000,
            ),
            limit: positiveIntegerOrDefault(
              config.get<string>('AUTH_THROTTLE_LIMIT'),
              10,
            ),
            blockDuration: 0,
          },
        ],
      }),
    }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET_KEY'),
        signOptions: {
          expiresIn: (config.get<string>('TOKEN_EXPIRE_TIME') ??
            '15m') as NonNullable<SignOptions['expiresIn']>,
          algorithm: 'HS256' as const,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, RefreshTokenBlacklistService],
  exports: [AuthService],
})
export class AuthModule {}

function positiveIntegerOrDefault(
  value: string | undefined,
  defaultValue: number,
): number {
  const parsedValue = Number(value);
  return Number.isSafeInteger(parsedValue) && parsedValue > 0
    ? parsedValue
    : defaultValue;
}
