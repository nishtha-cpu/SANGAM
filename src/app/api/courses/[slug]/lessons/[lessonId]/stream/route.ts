import fs from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/backend/auth/app-auth'
import { evaluateLessonPlaybackAccess } from '@/backend/courses/access'
import { loadOrdersForUser } from '@/backend/courses/orders-lookup'
import { getCourseBySlug } from '@/backend/repositories/courses'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string; lessonId: string }> }
) {
  const { slug, lessonId } = await context.params
  const course = getCourseBySlug(slug)
  const user = await getCurrentUser()
  const orders = user ? await loadOrdersForUser(user) : []

  const access = evaluateLessonPlaybackAccess({
    course,
    lessonId,
    user,
    orders,
    useProtectedStreamUrl: false,
  })

  if (!access.allowed) {
    const status =
      access.reason === 'not_found'
        ? 404
        : access.reason === 'login_required'
          ? 401
          : 403

    return NextResponse.json(
      {
        ok: false,
        allowed: false,
        reason: access.reason,
        message: access.accessDetail || 'Access denied for this lesson video.',
      },
      {
        status,
        headers: {
          'Cache-Control': 'private, no-store',
        },
      }
    )
  }

  const targetUrl = access.rawVideoUrl || access.videoUrl
  if (!targetUrl) {
    return NextResponse.json(
      { ok: false, message: 'No video source is configured for this lesson.' },
      { status: 404 }
    )
  }

  if (/^https?:\/\//i.test(targetUrl)) {
    return NextResponse.redirect(targetUrl, {
      status: 307,
      headers: {
        'Cache-Control': 'private, no-store',
      },
    })
  }

  // Resolve local public file safely if a relative asset path is used
  if (targetUrl.startsWith('/')) {
    const publicRoot = path.resolve(process.cwd(), 'public')
    const safeRelative = targetUrl.replace(/^\/+/, '')
    const resolvedPath = path.resolve(publicRoot, safeRelative)
    if (resolvedPath.startsWith(publicRoot) && fs.existsSync(resolvedPath)) {
      const buffer = fs.readFileSync(resolvedPath)
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          'Content-Type': 'video/mp4',
          'Cache-Control': 'private, no-store',
        },
      })
    }
  }

  return NextResponse.json(
    { ok: true, allowed: true, videoUrl: targetUrl },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
  )
}
