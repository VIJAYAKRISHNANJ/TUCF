import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Trim } from '../../common/transforms';

export class LoginDto {
  @Trim()
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(254)
  email: string;

  // No minimum length here: login should never reveal the password rules.
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  @MaxLength(72)
  password: string;
}
