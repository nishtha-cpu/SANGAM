'use server'

import {
  getAllCourses,
  getCourseBySlug,
  type CourseItem,
} from '../repositories/courses'
import { getCurrentUser } from '../auth/app-auth'
import { loadOrdersForUser } from '../courses/orders-lookup'
import {
  evaluateLessonPlaybackAccess,
  hasActiveCourseAccess,
  sanitizeCourseForViewer,
  type LessonAccessResult,
} from '../courses/access'
import {
  getPlatformSettingsAction,
  isContentVisibleForCountry,
  resolveViewerCountry,
} from './platform-actions'

export type { LessonAccessResult } from '../courses/access'

/**
 * Public action: Retrieve all published courses for exploration,
 * respecting configured country visibility policy and stripping locked URLs.
 */
export async function getPublicCoursesAction(): Promise<CourseItem[]> {
  const [settings, viewerCountry] = await Promise.all([
    getPlatformSettingsAction(),
    resolveViewerCountry(),
  ])
  const visible = await isContentVisibleForCountry('inherit', '', settings, viewerCountry)
  if (!visible) return []

  const all = getAllCourses()
  return all
    .filter((c) => c.published)
    .map((course) => sanitizeCourseForViewer(course, false))
}

/**
 * Public action: Retrieve details for a specific course by slug.
 * Strips raw non-preview video URLs so locked lessons are never leaked in SSR HTML.
 */
export async function getCourseDetailsAction(slug: string): Promise<CourseItem | null> {
  const [settings, viewerCountry] = await Promise.all([
    getPlatformSettingsAction(),
    resolveViewerCountry(),
  ])
  const visible = await isContentVisibleForCountry('inherit', '', settings, viewerCountry)
  if (!visible) return null

  const course = getCourseBySlug(slug)
  if (!course || !course.published) return null
  return sanitizeCourseForViewer(course, false)
}

/**
 * Check whether the current authenticated viewer has active unlocked access to a course.
 */
export async function getCourseViewerAccessAction(courseSlug: string): Promise<{
  authenticated: boolean
  hasCourseAccess: boolean
  revokedOrExpired?: boolean
}> {
  const user = await getCurrentUser()
  if (!user) {
    return { authenticated: false, hasCourseAccess: false }
  }

  const orders = await loadOrdersForUser(user)
  const access = hasActiveCourseAccess({ user, courseSlug, orders })
  return {
    authenticated: true,
    hasCourseAccess: access.hasAccess,
    revokedOrExpired: access.revokedOrExpired,
  }
}

/**
 * Server Action: Validate lesson access rules.
 * Multiple preview lessons per chapter are playable without purchase;
 * all remaining lessons require verified paid non-expired enrollment for the course.
 */
export async function getLessonPlaybackAccessAction(params: {
  courseSlug: string
  lessonId: string
}): Promise<LessonAccessResult> {
  const { courseSlug, lessonId } = params
  const course = getCourseBySlug(courseSlug)
  const user = await getCurrentUser()
  const orders = user ? await loadOrdersForUser(user) : []

  const evaluated = evaluateLessonPlaybackAccess({
    course,
    lessonId,
    user,
    orders,
    useProtectedStreamUrl: true,
  })

  // Never serialize internal rawVideoUrl across the Server Action boundary
  const { rawVideoUrl: _raw, ...safeResult } = evaluated
  return safeResult
}

/**
 * Internal server helper for direct video stream endpoints.
 */
export async function resolveAuthorizedVideoStreamAction(params: {
  courseSlug: string
  lessonId: string
}): Promise<LessonAccessResult & { rawVideoUrl?: string }> {
  const course = getCourseBySlug(params.courseSlug)
  const user = await getCurrentUser()
  const orders = user ? await loadOrdersForUser(user) : []

  return evaluateLessonPlaybackAccess({
    course,
    lessonId: params.lessonId,
    user,
    orders,
    useProtectedStreamUrl: true,
  })
}
