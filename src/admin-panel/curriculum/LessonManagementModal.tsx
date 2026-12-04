'use client'

import React, { useState } from 'react'
import type { CourseItem, CourseLesson } from '@/backend/repositories/courses'
import { groupLessonsByChapter, isLessonFreePreview } from '@/backend/courses/access'

interface LessonManagementModalProps {
  course: CourseItem
  onClose: () => void
  onSaveLesson: (lessonData: Partial<CourseLesson>) => void
  onDeleteLesson: (lessonId: string) => void
  isPending: boolean
}

export function LessonManagementModal({
  course,
  onClose,
  onSaveLesson,
  onDeleteLesson,
  isPending,
}: LessonManagementModalProps) {
  const chapterGroups = groupLessonsByChapter(course.lessons)
  const existingChapterTitles = chapterGroups.map((g) => g.chapterTitle)
  const totalPreviews = course.lessons.filter((l) => isLessonFreePreview(l)).length

  const [editingLessonId, setEditingLessonId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    title: '',
    chapterTitle: existingChapterTitles[0] || 'Chapter 1: Core Curriculum',
    duration: '15 minutes',
    videoUrl: 'https://cdn.sangam.security/videos/sample.mp4',
    description: '',
    isPreview: false,
  })

  const handleEditClick = (lesson: CourseLesson) => {
    setEditingLessonId(lesson.id)
    setFormData({
      title: lesson.title,
      chapterTitle: lesson.chapterTitle || 'Chapter 1: Core Curriculum',
      duration: lesson.duration,
      videoUrl: lesson.videoUrl || '',
      description: lesson.description || '',
      isPreview: isLessonFreePreview(lesson),
    })
  }

  const handleResetForm = () => {
    setEditingLessonId(null)
    setFormData({
      title: '',
      chapterTitle: existingChapterTitles[0] || 'Chapter 1: Core Curriculum',
      duration: '15 minutes',
      videoUrl: 'https://cdn.sangam.security/videos/sample.mp4',
      description: '',
      isPreview: false,
    })
  }

  const handleTogglePreview = (lesson: CourseLesson) => {
    const nextPreview = !isLessonFreePreview(lesson)
    onSaveLesson({
      ...lesson,
      isPreview: nextPreview,
      isTrial: nextPreview,
      isPremium: !nextPreview,
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSaveLesson({
      id: editingLessonId || undefined,
      title: formData.title,
      chapterTitle: formData.chapterTitle.trim() || 'Chapter 1: Core Curriculum',
      duration: formData.duration,
      videoUrl: formData.videoUrl,
      description: formData.description,
      isPreview: formData.isPreview,
      isTrial: formData.isPreview,
      isPremium: !formData.isPreview,
    })
    handleResetForm()
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 overflow-y-auto">
      <div className="card max-w-3xl w-full p-6 space-y-6 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h3 className="text-lg font-bold text-white">
              Chapters &amp; Video Lessons: {course.title}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Select any number of videos per chapter as <strong className="text-emerald-300">Free Preview</strong>. Non-preview videos stay locked until the student purchases the course.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            ✕
          </button>
        </div>

        {/* Grouped Chapter & Lessons List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Curriculum ({course.lessons.length} videos across {chapterGroups.length} chapter{chapterGroups.length === 1 ? '' : 's'})
            </h4>
            <span className="text-[11px] font-medium text-emerald-300">
              {totalPreviews} Free Preview{totalPreviews === 1 ? '' : 's'} enabled
            </span>
          </div>

          {chapterGroups.map((chapter) => (
            <div
              key={chapter.chapterId}
              className="rounded-xl border border-white/10 bg-white/[0.015] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between border-b border-white/8 pb-2">
                <p className="text-xs font-bold text-white">{chapter.chapterTitle}</p>
                <span className="text-[10px] text-slate-400">
                  {chapter.previewCount} of {chapter.lessons.length} Free Preview
                </span>
              </div>

              <div className="space-y-2">
                {chapter.lessons.map((lesson, idx) => {
                  const preview = isLessonFreePreview(lesson)
                  return (
                    <div
                      key={lesson.id}
                      className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                        preview
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : 'border-white/5 bg-white/[0.02]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="grid size-6 shrink-0 place-items-center rounded bg-white/5 text-xs font-bold text-slate-300">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">{lesson.title}</p>
                          <p className="text-[11px] text-slate-400">
                            {lesson.duration} • {lesson.videoUrl ? 'CDN Video Linked' : 'No Video'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {preview ? (
                          <span className="badge border-emerald-400/50 bg-emerald-400/20 text-emerald-300 text-[10px] font-bold">
                            FREE PREVIEW
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 flex items-center gap-1 px-2 py-0.5 rounded bg-white/5">
                            🔒 Locked (Paid)
                          </span>
                        )}

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleTogglePreview(lesson)}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium transition ${
                            preview
                              ? 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                              : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                          }`}
                        >
                          {preview ? 'Lock Video' : 'Set Free Preview'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEditClick(lesson)}
                          className="px-2 py-1 rounded bg-white/5 text-[11px] text-slate-300 hover:bg-white/10"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingLessonId === lesson.id) {
                              handleResetForm()
                            }
                            onDeleteLesson(lesson.id)
                          }}
                          className="px-2 py-1 rounded bg-rose-500/10 text-[11px] text-rose-300 hover:bg-rose-500/20"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Add / Edit Lesson Form */}
        <form onSubmit={handleSubmit} className="border-t border-white/10 pt-5 space-y-4">
          <h4 className="text-xs font-semibold text-white uppercase tracking-wider">
            {editingLessonId ? 'Edit Video Lesson' : '+ Add New Video Lesson'}
          </h4>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Lesson Title <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Identity Federation & SAML/OIDC"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Duration
              </label>
              <input
                type="text"
                value={formData.duration}
                onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                placeholder="e.g. 24 minutes"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Chapter Title
              </label>
              <input
                type="text"
                list="sangam-chapter-options"
                value={formData.chapterTitle}
                onChange={(e) => setFormData({ ...formData, chapterTitle: e.target.value })}
                placeholder="e.g. Chapter 1: Core Foundations"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
              <datalist id="sangam-chapter-options">
                {existingChapterTitles.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Video URL (MP4 / WebM / CDN Stream)
              </label>
              <input
                type="text"
                value={formData.videoUrl}
                onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                placeholder="https://cdn.sangam.security/videos/..."
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Lesson Summary
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Core architectural trade-offs covered in this lecture..."
              className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          {/* Multi-Video Free Preview Selector */}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isPreview}
                onChange={(e) => setFormData({ ...formData, isPreview: e.target.checked })}
                className="size-4 mt-0.5 rounded accent-emerald-400"
              />
              <div>
                <span className="text-xs font-bold text-white">
                  Free Preview (Playable without Purchase)
                </span>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Students can watch any videos marked as Free Preview without purchasing the course.
                  You can enable multiple preview videos in every chapter independently.
                </p>
              </div>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            {editingLessonId && (
              <button
                type="button"
                onClick={handleResetForm}
                className="button-secondary text-xs"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              disabled={isPending}
              className="button-primary text-xs bg-emerald-400 text-slate-950 font-semibold"
            >
              {isPending ? 'Saving...' : editingLessonId ? 'Update Lesson' : 'Add Lesson'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
