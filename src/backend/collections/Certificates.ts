import type { CollectionConfig } from 'payload'
import { isAdmin, isLearnerOwnerOrAdmin } from './access'

export const Certificates: CollectionConfig = {
  slug: 'certificates',
  admin: {
    useAsTitle: 'certificateCode',
    defaultColumns: [
      'certificateCode',
      'learner',
      'courseTitle',
      'completionPercent',
      'quizScorePercent',
      'issuedAt',
    ],
  },
  access: {
    // Only server-side verified issuance or admins can create/modify certificates
    create: isAdmin,
    read: isLearnerOwnerOrAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'certificateCode',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'learner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'courseSlug',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'courseTitle',
      type: 'text',
      required: true,
    },
    {
      name: 'completionPercent',
      type: 'number',
      required: true,
      min: 0,
      max: 100,
    },
    {
      name: 'quizScorePercent',
      type: 'number',
      required: true,
      min: 0,
      max: 100,
    },
    {
      name: 'requiredCompletionPercent',
      type: 'number',
      required: true,
    },
    {
      name: 'requiredQuizScorePercent',
      type: 'number',
      required: true,
    },
    {
      name: 'issuedAt',
      type: 'date',
      required: true,
    },
  ],
  timestamps: true,
}
