import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from '@tanstack/react-router'

import { mapAssets } from '../../assets'
import {
  clearSessionFlow,
  submitFinalAttentionSummary,
} from '../../features/session-flow/model/store'

const COMPLETE_PAGE_TEXT = {
  description: '\uC624\uB298\uC758 \uD559\uC2B5 \uAC8C\uC784\uC744 \uBAA8\uB450 \uB9C8\uCCE4\uC5B4\uC694.',
  restart: '\uCC98\uC74C\uC73C\uB85C',
  retryAttentionUpload: '\uB2E4\uC2DC \uC800\uC7A5',
  title: '\uCC38 \uC798\uD588\uC5B4\uC694!',
  uploadFailed: '\uC9D1\uC911\uB3C4 \uACB0\uACFC \uC800\uC7A5\uC5D0 \uC2E4\uD328\uD588\uC5B4\uC694.',
  uploadSaving: '\uC9D1\uC911\uB3C4 \uACB0\uACFC\uB97C \uC800\uC7A5\uD558\uACE0 \uC788\uC5B4\uC694.',
} as const

export function CompletePage() {
  const router = useRouter()
  const uploadStartedRef = useRef(false)
  const [attentionUploadState, setAttentionUploadState] = useState<'failed' | 'idle' | 'uploading'>('idle')

  const submitAttentionUpload = useCallback(async () => {
    setAttentionUploadState('uploading')

    try {
      await submitFinalAttentionSummary()
      setAttentionUploadState('idle')
    } catch (error) {
      console.error('[student-web] failed to submit final attention summary', error)
      setAttentionUploadState('failed')
    }
  }, [])

  useEffect(() => {
    if (uploadStartedRef.current) {
      return undefined
    }

    uploadStartedRef.current = true
    const timerId = window.setTimeout(() => {
      void submitAttentionUpload()
    }, 0)

    return () => {
      window.clearTimeout(timerId)
    }
  }, [submitAttentionUpload])

  const restart = () => {
    clearSessionFlow()
    sessionStorage.clear()
    router.navigate({ to: '/' })
  }

  return (
    <section className="screen complete-screen">
      <img alt="" className="complete-image" src={mapAssets.learningCenter} />
      <h1>{COMPLETE_PAGE_TEXT.title}</h1>
      <p>{COMPLETE_PAGE_TEXT.description}</p>
      {attentionUploadState !== 'idle' ? (
        <div
          aria-live="polite"
          className={`complete-upload-notice${attentionUploadState === 'failed' ? ' is-error' : ''}`}
          role="status"
        >
          <strong>
            {attentionUploadState === 'uploading'
              ? COMPLETE_PAGE_TEXT.uploadSaving
              : COMPLETE_PAGE_TEXT.uploadFailed}
          </strong>
          {attentionUploadState === 'failed' ? (
            <button className="dark-start-button" onClick={submitAttentionUpload} type="button">
              {COMPLETE_PAGE_TEXT.retryAttentionUpload}
            </button>
          ) : null}
        </div>
      ) : null}
      <button className="dark-start-button" onClick={restart} type="button">
        {COMPLETE_PAGE_TEXT.restart}
      </button>
    </section>
  )
}
