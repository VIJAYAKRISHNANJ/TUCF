import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ToLowerCase } from '../../common/transforms';

export class LoginDto {
  @ToLowerCase() // "Asha@Mail.com" and "asha@mail.com" are the same account
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(254)
  email: string;

  // No minimum length here: login should never reveal the password rules.
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  @MaxLength(72)
  password: string;
}
