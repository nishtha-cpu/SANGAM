import { notFound } from 'next/navigation'
import Link from 'next/link'
import { PageFrame } from '@frontend/layouts/PageFrame'
import { InfoCard } from '@frontend/components/InfoCard'
import { Icon } from '@frontend/components/icons'
import { getPublicCaseStudyBySlugAction } from '@/backend/actions/content-actions'

export const dynamic = 'force-dynamic'

export default async function DynamicCaseStudyPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const caseStudy = await getPublicCaseStudyBySlugAction(slug)

  if (!caseStudy) {
    notFound()
  }

  return (
    <PageFrame eyebrow={`Case study · ${caseStudy.domain}`}>
      <div className="max-w-4xl">
        <div className="flex flex-wrap gap-2">
          <span className="badge">{caseStudy.difficulty}</span>
          <span className="badge">{caseStudy.domain}</span>
        </div>
        <h1 className="mt-6 text-4xl font-semibold tracking-tight md:text-5xl">
          {caseStudy.title}
        </h1>
        <p className="mt-6 text-lg leading-8 text-slate-400">{caseStudy.description}</p>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {caseStudy.businessRequirements.length > 0 && (
            <InfoCard
              title="Business requirements"
              items={caseStudy.businessRequirements}
            />
          )}
          {caseStudy.securityRequirements.length > 0 && (
            <InfoCard
              title="Security requirements"
              items={caseStudy.securityRequirements}
            />
          )}
          {caseStudy.problemStatements.length > 0 && (
            <InfoCard title="Problem statement" items={caseStudy.problemStatements} />
          )}
          {caseStudy.expectedArchitecture.length > 0 && (
            <InfoCard
              title="Expected architecture"
              items={caseStudy.expectedArchitecture}
            />
          )}
        </div>
        <Link href="/design-review" className="button-primary mt-8 inline-flex">
          Start designing <Icon name="arrow" className="size-4" />
        </Link>
      </div>
    </PageFrame>
  )
}
