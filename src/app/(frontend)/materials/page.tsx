import { Metadata } from 'next'
import { PageFrame } from '@frontend/layouts/PageFrame'
import { MaterialsView } from '@frontend/components/MaterialsView'
import { getPublicMaterialsAction } from '@/backend/actions/content-actions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Learning Materials | SANGAM Security Architecture',
  description:
    'Access architecture cheat sheets, lab guides, slide decks, and downloadable study materials.',
}

export default async function MaterialsPage() {
  const materials = await getPublicMaterialsAction()

  return (
    <PageFrame
      title="Learning Materials"
      eyebrow="Study guides, blueprints & lab handouts"
      wide
    >
      <MaterialsView initialMaterials={materials} />
    </PageFrame>
  )
}
