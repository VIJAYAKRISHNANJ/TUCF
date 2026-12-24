import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsNotIn,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ToLowerCase, Trim } from '../../common/transforms';

/** Words a slug can't be: they look like site pages, not people. */
export const RESERVED_SLUGS = [
  'admin',
  'api',
  'app',
  'dashboard',
  'edit',
  'help',
  'login',
  'logout',
  'new',
  'portfolio',
  'register',
  'settings',
  'support',
  'www',
];

/**
 * Links are shown on a public page, so only http(s) is allowed: a
 * "javascript:" link would run code in every visitor's browser.
 */
const HTTP_URL = { protocols: ['http', 'https'], require_protocol: true };

export class PortfolioProjectDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Each project needs a name' })
  @MaxLength(100)
  name: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @Trim()
  @IsOptional()
  @IsUrl(HTTP_URL, {
    message: 'A project link must start with http:// or https://',
  })
  @MaxLength(300)
  url?: string;
}

export class PortfolioLinkDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Each link needs a label' })
  @MaxLength(40)
  label: string;

  @Trim()
  @IsUrl(HTTP_URL, { message: 'A link must start with http:// or https://' })
  @MaxLength(300)
  url: string;
}

export class SavePortfolioDto {
  @ToLowerCase()
  @IsString()
  @Length(3, 40, { message: 'The address must be 3 to 40 characters' })
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message:
      'The address can use letters, digits and single hyphens, not at the start or end',
  })
  @IsNotIn(RESERVED_SLUGS, { message: 'That address is reserved' })
  slug: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'displayName is required' })
  @MaxLength(80)
  displayName: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  headline?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => PortfolioProjectDto)
  projects?: PortfolioProjectDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => PortfolioLinkDto)
  links?: PortfolioLinkDto[];
}
