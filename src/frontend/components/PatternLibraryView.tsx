'use client'

import { useState } from 'react'
import { PageFrame } from '@frontend/layouts/PageFrame'
import { Icon } from '@frontend/components/icons'
import { securityPatterns } from '@frontend/data/curriculum'

export function PatternLibraryView() {
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All categories')
  const [activePattern, setActivePattern] = useState<{
    category: string
    name: string
    description: string
  } | null>(null)

  const all = securityPatterns
    .flatMap(([category, items]) =>
      items.map((name, i) => ({
        category,
        name,
        description:
          i % 2
            ? 'A reusable control pattern for reducing identity and data exposure risk.'
            : 'A proven security architecture approach with practical implementation guidance.',
      })),
    )
    .filter(
      (x) =>
        (selectedCategory === 'All categories' || x.category === selectedCategory) &&
        x.name.toLowerCase().includes(query.toLowerCase()),
    )

  return (
    <PageFrame title="Pattern Library" eyebrow="Reusable security building blocks">
      <div className="mb-7 grid gap-3 md:grid-cols-[1fr_240px]">
        <label className="relative">
          <Icon
            name="search"
            className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-500"
          />
          <input
            className="input pl-11"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search security patterns"
          />
        </label>
        <select
          className="input"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
        >
          <option value="All categories">All categories</option>
          {securityPatterns.map((p) => (
            <option key={p[0]} value={p[0]}>
              {p[0]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {all.map((p) => (
          <article key={p.name} className="card flex flex-col p-6">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-emerald-300">
              {p.category}
            </p>
            <h2 className="mt-3 text-lg font-semibold">{p.name}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">{p.description}</p>
            <div className="mt-5 space-y-2 text-xs text-slate-500">
              <p>
                <strong className="text-slate-300">Purpose:</strong> Reduce attack paths and enforce
                trust boundaries.
              </p>
              <p>
                <strong className="text-slate-300">Advantage:</strong> Auditable, scalable and
                implementation-ready.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePattern(p)}
              className="mt-6 flex items-center gap-2 text-xs font-semibold text-emerald-300 hover:text-emerald-200"
            >
              View implementation guide <Icon name="arrow" className="size-3.5" />
            </button>
          </article>
        ))}
      </div>

      {activePattern && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4">
          <div className="card max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  {activePattern.category}
                </p>
                <h3 className="mt-1 text-lg font-bold text-white">{activePattern.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePattern(null)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <p className="text-sm leading-relaxed text-slate-300">{activePattern.description}</p>
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-2 text-xs text-slate-300">
              <p>
                <strong className="text-white">Control Placement:</strong> Enforce at trust boundary ingress and service-to-service policy enforcement points.
              </p>
              <p>
                <strong className="text-white">Verification Criteria:</strong> Automated audit logs, least-privilege scoping, and fail-closed defaults.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActivePattern(null)}
                className="button-secondary text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </PageFrame>
  )
}
