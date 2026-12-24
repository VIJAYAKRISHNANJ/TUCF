import { IsBoolean } from 'class-validator';

export class SetStepDto {
  @IsBoolean({ message: 'done must be true or false' })
  done: boolean;
}
