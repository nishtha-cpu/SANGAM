import config from '@payload-config'
import { getPayload } from 'payload'
import { cookies } from 'next/headers'
import { verifyDevToken, getDevUsers } from './dev-auth'

export const APP_SESSION_COOKIE = 'app-session'

/**
 * Retrieve the currently authenticated learner from the JWT stored in the
 * HttpOnly session cookie. Returns `null` when:
 *   - The cookie is absent or empty
 *   - The token is expired or invalid
 *   - The token belongs to a non-learner collection (e.g. admins)
 *
 * Intentionally does NOT throw so callers can branch on null safely.
 */
export async function getCurrentUser() {
  const cookieStore = await cookies()
  const token = cookieStore.get(APP_SESSION_COOKIE)?.value
  if (!token) return null

  try {
    const payload = await getPayload({ config })
    const authHeaders = new Headers({ Authorization: `JWT ${token}` })
    const { user } = await payload.auth({ headers: authHeaders })

    // Guard: only accept tokens from the learner 'users' collection.
    // Admins must NOT gain app-learner access through this code path.
    if (!user || user.collection !== 'users') {
      const devUser = verifyDevToken(token)
      if (devUser) {
        const devUsers = getDevUsers()
        const match = devUsers.find(
          (u) => u.id === devUser.id || (u.email && u.email.toLowerCase() === devUser.email.toLowerCase())
        )
        if (match) {
          if (match.name) devUser.name = match.name
          if (match.firstName !== undefined) devUser.firstName = match.firstName
          if (match.lastName !== undefined) devUser.lastName = match.lastName
          if (match.mobileNumber !== undefined) devUser.mobileNumber = match.mobileNumber
          if (match.avatar !== undefined) devUser.avatar = match.avatar
          if (match.country !== undefined) devUser.country = match.country
          if (match.isActive !== undefined) devUser.isActive = match.isActive
          if (match.enrolledPackages !== undefined) devUser.enrolledPackages = match.enrolledPackages
          if (match.courseEnrollments !== undefined) devUser.courseEnrollments = match.courseEnrollments
        }
        return devUser
      }
      return null
    }

    // Ensure learner's profile fields are hydrated on the user object
    if (user.id) {
      try {
        const fullDoc = await payload.findByID({
          collection: 'users',
          id: user.id,
          depth: 1,
          overrideAccess: true,
        })
        if (fullDoc) {
          const docAny = fullDoc as any
          if (docAny.name) (user as any).name = docAny.name
          if (docAny.firstName !== undefined) (user as any).firstName = docAny.firstName
          if (docAny.lastName !== undefined) (user as any).lastName = docAny.lastName
          if (docAny.mobileNumber !== undefined) (user as any).mobileNumber = docAny.mobileNumber
          if (docAny.country !== undefined) (user as any).country = docAny.country
          if (docAny.isActive !== undefined) (user as any).isActive = docAny.isActive
          if (docAny.enrolledPackages !== undefined) (user as any).enrolledPackages = docAny.enrolledPackages
          if (docAny.courseEnrollments !== undefined) (user as any).courseEnrollments = docAny.courseEnrollments
          if (docAny.profilePicture && typeof docAny.profilePicture === 'object' && docAny.profilePicture.url) {
            (user as any).avatar = docAny.profilePicture.url
          } else if (docAny.avatar) {
            (user as any).avatar = docAny.avatar
          }
        }
      } catch {
        const devUsers = getDevUsers()
        const match = devUsers.find(
          (u) => u.id === user.id || (u.email && u.email.toLowerCase() === user.email?.toLowerCase())
        )
        if (match) {
          if (match.name) (user as any).name = match.name
          if (match.firstName !== undefined) (user as any).firstName = match.firstName
          if (match.lastName !== undefined) (user as any).lastName = match.lastName
          if (match.mobileNumber !== undefined) (user as any).mobileNumber = match.mobileNumber
          if (match.avatar !== undefined) (user as any).avatar = match.avatar
          if (match.country !== undefined) (user as any).country = match.country
          if (match.isActive !== undefined) (user as any).isActive = match.isActive
          if (match.enrolledPackages !== undefined) (user as any).enrolledPackages = match.enrolledPackages
          if (match.courseEnrollments !== undefined) (user as any).courseEnrollments = match.courseEnrollments
        }
      }
    }

    return user
  } catch {
    // When Payload / database is unreachable in local development mode,
    // verify the signed session token against local dev auth.
    const devUser = verifyDevToken(token)
    if (devUser) {
      const devUsers = getDevUsers()
      const match = devUsers.find(
        (u) => u.id === devUser.id || (u.email && u.email.toLowerCase() === devUser.email.toLowerCase())
      )
      if (match) {
        if (match.name) devUser.name = match.name
        if (match.firstName !== undefined) devUser.firstName = match.firstName
        if (match.lastName !== undefined) devUser.lastName = match.lastName
        if (match.mobileNumber !== undefined) devUser.mobileNumber = match.mobileNumber
        if (match.avatar !== undefined) devUser.avatar = match.avatar
        if (match.country !== undefined) devUser.country = match.country
      }
      return devUser
    }
    return null
  }
}
