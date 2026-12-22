import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      // The login route's ThrottlerGuard needs the throttler's settings and store.
      imports: [
        ThrottlerModule.forRoot([{ name: 'login', ttl: 60_000, limit: 5 }]),
      ],
      controllers: [AuthController],
      // Stand-in AuthService: the controller test checks wiring, not login logic.
      providers: [
        {
          provide: AuthService,
          useValue: { register: jest.fn(), login: jest.fn() },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
