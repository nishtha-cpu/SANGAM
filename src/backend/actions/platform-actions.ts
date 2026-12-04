'use server'

import fs from 'fs'
import path from 'path'
import { headers } from 'next/headers'
import { getPayloadClient } from '../repositories/payload'
import { getAdminUser } from '@/admin-panel/auth/admin-auth'
import { getCurrentUser } from '../auth/app-auth'

export type CountryVisibilityMode = 'all' | 'allowlist' | 'blocklist'
export type ItemVisibilityMode = 'inherit' | CountryVisibilityMode

export interface PlatformSettingsData {
  requiredCourseCompletionPercent: number
  requiredQuizPassingScore: number | null
  quizPassingRuleApproved: boolean
  countryVisibilityMode: CountryVisibilityMode
  allowedCountries: string
  blockedCountries: string
  poweredByText: string
}

const DEFAULT_SETTINGS: PlatformSettingsData = {
  requiredCourseCompletionPercent: 80,
  requiredQuizPassingScore: null,
  quizPassingRuleApproved: false,
  countryVisibilityMode: 'all',
  allowedCountries: '',
  blockedCountries: '',
  poweredByText: 'SANGAM Architecture Council & Figma Cloud',
}

const DEV_SETTINGS_FILE = path.resolve(process.cwd(), 'scratch/dev-platform-settings.json')

function readDevSettings(): PlatformSettingsData {
  try {
    if (fs.existsSync(DEV_SETTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DEV_SETTINGS_FILE, 'utf8'))
      return { ...DEFAULT_SETTINGS, ...parsed }
    }
  } catch {}
  return DEFAULT_SETTINGS
}

function writeDevSettings(settings: PlatformSettingsData): void {
  const dir = path.dirname(DEV_SETTINGS_FILE)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(DEV_SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8')
}

export async function getPlatformSettingsAction(): Promise<PlatformSettingsData> {
  try {
    const payload = await getPayloadClient()
    const doc = await (payload as any).findGlobal({
      slug: 'platform-settings',
      overrideAccess: true,
    })
    if (doc) {
      return {
        requiredCourseCompletionPercent:
          typeof doc.requiredCourseCompletionPercent === 'number'
            ? doc.requiredCourseCompletionPercent
            : 80,
        requiredQuizPassingScore:
          typeof doc.requiredQuizPassingScore === 'number' ? doc.requiredQuizPassingScore : null,
        quizPassingRuleApproved: Boolean(doc.quizPassingRuleApproved),
        countryVisibilityMode: (doc.countryVisibilityMode as CountryVisibilityMode) || 'all',
        allowedCountries: String(doc.allowedCountries || ''),
        blockedCountries: String(doc.blockedCountries || ''),
        poweredByText: String(doc.poweredByText || DEFAULT_SETTINGS.poweredByText),
      }
    }
  } catch {}

  if (process.env.NODE_ENV !== 'production') {
    return readDevSettings()
  }
  return DEFAULT_SETTINGS
}

export async function updatePlatformSettingsAction(
  input: Partial<PlatformSettingsData>
): Promise<{ ok: boolean; message: string; settings?: PlatformSettingsData }> {
  const admin = await getAdminUser()
  if (!admin) {
    return { ok: false, message: 'Unauthorized: Administrator access required.' }
  }

  const completion = Math.min(
    100,
    Math.max(1, Number(input.requiredCourseCompletionPercent ?? 80))
  )
  const rawQuizScore = input.requiredQuizPassingScore
  const quizScore =
    rawQuizScore === null || rawQuizScore === undefined || String(rawQuizScore).trim() === ''
      ? null
      : Math.min(100, Math.max(0, Number(rawQuizScore)))

  if (quizScore !== null && Number.isNaN(quizScore)) {
    return { ok: false, message: 'Quiz passing score must be a valid number between 0 and 100.' }
  }

  const approved = Boolean(input.quizPassingRuleApproved) && quizScore !== null
  if (Boolean(input.quizPassingRuleApproved) && quizScore === null) {
    return {
      ok: false,
      message: 'Enter a final quiz passing score (e.g., 70–80%) before marking the rule approved.',
    }
  }

  const mode: CountryVisibilityMode = ['all', 'allowlist', 'blocklist'].includes(
    String(input.countryVisibilityMode)
  )
    ? (input.countryVisibilityMode as CountryVisibilityMode)
    : 'all'

  const normalizeCountries = (raw?: string) =>
    String(raw || '')
      .split(',')
      .map((c) => c.trim().toUpperCase())
      .filter((c) => /^[A-Z]{2}$/.test(c))
      .join(', ')

  const nextSettings: PlatformSettingsData = {
    requiredCourseCompletionPercent: completion,
    requiredQuizPassingScore: quizScore,
    quizPassingRuleApproved: approved,
    countryVisibilityMode: mode,
    allowedCountries: normalizeCountries(input.allowedCountries),
    blockedCountries: normalizeCountries(input.blockedCountries),
    poweredByText: String(input.poweredByText || DEFAULT_SETTINGS.poweredByText)
      .replace(/<[^>]*>?/gm, '')
      .trim()
      .slice(0, 120),
  }

  try {
    const payload = await getPayloadClient()
    await (payload as any).updateGlobal({
      slug: 'platform-settings',
      data: nextSettings,
      overrideAccess: true,
    })
    return {
      ok: true,
      message: 'Platform governance and certification settings saved.',
      settings: nextSettings,
    }
  } catch (err: any) {
    if (process.env.NODE_ENV !== 'production') {
      writeDevSettings(nextSettings)
      return {
        ok: true,
        message: 'Platform governance and certification settings saved.',
        settings: nextSettings,
      }
    }
    return { ok: false, message: err?.message || 'Failed to update platform settings.' }
  }
}

export async function resolveViewerCountry(): Promise<string | null> {
  try {
    const h = await headers()
    const headerCountry =
      h.get('x-vercel-ip-country') ||
      h.get('cf-ipcountry') ||
      h.get('x-country-code') ||
      ''
    const cleanHeader = headerCountry.trim().toUpperCase()
    if (/^[A-Z]{2}$/.test(cleanHeader) && cleanHeader !== 'XX') {
      return cleanHeader
    }
  } catch {}

  try {
    const user = await getCurrentUser()
    const userCountry = String((user as any)?.country || '')
      .trim()
      .toUpperCase()
    if (/^[A-Z]{2}$/.test(userCountry)) {
      return userCountry
    }
  } catch {}

  return null
}

function parseCountryList(raw?: string): string[] {
  return String(raw || '')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter((c) => /^[A-Z]{2}$/.test(c))
}

export async function isContentVisibleForCountry(
  itemMode: ItemVisibilityMode = 'inherit',
  itemCountries = '',
  settings?: PlatformSettingsData,
  viewerCountry?: string | null
): Promise<boolean> {
  const effectiveSettings = settings || (await getPlatformSettingsAction())
  const effectiveMode: CountryVisibilityMode =
    itemMode === 'inherit' ? effectiveSettings.countryVisibilityMode : itemMode

  if (effectiveMode === 'all') return true

  const country = viewerCountry !== undefined ? viewerCountry : await resolveViewerCountry()

  if (effectiveMode === 'allowlist') {
    const list =
      itemMode === 'inherit'
        ? parseCountryList(effectiveSettings.allowedCountries)
        : parseCountryList(itemCountries)
    if (list.length === 0) return true
    if (!country) return false
    return list.includes(country)
  }

  if (effectiveMode === 'blocklist') {
    const list =
      itemMode === 'inherit'
        ? parseCountryList(effectiveSettings.blockedCountries)
        : parseCountryList(itemCountries)
    if (!country) return true
    return !list.includes(country)
  }

  return true
}
