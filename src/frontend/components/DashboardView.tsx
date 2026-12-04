'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { PageFrame } from '@frontend/layouts/PageFrame'
import { Icon } from '@frontend/components/icons'
import { featureLinks } from '@frontend/data/curriculum'
import {
  getLearnerOverviewMetricsAction,
  type LearnerOverviewMetrics,
} from '@/backend/actions/certification-actions'

export function DashboardView() {
  const [metrics, setMetrics] = useState<LearnerOverviewMetrics | null>(null)

  useEffect(() => {
    getLearnerOverviewMetricsAction()
      .then((res) => setMetrics(res))
      .catch(() => {})
  }, [])

  return (
    <PageFrame title="Dashboard" eyebrow="Your learning workspace">
      {metrics && (
        <div className="card mb-6 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Overall Course Completion
              </p>
              <p className="text-sm font-bold text-white mt-0.5">
                {metrics.completedLessonsCount} of {metrics.totalLessonsCount} lessons completed ({metrics.overallProgressPercent}%)
              </p>
            </div>
            <Link href="/profile" className="text-xs font-semibold text-emerald-300 hover:underline">
              View Progress &amp; Certificates →
            </Link>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${metrics.overallProgressPercent}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {featureLinks.map((f) => (
          <Link
            href={f.href}
            key={f.title}
            className="group card flex min-h-44 flex-col justify-between p-6"
          >
            <div className="flex items-start justify-between">
              <span className="grid size-11 place-items-center rounded-xl border border-white/8 bg-white/[.04] text-emerald-300">
                <Icon name={f.icon} className="size-5" />
              </span>
              <Icon
                name="arrow"
                className="size-5 text-slate-600 transition group-hover:translate-x-1 group-hover:text-emerald-300"
              />
            </div>
            <div>
              <h2 className="text-lg font-semibold">{f.title}</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">{f.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </PageFrame>
  )
}
