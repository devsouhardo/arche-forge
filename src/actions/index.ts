import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro:schema';

import { signInEmail, signOutUser, signUpEmail } from '../lib/auth';
import { deleteComment, postComment } from './comment';
import { toggleLike } from './like';
import { submitProject } from './project';
import { closeTestRequest, requestTesting } from './testing';
import { uploadImage } from './upload';

export const server = {
  postComment,
  deleteComment,
  toggleLike,
  submitProject,
  requestTesting,
  closeTestRequest,
  uploadImage,

  signUp: defineAction({
    accept: 'form',
    input: z.object({
      name: z.string().min(1, 'Name is required'),
      email: z.string().email(),
      password: z.string().min(8, 'Password must be at least 8 characters'),
    }),
    handler: async (input, context) => {
      try {
        return await signUpEmail(input, context);
      } catch (error) {
        throw new ActionError({ code: 'BAD_REQUEST', message: (error as Error).message });
      }
    },
  }),

  signIn: defineAction({
    accept: 'form',
    input: z.object({
      email: z.string().email(),
      password: z.string().min(1, 'Password is required'),
    }),
    handler: async (input, context) => {
      try {
        return await signInEmail(input, context);
      } catch (error) {
        throw new ActionError({ code: 'UNAUTHORIZED', message: (error as Error).message });
      }
    },
  }),

  signOut: defineAction({
    accept: 'form',
    handler: async (_input, context) => {
      signOutUser(context);
      return { success: true };
    },
  }),
};
