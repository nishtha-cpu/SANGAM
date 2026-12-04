import type { CollectionConfig } from 'payload'
import { isAdmin, isPublishedOrAdmin } from './access'

export const Classes: CollectionConfig = {
  slug: 'classes',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'instructor', 'duration', 'status', 'published', 'updatedAt'],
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
      admin: {
        description: 'URL-friendly unique identifier (e.g. zero-trust-architecture)',
      },
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'instructor',
      type: 'text',
      required: true,
    },
    {
      name: 'duration',
      type: 'text',
      admin: {
        placeholder: 'e.g. 52 min or 1h 18 min',
      },
    },
    {
      name: 'videoUrl',
      type: 'text',
      admin: {
        description: 'URL to video stream or secure embed player',
      },
    },
    {
      name: 'thumbnail',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'section',
      type: 'text',
      defaultValue: 'Core Curriculum',
      admin: {
        description: 'Course section or module name',
      },
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Display order index within the section',
      },
    },
    {
      name: 'isPremium',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        description: 'Requires paid package enrollment to view',
      },
    },
    {
      name: 'isPreview',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Allow non-purchased learners to watch this video as a free preview',
      },
    },
    {
      name: 'chapterTitle',
      type: 'text',
      defaultValue: 'Chapter 1: Core Curriculum',
    },
    {
      name: 'courseSlug',
      type: 'text',
      index: true,
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'ready',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Processing', value: 'processing' },
        { label: 'Ready', value: 'ready' },
        { label: 'Failed', value: 'failed' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      hasMany: true,
    },
    {
      name: 'folder',
      type: 'relationship',
      relationTo: 'folders',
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
        description: 'When unchecked, hidden from learners',
      },
    },
  ],
  timestamps: true,
}
