'use server'

import fs from 'fs'
import path from 'path'
import { getPayloadClient } from '@/backend/repositories/payload'
import { getAdminUser } from '@/admin-panel/auth/admin-auth'
import type { ItemVisibilityMode } from '@/backend/actions/platform-actions'

export interface AdminFolderItem {
  id: string
  name: string
  createdAt?: string
}

export interface AdminMediaItem {
  id: string
  alt: string
  filename: string
  url: string
  mimeType?: string
  folderId?: string
  folderName?: string
  createdAt?: string
}

export interface AdminCaseStudyItem {
  id: string
  title: string
  slug: string
  description: string
  domain: 'Solution Architecture' | 'Security Architecture' | 'Cloud Architecture'
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  businessRequirements: string[]
  securityRequirements: string[]
  problemStatements: string[]
  expectedArchitecture: string[]
  folderId?: string
  visibilityMode: ItemVisibilityMode
  countries: string
  published: boolean
  updatedAt?: string
}

export interface AdminMaterialItem {
  id: string
  title: string
  slug: string
  description: string
  materialType: 'pdf' | 'slides' | 'cheat-sheet' | 'lab-guide' | 'reference'
  fileId?: string
  fileUrl?: string
  fileName?: string
  externalUrl?: string
  folderId?: string
  folderName?: string
  courseSlug?: string
  isPremium: boolean
  visibilityMode: ItemVisibilityMode
  countries: string
  published: boolean
  updatedAt?: string
}

const DEV_FOLDERS_FILE = path.resolve(process.cwd(), 'scratch/dev-folders.json')
const DEV_MEDIA_FILE = path.resolve(process.cwd(), 'scratch/dev-media.json')
const DEV_CASES_FILE = path.resolve(process.cwd(), 'scratch/dev-case-studies.json')
const DEV_MATERIALS_FILE = path.resolve(process.cwd(), 'scratch/dev-materials.json')
const DEV_UPLOADS_DIR = path.resolve(process.cwd(), 'public/uploads/dev-media')

function readJsonStore<T>(filePath: string, seed: T[]): T[] {
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
      if (Array.isArray(parsed)) return parsed
    }
  } catch {}
  if (seed.length > 0) {
    writeJsonStore(filePath, seed)
  }
  return seed
}

function writeJsonStore<T>(filePath: string, data: T[]): void {
  const dir = path.dirname(filePath)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8')
}

function toSlug(input: string, fallbackPrefix: string): string {
  const s = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
  return s || `${fallbackPrefix}-${Date.now()}`
}

const SEED_FOLDERS: AdminFolderItem[] = [
  { id: 'fld_zero_trust', name: 'Zero Trust & Identity' },
  { id: 'fld_threat_modeling', name: 'Threat Modeling & Labs' },
  { id: 'fld_cryptography', name: 'Cryptography & PQC' },
]

const SEED_CASES: AdminCaseStudyItem[] = [
  {
    id: 'cs_secure_portal',
    title: 'Design a Secure Customer Portal',
    slug: 'secure-customer-portal',
    description:
      'Protect customer identity, orders and payment methods for a high-volume retail platform.',
    domain: 'Solution Architecture',
    difficulty: 'Intermediate',
    businessRequirements: [
      'Support 2 million customer accounts',
      'Integrate with the existing order platform',
      'Provide responsive web and mobile access',
    ],
    securityRequirements: [
      'Customer MFA and risk-based authentication',
      'Tokenize payment card data',
      'Segment public, application and data tiers',
    ],
    problemStatements: [
      'Payment data crosses several trust boundaries',
      'Legacy order APIs cannot be exposed directly',
    ],
    expectedArchitecture: [
      'Identity provider and policy enforcement',
      'API gateway and protected service tier',
      'Token vault and encrypted data stores',
    ],
    visibilityMode: 'inherit',
    countries: '',
    published: true,
  },
  {
    id: 'cs_saas_billing',
    title: 'Securing a Multi-Tenant SaaS Billing System',
    slug: 'saas-billing',
    description:
      'Assess tenant isolation, billing data protection and privileged service access.',
    domain: 'Security Architecture',
    difficulty: 'Intermediate',
    businessRequirements: [
      'Strict tenant data isolation across shared clusters',
      'Automated PCI-DSS audit logging',
    ],
    securityRequirements: [
      'Per-tenant encryption contexts',
      'mTLS between billing and ledger services',
    ],
    problemStatements: [
      'Cross-tenant IDOR risks in invoicing endpoints',
    ],
    expectedArchitecture: [
      'Row-level tenant authorization middleware',
      'Signed webhook verification pipeline',
    ],
    visibilityMode: 'inherit',
    countries: '',
    published: true,
  },
]

const SEED_MATERIALS: AdminMaterialItem[] = [
  {
    id: 'mat_zt_blueprint',
    title: 'NIST SP 800-207 Zero Trust Reference Blueprint',
    slug: 'nist-800-207-zero-trust-blueprint',
    description:
      'Printable architecture guide covering Policy Engine, Policy Administrator, and PEP placement.',
    materialType: 'cheat-sheet',
    externalUrl: '/patterns',
    folderId: 'fld_zero_trust',
    folderName: 'Zero Trust & Identity',
    courseSlug: 'zero-trust-cloud-architecture',
    isPremium: false,
    visibilityMode: 'inherit',
    countries: '',
    published: true,
  },
]

// ---------------------------------------------------------------------------
// FOLDERS CRUD
// ---------------------------------------------------------------------------

export async function getAdminFoldersAction(): Promise<AdminFolderItem[]> {
  const admin = await getAdminUser()
  if (!admin) return []

  try {
    const payload = await getPayloadClient()
    const res = await (payload as any).find({
      collection: 'folders',
      limit: 100,
      sort: 'name',
      overrideAccess: true,
    })
    if (Array.isArray(res.docs)) {
      return res.docs.map((d: any) => ({
        id: String(d.id),
        name: d.name,
        createdAt: d.createdAt,
      }))
    }
  } catch {}

  if (process.env.NODE_ENV !== 'production') {
    return readJsonStore(DEV_FOLDERS_FILE, SEED_FOLDERS)
  }
  return []
}

export async function saveAdminFolderAction(params: {
  id?: string
  name: string
}): Promise<{ ok: boolean; message: string; folder?: AdminFolderItem }> {
  const admin = await getAdminUser()
  if (!admin) return { ok: false, message: 'Unauthorized: Administrator access required.' }

  const name = (params.name || '').replace(/<[^>]*>?/gm, '').trim()
  if (name.length < 2) {
    return { ok: false, message: 'Folder name must be at least 2 characters.' }
  }

  try {
    const payload = await getPayloadClient()
    if (params.id && !params.id.startsWith('fld_')) {
      const updated = await (payload as any).update({
        collection: 'folders',
        id: params.id,
        data: { name },
        overrideAccess: true,
      })
      return {
        ok: true,
        message: 'Folder updated successfully.',
        folder: { id: String(updated.id), name: updated.name },
      }
    }
    const created = await (payload as any).create({
      collection: 'folders',
      data: { name },
      overrideAccess: true,
    })
    return {
      ok: true,
      message: 'Folder created successfully.',
      folder: { id: String(created.id), name: created.name },
    }
  } catch (err: any) {
    if (process.env.NODE_ENV !== 'production') {
      const folders = readJsonStore(DEV_FOLDERS_FILE, SEED_FOLDERS)
      const idx = params.id ? folders.findIndex((f) => f.id === params.id) : -1
      const item: AdminFolderItem = {
        id: idx >= 0 ? folders[idx].id : `fld_${Date.now()}`,
        name,
        createdAt: idx >= 0 ? folders[idx].createdAt : new Date().toISOString(),
      }
      if (idx >= 0) folders[idx] = item
      else folders.push(item)
      writeJsonStore(DEV_FOLDERS_FILE, folders)
      return { ok: true, message: 'Folder saved successfully.', folder: item }
    }
    return { ok: false, message: err?.message || 'Failed to save folder.' }
  }
}

export async function deleteAdminFolderAction(
  folderId: string
): Promise<{ ok: boolean; message: string }> {
  const admin = await getAdminUser()
  if (!admin) return { ok: false, message: 'Unauthorized.' }

  try {
    const payload = await getPayloadClient()
    await (payload as any).delete({
      collection: 'folders',
      id: folderId,
      overrideAccess: true,
    })
    return { ok: true, message: 'Folder deleted.' }
  } catch (err: any) {
    if (process.env.NODE_ENV !== 'production') {
      const folders = readJsonStore(DEV_FOLDERS_FILE, SEED_FOLDERS)
      const filtered = folders.filter((f) => f.id !== folderId)
      if (filtered.length !== folders.length) {
        writeJsonStore(DEV_FOLDERS_FILE, filtered)
        return { ok: true, message: 'Folder deleted.' }
      }
      return { ok: false, message: 'Folder not found.' }
    }
    return { ok: false, message: err?.message || 'Failed to delete folder.' }
  }
}

// ---------------------------------------------------------------------------
// MEDIA FILE UPLOAD & LIST
// ---------------------------------------------------------------------------

export async function getAdminMediaAction(): Promise<AdminMediaItem[]> {
  const admin = await getAdminUser()
  if (!admin) return []

  try {
    const payload = await getPayloadClient()
    const res = await (payload as any).find({
      collection: 'media',
      depth: 1,
      limit: 100,
      sort: '-createdAt',
      overrideAccess: true,
    })
    if (Array.isArray(res.docs)) {
      return res.docs.map((d: any) => ({
        id: String(d.id),
        alt: d.alt || d.filename || 'Media asset',
        filename: d.filename || 'file',
        url: d.url || '',
        mimeType: d.mimeType,
        folderId: typeof d.folder === 'object' ? String(d.folder?.id || '') : d.folder ? String(d.folder) : undefined,
        folderName: typeof d.folder === 'object' ? d.folder?.name : undefined,
        createdAt: d.createdAt,
      }))
    }
  } catch {}

  if (process.env.NODE_ENV !== 'production') {
    return readJsonStore(DEV_MEDIA_FILE, [])
  }
  return []
}

export async function uploadAdminMediaAction(
  formData: FormData
): Promise<{ ok: boolean; message: string; media?: AdminMediaItem }> {
  const admin = await getAdminUser()
  if (!admin) return { ok: false, message: 'Unauthorized: Administrator access required.' }

  const file = formData.get('file') as File | null
  const alt = String(formData.get('alt') || '')
    .replace(/<[^>]*>?/gm, '')
    .trim()
  const folderId = String(formData.get('folderId') || '').trim()

  if (!file || typeof file.arrayBuffer !== 'function' || file.size === 0) {
    return { ok: false, message: 'Select a valid file to upload.' }
  }
  if (file.size > 20 * 1024 * 1024) {
    return { ok: false, message: 'File size exceeds the 20 MB upload limit.' }
  }

  const allowedTypes = [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/svg+xml',
    'text/plain',
    'text/markdown',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ]
  if (file.type && !allowedTypes.includes(file.type)) {
    return { ok: false, message: `Unsupported file type: ${file.type}` }
  }

  const bytes = Buffer.from(await file.arrayBuffer())
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const resolvedAlt = alt || safeName

  try {
    const payload = await getPayloadClient()
    const created = await (payload as any).create({
      collection: 'media',
      data: {
        alt: resolvedAlt,
        ...(folderId && !folderId.startsWith('fld_') ? { folder: folderId } : {}),
      },
      file: {
        data: bytes,
        mimetype: file.type || 'application/octet-stream',
        name: safeName,
        size: file.size,
      },
      overrideAccess: true,
    })

    return {
      ok: true,
      message: 'File uploaded to Payload Media successfully.',
      media: {
        id: String(created.id),
        alt: created.alt,
        filename: created.filename || safeName,
        url: created.url || '',
        mimeType: file.type,
        folderId: folderId || undefined,
      },
    }
  } catch (err: any) {
    if (process.env.NODE_ENV !== 'production') {
      if (!fs.existsSync(DEV_UPLOADS_DIR)) fs.mkdirSync(DEV_UPLOADS_DIR, { recursive: true })
      const uniqueFilename = `${Date.now()}-${safeName}`
      fs.writeFileSync(path.join(DEV_UPLOADS_DIR, uniqueFilename), bytes)

      const folders = readJsonStore(DEV_FOLDERS_FILE, SEED_FOLDERS)
      const folderObj = folders.find((f) => f.id === folderId)
      const mediaItem: AdminMediaItem = {
        id: `med_${Date.now()}`,
        alt: resolvedAlt,
        filename: safeName,
        url: `/uploads/dev-media/${uniqueFilename}`,
        mimeType: file.type || 'application/octet-stream',
        folderId: folderId || undefined,
        folderName: folderObj?.name,
        createdAt: new Date().toISOString(),
      }
      const list = readJsonStore<AdminMediaItem>(DEV_MEDIA_FILE, [])
      list.unshift(mediaItem)
      writeJsonStore(DEV_MEDIA_FILE, list)
      return { ok: true, message: 'File uploaded successfully.', media: mediaItem }
    }
    return { ok: false, message: err?.message || 'File upload failed.' }
  }
}

// ---------------------------------------------------------------------------
// CASE STUDIES CRUD
// ---------------------------------------------------------------------------

export async function getAdminCaseStudiesAction(): Promise<AdminCaseStudyItem[]> {
  const admin = await getAdminUser()
  if (!admin) return []

  try {
    const payload = await getPayloadClient()
    const res = await (payload as any).find({
      collection: 'case-studies',
      limit: 100,
      sort: '-updatedAt',
      overrideAccess: true,
    })
    if (Array.isArray(res.docs)) {
      return res.docs.map((d: any) => ({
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
        folderId: typeof d.folder === 'object' ? String(d.folder?.id || '') : d.folder ? String(d.folder) : undefined,
        visibilityMode: d.visibilityMode || 'inherit',
        countries: d.countries || '',
        published: Boolean(d.published),
        updatedAt: d.updatedAt,
      }))
    }
  } catch {}

  if (process.env.NODE_ENV !== 'production') {
    return readJsonStore(DEV_CASES_FILE, SEED_CASES)
  }
  return []
}

export async function saveAdminCaseStudyAction(
  data: Partial<AdminCaseStudyItem> & { title: string }
): Promise<{ ok: boolean; message: string; caseStudy?: AdminCaseStudyItem }> {
  const admin = await getAdminUser()
  if (!admin) return { ok: false, message: 'Unauthorized: Administrator access required.' }

  const title = (data.title || '').trim()
  if (!title) return { ok: false, message: 'Case study title is required.' }
  const slug = data.slug && data.slug.trim() ? toSlug(data.slug, 'case') : toSlug(title, 'case')

  const payloadData = {
    title,
    slug,
    description: data.description || '',
    domain: data.domain || 'Solution Architecture',
    difficulty: data.difficulty || 'Intermediate',
    businessRequirements: (data.businessRequirements || [])
      .filter(Boolean)
      .map((requirement) => ({ requirement })),
    securityRequirements: (data.securityRequirements || [])
      .filter(Boolean)
      .map((requirement) => ({ requirement })),
    problemStatements: (data.problemStatements || [])
      .filter(Boolean)
      .map((statement) => ({ statement })),
    expectedArchitecture: (data.expectedArchitecture || [])
      .filter(Boolean)
      .map((component) => ({ component })),
    ...(data.folderId && !data.folderId.startsWith('fld_') ? { folder: data.folderId } : {}),
    visibilityMode: data.visibilityMode || 'inherit',
    countries: data.countries || '',
    published: data.published !== undefined ? Boolean(data.published) : true,
  }

  try {
    const payload = await getPayloadClient()
    if (data.id && !data.id.startsWith('cs_')) {
      const updated = await (payload as any).update({
        collection: 'case-studies',
        id: data.id,
        data: payloadData,
        overrideAccess: true,
      })
      return {
        ok: true,
        message: 'Case study updated successfully.',
        caseStudy: { ...data, id: String(updated.id), slug } as AdminCaseStudyItem,
      }
    }
    const created = await (payload as any).create({
      collection: 'case-studies',
      data: payloadData,
      overrideAccess: true,
    })
    return {
      ok: true,
      message: 'Case study created successfully.',
      caseStudy: { ...data, id: String(created.id), slug } as AdminCaseStudyItem,
    }
  } catch (err: any) {
    if (process.env.NODE_ENV !== 'production') {
      const list = readJsonStore(DEV_CASES_FILE, SEED_CASES)
      const idx = data.id
        ? list.findIndex((c) => c.id === data.id)
        : list.findIndex((c) => c.slug.toLowerCase() === slug.toLowerCase())
      const record: AdminCaseStudyItem = {
        id: idx >= 0 ? list[idx].id : `cs_${Date.now()}`,
        title,
        slug,
        description: data.description || '',
        domain: data.domain || 'Solution Architecture',
        difficulty: data.difficulty || 'Intermediate',
        businessRequirements: data.businessRequirements || [],
        securityRequirements: data.securityRequirements || [],
        problemStatements: data.problemStatements || [],
        expectedArchitecture: data.expectedArchitecture || [],
        folderId: data.folderId,
        visibilityMode: data.visibilityMode || 'inherit',
        countries: data.countries || '',
        published: data.published !== undefined ? Boolean(data.published) : true,
        updatedAt: new Date().toISOString(),
      }
      if (idx >= 0) list[idx] = record
      else list.unshift(record)
      writeJsonStore(DEV_CASES_FILE, list)
      return { ok: true, message: 'Case study saved successfully.', caseStudy: record }
    }
    return { ok: false, message: err?.message || 'Failed to save case study.' }
  }
}

export async function deleteAdminCaseStudyAction(
  id: string
): Promise<{ ok: boolean; message: string }> {
  const admin = await getAdminUser()
  if (!admin) return { ok: false, message: 'Unauthorized.' }

  try {
    const payload = await getPayloadClient()
    await (payload as any).delete({
      collection: 'case-studies',
      id,
      overrideAccess: true,
    })
    return { ok: true, message: 'Case study deleted.' }
  } catch (err: any) {
    if (process.env.NODE_ENV !== 'production') {
      const list = readJsonStore(DEV_CASES_FILE, SEED_CASES)
      const filtered = list.filter((c) => c.id !== id)
      if (filtered.length !== list.length) {
        writeJsonStore(DEV_CASES_FILE, filtered)
        return { ok: true, message: 'Case study deleted.' }
      }
      return { ok: false, message: 'Case study not found.' }
    }
    return { ok: false, message: err?.message || 'Failed to delete case study.' }
  }
}

// ---------------------------------------------------------------------------
// LEARNING MATERIALS CRUD
// ---------------------------------------------------------------------------

export async function getAdminMaterialsAction(): Promise<AdminMaterialItem[]> {
  const admin = await getAdminUser()
  if (!admin) return []

  try {
    const payload = await getPayloadClient()
    const res = await (payload as any).find({
      collection: 'learning-materials',
      depth: 1,
      limit: 100,
      sort: '-updatedAt',
      overrideAccess: true,
    })
    if (Array.isArray(res.docs)) {
      return res.docs.map((d: any) => ({
        id: String(d.id),
        title: d.title,
        slug: d.slug,
        description: d.description || '',
        materialType: d.materialType || 'pdf',
        fileId: typeof d.file === 'object' ? String(d.file?.id || '') : d.file ? String(d.file) : undefined,
        fileUrl: typeof d.file === 'object' ? d.file?.url : undefined,
        fileName: typeof d.file === 'object' ? d.file?.filename : undefined,
        externalUrl: d.externalUrl || '',
        folderId: typeof d.folder === 'object' ? String(d.folder?.id || '') : d.folder ? String(d.folder) : undefined,
        folderName: typeof d.folder === 'object' ? d.folder?.name : undefined,
        courseSlug: d.courseSlug || '',
        isPremium: Boolean(d.isPremium),
        visibilityMode: d.visibilityMode || 'inherit',
        countries: d.countries || '',
        published: Boolean(d.published),
        updatedAt: d.updatedAt,
      }))
    }
  } catch {}

  if (process.env.NODE_ENV !== 'production') {
    return readJsonStore(DEV_MATERIALS_FILE, SEED_MATERIALS)
  }
  return []
}

export async function saveAdminMaterialAction(
  data: Partial<AdminMaterialItem> & { title: string }
): Promise<{ ok: boolean; message: string; material?: AdminMaterialItem }> {
  const admin = await getAdminUser()
  if (!admin) return { ok: false, message: 'Unauthorized: Administrator access required.' }

  const title = (data.title || '').trim()
  if (!title) return { ok: false, message: 'Learning material title is required.' }
  const slug = data.slug && data.slug.trim() ? toSlug(data.slug, 'material') : toSlug(title, 'material')

  const payloadData: Record<string, any> = {
    title,
    slug,
    description: data.description || '',
    materialType: data.materialType || 'pdf',
    externalUrl: data.externalUrl || '',
    courseSlug: data.courseSlug || '',
    isPremium: Boolean(data.isPremium),
    visibilityMode: data.visibilityMode || 'inherit',
    countries: data.countries || '',
    published: data.published !== undefined ? Boolean(data.published) : true,
  }
  if (data.fileId && !data.fileId.startsWith('med_')) {
    payloadData.file = data.fileId
  }
  if (data.folderId && !data.folderId.startsWith('fld_')) {
    payloadData.folder = data.folderId
  }

  try {
    const payload = await getPayloadClient()
    if (data.id && !data.id.startsWith('mat_')) {
      const updated = await (payload as any).update({
        collection: 'learning-materials',
        id: data.id,
        data: payloadData,
        overrideAccess: true,
      })
      return {
        ok: true,
        message: 'Learning material updated successfully.',
        material: { ...data, id: String(updated.id), slug } as AdminMaterialItem,
      }
    }
    const created = await (payload as any).create({
      collection: 'learning-materials',
      data: payloadData,
      overrideAccess: true,
    })
    return {
      ok: true,
      message: 'Learning material created successfully.',
      material: { ...data, id: String(created.id), slug } as AdminMaterialItem,
    }
  } catch (err: any) {
    if (process.env.NODE_ENV !== 'production') {
      const list = readJsonStore(DEV_MATERIALS_FILE, SEED_MATERIALS)
      const folders = readJsonStore(DEV_FOLDERS_FILE, SEED_FOLDERS)
      const mediaList = readJsonStore<AdminMediaItem>(DEV_MEDIA_FILE, [])
      const folderObj = folders.find((f) => f.id === data.folderId)
      const mediaObj = mediaList.find((m) => m.id === data.fileId)

      const idx = data.id
        ? list.findIndex((m) => m.id === data.id)
        : list.findIndex((m) => m.slug.toLowerCase() === slug.toLowerCase())

      const record: AdminMaterialItem = {
        id: idx >= 0 ? list[idx].id : `mat_${Date.now()}`,
        title,
        slug,
        description: data.description || '',
        materialType: data.materialType || 'pdf',
        fileId: data.fileId,
        fileUrl: mediaObj?.url || data.fileUrl,
        fileName: mediaObj?.filename || data.fileName,
        externalUrl: data.externalUrl || '',
        folderId: data.folderId,
        folderName: folderObj?.name || data.folderName,
        courseSlug: data.courseSlug || '',
        isPremium: Boolean(data.isPremium),
        visibilityMode: data.visibilityMode || 'inherit',
        countries: data.countries || '',
        published: data.published !== undefined ? Boolean(data.published) : true,
        updatedAt: new Date().toISOString(),
      }
      if (idx >= 0) list[idx] = record
      else list.unshift(record)
      writeJsonStore(DEV_MATERIALS_FILE, list)
      return { ok: true, message: 'Learning material saved successfully.', material: record }
    }
    return { ok: false, message: err?.message || 'Failed to save learning material.' }
  }
}

export async function deleteAdminMaterialAction(
  id: string
): Promise<{ ok: boolean; message: string }> {
  const admin = await getAdminUser()
  if (!admin) return { ok: false, message: 'Unauthorized.' }

  try {
    const payload = await getPayloadClient()
    await (payload as any).delete({
      collection: 'learning-materials',
      id,
      overrideAccess: true,
    })
    return { ok: true, message: 'Learning material deleted.' }
  } catch (err: any) {
    if (process.env.NODE_ENV !== 'production') {
      const list = readJsonStore(DEV_MATERIALS_FILE, SEED_MATERIALS)
      const filtered = list.filter((m) => m.id !== id)
      if (filtered.length !== list.length) {
        writeJsonStore(DEV_MATERIALS_FILE, filtered)
        return { ok: true, message: 'Learning material deleted.' }
      }
      return { ok: false, message: 'Learning material not found.' }
    }
    return { ok: false, message: err?.message || 'Failed to delete learning material.' }
  }
}
