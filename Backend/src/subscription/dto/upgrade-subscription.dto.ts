import { IsIn } from 'class-validator';
import { ToUpperCase } from '../../common/transforms';

export class UpgradeSubscriptionDto {
  @ToUpperCase()
  @IsIn(['STARTER', 'PRO'], { message: 'plan must be STARTER or PRO' })
  plan: 'STARTER' | 'PRO';
}
