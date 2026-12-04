import fs from 'fs'
import path from 'path'
import { getPayloadClient } from '../repositories/payload'

const DEV_ORDERS_FILE = path.resolve(process.cwd(), 'scratch/dev-orders.json')

export async function loadOrdersForUser(user: any): Promise<any[]> {
  if (!user) return []
  const combined: any[] = []

  try {
    const payload = await getPayloadClient()
    const result = await payload.find({
      collection: 'orders',
      where: { learner: { equals: user.id } },
      limit: 50,
      sort: '-createdAt',
      overrideAccess: true,
    })
    if (Array.isArray(result.docs)) {
      combined.push(...result.docs)
    }
  } catch {}

  if (process.env.NODE_ENV !== 'production') {
    try {
      if (fs.existsSync(DEV_ORDERS_FILE)) {
        const raw = JSON.parse(fs.readFileSync(DEV_ORDERS_FILE, 'utf8'))
        if (Array.isArray(raw)) combined.push(...raw)
      }
    } catch {}
  }

  return combined
}
