import { z } from 'zod';

export const loginSchema = z.object({
  persona: z.string().min(1, 'Please select a persona role'),
  userId: z.string().min(1, 'User ID is required'),
  password: z.string().min(1, 'Password or access credential is required'),
  rememberMe: z.boolean().default(false),
});

export type LoginFormData = z.infer<typeof loginSchema>;

