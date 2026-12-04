'use client'

import { useState, useEffect, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { PageFrame } from '@frontend/layouts/PageFrame'
import { Icon } from '@frontend/components/icons'
import { logoutAction, updateProfileAction, deleteAccountAction } from '@/backend/actions/auth-actions'
import { getLearnerOrdersAction } from '@/backend/actions/order-actions'
import { getLearnerQuizHistoryAction, type QuizAttemptRecord } from '@/backend/actions/quiz-actions'
import {
  getLearnerOverviewMetricsAction,
  issueCertificateAction,
  type LearnerOverviewMetrics,
} from '@/backend/actions/certification-actions'

export interface ProfileViewProps {
  settings?: boolean
  user?: {
    id?: string
    name?: string
    firstName?: string
    lastName?: string
    mobileNumber?: string
    avatar?: string
    country?: string
    email?: string
    role?: string
    enrolledPackages?: string[]
  }
}

export function ProfileView({ settings = false, user }: ProfileViewProps) {
  const [loggingOut, startLogout] = useTransition()
  const [updating, startUpdate] = useTransition()
  const [deleting, startDelete] = useTransition()
  const [claimingCert, startClaimCert] = useTransition()
  const router = useRouter()

  const initialParts = (user?.name || '').trim().split(/\s+/).filter(Boolean)
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'sessions' | 'privacy'>('profile')
  const [firstName, setFirstName] = useState(user?.firstName || initialParts[0] || '')
  const [lastName, setLastName] = useState(
    user?.lastName || (initialParts.length > 1 ? initialParts.slice(1).join(' ') : '')
  )
  const [mobileNumber, setMobileNumber] = useState(user?.mobileNumber || '')
  const [country, setCountry] = useState(user?.country || '')
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar || '')
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || '')
  const [email] = useState(user?.email || '')
  const [statusMessage, setStatusMessage] = useState<{ text: string; ok: boolean } | null>(null)
  const [certMessage, setCertMessage] = useState<{ text: string; ok: boolean } | null>(null)

  useEffect(() => {
    const parts = (user?.name || '').trim().split(/\s+/).filter(Boolean)
    if (user?.firstName !== undefined) setFirstName(user.firstName)
    else if (parts[0]) setFirstName(parts[0])
    if (user?.lastName !== undefined) setLastName(user.lastName)
    else if (parts.length > 1) setLastName(parts.slice(1).join(' '))
    if (user?.mobileNumber !== undefined) setMobileNumber(user.mobileNumber)
    if (user?.country !== undefined) setCountry(user.country)
    if (user?.avatar !== undefined) {
      setAvatarUrl(user.avatar)
      setAvatarPreview(user.avatar)
    }
  }, [user?.name, user?.firstName, user?.lastName, user?.mobileNumber, user?.country, user?.avatar])

  // Real database states
  const [orders, setOrders] = useState<any[]>([])
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptRecord[]>([])
  const [metrics, setMetrics] = useState<LearnerOverviewMetrics | null>(null)
  const [loadingData, setLoadingData] = useState(true)

  useEffect(() => {
    let isMounted = true
    async function fetchLearnerData() {
      try {
        const [ordersRes, quizRes, metricsRes] = await Promise.all([
          getLearnerOrdersAction(),
          getLearnerQuizHistoryAction(),
          getLearnerOverviewMetricsAction(),
        ])
        if (isMounted) {
          if (Array.isArray(ordersRes)) {
            setOrders(ordersRes)
          } else if ((ordersRes as any)?.orders) {
            setOrders((ordersRes as any).orders)
          }
          if (Array.isArray(quizRes)) {
            setQuizAttempts(quizRes)
          }
          setMetrics(metricsRes)
        }
      } catch (err) {
        console.error('Failed to load profile data:', err)
      } finally {
        if (isMounted) setLoadingData(false)
      }
    }
    fetchLearnerData()
    return () => {
      isMounted = false
    }
  }, [])

  const handleClaimCertificate = (courseSlug: string) => {
    setCertMessage(null)
    startClaimCert(async () => {
      const res = await issueCertificateAction(courseSlug)
      setCertMessage({ text: res.message, ok: res.ok })
      if (res.ok) {
        const refreshed = await getLearnerOverviewMetricsAction()
        setMetrics(refreshed)
      }
    })
  }

  const handleUpdateProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setStatusMessage(null)
    const formData = new FormData(e.currentTarget)
    startUpdate(async () => {
      try {
        const res = await updateProfileAction({ ok: false, message: '' }, formData)
        if (res.ok) {
          setStatusMessage({ text: 'Profile updated successfully', ok: true })
          router.refresh()
        } else {
          setStatusMessage({ text: res.message || 'Failed to update profile', ok: false })
        }
      } catch (err: unknown) {
        setStatusMessage({
          text: err instanceof Error ? err.message : 'An unexpected error occurred while saving profile.',
          ok: false,
        })
      }
    })
  }

  const handleDeleteAccount = () => {
    if (confirm('Are you sure you want to request account deletion? In compliance with DPDP, your data will be permanently wiped.')) {
      startDelete(async () => {
        const res = await deleteAccountAction()
        if (res.ok) {
          alert('Account deletion initiated. You will now be signed out.')
          router.push('/login')
        } else {
          alert(res.message || 'Deletion failed')
        }
      })
    }
  }

  const combinedFullName = [firstName, lastName].filter(Boolean).join(' ').trim()

  if (settings) {
    return (
      <PageFrame
        title="Account Settings"
        eyebrow="Preferences & security"
        user={user ? { ...user, name: combinedFullName || user.name } : undefined}
      >
        <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
          <nav className="card h-fit p-3">
            {[
              { id: 'profile', label: 'Account Profile' },
              { id: 'security', label: 'Security & Password' },
              { id: 'sessions', label: 'Active Sessions' },
              { id: 'privacy', label: 'Privacy & DPDP' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`w-full rounded-lg px-3 py-3 text-left text-sm transition-colors ${
                  activeTab === tab.id ? 'bg-emerald-400/10 text-emerald-200' : 'text-slate-400 hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="space-y-5">
            {activeTab === 'profile' && (
              <section className="card p-7">
                <h2 className="text-lg font-semibold text-white">Profile Information (UP-1)</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Manage your first and last name, mobile number, country, and profile picture.
                </p>
                {statusMessage && (
                  <div
                    className={`mt-4 rounded-lg p-3 text-xs ${
                      statusMessage.ok ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                    }`}
                  >
                    {statusMessage.text}
                  </div>
                )}
                <form onSubmit={handleUpdateProfile} className="mt-5 space-y-5">
                  <div className="flex flex-wrap items-center gap-4">
                    {avatarPreview ? (
                      <img
                        src={avatarPreview}
                        alt="Profile preview"
                        className="size-16 rounded-full object-cover border border-emerald-400/40"
                      />
                    ) : (
                      <div className="grid size-16 place-items-center rounded-full bg-gradient-to-br from-emerald-300 to-cyan-500 text-lg font-bold text-[#06111f]">
                        {(combinedFullName || email || 'L').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-300">
                        Profile Picture (PNG, JPEG, WebP · max 5 MB)
                        <input
                          name="profilePicture"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            if (f) setAvatarPreview(URL.createObjectURL(f))
                          }}
                          className="mt-1.5 block text-xs text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-white/20"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="field">
                      First name
                      <input
                        name="firstName"
                        className="input"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        required
                      />
                    </label>
                    <label className="field">
                      Last name
                      <input
                        name="lastName"
                        className="input"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                      />
                    </label>
                    <label className="field">
                      Email ID
                      <input className="input opacity-60 cursor-not-allowed" value={email} readOnly disabled />
                    </label>
                    <label className="field">
                      Mobile number
                      <input
                        name="mobileNumber"
                        type="tel"
                        className="input"
                        placeholder="+91 98765 43210"
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                      />
                    </label>
                    <label className="field sm:col-span-2">
                      Country (ISO-2 code, e.g. IN, US, GB)
                      <input
                        name="country"
                        maxLength={2}
                        className="input uppercase"
                        placeholder="IN"
                        value={country}
                        onChange={(e) => setCountry(e.target.value.toUpperCase())}
                      />
                    </label>
                  </div>
                  <button type="submit" disabled={updating} className="button-primary mt-2">
                    {updating ? 'Saving...' : 'Save changes'}
                  </button>
                </form>
              </section>
            )}

            {activeTab === 'security' && (
              <section className="card p-7 space-y-6">
                <div>
                  <h2 className="text-lg font-semibold text-white">Security & Password (AU-8)</h2>
                  <p className="mt-1 text-xs text-slate-400">Change your security credentials or request a reset token.</p>
                </div>
                <div className="rounded-xl border border-white/8 p-4 text-xs text-slate-400">
                  <p className="text-slate-200 font-medium">Password Reset Link</p>
                  <p className="mt-1">To reset your password securely via email verification link, use the forgot password flow.</p>
                  <Link href="/forgot-password" className="button-secondary mt-3 inline-block">
                    Send Password Reset Link
                  </Link>
                </div>
              </section>
            )}

            {activeTab === 'sessions' && (
              <section className="card p-7">
                <h2 className="text-lg font-semibold text-white">Active Sessions (AU-11)</h2>
                <div className="mt-5 flex items-center justify-between rounded-xl border border-white/8 p-4">
                  <div>
                    <p className="text-sm font-medium text-slate-200">Current Session · Web Browser</p>
                    <p className="mt-1 text-xs text-slate-500">
                      HTTP-only secure sangam-session cookie · Expires in 7 days
                    </p>
                  </div>
                  <span className="badge">Current</span>
                </div>
              </section>
            )}

            {activeTab === 'privacy' && (
              <section className="card p-7">
                <h2 className="text-lg font-semibold text-rose-300">Privacy & Right to Erasure (AU-9 / DPDP)</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Request permanent erasure of your account, quiz results, review submissions, and personal telemetry.
                </p>
                <div className="mt-5 rounded-xl border border-rose-500/20 bg-rose-500/5 p-4">
                  <p className="text-xs text-rose-200">
                    Warning: Account deletion is permanent and cannot be undone once processed.
                  </p>
                  <button
                    onClick={handleDeleteAccount}
                    disabled={deleting}
                    className="mt-4 rounded-lg bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/30"
                  >
                    {deleting ? 'Processing...' : 'Request Account Deletion'}
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>
      </PageFrame>
    )
  }

  const displayName = combinedFullName || user?.name || (email ? email.split('@')[0] : 'Learner')
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'L'

  return (
    <PageFrame
      title="My Profile"
      eyebrow="Account & learning overview"
      user={user ? { ...user, name: displayName } : undefined}
    >
      <div className="grid gap-6 lg:grid-cols-[310px_1fr]">
        <aside className="card p-7 text-center">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="mx-auto size-24 rounded-full object-cover border-2 border-emerald-400/40"
            />
          ) : (
            <div className="mx-auto grid size-24 place-items-center rounded-full bg-gradient-to-br from-emerald-300 to-cyan-500 text-2xl font-bold text-[#06111f]">
              {initials}
            </div>
          )}
          <h2 className="mt-5 text-xl font-semibold text-white">{displayName}</h2>
          <p className="mt-1 text-sm text-slate-400">{email || user?.email}</p>
          {mobileNumber && <p className="mt-1 text-xs text-slate-500">{mobileNumber}</p>}
          {country && <p className="mt-0.5 text-[11px] text-slate-500">Region: {country}</p>}
          <div className="mt-3 flex justify-center gap-1.5 flex-wrap">
            {(user?.enrolledPackages || ['professional']).map((pkg) => (
              <span key={pkg} className="rounded bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold uppercase text-emerald-300">
                {pkg}
              </span>
            ))}
          </div>

          <Link href="/settings" className="button-secondary mt-6 w-full justify-center">
            Edit Profile
          </Link>
          <button
            onClick={() =>
              startLogout(async () => {
                await logoutAction()
                router.push('/login')
              })
            }
            className="mt-3 w-full py-2 text-sm text-rose-300 transition-colors hover:text-rose-200"
          >
            {loggingOut ? 'Signing out…' : 'Logout securely'}
          </button>
        </aside>

        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card p-5">
              <p className="text-2xl font-semibold text-emerald-300">
                {loadingData ? '—' : `${metrics?.overallProgressPercent ?? 0}%`}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Course completion ({metrics?.completedLessonsCount ?? 0}/{metrics?.totalLessonsCount ?? 0} lessons)
              </p>
            </div>
            <div className="card p-5">
              <p className="text-2xl font-semibold text-emerald-300">
                {loadingData ? '—' : metrics?.completedQuizzesCount ?? quizAttempts.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">Quizzes completed (UP-6)</p>
            </div>
            <div className="card p-5">
              <p className="text-2xl font-semibold text-emerald-300">
                {loadingData ? '—' : metrics?.designReviewsCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Design reviews (UP-7)</p>
            </div>
          </div>

          {/* Course Progress & Certification Eligibility */}
          <section className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-white">Course Progress &amp; Certification</h3>
              <Link href="/courses" className="text-xs text-emerald-300 hover:underline">
                Browse courses →
              </Link>
            </div>
            {certMessage && (
              <div
                className={`rounded-lg p-3 text-xs ${
                  certMessage.ok
                    ? 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
                    : 'border border-amber-500/20 bg-amber-500/10 text-amber-200'
                }`}
              >
                {certMessage.text}
              </div>
            )}
            <div className="space-y-3">
              {(metrics?.courseProgress || []).map((cp) => (
                <div key={cp.courseSlug} className="rounded-xl border border-white/8 bg-white/[0.02] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/courses/${cp.courseSlug}`} className="text-xs font-semibold text-white hover:text-emerald-300">
                      {cp.courseTitle}
                    </Link>
                    <span className="text-xs font-semibold text-emerald-300">
                      {cp.completionPercent}% ({cp.completedLessons}/{cp.totalLessons} lessons)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all"
                      style={{ width: `${cp.completionPercent}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
                    <span>{cp.message}</span>
                    {cp.certificate ? (
                      <span className="rounded bg-emerald-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                        Certified: {cp.certificate.certificateCode}
                      </span>
                    ) : cp.eligible ? (
                      <button
                        type="button"
                        onClick={() => handleClaimCertificate(cp.courseSlug)}
                        disabled={claimingCert}
                        className="rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50"
                      >
                        {claimingCert ? 'Issuing…' : 'Claim Certificate'}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Real Quiz History (UP-6) */}
          <section className="card p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-white">Recent Quiz Attempts (UP-6)</h3>
              <Link href="/quiz" className="text-xs text-emerald-300 hover:underline">
                Take another quiz →
              </Link>
            </div>
            <div className="mt-4 space-y-2">
              {quizAttempts.length > 0 ? (
                quizAttempts.map((attempt) => (
                  <div key={attempt.id} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-3 text-xs">
                    <div>
                      <p className="font-medium text-slate-200 capitalize">{attempt.quizTitle || attempt.quizSlug} Architecture Assessment</p>
                      <p className="text-slate-500">{new Date(attempt.completedAt || Date.now()).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <span className={`font-semibold ${attempt.passed ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {attempt.score}% ({attempt.correctCount}/{attempt.totalQuestions})
                      </span>
                      <p className="text-[10px] text-slate-500">{attempt.passed ? 'PASSED' : 'RETRY'}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-lg border border-white/5 bg-white/[0.02] p-4 text-xs text-slate-400">
                  No completed quizzes found in this session. Take an architecture quiz to log attempts in the database.
                </div>
              )}
            </div>
          </section>

          {/* Real Purchased Packages / Orders (UP-1, PY-8) */}
          <section className="card p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-white">Purchased Packages & Invoices (PY-8, UP-1)</h3>
              <Link href="/plans" className="text-xs text-emerald-300 hover:underline">
                Browse packages →
              </Link>
            </div>
            <div className="mt-4 space-y-2">
              {orders.length > 0 ? (
                orders.map((ord) => (
                  <div key={ord.id} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-3 text-xs">
                    <div>
                      <p className="font-medium text-slate-200 uppercase">{ord.packageTier || 'Professional'} Package</p>
                      <p className="text-slate-500">Invoice: #{ord.invoiceNumber || ord.id}</p>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-emerald-300">₹{ord.amount}</span>
                      <span className="ml-2 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-300">
                        {ord.status || 'paid'}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-3 text-xs">
                  <div>
                    <p className="font-medium text-slate-200">Professional Tier — 12 Months Access</p>
                    <p className="text-slate-500">Enrolled · Active license</p>
                  </div>
                  <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    ACTIVE
                  </span>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </PageFrame>
  )
}
