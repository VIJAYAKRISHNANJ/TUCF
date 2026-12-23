import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Trim } from '../../common/transforms';

// Every text field is optional and capped, so a half-filled resume can be
// autosaved, but nobody can store megabytes in one field.

export class PersonalDto {
  @IsOptional() @IsString() @MaxLength(100) fullName?: string;
  @IsOptional() @IsString() @MaxLength(150) headline?: string;
  @IsOptional() @IsString() @MaxLength(254) email?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(100) location?: string;
  @IsOptional() @IsString() @MaxLength(300) website?: string;
}

export class EducationDto {
  @IsOptional() @IsString() @MaxLength(150) school?: string;
  @IsOptional() @IsString() @MaxLength(150) degree?: string;
  @IsOptional() @IsString() @MaxLength(30) start?: string;
  @IsOptional() @IsString() @MaxLength(30) end?: string;
  @IsOptional() @IsString() @MaxLength(1000) details?: string;
}

export class ExperienceDto {
  @IsOptional() @IsString() @MaxLength(150) company?: string;
  @IsOptional() @IsString() @MaxLength(150) role?: string;
  @IsOptional() @IsString() @MaxLength(30) start?: string;
  @IsOptional() @IsString() @MaxLength(30) end?: string;
  @IsOptional() @IsString() @MaxLength(2000) details?: string;
}

export class ProjectDto {
  @IsOptional() @IsString() @MaxLength(150) name?: string;
  @IsOptional() @IsString() @MaxLength(300) link?: string;
  @IsOptional() @IsString() @MaxLength(1000) details?: string;
}

export class ResumeSectionsDto {
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => PersonalDto)
  personal?: PersonalDto;

  @IsOptional() @IsString() @MaxLength(2000) summary?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => EducationDto)
  education?: EducationDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ExperienceDto)
  experience?: ExperienceDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  skills?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ProjectDto)
  projects?: ProjectDto[];
}

export class CreateResumeDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'title is required' })
  @MaxLength(100)
  title: string;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ResumeSectionsDto)
  sections?: ResumeSectionsDto;
}

/** PATCH: send the title, the sections, or both. Sections are replaced whole (autosave sends them all). */
export class UpdateResumeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'title cannot be empty' })
  @MaxLength(100)
  title?: string;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ResumeSectionsDto)
  sections?: ResumeSectionsDto;
}
