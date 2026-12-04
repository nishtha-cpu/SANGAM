import type { CourseEnrollmentRecord } from '../auth/dev-auth'
import type { CourseItem, CourseLesson } from '../repositories/courses'

export function isLessonFreePreview(
  lesson: Partial<Pick<CourseLesson, 'isPreview' | 'isTrial'>>
): boolean {
  return lesson.isPreview !== undefined ? Boolean(lesson.isPreview) : Boolean(lesson.isTrial)
}

export interface LessonAccessResult {
  allowed: boolean
  isPreview: boolean
  isTrial: boolean
  isLocked: boolean
  reason?:
    | 'trial_allowed'
    | 'enrollment_allowed'
    | 'login_required'
    | 'purchase_required'
    | 'not_found'
  accessDetail?: string
  videoUrl?: string
  streamUrl?: string
  lastPositionSeconds?: number
}

export interface ChapterGroup {
  chapterTitle: string
  chapterId: string
  lessons: CourseLesson[]
  previewCount: number
}

const ALL_COURSES_PACKAGE_KEYS = new Set(['foundation', 'professional', 'enterprise'])

export function buildLessonStreamUrl(courseSlug: string, lessonId: string): string {
  return `/api/courses/${encodeURIComponent(courseSlug)}/lessons/${encodeURIComponent(lessonId)}/stream`
}

/**
 * Group course lessons into ordered chapters while preserving backward compatibility
 * for legacy lessons without an explicit chapterTitle.
 */
export function groupLessonsByChapter(lessons: CourseLesson[]): ChapterGroup[] {
  const ordered = [...lessons].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const groups = new Map<string, ChapterGroup>()

  for (const lesson of ordered) {
    const title = (lesson.chapterTitle || '').trim() || 'Chapter 1: Core Curriculum'
    const id = (lesson.chapterId || '').trim() || `ch_${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
    let group = groups.get(title)
    if (!group) {
      group = {
        chapterTitle: title,
        chapterId: id,
        lessons: [],
        previewCount: 0,
      }
      groups.set(title, group)
    }
    group.lessons.push(lesson)
    if (isLessonFreePreview(lesson)) {
      group.previewCount += 1
    }
  }

  return Array.from(groups.values())
}

function isTimestampStillValid(expiryIso?: string | null, nowMs = Date.now()): boolean {
  if (!expiryIso) return true
  const parsed = new Date(expiryIso).getTime()
  if (Number.isNaN(parsed)) return false
  return parsed > nowMs
}

/**
 * Determine whether a user holds an active, paid, non-expired, non-revoked enrollment
 * for the specified course slug (or an active legacy multi-course subscription package).
 */
export function hasActiveCourseAccess(params: {
  user: any | null | undefined
  courseSlug: string
  orders?: any[]
  nowMs?: number
}): { hasAccess: boolean; revokedOrExpired?: boolean } {
  const { user, courseSlug, orders = [], nowMs = Date.now() } = params
  if (!user) return { hasAccess: false }

  if (user.isActive === false) {
    return { hasAccess: false, revokedOrExpired: true }
  }

  const globalSubStatus = String(user.subscriptionStatus || '').toLowerCase()
  const isGloballyBlocked =
    globalSubStatus === 'suspended' ||
    globalSubStatus === 'revoked' ||
    globalSubStatus === 'expired' ||
    globalSubStatus === 'cancelled'

  if (isGloballyBlocked) {
    return { hasAccess: false, revokedOrExpired: true }
  }

  let sawRevokedOrExpired = false

  // 1. Check per-course enrollment records stored on the user
  const enrollments: CourseEnrollmentRecord[] = Array.isArray(user.courseEnrollments)
    ? user.courseEnrollments
    : []
  const matchingEnrollments = enrollments.filter((e) => e?.courseSlug === courseSlug)
  if (matchingEnrollments.length > 0) {
    for (const enrollment of matchingEnrollments) {
      if (enrollment.status !== 'active') {
        sawRevokedOrExpired = true
        continue
      }
      if (!isTimestampStillValid(enrollment.expiresAt, nowMs)) {
        sawRevokedOrExpired = true
        continue
      }
      return { hasAccess: true }
    }
    // Explicit non-active course enrollment without an active counterpart blocks access
    // unless a newer verified paid order overrides it below.
  }

  // 2. Check verified paid orders scoped to this user
  const userOrders = orders.filter((o) => {
    const orderLearnerId = typeof o.learner === 'object' ? o.learner?.id : o.learner ?? o.learnerId
    const matchesUser =
      (orderLearnerId && String(orderLearnerId) === String(user.id)) ||
      (o.learnerEmail && user.email && String(o.learnerEmail).toLowerCase() === String(user.email).toLowerCase())
    return matchesUser
  })

  for (const ord of userOrders) {
    const isCourseMatch =
      ord.courseSlug === courseSlug ||
      (ord.package && ALL_COURSES_PACKAGE_KEYS.has(String(ord.package).toLowerCase()))

    if (!isCourseMatch) continue

    const paymentOk = String(ord.paymentStatus || '').toLowerCase() === 'paid'
    const subStatus = String(ord.subscriptionStatus || 'active').toLowerCase()
    const subActive = subStatus === 'active'
    const notExpired = isTimestampStillValid(ord.expiryDate, nowMs)

    if (!paymentOk) continue

    if (!subActive || !notExpired) {
      sawRevokedOrExpired = true
      continue
    }

    // If this specific order was explicitly revoked on the user's courseEnrollments list, honor revocation
    const explicitlyRevoked = matchingEnrollments.some((e) => {
      const ref = e.orderReference || e.orderRef
      return Boolean(
        ref &&
          ord.transactionReference &&
          ref === ord.transactionReference &&
          e.status !== 'active'
      )
    })
    if (explicitlyRevoked) {
      sawRevokedOrExpired = true
      continue
    }

    return { hasAccess: true }
  }

  // 3. Backward compatibility for active package-level subscriptions stored directly on user
  const userPackages: string[] = Array.isArray(user.enrolledPackages)
    ? user.enrolledPackages
    : user.package && user.package !== 'none'
      ? [user.package]
      : []

  const hasPlatformPackage = userPackages.some((pkg) =>
    ALL_COURSES_PACKAGE_KEYS.has(String(pkg).toLowerCase())
  )

  if (hasPlatformPackage && (!user.subscriptionStatus || globalSubStatus === 'active')) {
    return { hasAccess: true }
  }

  return { hasAccess: false, revokedOrExpired: sawRevokedOrExpired }
}

/**
 * Pure lesson playback authorization evaluator shared across Server Actions,
 * API stream routes, and automated tests.
 */
export function evaluateLessonPlaybackAccess(params: {
  course: CourseItem | null | undefined
  lessonId: string
  user: any | null | undefined
  orders?: any[]
  nowMs?: number
  useProtectedStreamUrl?: boolean
}): LessonAccessResult & { rawVideoUrl?: string } {
  const {
    course,
    lessonId,
    user,
    orders = [],
    nowMs = Date.now(),
    useProtectedStreamUrl = true,
  } = params

  if (!course || !course.published) {
    return {
      allowed: false,
      isPreview: false,
      isTrial: false,
      isLocked: true,
      reason: 'not_found',
    }
  }

  const lesson = course.lessons.find((l) => l.id === lessonId)
  if (!lesson || lesson.published === false) {
    return {
      allowed: false,
      isPreview: false,
      isTrial: false,
      isLocked: true,
      reason: 'not_found',
    }
  }

  const isPreview = isLessonFreePreview(lesson)
  const streamUrl = buildLessonStreamUrl(course.slug, lesson.id)
  const resolvedVideoUrl =
    useProtectedStreamUrl && lesson.videoUrl ? streamUrl : lesson.videoUrl

  if (isPreview) {
    return {
      allowed: true,
      isPreview: true,
      isTrial: true,
      isLocked: false,
      reason: 'trial_allowed',
      videoUrl: resolvedVideoUrl,
      streamUrl: lesson.videoUrl ? streamUrl : undefined,
      rawVideoUrl: lesson.videoUrl,
    }
  }

  if (!user) {
    return {
      allowed: false,
      isPreview: false,
      isTrial: false,
      isLocked: true,
      reason: 'login_required',
      accessDetail: 'Sign in and purchase this course to unlock this lesson.',
    }
  }

  const access = hasActiveCourseAccess({
    user,
    courseSlug: course.slug,
    orders,
    nowMs,
  })

  if (access.hasAccess) {
    return {
      allowed: true,
      isPreview: false,
      isTrial: false,
      isLocked: false,
      reason: 'enrollment_allowed',
      videoUrl: resolvedVideoUrl,
      streamUrl: lesson.videoUrl ? streamUrl : undefined,
      rawVideoUrl: lesson.videoUrl,
    }
  }

  return {
    allowed: false,
    isPreview: false,
    isTrial: false,
    isLocked: true,
    reason: 'purchase_required',
    accessDetail: access.revokedOrExpired
      ? 'Your enrollment for this course has expired or was revoked.'
      : 'Purchase this course to unlock all chapter videos.',
  }
}

/**
 * Strip non-preview lesson videoUrl values unless the caller explicitly verified access,
 * ensuring locked video targets are never serialized into public server-component payloads.
 */
export function sanitizeCourseForViewer(
  course: CourseItem,
  hasFullCourseAccess = false
): CourseItem {
  return {
    ...course,
    lessons: course.lessons.map((lesson) => {
      const preview = isLessonFreePreview(lesson)
      if (hasFullCourseAccess || preview) {
        return {
          ...lesson,
          isPreview: preview,
          isTrial: preview,
          isPremium: !preview,
        }
      }
      return {
        ...lesson,
        isPreview: false,
        isTrial: false,
        isPremium: true,
        videoUrl: undefined,
      }
    }),
  }
}
