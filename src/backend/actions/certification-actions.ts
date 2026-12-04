'use server'

import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { getPayloadClient } from '../repositories/payload'
import { getCurrentUser } from '../auth/app-auth'
import { getAllCourses } from '../repositories/courses'
import { getPlatformSettingsAction } from './platform-actions'

export interface CourseProgressSummary {
  courseSlug: string
  courseTitle: string
  totalLessons: number
  completedLessons: number
  completedLessonIds: string[]
  completionPercent: number
  bestQuizScore: number | null
  requiredCompletionPercent: number
  requiredQuizPassingScore: number | null
  quizPassingRuleApproved: boolean
  eligible: boolean
  eligibilityReason:
    | 'unauthenticated'
    | 'pending_rule_confirmation'
    | 'incomplete_course'
    | 'quiz_not_passed'
    | 'eligible'
  message: string
  certificate?: CertificateItem | null
}

export interface CertificateItem {
  id: string
  certificateCode: string
  courseSlug: string
  courseTitle: string
  learnerName: string
  completionPercent: number
  quizScorePercent: number
  issuedAt: string
}

export interface LearnerOverviewMetrics {
  overallProgressPercent: number
  completedLessonsCount: number
  totalLessonsCount: number
  completedQuizzesCount: number
  designReviewsCount: number
  certificates: CertificateItem[]
  courseProgress: CourseProgressSummary[]
}

const DEV_PROGRESS_FILE = path.resolve(process.cwd(), 'scratch/dev-watch-progress.json')
const DEV_QUIZ_ATTEMPTS_FILE = path.resolve(process.cwd(), 'scratch/dev-quiz-attempts.json')
const DEV_CERTIFICATES_FILE = path.resolve(process.cwd(), 'scratch/dev-certificates.json')

function readJsonFile(filePath: string): any[] {
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
      return Array.isArray(parsed) ? parsed : []
    }
  } catch {}
  return []
}

function writeJsonFile(filePath: string, data: any[]): void {
  const dir = path.dirname(filePath)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8')
}

async function getLearnerCompletedLessonKeys(learnerId: string): Promise<Set<string>> {
  const completedKeys = new Set<string>()
  let payloadLoaded = false

  try {
    const payload = await getPayloadClient()
    const res = await (payload as any).find({
      collection: 'watch-progress',
      where: {
        and: [{ learner: { equals: learnerId } }, { completed: { equals: true } }],
      },
      depth: 1,
      limit: 500,
      overrideAccess: true,
    })
    if (Array.isArray(res.docs)) {
      payloadLoaded = true
      for (const doc of res.docs) {
        const slug = typeof doc.classItem === 'object' ? doc.classItem?.slug : null
        if (slug) completedKeys.add(String(slug))
      }
    }
  } catch {}

  if (!payloadLoaded && process.env.NODE_ENV !== 'production') {
    const devRows = readJsonFile(DEV_PROGRESS_FILE)
    for (const row of devRows) {
      if (row.learnerId === learnerId && row.completed && row.classSlug) {
        completedKeys.add(String(row.classSlug))
      }
    }
  }

  return completedKeys
}

async function getLearnerCompletedQuizScores(learnerId: string): Promise<{
  bestScore: number | null
  completedCount: number
}> {
  let bestScore: number | null = null
  let completedCount = 0
  let payloadLoaded = false

  try {
    const payload = await getPayloadClient()
    const res = await (payload as any).find({
      collection: 'quiz-attempts',
      where: {
        and: [{ learner: { equals: learnerId } }, { status: { equals: 'completed' } }],
      },
      limit: 500,
      overrideAccess: true,
    })
    if (Array.isArray(res.docs)) {
      payloadLoaded = true
      completedCount = res.docs.length
      for (const doc of res.docs) {
        const s = Number(doc.score)
        if (!Number.isNaN(s) && (bestScore === null || s > bestScore)) {
          bestScore = s
        }
      }
      return { bestScore, completedCount }
    }
  } catch {}

  if (!payloadLoaded && process.env.NODE_ENV !== 'production') {
    const devRows = readJsonFile(DEV_QUIZ_ATTEMPTS_FILE).filter(
      (a) => a.learnerId === learnerId && a.status === 'completed'
    )
    completedCount = devRows.length
    for (const row of devRows) {
      const s = Number(row.score)
      if (!Number.isNaN(s) && (bestScore === null || s > bestScore)) {
        bestScore = s
      }
    }
  }

  return { bestScore, completedCount }
}

async function getLearnerCertificates(learnerId: string): Promise<CertificateItem[]> {
  try {
    const payload = await getPayloadClient()
    const res = await (payload as any).find({
      collection: 'certificates',
      where: { learner: { equals: learnerId } },
      depth: 1,
      limit: 100,
      sort: '-issuedAt',
      overrideAccess: true,
    })
    return (res.docs || []).map((doc: any) => ({
      id: String(doc.id),
      certificateCode: doc.certificateCode,
      courseSlug: doc.courseSlug,
      courseTitle: doc.courseTitle,
      learnerName:
        (typeof doc.learner === 'object' ? doc.learner?.name : undefined) || 'Learner',
      completionPercent: Number(doc.completionPercent) || 0,
      quizScorePercent: Number(doc.quizScorePercent) || 0,
      issuedAt: doc.issuedAt,
    }))
  } catch {}

  if (process.env.NODE_ENV !== 'production') {
    return readJsonFile(DEV_CERTIFICATES_FILE).filter((c) => c.learnerId === learnerId)
  }
  return []
}

async function getLearnerReviewsCount(learnerId: string): Promise<number> {
  try {
    const payload = await getPayloadClient()
    const res = await (payload as any).count({
      collection: 'reviews',
      where: { learner: { equals: learnerId } },
      overrideAccess: true,
    })
    return res.totalDocs || 0
  } catch {}
  return 0
}

export async function getCourseProgressAndCertificationAction(
  courseSlug: string
): Promise<CourseProgressSummary> {
  const courses = getAllCourses()
  const course = courses.find((c) => c.slug === courseSlug || c.id === courseSlug)
  const settings = await getPlatformSettingsAction()

  if (!course) {
    return {
      courseSlug,
      courseTitle: courseSlug,
      totalLessons: 0,
      completedLessons: 0,
      completedLessonIds: [],
      completionPercent: 0,
      bestQuizScore: null,
      requiredCompletionPercent: settings.requiredCourseCompletionPercent,
      requiredQuizPassingScore: settings.requiredQuizPassingScore,
      quizPassingRuleApproved: settings.quizPassingRuleApproved,
      eligible: false,
      eligibilityReason: 'incomplete_course',
      message: 'Course not found.',
      certificate: null,
    }
  }

  const user = await getCurrentUser()
  if (!user) {
    return {
      courseSlug: course.slug,
      courseTitle: course.title,
      totalLessons: course.lessons.length,
      completedLessons: 0,
      completedLessonIds: [],
      completionPercent: 0,
      bestQuizScore: null,
      requiredCompletionPercent: settings.requiredCourseCompletionPercent,
      requiredQuizPassingScore: settings.requiredQuizPassingScore,
      quizPassingRuleApproved: settings.quizPassingRuleApproved,
      eligible: false,
      eligibilityReason: 'unauthenticated',
      message: 'Sign in to track lesson completion and certification eligibility.',
      certificate: null,
    }
  }

  const [completedKeys, quizStats, certificates] = await Promise.all([
    getLearnerCompletedLessonKeys(user.id),
    getLearnerCompletedQuizScores(user.id),
    getLearnerCertificates(user.id),
  ])

  const completedLessonIds = course.lessons
    .filter(
      (l) =>
        completedKeys.has(`${course.slug}:${l.id}`) ||
        completedKeys.has(l.id)
    )
    .map((l) => l.id)

  const totalLessons = course.lessons.length
  const completedLessons = completedLessonIds.length
  const completionPercent =
    totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0

  const existingCert = certificates.find((c) => c.courseSlug === course.slug) || null

  let eligible = false
  let eligibilityReason: CourseProgressSummary['eligibilityReason'] = 'incomplete_course'
  let message = ''

  if (!settings.quizPassingRuleApproved || settings.requiredQuizPassingScore === null) {
    eligibilityReason = 'pending_rule_confirmation'
    message = `Course completion is ${completionPercent}% (required: ${settings.requiredCourseCompletionPercent}%). Final quiz passing score rule (tentative 70–80%) is pending stakeholder confirmation in Admin Settings.`
  } else if (completionPercent < settings.requiredCourseCompletionPercent) {
    eligibilityReason = 'incomplete_course'
    message = `Complete at least ${settings.requiredCourseCompletionPercent}% of course lessons (currently ${completionPercent}%).`
  } else if (
    quizStats.bestScore === null ||
    quizStats.bestScore < settings.requiredQuizPassingScore
  ) {
    eligibilityReason = 'quiz_not_passed'
    message = `Pass an assessment quiz with at least ${settings.requiredQuizPassingScore}% (current best: ${quizStats.bestScore !== null ? `${quizStats.bestScore}%` : 'no completed attempts'}).`
  } else {
    eligible = true
    eligibilityReason = 'eligible'
    message = 'You meet both the course completion and approved quiz score requirements.'
  }

  return {
    courseSlug: course.slug,
    courseTitle: course.title,
    totalLessons,
    completedLessons,
    completedLessonIds,
    completionPercent,
    bestQuizScore: quizStats.bestScore,
    requiredCompletionPercent: settings.requiredCourseCompletionPercent,
    requiredQuizPassingScore: settings.requiredQuizPassingScore,
    quizPassingRuleApproved: settings.quizPassingRuleApproved,
    eligible,
    eligibilityReason,
    message,
    certificate: existingCert,
  }
}

export async function issueCertificateAction(courseSlug: string): Promise<{
  ok: boolean
  message: string
  certificate?: CertificateItem
}> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: 'Authentication required to claim a certificate.' }
  }

  const summary = await getCourseProgressAndCertificationAction(courseSlug)
  if (summary.certificate) {
    return {
      ok: true,
      message: 'Certificate retrieved.',
      certificate: summary.certificate,
    }
  }

  if (!summary.eligible || summary.requiredQuizPassingScore === null || summary.bestQuizScore === null) {
    return {
      ok: false,
      message: summary.message,
    }
  }

  const certificateCode = `SGM-CERT-${new Date().getFullYear()}-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`
  const issuedAt = new Date().toISOString()
  const learnerName = user.name || user.email || 'Learner'

  try {
    const payload = await getPayloadClient()
    const created = await (payload as any).create({
      collection: 'certificates',
      data: {
        certificateCode,
        learner: user.id,
        courseSlug: summary.courseSlug,
        courseTitle: summary.courseTitle,
        completionPercent: summary.completionPercent,
        quizScorePercent: summary.bestQuizScore,
        requiredCompletionPercent: summary.requiredCompletionPercent,
        requiredQuizScorePercent: summary.requiredQuizPassingScore,
        issuedAt,
      },
      overrideAccess: true,
    })

    return {
      ok: true,
      message: 'Certificate issued successfully.',
      certificate: {
        id: String(created.id),
        certificateCode,
        courseSlug: summary.courseSlug,
        courseTitle: summary.courseTitle,
        learnerName,
        completionPercent: summary.completionPercent,
        quizScorePercent: summary.bestQuizScore,
        issuedAt,
      },
    }
  } catch (err: any) {
    if (process.env.NODE_ENV !== 'production') {
      const certs = readJsonFile(DEV_CERTIFICATES_FILE)
      const certRecord = {
        id: `cert_${Date.now()}`,
        learnerId: user.id,
        learnerName,
        certificateCode,
        courseSlug: summary.courseSlug,
        courseTitle: summary.courseTitle,
        completionPercent: summary.completionPercent,
        quizScorePercent: summary.bestQuizScore,
        requiredCompletionPercent: summary.requiredCompletionPercent,
        requiredQuizScorePercent: summary.requiredQuizPassingScore,
        issuedAt,
      }
      certs.unshift(certRecord)
      writeJsonFile(DEV_CERTIFICATES_FILE, certs)
      return {
        ok: true,
        message: 'Certificate issued successfully.',
        certificate: certRecord,
      }
    }
    return {
      ok: false,
      message: err?.message || 'Failed to issue certificate.',
    }
  }
}

export async function getLearnerOverviewMetricsAction(): Promise<LearnerOverviewMetrics> {
  const user = await getCurrentUser()
  const courses = getAllCourses().filter((c) => c.published)

  if (!user) {
    return {
      overallProgressPercent: 0,
      completedLessonsCount: 0,
      totalLessonsCount: courses.reduce((acc, c) => acc + c.lessons.length, 0),
      completedQuizzesCount: 0,
      designReviewsCount: 0,
      certificates: [],
      courseProgress: [],
    }
  }

  const [completedKeys, quizStats, certificates, reviewsCount] = await Promise.all([
    getLearnerCompletedLessonKeys(user.id),
    getLearnerCompletedQuizScores(user.id),
    getLearnerCertificates(user.id),
    getLearnerReviewsCount(user.id),
  ])

  const courseProgress = await Promise.all(
    courses.map((c) => getCourseProgressAndCertificationAction(c.slug))
  )

  const totalLessonsCount = courses.reduce((acc, c) => acc + c.lessons.length, 0)
  const completedLessonsCount = courses.reduce(
    (acc, c) =>
      acc +
      c.lessons.filter(
        (l) => completedKeys.has(`${c.slug}:${l.id}`) || completedKeys.has(l.id)
      ).length,
    0
  )
  const overallProgressPercent =
    totalLessonsCount > 0
      ? Math.min(100, Math.round((completedLessonsCount / totalLessonsCount) * 100))
      : 0

  return {
    overallProgressPercent,
    completedLessonsCount,
    totalLessonsCount,
    completedQuizzesCount: quizStats.completedCount,
    designReviewsCount: reviewsCount,
    certificates,
    courseProgress,
  }
}
