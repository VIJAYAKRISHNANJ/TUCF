import { IsIn, IsString, Matches } from 'class-validator';
import { ToUpperCase } from '../../common/transforms';

export class CreateOrderDto {
  @ToUpperCase()
  @IsIn(['STARTER', 'PRO'], { message: 'plan must be STARTER or PRO' })
  plan: 'STARTER' | 'PRO';
}

/** What Razorpay Checkout hands the browser after a successful payment. */
export class VerifyPaymentDto {
  @IsString()
  @Matches(/^order_\w+$/, { message: 'razorpay_order_id is not valid' })
  razorpay_order_id: string;

  @IsString()
  @Matches(/^pay_\w+$/, { message: 'razorpay_payment_id is not valid' })
  razorpay_payment_id: string;

  @IsString()
  @Matches(/^[a-f0-9]{64}$/, { message: 'razorpay_signature is not valid' })
  razorpay_signature: string;
}
