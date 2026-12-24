import { IsString, Length } from 'class-validator';
import { Trim } from '../../common/transforms';

/** The text field sent with the uploaded PDF (multipart/form-data). */
export class AnalyzeResumeDto {
  @Trim()
  @IsString({ message: 'jobDescription is required' })
  @Length(30, 20000, {
    message: 'jobDescription must be 30 to 20000 characters',
  })
  jobDescription: string;
}
