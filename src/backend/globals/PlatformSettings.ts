import type { GlobalConfig } from 'payload'
import { isAdmin } from '../collections/access'

export const PlatformSettings: GlobalConfig = {
  slug: 'platform-settings',
  access: {
    read: () => true,
    update: isAdmin,
  },
  fields: [
    {
      name: 'requiredCourseCompletionPercent',
      type: 'number',
      defaultValue: 80,
      min: 1,
      max: 100,
      admin: {
        description: 'Course completion percentage required for certification (MOM: 80%).',
      },
    },
    {
      name: 'requiredQuizPassingScore',
      type: 'number',
      min: 0,
      max: 100,
      admin: {
        description:
          'Final approved quiz passing score (MOM tentative range: 70-80%). Leave unset until approved.',
      },
    },
    {
      name: 'quizPassingRuleApproved',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          'Must be checked after stakeholder approval of the final passing score before certificates can be issued.',
      },
    },
    {
      name: 'countryVisibilityMode',
      type: 'select',
      defaultValue: 'all',
      options: [
        { label: 'All Countries Allowed', value: 'all' },
        { label: 'Allowlist Only', value: 'allowlist' },
        { label: 'Blocklist Countries', value: 'blocklist' },
      ],
    },
    {
      name: 'allowedCountries',
      type: 'text',
      defaultValue: '',
      admin: {
        description: 'Comma-separated ISO-2 country codes for allowlist mode (e.g. IN, US).',
      },
    },
    {
      name: 'blockedCountries',
      type: 'text',
      defaultValue: '',
      admin: {
        description: 'Comma-separated ISO-2 country codes for blocklist mode.',
      },
    },
    {
      name: 'poweredByText',
      type: 'text',
      defaultValue: 'SANGAM Architecture Council & Figma Cloud',
    },
  ],
}
