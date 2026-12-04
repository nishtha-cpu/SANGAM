import type { CollectionConfig } from 'payload'
import { createFolderField, createTagField } from 'payload'
import { isAdmin, isLearnerOrAdmin } from './access'

export const Media: CollectionConfig = {
  slug: 'media',
  access: {
    create: isLearnerOrAdmin,
    read: () => true,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
    },
    createFolderField({ relationTo: 'folders' }),
    createTagField({ relationTo: 'tags' }),
  ],
  upload: true,
}
