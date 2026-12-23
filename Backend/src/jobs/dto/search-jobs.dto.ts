import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Trim } from '../../common/transforms';

/** Query string of GET /jobs/search?q=react&location=chennai&page=1 */
export class SearchJobsDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'q (what to search for) is required' })
  @MaxLength(100)
  q: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  location?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page must be a whole number' })
  @Min(1)
  @Max(100)
  page?: number;
}
