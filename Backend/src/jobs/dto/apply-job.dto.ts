import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { Trim } from '../../common/transforms';

/** A job as the search returns it; the body of POST /jobs/save and /jobs/apply. */
export class JobRefDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'jobId is required' })
  @MaxLength(100)
  jobId: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'title is required' })
  @MaxLength(300)
  title: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'company is required' })
  @MaxLength(300)
  company: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  location?: string;

  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'redirectUrl must be an http(s) link' },
  )
  @MaxLength(2000)
  redirectUrl?: string;
}

export class SaveJobDto extends JobRefDto {}
export class ApplyJobDto extends JobRefDto {}
