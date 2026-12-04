'use server'

import fs from 'fs'
import path from 'path'
import { getPayloadClient } from '../repositories/payload'
import { getCurrentUser } from '../auth/app-auth'
import {
  getPlatformSettingsAction,
  isContentVisibleForCountry,
  resolveViewerCountry,
  type ItemVisibilityMode,
} from './platform-actions'
import type {
  AdminCaseStudyItem,
  AdminMaterialItem,
} from '@/admin-panel/content/content-actions'

const DEV_CASES_FILE = path.resolve(process.cwd(), 'scratch/dev-case-studies.json')
const DEV_MATERIALS_FILE = path.resolve(process.cwd(), 'scratch/dev-materials.json')

function readJsonStore<T>(filePath: string): T[] {
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
      if (Array.isArray(parsed)) return parsed
    }
  } catch {}
  return []
}

function hasPremiumAccess(user: any): boolean {
  if (!user) return false
  const pkgs = Array.isArray(user.enrolledPackages)
    ? user.enrolledPackages
    : user.package && user.package !== 'none'
    ? [user.package]
    : []
  return pkgs.length > 0 && (user.subscriptionStatus === 'active' || !user.subscriptionStatus)
}

export async function getPublicMaterialsAction(): Promise<AdminMaterialItem[]> {
  const [settings, viewerCountry, user] = await Promise.all([
    getPlatformSettingsAction(),
    resolveViewerCountry(),
    getCurrentUser(),
  ])
  const enrolled = hasPremiumAccess(user)

  let items: AdminMaterialItem[] = []
  let payloadLoaded = false

  try {
    const payload = await getPayloadClient()
    const res = await (payload as any).find({
      collection: 'learning-materials',
      where: { published: { equals: true } },
      depth: 1,
      limit: 100,
      sort: '-updatedAt',
      overrideAccess: true,
    })
    if (Array.isArray(res.docs)) {
      payloadLoaded = true
      items = res.docs.map((d: any) => ({
        id: String(d.id),
        title: d.title,
        slug: d.slug,
        description: d.description || '',
        materialType: d.materialType || 'pdf',
        fileId: typeof d.file === 'object' ? String(d.file?.id || '') : undefined,
        fileUrl: typeof d.file === 'object' ? d.file?.url : undefined,
        fileName: typeof d.file === 'object' ? d.file?.filename : undefined,
        externalUrl: d.externalUrl || '',
        folderId: typeof d.folder === 'object' ? String(d.folder?.id || '') : undefined,
        folderName: typeof d.folder === 'object' ? d.folder?.name : undefined,
        courseSlug: d.courseSlug || '',
        isPremium: Boolean(d.isPremium),
        visibilityMode: (d.visibilityMode as ItemVisibilityMode) || 'inherit',
        countries: d.countries || '',
        published: Boolean(d.published),
        updatedAt: d.updatedAt,
      }))
    }
  } catch {}

  if (!payloadLoaded && process.env.NODE_ENV !== 'production') {
    items = readJsonStore<AdminMaterialItem>(DEV_MATERIALS_FILE).filter((m) => m.published)
  }

  const visible: AdminMaterialItem[] = []
  for (const item of items) {
    const ok = await isContentVisibleForCountry(
      item.visibilityMode || 'inherit',
      item.countries || '',
      settings,
      viewerCountry
    )
    if (!ok) continue

    // Hide downloadable links for premium materials if learner is not enrolled
    if (item.isPremium && !enrolled) {
      visible.push({
        ...item,
        fileUrl: undefined,
        externalUrl: undefined,
      })
    } else {
      visible.push(item)
    }
  }

  return visible
}

export async function getPublicCaseStudiesAction(): Promise<AdminCaseStudyItem[]> {
  const [settings, viewerCountry] = await Promise.all([
    getPlatformSettingsAction(),
    resolveViewerCountry(),
  ])

  let items: AdminCaseStudyItem[] = []
  let payloadLoaded = false

  try {
    const payload = await getPayloadClient()
    const res = await (payload as any).find({
      collection: 'case-studies',
      where: { published: { equals: true } },
      limit: 100,
      sort: '-updatedAt',
      overrideAccess: true,
    })
    if (Array.isArray(res.docs)) {
      payloadLoaded = true
      items = res.docs.map((d: any) => ({
        id: String(d.id),
        title: d.title,
        slug: d.slug,
        description: d.description || '',
        domain: d.domain || 'Solution Architecture',
        difficulty: d.difficulty || 'Intermediate',
        businessRequirements: (d.businessRequirements || []).map((x: any) => x.requirement || x),
        securityRequirements: (d.securityRequirements || []).map((x: any) => x.requirement || x),
        problemStatements: (d.problemStatements || []).map((x: any) => x.statement || x),
        expectedArchitecture: (d.expectedArchitecture || []).map((x: any) => x.component || x),
        folderId: typeof d.folder === 'object' ? String(d.folder?.id || '') : undefined,
        visibilityMode: (d.visibilityMode as ItemVisibilityMode) || 'inherit',
        countries: d.countries || '',
        published: Boolean(d.published),
        updatedAt: d.updatedAt,
      }))
    }
  } catch {}

  if (!payloadLoaded && process.env.NODE_ENV !== 'production') {
    items = readJsonStore<AdminCaseStudyItem>(DEV_CASES_FILE).filter((c) => c.published)
  }

  const visible: AdminCaseStudyItem[] = []
  for (const item of items) {
    const ok = await isContentVisibleForCountry(
      item.visibilityMode || 'inherit',
      item.countries || '',
      settings,
      viewerCountry
    )
    if (ok) visible.push(item)
  }

  return visible
}

export async function getPublicCaseStudyBySlugAction(
  slug: string
): Promise<AdminCaseStudyItem | null> {
  const all = await getPublicCaseStudiesAction()
  return all.find((c) => c.slug.toLowerCase() === slug.toLowerCase()) || null
}
