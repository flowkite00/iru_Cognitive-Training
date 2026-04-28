import { useEffect, useRef, useState } from 'react'

import { router } from '../../router'

export function FaceCheckPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'blocked' | 'done'>('idle')

  const startCamera = async () => {
    setStatus('loading')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      setStatus('ready')
    } catch {
      setStatus('blocked')
    }
  }

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  const complete = () => {
    sessionStorage.setItem('faceCheckedAt', String(Date.now()))
    setStatus('done')
    window.setTimeout(() => router.navigate({ to: '/main' }), 450)
  }

  return (
    <section className="screen camera-screen">
      <div className="camera-frame">
        <video autoPlay muted playsInline ref={videoRef} />
        {status !== 'ready' && status !== 'done' ? <span>Camera</span> : null}
      </div>
      <div className={`prompt-box ${status === 'done' ? 'complete' : ''}`}>
        {status === 'done' ? '얼굴 확인이 완료되었어요.' : '얼굴이 화면 중앙에 오도록 맞춰주세요.'}
      </div>
      <div className="action-row">
        <button className="secondary-button" onClick={startCamera} type="button">
          {status === 'loading' ? '카메라 여는 중' : '카메라 켜기'}
        </button>
        <button className="primary-button" onClick={complete} type="button">
          확인 완료
        </button>
      </div>
      {status === 'blocked' ? <p className="notice">브라우저 카메라 권한을 허용하면 실제 미리보기가 보여요.</p> : null}
    </section>
  )
}
