import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './auth.guard';
import { RegisterDto } from './Dto/register.dto';
import { LoginDto } from './Dto/login.dto';
import type { AuthenticatedRequest } from './authenticated-user';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  register(@Body() body: RegisterDto) {
    return this.authService.register(body.name, body.email, body.password);
  }

  // Brute-force protection: at most 5 login attempts per minute from one address,
  // stricter than the global limit set in AppModule. Further attempts get 429.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  login(@Body() body: LoginDto) {
    return this.authService.login(body.email, body.password);
  }

  // The logged-in user's own profile. JwtStrategy.validate() loads it from the
  // database without the password, so a deleted user's token stops working.
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('me')
  me(@Req() req: AuthenticatedRequest) {
    return req.user;
  }
}
