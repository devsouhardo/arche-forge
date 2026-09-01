import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro:schema';

import { signInEmail, signOutUser, signUpEmail } from '../lib/auth';
import { adminFlagProject, resolveReport } from './admin';
import { toggleBookmark } from './bookmark';
import { trackProjectClick } from './click';
import { deleteComment, postComment } from './comment';
import { toggleFollow } from './follow';
import { toggleLike } from './like';
import { submitProject } from './project';
import { updateProfile } from './profile';
import { reportContent } from './report';
import { closeTestRequest, requestTesting, submitTestReport } from './testing';
import { uploadImage } from './upload';
import { postWipUpdate } from './wip';

export const server = {
  adminFlagProject,
  resolveReport,
  postComment,
  deleteComment,
  trackProjectClick,
  toggleLike,
  toggleBookmark,
  toggleFollow,
  submitProject,
  updateProfile,
  reportContent,
  requestTesting,
  closeTestRequest,
  submitTestReport,
  uploadImage,
  postWipUpdate,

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
