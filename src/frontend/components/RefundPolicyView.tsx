'use client'

import React from 'react'
import Link from 'next/link'

export function RefundPolicyView() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 text-sm leading-relaxed text-slate-300">
      {/* Neutral Policy Placeholder Banner */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <span className="badge border-white/20 bg-white/10 text-slate-300 font-semibold mb-2">
            Policy Notice · Operational Draft
          </span>
          <h2 className="text-xl md:text-2xl font-bold text-white">
            Refund &amp; Cancellation Policy
          </h2>
          <p className="mt-2 text-xs md:text-sm text-slate-300">
            SANGAM is committed to fair customer practices. Course refund requests and subscription
            cancellations are evaluated under Section 5 of our{' '}
            <Link href="/terms" className="text-emerald-400 underline">
              Terms &amp; Conditions
            </Link>
            . Formal money-back terms remain subject to final administrative confirmation.
          </p>
        </div>
        <Link href="/contact" className="button-secondary text-xs shrink-0 whitespace-nowrap">
          Contact Admissions
        </Link>
      </div>

      <section className="card p-8 space-y-4">
        <h3 className="text-lg font-bold text-white">1. Evaluation Guidelines</h3>
        <p className="text-xs md:text-sm text-slate-400">
          Refund requests are reviewed on a case-by-case basis under the following general
          criteria:
        </p>
        <ul className="space-y-2 text-xs md:text-sm text-slate-300 list-disc list-inside">
          <li>
            Requests submitted shortly after purchase where curriculum content has not been
            extensively consumed.
          </li>
          <li>
            Zero capstone design reviews or certified architecture assessments have been submitted
            for faculty evaluation.
          </li>
          <li>
            Technical impediment or verified inability to access video masterclasses due to
            platform-side service disruption.
          </li>
        </ul>
      </section>

      <section className="card p-8 space-y-4">
        <h3 className="text-lg font-bold text-white">2. Non-Refundable Situations</h3>
        <p className="text-xs md:text-sm text-slate-400">
          Refunds typically cannot be granted in the following scenarios:
        </p>
        <ul className="space-y-2 text-xs md:text-sm text-slate-300 list-disc list-inside">
          <li>Accounts that have accessed substantial course modules or downloaded proprietary blueprints.</li>
          <li>Completed assessment submissions with issued certificates.</li>
          <li>Accounts suspended for violations of Terms of Service or unauthorized credential sharing.</li>
          <li>Custom enterprise contracts, customized team training, and organizational bulk licenses.</li>
        </ul>
      </section>

      <section className="card p-8 space-y-4">
        <h3 className="text-lg font-bold text-white">3. How to Submit an Inquiry</h3>
        <p className="text-xs md:text-sm text-slate-400">
          To initiate a billing inquiry or cancellation request:
        </p>
        <ol className="space-y-3 text-xs md:text-sm text-slate-300 list-decimal list-inside">
          <li>
            Contact our billing support team via{' '}
            <strong className="text-emerald-400">support@sangam.edu</strong> or through the{' '}
            <Link href="/contact" className="text-emerald-400 underline">
              Contact Form
            </Link>
            .
          </li>
          <li>
            Provide your registered account email, Transaction Reference ID, and purchase date.
          </li>
          <li>
            State the reason for your cancellation inquiry to assist our review team.
          </li>
        </ol>
      </section>

      <section className="card p-8 space-y-4">
        <h3 className="text-lg font-bold text-white">4. Resolution &amp; Processing</h3>
        <p className="text-xs md:text-sm text-slate-400">
          Inquiries are reviewed within 2 business days. Approved adjustments are processed via the
          original payment gateway (e.g. Razorpay) and credited according to banking processing
          timelines.
        </p>
      </section>
    </div>
  )
}
