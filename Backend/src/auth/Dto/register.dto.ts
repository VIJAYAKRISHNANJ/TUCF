import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ToLowerCase, Trim } from '../../common/transforms';

export class RegisterDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'name is required' })
  @MaxLength(100)
  name: string;

  @ToLowerCase() // "Asha@Mail.com" and "asha@mail.com" are the same account
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  // bcrypt only uses the first 72 bytes of a password; longer ones would be silently cut.
  @MaxLength(72, { message: 'password must be at most 72 characters' })
  password: string;
}
