'use client'

import {useEffect, useState} from 'react'
import {Check, Trash2, X} from 'lucide-react'

export interface ToastItem {
  id: string
  title: string
  description?: string
  variant?: 'success' | 'neutral'
}

interface ToastNotificationProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

const AUTO_DISMISS_MS = 2600
const EXIT_ANIMATION_MS = 220

function ToastCard({toast, onDismiss}: {toast: ToastItem; onDismiss: (id: string) => void}) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const leaveTimer = setTimeout(() => {
      setLeaving(true)
    }, AUTO_DISMISS_MS)

    const removeTimer = setTimeout(() => {
      onDismiss(toast.id)
    }, AUTO_DISMISS_MS + EXIT_ANIMATION_MS)

    return () => {
      clearTimeout(leaveTimer)
      clearTimeout(removeTimer)
    }
  }, [toast.id, onDismiss])

  function handleManualDismiss() {
    setLeaving(true)
    setTimeout(() => {
      onDismiss(toast.id)
    }, EXIT_ANIMATION_MS)
  }

  const isNeutral = toast.variant === 'neutral'

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto w-full sm:w-[360px] rounded-[12px] bg-[#FDFCFA] border border-[#E4E2DC] shadow-lg overflow-hidden transition-all duration-200 ease-out ${
        leaving
          ? 'opacity-0 -translate-y-2 sm:translate-y-0 sm:translate-x-4 scale-[0.98]'
          : 'toast-enter'
      }`}
    >
      <div className="px-3.5 py-3 flex items-start gap-3">
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] ${
            isNeutral ? 'bg-[#ECEBE6] text-[#63625D]' : 'bg-[#E8EFEA] text-[#365447]'
          }`}
        >
          {isNeutral ? <Trash2 className="h-4 w-4" /> : <Check className="h-4 w-4" />}
        </div>

        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-[13px] font-semibold text-[#2D2D2A] leading-snug truncate">
            {toast.title}
          </p>
          {toast.description && (
            <p className="mt-0.5 text-[12px] text-[#63625D] leading-snug">{toast.description}</p>
          )}
        </div>

        <button
          type="button"
          onClick={handleManualDismiss}
          className="rounded-[6px] p-1 text-[#96948E] hover:text-[#2D2D2A] hover:bg-[#F3F2EE] transition-colors cursor-pointer shrink-0"
          aria-label="Tutup notifikasi"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Indikator durasi tampil singkat */}
      <div className="h-[2.5px] w-full bg-[#E4E2DC]/60">
        <div
          className={`h-full w-full toast-progress-bar ${
            isNeutral ? 'bg-[#63625D]/60' : 'bg-[#4A6B5D]'
          }`}
        />
      </div>
    </div>
  )
}

export default function ToastNotification({toasts, onDismiss}: ToastNotificationProps) {
  if (toasts.length === 0) return null

  return (
    <div
      aria-label="Notifikasi"
      className="fixed top-4 left-4 right-4 sm:left-auto sm:right-5 sm:top-5 z-[60] pointer-events-none flex flex-col items-center sm:items-end gap-2"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  )
}
