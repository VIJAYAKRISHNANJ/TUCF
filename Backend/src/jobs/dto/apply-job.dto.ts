import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Trim } from '../../common/transforms';

export class ApplyJobDto {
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
}
