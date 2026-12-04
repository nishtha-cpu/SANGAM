'use server'

import fs from 'fs'
import path from 'path'
import { getPayloadClient } from '@/backend/repositories/payload'
import { getAdminUser } from '@/admin-panel/auth/admin-auth'

export type PlatformAnalyticsData = {
  totalRevenue: number
  paidOrdersCount: number
  totalLearners: number
  activeSubscriptions: number
  totalQuizzesTaken: number
  averageQuizScore: number
  pendingReviewsCount: number
  totalClasses: number
}

/**
 * Server Action: Aggregates real-time business and learning analytics (AN-1, AN-2).
 */
export async function getPlatformAnalyticsAction(): Promise<PlatformAnalyticsData> {
  const admin = await getAdminUser()
  if (!admin) {
    return {
      totalRevenue: 0,
      paidOrdersCount: 0,
      totalLearners: 0,
      activeSubscriptions: 0,
      totalQuizzesTaken: 0,
      averageQuizScore: 0,
      pendingReviewsCount: 0,
      totalClasses: 0,
    }
  }

  let totalRevenue = 0
  let paidOrdersCount = 0
  let totalLearners = 0
  let activeSubscriptions = 0
  let totalQuizzesTaken = 0
  let averageQuizScore = 0
  let pendingReviewsCount = 0
  let totalClasses = 0

  let payloadConnected = false

  try {
    const payload = await getPayloadClient()

    const [ordersRes, learnersRes, quizzesRes, reviewsRes, classesRes] = await Promise.all([
      (payload as any).find({ collection: 'orders', limit: 500, overrideAccess: true }),
      (payload as any).count({ collection: 'users', overrideAccess: true }).catch(() => ({ totalDocs: 0 })),
      (payload as any).find({ collection: 'quiz-attempts', where: { status: { equals: 'completed' } }, limit: 500, overrideAccess: true }).catch(() => ({ docs: [] })),
      (payload as any).count({ collection: 'reviews', where: { status: { equals: 'submitted' } }, overrideAccess: true }).catch(() => ({ totalDocs: 0 })),
      (payload as any).count({ collection: 'classes', overrideAccess: true }).catch(() => ({ totalDocs: 0 })),
    ])
    payloadConnected = true

    // Calculate revenue from paid orders
    if (ordersRes.docs && ordersRes.docs.length > 0) {
      ordersRes.docs.forEach((o: any) => {
        if (o.paymentStatus === 'paid') {
          totalRevenue += Number(o.amount) || 0
          paidOrdersCount++
          if (o.subscriptionStatus === 'active') {
            activeSubscriptions++
          }
        }
      })
    }

    totalLearners = learnersRes.totalDocs || 0
    pendingReviewsCount = reviewsRes.totalDocs || 0
    totalClasses = classesRes.totalDocs || 0

    // Calculate quiz performance metrics
    if (quizzesRes.docs && quizzesRes.docs.length > 0) {
      totalQuizzesTaken = quizzesRes.docs.length
      const totalScoreSum = quizzesRes.docs.reduce((acc: number, curr: any) => acc + (Number(curr.score) || 0), 0)
      averageQuizScore = Math.round(totalScoreSum / totalQuizzesTaken)
    }
  } catch {}

  if (!payloadConnected && process.env.NODE_ENV !== 'production') {
    // Fallback to local persistent stores ONLY when Payload DB is offline in local dev
    if (totalLearners === 0) {
      try {
        const { getDevUsers } = await import('@/backend/auth/dev-auth')
        totalLearners = getDevUsers().length
      } catch {}
    }

    if (totalClasses === 0) {
      try {
        const { getAllCourses } = await import('@/backend/repositories/courses')
        const courses = getAllCourses()
        totalClasses = courses.reduce((acc, c) => acc + c.lessons.length, 0)
      } catch {}
    }

    if (totalQuizzesTaken === 0) {
      try {
        const attemptsPath = path.resolve(process.cwd(), 'scratch/dev-quiz-attempts.json')
        if (fs.existsSync(attemptsPath)) {
          const list = JSON.parse(fs.readFileSync(attemptsPath, 'utf8'))
          const completed = list.filter((a: any) => a.status === 'completed')
          if (completed.length > 0) {
            totalQuizzesTaken = completed.length
            const sum = completed.reduce((acc: number, c: any) => acc + (Number(c.score) || 0), 0)
            averageQuizScore = Math.round(sum / totalQuizzesTaken)
          }
        }
      } catch {}
    }

    if (totalRevenue === 0 && paidOrdersCount === 0) {
      try {
        const ordersPath = path.resolve(process.cwd(), 'scratch/dev-orders.json')
        if (fs.existsSync(ordersPath)) {
          const orders = JSON.parse(fs.readFileSync(ordersPath, 'utf8'))
          orders.forEach((o: any) => {
            if (o.paymentStatus === 'paid') {
              totalRevenue += Number(o.amount) || 0
              paidOrdersCount++
              if (o.subscriptionStatus === 'active') activeSubscriptions++
            }
          })
        }
      } catch {}
    }
  }

  return {
    totalRevenue,
    paidOrdersCount,
    totalLearners,
    activeSubscriptions,
    totalQuizzesTaken,
    averageQuizScore,
    pendingReviewsCount,
    totalClasses,
  }
}
