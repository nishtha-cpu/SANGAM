'use server'

import fs from 'fs'
import path from 'path'
import { getPayloadClient } from '../repositories/payload'
import { getCurrentUser } from '../auth/app-auth'
import { updateDevUser, type CourseEnrollmentRecord } from '../auth/dev-auth'
import { getCourseBySlug } from '../repositories/courses'
import {
  createPaymentOrder,
  verifyRazorpaySignature,
  isPaymentAlreadyProcessed,
  markPaymentProcessed,
} from '../payments/razorpay'
import { generateInvoiceData, type InvoiceData } from '../payments/invoice'
import { notifications } from '../notifications/email-service'

export interface CheckoutResult {
  ok: boolean
  message: string
  orderId?: string
  transactionReference?: string
  amount?: number
  currency?: string
  keyId?: string
  mode?: 'live' | 'mock-dev'
  courseSlug?: string
  itemName?: string
}

export interface PaymentVerificationResult {
  ok: boolean
  message: string
  invoiceNumber?: string
  transactionReference?: string
  enrolled?: boolean
  courseSlug?: string
}

export interface LearnerOrderSummary {
  id: string
  transactionReference: string
  packageName: string
  courseSlug?: string
  amount: number
  currency: string
  paymentStatus: string
  subscriptionStatus: string
  startDate?: string
  expiryDate?: string
  createdAt: string
  invoiceNumber?: string
}

const PACKAGE_CONFIG: Record<string, { name: string; price: number; durationMonths: number }> = {
  foundation: { name: 'Foundation Package', price: 49, durationMonths: 3 },
  professional: { name: 'Professional Package', price: 129, durationMonths: 12 },
  enterprise: { name: 'Enterprise Package', price: 499, durationMonths: 12 },
}

const DEV_ORDERS_FILE = path.resolve(process.cwd(), 'scratch/dev-orders.json')

function getDevOrders(): any[] {
  try {
    if (fs.existsSync(DEV_ORDERS_FILE)) {
      return JSON.parse(fs.readFileSync(DEV_ORDERS_FILE, 'utf8'))
    }
  } catch {}
  return []
}

function saveDevOrder(order: any) {
  try {
    const dir = path.dirname(DEV_ORDERS_FILE)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    const list = getDevOrders()
    const idx = list.findIndex((o) => o.transactionReference === order.transactionReference)
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...order }
    } else {
      list.unshift(order)
    }
    fs.writeFileSync(DEV_ORDERS_FILE, JSON.stringify(list, null, 2))
  } catch {}
}

function mergeCourseEnrollment(
  existing: CourseEnrollmentRecord[] | undefined,
  nextRecord: CourseEnrollmentRecord
): CourseEnrollmentRecord[] {
  const list = Array.isArray(existing) ? existing : []
  const filtered = list.filter((entry) => entry?.courseSlug !== nextRecord.courseSlug)
  return [...filtered, nextRecord]
}

/**
 * Server Action: Initiate package or single-course checkout and create pending order (PY-1, PY-2).
 * Does NOT unlock paid access until payment signature is verified.
 */
export async function createCheckoutSessionAction(
  packageKey: string,
  courseSlug?: string
): Promise<CheckoutResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: 'Please log in to purchase a course or package.' }
  }

  const normalizedKey = packageKey.toLowerCase()
  const cleanCourseSlug = courseSlug?.trim() || ''

  let amount = 0
  let currency = 'USD'
  let itemName = ''
  let orderPackageValue: 'foundation' | 'professional' | 'enterprise' | 'course' = 'professional'
  let resolvedCourseSlug: string | undefined

  if (cleanCourseSlug || normalizedKey === 'course') {
    if (!cleanCourseSlug) {
      return { ok: false, message: 'A course selection is required for course checkout.' }
    }
    const course = getCourseBySlug(cleanCourseSlug)
    if (!course || !course.published) {
      return { ok: false, message: 'Selected course was not found.' }
    }
    amount = course.price
    currency = course.currency || 'USD'
    itemName = course.title
    orderPackageValue = 'course'
    resolvedCourseSlug = course.slug
  } else {
    const pkg = PACKAGE_CONFIG[normalizedKey]
    if (!pkg) {
      return { ok: false, message: 'Invalid package selection.' }
    }
    amount = pkg.price
    currency = 'USD'
    itemName = pkg.name
    orderPackageValue = normalizedKey as 'foundation' | 'professional' | 'enterprise'
  }

  const transactionRef = `SGM-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`

  // Create gateway order with server-derived price
  const orderRes = await createPaymentOrder({
    amount,
    currency,
    receipt: transactionRef,
    notes: {
      learnerId: user.id,
      packageKey: orderPackageValue,
      ...(resolvedCourseSlug ? { courseSlug: resolvedCourseSlug } : {}),
    },
  })

  if (!orderRes.ok) {
    return { ok: false, message: orderRes.error || 'Failed to initialize payment order.' }
  }

  let persistedToPayload = false
  try {
    const payload = await getPayloadClient()
    await (payload as any).create({
      collection: 'orders',
      data: {
        learner: user.id,
        package: orderPackageValue,
        courseSlug: resolvedCourseSlug,
        amount,
        currency,
        transactionReference: transactionRef,
        razorpayOrderId: orderRes.id,
        paymentStatus: 'pending',
        subscriptionStatus: 'pending',
      },
      overrideAccess: true,
    })
    persistedToPayload = true
  } catch {}

  if (!persistedToPayload && process.env.NODE_ENV !== 'production') {
    saveDevOrder({
      id: `ord-${Date.now()}`,
      learnerId: user.id,
      learnerEmail: user.email,
      package: orderPackageValue,
      packageName: itemName,
      courseSlug: resolvedCourseSlug,
      amount,
      currency,
      transactionReference: transactionRef,
      razorpayOrderId: orderRes.id,
      paymentStatus: 'pending',
      subscriptionStatus: 'pending',
      createdAt: new Date().toISOString(),
    })
  }

  return {
    ok: true,
    message: 'Checkout initialized.',
    orderId: orderRes.id,
    transactionReference: transactionRef,
    amount,
    currency,
    keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_sangam_dev',
    mode: orderRes.mode,
    courseSlug: resolvedCourseSlug,
    itemName,
  }
}

/**
 * Server Action: Verify payment signature and automatically enroll learner (PY-3, PY-7, PY-8).
 * On invalid signature, marks order failed and NEVER unlocks course or package access.
 */
export async function verifyPaymentAndEnrollAction(params: {
  transactionReference: string
  razorpayOrderId: string
  razorpayPaymentId: string
  razorpaySignature: string
  courseSlug?: string
}): Promise<PaymentVerificationResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { ok: false, message: 'Authentication required.' }
  }

  const { transactionReference, razorpayOrderId, razorpayPaymentId, razorpaySignature } = params

  // PY-8: Idempotency check — block duplicate processing
  if (isPaymentAlreadyProcessed(razorpayPaymentId)) {
    return {
      ok: true,
      message: 'Payment has already been processed and credited.',
      transactionReference,
      enrolled: true,
      courseSlug: params.courseSlug,
    }
  }

  // PY-7: Cryptographic HMAC signature verification
  const isValidSignature = verifyRazorpaySignature({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  })

  if (!isValidSignature) {
    // Record failure on pending order without unlocking any entitlement
    try {
      const payload = await getPayloadClient()
      const orders = await payload.find({
        collection: 'orders',
        where: { transactionReference: { equals: transactionReference } },
        limit: 1,
        overrideAccess: true,
      })
      if (orders.docs.length > 0) {
        await (payload as any).update({
          collection: 'orders',
          id: orders.docs[0].id,
          data: { paymentStatus: 'failed', subscriptionStatus: 'cancelled' },
          overrideAccess: true,
        })
      }
    } catch {}

    if (process.env.NODE_ENV !== 'production') {
      saveDevOrder({
        transactionReference,
        paymentStatus: 'failed',
        subscriptionStatus: 'cancelled',
      })
    }

    return {
      ok: false,
      enrolled: false,
      message: 'Payment verification failed: invalid signature.',
    }
  }

  markPaymentProcessed(razorpayPaymentId)

  const startDate = new Date()
  const invoiceNumber = `INV-${startDate.getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`

  try {
    const payload = await getPayloadClient()
    const orders = await payload.find({
      collection: 'orders',
      where: { transactionReference: { equals: transactionReference } },
      limit: 1,
      overrideAccess: true,
    })

    if (orders.docs.length > 0) {
      const order = orders.docs[0] as any
      const pkgKey = String(order.package || 'professional')
      const resolvedCourseSlug = String(order.courseSlug || params.courseSlug || '').trim() || undefined
      const course = resolvedCourseSlug ? getCourseBySlug(resolvedCourseSlug) : undefined
      const expiryDate = new Date(startDate)

      if (resolvedCourseSlug) {
        expiryDate.setDate(expiryDate.getDate() + (course?.validityDays || 365))
      } else {
        const pkg = PACKAGE_CONFIG[pkgKey]
        expiryDate.setMonth(expiryDate.getMonth() + (pkg?.durationMonths || 12))
      }

      await (payload as any).update({
        collection: 'orders',
        id: order.id,
        data: {
          paymentStatus: 'paid',
          subscriptionStatus: 'active',
          razorpayPaymentId,
          razorpaySignature,
          invoiceNumber,
          startDate: startDate.toISOString(),
          expiryDate: expiryDate.toISOString(),
        },
        overrideAccess: true,
      })

      const userDoc = await payload.findByID({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
      })

      if (userDoc) {
        if (resolvedCourseSlug) {
          const enrollmentRecord: CourseEnrollmentRecord = {
            courseSlug: resolvedCourseSlug,
            courseId: course?.id,
            status: 'active',
            enrolledAt: startDate.toISOString(),
            expiresAt: expiryDate.toISOString(),
            orderReference: transactionReference,
          }
          const nextEnrollments = mergeCourseEnrollment(
            (userDoc as any).courseEnrollments,
            enrollmentRecord
          )
          await (payload as any).update({
            collection: 'users',
            id: user.id,
            data: { courseEnrollments: nextEnrollments },
            overrideAccess: true,
          })
          updateDevUser(user.id, { courseEnrollments: nextEnrollments })
        } else {
          const existingPackages = Array.isArray((userDoc as any).enrolledPackages)
            ? (userDoc as any).enrolledPackages
            : []
          const nextPackages = existingPackages.includes(pkgKey)
            ? existingPackages
            : [...existingPackages, pkgKey]
          await (payload as any).update({
            collection: 'users',
            id: user.id,
            data: { enrolledPackages: nextPackages },
            overrideAccess: true,
          })
          updateDevUser(user.id, { enrolledPackages: nextPackages })
        }
      }

      notifications
        .sendPurchaseReceiptEmail(user.email, {
          orderReference: transactionReference,
          packageName: resolvedCourseSlug ? (course?.title || resolvedCourseSlug) : String(order.package).toUpperCase(),
          amount: order.amount,
          currency: order.currency || 'USD',
          invoiceNumber,
          expiryDate: expiryDate.toLocaleDateString(),
        })
        .catch(() => {})

      return {
        ok: true,
        message: resolvedCourseSlug
          ? 'Payment verified and full course access unlocked.'
          : 'Payment verified and package enrolled successfully.',
        invoiceNumber,
        transactionReference,
        enrolled: true,
        courseSlug: resolvedCourseSlug,
      }
    }
  } catch {}

  // Local development fallback (when Payload / Postgres is not reachable)
  const devOrder = getDevOrders().find((o) => o.transactionReference === transactionReference)
  const resolvedCourseSlug = String(devOrder?.courseSlug || params.courseSlug || '').trim() || undefined
  const course = resolvedCourseSlug ? getCourseBySlug(resolvedCourseSlug) : undefined
  const pkgKey = String(devOrder?.package || 'professional')

  const expiryDate = new Date(startDate)
  if (resolvedCourseSlug) {
    expiryDate.setDate(expiryDate.getDate() + (course?.validityDays || 365))
  } else {
    const pkg = PACKAGE_CONFIG[pkgKey]
    expiryDate.setMonth(expiryDate.getMonth() + (pkg?.durationMonths || 12))
  }

  saveDevOrder({
    id: devOrder?.id || `ord-${Date.now()}`,
    learnerId: devOrder?.learnerId || user.id,
    learnerEmail: devOrder?.learnerEmail || user.email,
    package: resolvedCourseSlug ? 'course' : pkgKey,
    packageName: resolvedCourseSlug ? (course?.title || resolvedCourseSlug) : (PACKAGE_CONFIG[pkgKey]?.name || pkgKey),
    courseSlug: resolvedCourseSlug,
    amount: devOrder?.amount ?? (course?.price || PACKAGE_CONFIG[pkgKey]?.price || 129),
    currency: devOrder?.currency || 'USD',
    transactionReference,
    paymentStatus: 'paid',
    subscriptionStatus: 'active',
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    invoiceNumber,
    startDate: startDate.toISOString(),
    expiryDate: expiryDate.toISOString(),
  })

  if (resolvedCourseSlug) {
    const enrollmentRecord: CourseEnrollmentRecord = {
      courseSlug: resolvedCourseSlug,
      courseId: course?.id,
      status: 'active',
      enrolledAt: startDate.toISOString(),
      expiresAt: expiryDate.toISOString(),
      orderReference: transactionReference,
    }
    const nextEnrollments = mergeCourseEnrollment((user as any).courseEnrollments, enrollmentRecord)
    updateDevUser(user.id, { courseEnrollments: nextEnrollments })
  } else {
    const existingPackages = Array.isArray((user as any).enrolledPackages)
      ? (user as any).enrolledPackages
      : []
    const nextPackages = existingPackages.includes(pkgKey)
      ? existingPackages
      : [...existingPackages, pkgKey]
    updateDevUser(user.id, { enrolledPackages: nextPackages })
  }

  notifications
    .sendPurchaseReceiptEmail(user.email, {
      orderReference: transactionReference,
      packageName: resolvedCourseSlug ? (course?.title || resolvedCourseSlug) : pkgKey.toUpperCase(),
      amount: devOrder?.amount ?? (course?.price || 129),
      currency: devOrder?.currency || 'USD',
      invoiceNumber,
      expiryDate: expiryDate.toLocaleDateString(),
    })
    .catch(() => {})

  return {
    ok: true,
    message: resolvedCourseSlug
      ? 'Payment verified and full course access unlocked.'
      : 'Payment verified and package enrolled successfully.',
    invoiceNumber,
    transactionReference,
    enrolled: true,
    courseSlug: resolvedCourseSlug,
  }
}

/**
 * Server Action: Retrieve all orders and invoices for logged-in learner (UP-7, IN-2).
 */
export async function getLearnerOrdersAction(): Promise<LearnerOrderSummary[]> {
  const user = await getCurrentUser()
  if (!user) return []

  try {
    const payload = await getPayloadClient()
    const result = await payload.find({
      collection: 'orders',
      where: { learner: { equals: user.id } },
      sort: '-createdAt',
      overrideAccess: true,
    })

    if (result.docs.length > 0) {
      return result.docs.map((doc: any) => ({
        id: String(doc.id),
        transactionReference: doc.transactionReference,
        packageName: doc.courseSlug ? `Course: ${doc.courseSlug}` : doc.package,
        courseSlug: doc.courseSlug,
        amount: doc.amount,
        currency: doc.currency || 'USD',
        paymentStatus: doc.paymentStatus,
        subscriptionStatus: doc.subscriptionStatus || 'active',
        startDate: doc.startDate,
        expiryDate: doc.expiryDate,
        createdAt: doc.createdAt,
        invoiceNumber: doc.invoiceNumber,
      }))
    }
  } catch {}

  const devOrders = getDevOrders().filter((o) => o.learnerId === user.id || o.learnerEmail === user.email)
  return devOrders.map((o) => ({
    id: o.id || `ord-${Date.now()}`,
    transactionReference: o.transactionReference,
    packageName: o.courseSlug ? `Course: ${o.courseSlug}` : o.packageName || o.package,
    courseSlug: o.courseSlug,
    amount: o.amount,
    currency: o.currency || 'USD',
    paymentStatus: o.paymentStatus,
    subscriptionStatus: o.subscriptionStatus || 'active',
    startDate: o.startDate,
    expiryDate: o.expiryDate,
    createdAt: o.createdAt || new Date().toISOString(),
    invoiceNumber: o.invoiceNumber,
  }))
}

/**
 * Server Action: Get structured invoice data for a specific transaction (IN-1, IN-2).
 */
export async function getOrderInvoiceAction(
  transactionReference: string
): Promise<InvoiceData | null> {
  const user = await getCurrentUser()
  if (!user) return null

  const orders = await getLearnerOrdersAction()
  const match = orders.find((o) => o.transactionReference === transactionReference)
  if (!match) return null

  return generateInvoiceData({
    invoiceNumber: match.invoiceNumber || `INV-${new Date().getFullYear()}-001`,
    transactionReference: match.transactionReference,
    learnerName: user.name || 'Learner',
    learnerEmail: user.email,
    packageName: match.packageName,
    amount: match.amount,
    currency: match.currency,
    paymentStatus: match.paymentStatus,
    createdAt: match.createdAt,
  })
}

/**
 * Server Action / Scheduled Trigger: Evaluate upcoming subscription expirations
 * and dispatch reminder notifications (NT-3).
 */
export async function runSubscriptionExpiryCheckAction(): Promise<{
  checkedCount: number
  remindersSent: number
  notifications: string[]
}> {
  const orders = getDevOrders()
  const now = Date.now()
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000
  let reminders = 0
  const logs: string[] = []

  for (const ord of orders) {
    if (ord.paymentStatus === 'paid' && ord.expiryDate) {
      const expiry = new Date(ord.expiryDate).getTime()
      const diff = expiry - now
      if (diff > 0 && diff <= fourteenDaysMs) {
        reminders++
        const days = Math.ceil(diff / (24 * 60 * 60 * 1000))
        logs.push(`Dispatched reminder to ${ord.learnerEmail} for ${ord.package} (${days} days remaining)`)
        notifications
          .sendExpiryReminderEmail(
            ord.learnerEmail || 'learner@sangam.security',
            ord.package,
            ord.expiryDate
          )
          .catch(() => {})
      }
    }
  }

  return {
    checkedCount: orders.length,
    remindersSent: reminders,
    notifications: logs,
  }
}
