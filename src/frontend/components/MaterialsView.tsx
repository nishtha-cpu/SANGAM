'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Icon } from '@frontend/components/icons'
import type { AdminMaterialItem } from '@/admin-panel/content/content-actions'

interface MaterialsViewProps {
  initialMaterials: AdminMaterialItem[]
}

export function MaterialsView({ initialMaterials }: MaterialsViewProps) {
  const [query, setQuery] = useState('')
  const [selectedFolder, setSelectedFolder] = useState('All')
  const [selectedType, setSelectedType] = useState('All')

  const folders = [
    'All',
    ...Array.from(new Set(initialMaterials.map((m) => m.folderName).filter(Boolean) as string[])),
  ]

  const filtered = initialMaterials.filter((m) => {
    const matchesFolder = selectedFolder === 'All' || m.folderName === selectedFolder
    const matchesType = selectedType === 'All' || m.materialType === selectedType
    const matchesQuery = `${m.title} ${m.description} ${m.folderName || ''}`
      .toLowerCase()
      .includes(query.toLowerCase())
    return matchesFolder && matchesType && matchesQuery
  })

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <Icon
            name="search"
            className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-500"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search study guides, cheat sheets, slides..."
            className="input pl-11"
          />
        </label>
        <select
          value={selectedFolder}
          onChange={(e) => setSelectedFolder(e.target.value)}
          className="input sm:w-52"
        >
          {folders.map((f) => (
            <option key={f} value={f}>
              {f === 'All' ? 'All Folders' : f}
            </option>
          ))}
        </select>
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="input sm:w-48"
        >
          <option value="All">All Material Types</option>
          <option value="pdf">PDF Handout</option>
          <option value="slides">Slide Deck</option>
          <option value="cheat-sheet">Cheat Sheet</option>
          <option value="lab-guide">Lab Guide</option>
          <option value="reference">Reference Doc</option>
        </select>
      </div>

      {filtered.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((mat) => {
            const targetHref = mat.fileUrl || mat.externalUrl
            return (
              <article key={mat.id} className="card flex flex-col justify-between p-6 space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="badge border-emerald-400/30 bg-emerald-400/10 text-emerald-300 text-[10px] uppercase">
                      {mat.materialType}
                    </span>
                    {mat.folderName && (
                      <span className="text-[11px] text-slate-400">{mat.folderName}</span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-white">{mat.title}</h2>
                  <p className="text-xs leading-relaxed text-slate-400">{mat.description}</p>
                </div>

                <div className="border-t border-white/8 pt-4 flex items-center justify-between">
                  {mat.isPremium && !targetHref ? (
                    <Link
                      href="/plans"
                      className="text-xs font-semibold text-amber-300 hover:underline"
                    >
                      🔒 Unlock with Membership →
                    </Link>
                  ) : targetHref ? (
                    <a
                      href={targetHref}
                      target={targetHref.startsWith('http') ? '_blank' : undefined}
                      rel="noopener noreferrer"
                      className="button-primary text-xs !py-2 !px-3.5"
                    >
                      {mat.fileUrl ? 'Download Resource' : 'Open Material'} →
                    </a>
                  ) : (
                    <span className="text-xs text-slate-500">Resource attached in Admin</span>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="card p-10 text-center text-xs text-slate-400">
          No learning materials matched your current filter or regional visibility policy.
        </div>
      )}
    </div>
  )
}
