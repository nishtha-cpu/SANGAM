import type { CollectionConfig } from 'payload'
import { isAdmin, isPublishedOrAdmin } from './access'

export const LearningMaterials: CollectionConfig = {
  slug: 'learning-materials',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'materialType', 'folder', 'isPremium', 'published', 'updatedAt'],
  },
  access: {
    create: isAdmin,
    read: isPublishedOrAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'materialType',
      type: 'select',
      defaultValue: 'pdf',
      required: true,
      options: [
        { label: 'PDF Handout', value: 'pdf' },
        { label: 'Slide Deck', value: 'slides' },
        { label: 'Architecture Cheat Sheet', value: 'cheat-sheet' },
        { label: 'Lab Guide', value: 'lab-guide' },
        { label: 'Reference Document', value: 'reference' },
      ],
    },
    {
      name: 'file',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'externalUrl',
      type: 'text',
    },
    {
      name: 'folder',
      type: 'relationship',
      relationTo: 'folders',
    },
    {
      name: 'courseSlug',
      type: 'text',
      admin: {
        description: 'Optional course slug this learning material belongs to',
      },
    },
    {
      name: 'isPremium',
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'visibilityMode',
      type: 'select',
      defaultValue: 'inherit',
      options: [
        { label: 'Inherit Platform Policy', value: 'inherit' },
        { label: 'All Countries', value: 'all' },
        { label: 'Allowlist Only', value: 'allowlist' },
        { label: 'Blocklist Countries', value: 'blocklist' },
      ],
    },
    {
      name: 'countries',
      type: 'text',
      admin: {
        description: 'Comma-separated ISO-2 country codes (e.g. IN, US)',
      },
    },
    {
      name: 'published',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        position: 'sidebar',
      },
    },
  ],
  timestamps: true,
}
