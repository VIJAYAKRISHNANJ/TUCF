import { Transform } from 'class-transformer';

/** Removes spaces at the start and end of a string field before validation. */
export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/** Upper-cases a string field before validation (e.g. "pro" -> "PRO"). */
export const ToUpperCase = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  );
