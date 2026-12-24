import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Req,
  UseGuards,
  type RawBodyRequest,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-user';
import { CreateOrderDto, VerifyPaymentDto } from './dto/payment.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  /** Plan prices in paise; public so the pricing page can show them. */
  @Get('prices')
  prices() {
    return { currency: 'INR', ...this.payments.prices() };
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('order')
  createOrder(@Req() req: AuthenticatedRequest, @Body() body: CreateOrderDto) {
    return this.payments.createOrder(req.user, body.plan);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('verify')
  @HttpCode(200)
  verify(@Req() req: AuthenticatedRequest, @Body() body: VerifyPaymentDto) {
    return this.payments.verifyCheckout(
      req.user.id,
      body.razorpay_order_id,
      body.razorpay_payment_id,
      body.razorpay_signature,
    );
  }

  /**
   * Called by Razorpay, not by a browser: no login, the signature is the
   * proof. Needs the raw request body (main.ts: rawBody: true).
   */
  @Post('webhook')
  @HttpCode(200)
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string | undefined,
  ) {
    return this.payments.handleWebhook(req.rawBody, signature);
  }
}
