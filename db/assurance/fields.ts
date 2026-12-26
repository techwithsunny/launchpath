import { z } from 'zod';

const text = (minimum: number, maximum: number) =>
  z
    .string()
    .trim()
    .min(minimum, `write at least ${minimum} characters`)
    .max(maximum, `keep it under ${maximum} characters`);

export const id = z.string().min(1, 'choose one').max(200);
export const optionalId = z
  .string()
  .max(200)
  .optional()
  .transform((value) => value || null);
export const ids = z
  .array(id)
  .max(200)
  .default([])
  .transform((values) => [...new Set(values)]);
export const version = z.coerce.number().int().nonnegative();
export const label = text(2, 160);
export const title = text(4, 200);
export const statement = text(8, 2000);
export const optionalText = z
  .string()
  .trim()
  .max(2000, 'keep it under 2000 characters')
  .optional()
  .transform((value) => value || null);
export const day = z.iso.date('use a real date');
export const optionalDay = z
  .union([z.literal(''), day])
  .optional()
  .transform((value) => value || null);
export const count = (maximum = 1_000_000) =>
  z.coerce
    .number('use a whole number')
    .int('use a whole number')
    .min(0, 'use zero or more')
    .max(maximum, `use ${maximum} or less`);
export const flag = z
  .literal('on')
  .optional()
  .transform((value) => value === 'on');

/** One entry per line. */
export const lines = (minimum: number, message: string) =>
  z
    .string()
    .max(8000, 'keep it under 8000 characters')
    .transform((value) =>
      value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    )
    .refine((value) => value.length >= minimum, message)
    .refine((value) => value.length <= 40, 'use 40 lines or fewer');
