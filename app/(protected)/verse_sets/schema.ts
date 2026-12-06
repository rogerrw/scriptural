import * as z from 'zod';

export const VERSE_SET_NAME_MAX_LENGTH = 500;

export const VerseSetSchema = z.object({
  userId: z.string({
    message: 'User id is required',
  }),
  name: z.string().max(VERSE_SET_NAME_MAX_LENGTH),
});
