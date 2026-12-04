'use client'

import React, { useState, useEffect, useTransition } from 'react'
import {
  getAdminFoldersAction,
  saveAdminFolderAction,
  deleteAdminFolderAction,
  getAdminMediaAction,
  uploadAdminMediaAction,
  getAdminCaseStudiesAction,
  saveAdminCaseStudyAction,
  deleteAdminCaseStudyAction,
  getAdminMaterialsAction,
  saveAdminMaterialAction,
  deleteAdminMaterialAction,
  type AdminFolderItem,
  type AdminMediaItem,
  type AdminCaseStudyItem,
  type AdminMaterialItem,
} from '@/admin-panel/content/content-actions'
import {
  getPlatformSettingsAction,
  updatePlatformSettingsAction,
  type PlatformSettingsData,
  type CountryVisibilityMode,
  type ItemVisibilityMode,
} from '@/backend/actions/platform-actions'

interface ContentPanelsProps {
  onNotify: (msg: { text: string; ok: boolean }) => void
}

export function AdminContentModulesPanel({ onNotify }: ContentPanelsProps) {
  const [isPending, startTransition] = useTransition()
  const [folders, setFolders] = useState<AdminFolderItem[]>([])
  const [media, setMedia] = useState<AdminMediaItem[]>([])
  const [cases, setCases] = useState<AdminCaseStudyItem[]>([])
  const [materials, setMaterials] = useState<AdminMaterialItem[]>([])

  // Folder form state
  const [editingFolderId, setEditingFolderId] = useState<string | undefined>(undefined)
  const [folderName, setFolderName] = useState('')

  // Media upload state
  const [uploadAlt, setUploadAlt] = useState('')
  const [uploadFolderId, setUploadFolderId] = useState('')

  // Case study modal state
  const [showCaseModal, setShowCaseModal] = useState(false)
  const [editingCase, setEditingCase] = useState<Partial<AdminCaseStudyItem> | null>(null)

  // Material modal state
  const [showMaterialModal, setShowMaterialModal] = useState(false)
  const [editingMaterial, setEditingMaterial] = useState<Partial<AdminMaterialItem> | null>(null)

  const refreshAll = async () => {
    try {
      const [fld, med, cs, mat] = await Promise.all([
        getAdminFoldersAction(),
        getAdminMediaAction(),
        getAdminCaseStudiesAction(),
        getAdminMaterialsAction(),
      ])
      setFolders(fld)
      setMedia(med)
      setCases(cs)
      setMaterials(mat)
    } catch {}
  }

  useEffect(() => {
    refreshAll()
  }, [])

  const handleSaveFolder = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      const res = await saveAdminFolderAction({ id: editingFolderId, name: folderName })
      onNotify({ text: res.message, ok: res.ok })
      if (res.ok) {
        setFolderName('')
        setEditingFolderId(undefined)
        await refreshAll()
      }
    })
  }

  const handleDeleteFolder = (id: string) => {
    if (!confirm('Delete this folder?')) return
    startTransition(async () => {
      const res = await deleteAdminFolderAction(id)
      onNotify({ text: res.message, ok: res.ok })
      if (res.ok) await refreshAll()
    })
  }

  const handleUploadMedia = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formEl = e.currentTarget
    const formData = new FormData(formEl)
    startTransition(async () => {
      const res = await uploadAdminMediaAction(formData)
      onNotify({ text: res.message, ok: res.ok })
      if (res.ok) {
        setUploadAlt('')
        setUploadFolderId('')
        formEl.reset()
        await refreshAll()
      }
    })
  }

  const handleSaveCase = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCase?.title) return
    startTransition(async () => {
      const res = await saveAdminCaseStudyAction(editingCase as AdminCaseStudyItem)
      onNotify({ text: res.message, ok: res.ok })
      if (res.ok) {
        setShowCaseModal(false)
        setEditingCase(null)
        await refreshAll()
      }
    })
  }

  const handleDeleteCase = (id: string) => {
    if (!confirm('Delete this case study?')) return
    startTransition(async () => {
      const res = await deleteAdminCaseStudyAction(id)
      onNotify({ text: res.message, ok: res.ok })
      if (res.ok) await refreshAll()
    })
  }

  const handleSaveMaterial = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingMaterial?.title) return
    startTransition(async () => {
      const res = await saveAdminMaterialAction(editingMaterial as AdminMaterialItem)
      onNotify({ text: res.message, ok: res.ok })
      if (res.ok) {
        setShowMaterialModal(false)
        setEditingMaterial(null)
        await refreshAll()
      }
    })
  }

  const handleDeleteMaterial = (id: string) => {
    if (!confirm('Delete this learning material?')) return
    startTransition(async () => {
      const res = await deleteAdminMaterialAction(id)
      onNotify({ text: res.message, ok: res.ok })
      if (res.ok) await refreshAll()
    })
  }

  return (
    <div className="space-y-8 pt-6 border-t border-white/10">
      {/* CASE STUDIES MANAGEMENT */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">Case Studies Management</h3>
            <p className="text-xs text-slate-400">
              Create, edit, publish, and organize architecture case studies with regional visibility.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingCase({
                title: '',
                slug: '',
                description: '',
                domain: 'Solution Architecture',
                difficulty: 'Intermediate',
                businessRequirements: [],
                securityRequirements: [],
                problemStatements: [],
                expectedArchitecture: [],
                visibilityMode: 'inherit',
                countries: '',
                published: true,
              })
              setShowCaseModal(true)
            }}
            className="button-secondary text-xs"
          >
            + Add Case Study
          </button>
        </div>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/8 bg-white/[0.02] text-slate-400">
                <tr>
                  <th className="p-3">Case Study</th>
                  <th className="p-3">Domain</th>
                  <th className="p-3">Difficulty</th>
                  <th className="p-3">Visibility</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {cases.map((cs) => (
                  <tr key={cs.id} className="hover:bg-white/[0.02]">
                    <td className="p-3">
                      <p className="font-semibold text-white">{cs.title}</p>
                      <p className="text-[11px] text-slate-400 line-clamp-1">{cs.description}</p>
                    </td>
                    <td className="p-3 text-slate-300">{cs.domain}</td>
                    <td className="p-3 text-slate-400">{cs.difficulty}</td>
                    <td className="p-3 text-slate-400">
                      {cs.visibilityMode}
                      {cs.countries ? ` (${cs.countries})` : ''}
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            const res = await saveAdminCaseStudyAction({
                              ...cs,
                              published: !cs.published,
                            })
                            onNotify({ text: res.message, ok: res.ok })
                            if (res.ok) await refreshAll()
                          })
                        }}
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          cs.published
                            ? 'bg-emerald-400/10 text-emerald-300'
                            : 'bg-slate-400/10 text-slate-400'
                        }`}
                      >
                        {cs.published ? 'PUBLISHED' : 'DRAFT'}
                      </button>
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCase(cs)
                          setShowCaseModal(true)
                        }}
                        className="px-2 py-1 rounded bg-white/5 text-slate-300 hover:bg-white/10 text-[11px]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCase(cs.id)}
                        className="text-rose-400 hover:text-rose-200 text-[11px]"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* LEARNING MATERIALS MANAGEMENT */}
      <div className="space-y-4 pt-4 border-t border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">Learning Materials Management</h3>
            <p className="text-xs text-slate-400">
              Attach uploaded files or links, organize into folders, and control publishing &amp; country access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingMaterial({
                title: '',
                slug: '',
                description: '',
                materialType: 'pdf',
                externalUrl: '',
                courseSlug: '',
                isPremium: false,
                visibilityMode: 'inherit',
                countries: '',
                published: true,
              })
              setShowMaterialModal(true)
            }}
            className="button-secondary text-xs"
          >
            + Add Learning Material
          </button>
        </div>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/8 bg-white/[0.02] text-slate-400">
                <tr>
                  <th className="p-3">Material Title</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Folder</th>
                  <th className="p-3">Tier</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {materials.map((mat) => (
                  <tr key={mat.id} className="hover:bg-white/[0.02]">
                    <td className="p-3">
                      <p className="font-semibold text-white">{mat.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {mat.fileName || mat.externalUrl || 'No attachment'}
                      </p>
                    </td>
                    <td className="p-3 uppercase text-slate-300">{mat.materialType}</td>
                    <td className="p-3 text-slate-400">{mat.folderName || 'Unfiled'}</td>
                    <td className="p-3 text-slate-300">{mat.isPremium ? 'PREMIUM' : 'FREE'}</td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            const res = await saveAdminMaterialAction({
                              ...mat,
                              published: !mat.published,
                            })
                            onNotify({ text: res.message, ok: res.ok })
                            if (res.ok) await refreshAll()
                          })
                        }}
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          mat.published
                            ? 'bg-emerald-400/10 text-emerald-300'
                            : 'bg-slate-400/10 text-slate-400'
                        }`}
                      >
                        {mat.published ? 'PUBLISHED' : 'DRAFT'}
                      </button>
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMaterial(mat)
                          setShowMaterialModal(true)
                        }}
                        className="px-2 py-1 rounded bg-white/5 text-slate-300 hover:bg-white/10 text-[11px]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMaterial(mat.id)}
                        className="text-rose-400 hover:text-rose-200 text-[11px]"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* FOLDERS & FILE UPLOADS */}
      <div className="grid gap-6 lg:grid-cols-2 pt-4 border-t border-white/10">
        {/* Folder Management */}
        <div className="card p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white">Folder Organization</h3>
            <p className="text-xs text-slate-400">Organize uploaded files, materials, and case studies.</p>
          </div>
          <form onSubmit={handleSaveFolder} className="flex gap-2">
            <input
              type="text"
              required
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="Folder name (e.g. Zero Trust Labs)"
              className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
            />
            <button type="submit" disabled={isPending} className="button-primary text-xs">
              {editingFolderId ? 'Update' : 'Create'}
            </button>
            {editingFolderId && (
              <button
                type="button"
                onClick={() => {
                  setEditingFolderId(undefined)
                  setFolderName('')
                }}
                className="button-secondary text-xs"
              >
                Cancel
              </button>
            )}
          </form>

          <div className="divide-y divide-white/5">
            {folders.map((fld) => (
              <div key={fld.id} className="flex items-center justify-between py-2 text-xs">
                <span className="font-medium text-white">{fld.name}</span>
                <div className="space-x-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFolderId(fld.id)
                      setFolderName(fld.name)
                    }}
                    className="text-slate-300 hover:text-white"
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFolder(fld.id)}
                    className="text-rose-400 hover:text-rose-200"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* File Upload */}
        <div className="card p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white">File Upload (Payload Media)</h3>
            <p className="text-xs text-slate-400">
              Upload PDFs, images, slides, or architecture diagrams (max 20 MB).
            </p>
          </div>
          <form onSubmit={handleUploadMedia} className="space-y-3">
            <input
              name="file"
              type="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.txt,.md,.pptx,.docx"
              className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-400/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-300"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                name="alt"
                type="text"
                value={uploadAlt}
                onChange={(e) => setUploadAlt(e.target.value)}
                placeholder="Title / Alt description"
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
              />
              <select
                name="folderId"
                value={uploadFolderId}
                onChange={(e) => setUploadFolderId(e.target.value)}
                className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="">No folder</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={isPending} className="button-primary text-xs">
              {isPending ? 'Uploading…' : 'Upload File'}
            </button>
          </form>

          {media.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/5 max-h-40 overflow-y-auto">
              {media.map((m) => (
                <div key={m.id} className="flex items-center justify-between text-[11px] text-slate-300">
                  <span className="truncate">{m.filename} ({m.alt})</span>
                  {m.url && (
                    <a
                      href={m.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-300 hover:underline shrink-0 ml-2"
                    >
                      Open
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Case Study Modal */}
      {showCaseModal && editingCase && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 overflow-y-auto">
          <form onSubmit={handleSaveCase} className="card max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-white">
                {editingCase.id ? 'Edit Case Study' : 'Create Case Study'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCaseModal(false)
                  setEditingCase(null)
                }}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Case study title"
                value={editingCase.title || ''}
                onChange={(e) => setEditingCase({ ...editingCase, title: e.target.value })}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white sm:col-span-2"
              />
              <select
                value={editingCase.domain || 'Solution Architecture'}
                onChange={(e) => setEditingCase({ ...editingCase, domain: e.target.value as any })}
                className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="Solution Architecture">Solution Architecture</option>
                <option value="Security Architecture">Security Architecture</option>
                <option value="Cloud Architecture">Cloud Architecture</option>
              </select>
              <select
                value={editingCase.difficulty || 'Intermediate'}
                onChange={(e) => setEditingCase({ ...editingCase, difficulty: e.target.value as any })}
                className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              <select
                value={editingCase.visibilityMode || 'inherit'}
                onChange={(e) =>
                  setEditingCase({
                    ...editingCase,
                    visibilityMode: e.target.value as ItemVisibilityMode,
                  })
                }
                className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="inherit">Visibility: Inherit Global</option>
                <option value="all">Visibility: All Countries</option>
                <option value="allowlist">Visibility: Allowlist</option>
                <option value="blocklist">Visibility: Blocklist</option>
              </select>
              <input
                type="text"
                placeholder="ISO countries (e.g. IN, US)"
                value={editingCase.countries || ''}
                onChange={(e) => setEditingCase({ ...editingCase, countries: e.target.value })}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
              />
            </div>
            <textarea
              rows={3}
              placeholder="Scenario description..."
              value={editingCase.description || ''}
              onChange={(e) => setEditingCase({ ...editingCase, description: e.target.value })}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
            />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={editingCase.published !== false}
                onChange={(e) => setEditingCase({ ...editingCase, published: e.target.checked })}
              />
              Published to learners
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowCaseModal(false)
                  setEditingCase(null)
                }}
                className="button-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" disabled={isPending} className="button-primary text-xs">
                {isPending ? 'Saving…' : 'Save Case Study'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Material Modal */}
      {showMaterialModal && editingMaterial && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 overflow-y-auto">
          <form onSubmit={handleSaveMaterial} className="card max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-white">
                {editingMaterial.id ? 'Edit Learning Material' : 'Create Learning Material'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowMaterialModal(false)
                  setEditingMaterial(null)
                }}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Material title"
                value={editingMaterial.title || ''}
                onChange={(e) => setEditingMaterial({ ...editingMaterial, title: e.target.value })}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white sm:col-span-2"
              />
              <select
                value={editingMaterial.materialType || 'pdf'}
                onChange={(e) =>
                  setEditingMaterial({ ...editingMaterial, materialType: e.target.value as any })
                }
                className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="pdf">PDF Handout</option>
                <option value="slides">Slide Deck</option>
                <option value="cheat-sheet">Architecture Cheat Sheet</option>
                <option value="lab-guide">Lab Guide</option>
                <option value="reference">Reference Document</option>
              </select>
              <select
                value={editingMaterial.folderId || ''}
                onChange={(e) => setEditingMaterial({ ...editingMaterial, folderId: e.target.value })}
                className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="">No Folder</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <select
                value={editingMaterial.fileId || ''}
                onChange={(e) => setEditingMaterial({ ...editingMaterial, fileId: e.target.value })}
                className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="">Attach Uploaded File (optional)</option>
                {media.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.filename}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="External URL (optional)"
                value={editingMaterial.externalUrl || ''}
                onChange={(e) =>
                  setEditingMaterial({ ...editingMaterial, externalUrl: e.target.value })
                }
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
              />
              <select
                value={editingMaterial.visibilityMode || 'inherit'}
                onChange={(e) =>
                  setEditingMaterial({
                    ...editingMaterial,
                    visibilityMode: e.target.value as ItemVisibilityMode,
                  })
                }
                className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="inherit">Visibility: Inherit Global</option>
                <option value="all">Visibility: All Countries</option>
                <option value="allowlist">Visibility: Allowlist</option>
                <option value="blocklist">Visibility: Blocklist</option>
              </select>
              <input
                type="text"
                placeholder="ISO countries (e.g. IN, US)"
                value={editingMaterial.countries || ''}
                onChange={(e) =>
                  setEditingMaterial({ ...editingMaterial, countries: e.target.value })
                }
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Summary..."
              value={editingMaterial.description || ''}
              onChange={(e) =>
                setEditingMaterial({ ...editingMaterial, description: e.target.value })
              }
              className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
            />
            <div className="flex flex-wrap gap-4 text-xs text-slate-300">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(editingMaterial.isPremium)}
                  onChange={(e) =>
                    setEditingMaterial({ ...editingMaterial, isPremium: e.target.checked })
                  }
                />
                Premium (Enrolled only)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingMaterial.published !== false}
                  onChange={(e) =>
                    setEditingMaterial({ ...editingMaterial, published: e.target.checked })
                  }
                />
                Published
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowMaterialModal(false)
                  setEditingMaterial(null)
                }}
                className="button-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" disabled={isPending} className="button-primary text-xs">
                {isPending ? 'Saving…' : 'Save Material'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export function GovernanceSettingsPanel({ onNotify }: ContentPanelsProps) {
  const [isPending, startTransition] = useTransition()
  const [settings, setSettings] = useState<PlatformSettingsData | null>(null)

  useEffect(() => {
    getPlatformSettingsAction()
      .then((res) => setSettings(res))
      .catch(() => {})
  }, [])

  if (!settings) {
    return (
      <div className="card p-5 text-xs text-slate-400">
        Loading certification &amp; regional visibility settings...
      </div>
    )
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      const res = await updatePlatformSettingsAction(settings)
      onNotify({ text: res.message, ok: res.ok })
      if (res.ok && res.settings) setSettings(res.settings)
    })
  }

  return (
    <form onSubmit={handleSave} className="card p-6 space-y-5 border-amber-400/20">
      <div>
        <h3 className="text-sm font-bold text-white">
          Certification Rules, Country Visibility &amp; Branding Config
        </h3>
        <p className="text-xs text-slate-400 mt-1">
          Configure course completion % (MOM: 80%), final quiz passing rule (tentative 70–80%), regional visibility policy, and Powered By attribution.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-xs text-slate-300 space-y-1">
          <span>Required Course Completion (%)</span>
          <input
            type="number"
            min={1}
            max={100}
            value={settings.requiredCourseCompletionPercent}
            onChange={(e) =>
              setSettings({
                ...settings,
                requiredCourseCompletionPercent: Number(e.target.value),
              })
            }
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
          />
        </label>

        <label className="text-xs text-slate-300 space-y-1">
          <span>Final Quiz Passing Score (70–80% pending approval)</span>
          <input
            type="number"
            min={0}
            max={100}
            placeholder="Unset until approved"
            value={settings.requiredQuizPassingScore ?? ''}
            onChange={(e) =>
              setSettings({
                ...settings,
                requiredQuizPassingScore:
                  e.target.value === '' ? null : Number(e.target.value),
              })
            }
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
          />
        </label>

        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.quizPassingRuleApproved}
              onChange={(e) =>
                setSettings({ ...settings, quizPassingRuleApproved: e.target.checked })
              }
            />
            <span>Approve Quiz Rule for Certificate Issuance</span>
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 pt-3 border-t border-white/8">
        <label className="text-xs text-slate-300 space-y-1">
          <span>Global Country Visibility Mode</span>
          <select
            value={settings.countryVisibilityMode}
            onChange={(e) =>
              setSettings({
                ...settings,
                countryVisibilityMode: e.target.value as CountryVisibilityMode,
              })
            }
            className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
          >
            <option value="all">All Countries Allowed (Default)</option>
            <option value="allowlist">Allowlist Countries Only</option>
            <option value="blocklist">Blocklist Specific Countries</option>
          </select>
        </label>

        <label className="text-xs text-slate-300 space-y-1">
          <span>Allowed ISO-2 Countries</span>
          <input
            type="text"
            placeholder="e.g. IN, US"
            value={settings.allowedCountries}
            onChange={(e) =>
              setSettings({ ...settings, allowedCountries: e.target.value })
            }
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
          />
        </label>

        <label className="text-xs text-slate-300 space-y-1">
          <span>Blocked ISO-2 Countries</span>
          <input
            type="text"
            placeholder="e.g. XX"
            value={settings.blockedCountries}
            onChange={(e) =>
              setSettings({ ...settings, blockedCountries: e.target.value })
            }
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_auto] items-end pt-3 border-t border-white/8">
        <label className="text-xs text-slate-300 space-y-1">
          <span>&ldquo;Powered By&rdquo; Attribution Label</span>
          <input
            type="text"
            value={settings.poweredByText}
            onChange={(e) => setSettings({ ...settings, poweredByText: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white"
          />
        </label>

        <button type="submit" disabled={isPending} className="button-primary text-xs">
          {isPending ? 'Saving…' : 'Save Governance Settings'}
        </button>
      </div>
    </form>
  )
}
