import { useLayoutEffect, useRef, useState } from 'react'
import type { Camera } from '../../types/camera'
import { cameraService } from '../../services/cameraService'
import { Icon } from '../ui/Icon'

const NEXT_FRAME_MS = 200 // the cameras send Frigate 5 frames a second
const RETRY_MS = 5000
const TIMEOUT_MS = 10_000
const HIDDEN_CHECK_MS = 1000

type FeedStatus = 'loading' | 'live' | 'failed'

/** Loads still pictures one after another, so a failed feed is noticed and retried. */
function useFeed(id: string) {
  const [src, setSrc] = useState(() => cameraService.frameUrl(id))
  const [status, setStatus] = useState<FeedStatus>('loading')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  function loadNext(delay: number) {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (document.hidden) loadNext(HIDDEN_CHECK_MS)
      else setSrc(cameraService.frameUrl(id))
    }, delay)
  }

  function onLoad() {
    setStatus('live')
    loadNext(NEXT_FRAME_MS)
  }

  function onError() {
    setStatus('failed')
    loadNext(RETRY_MS)
  }

  // A layout effect, because a picture can fail before a normal effect runs. The timeout
  // would then replace the retry.
  useLayoutEffect(() => {
    timer.current = setTimeout(onError, TIMEOUT_MS)
    return () => clearTimeout(timer.current)
  }, [src])

  return { src, status, onLoad, onError }
}

function CameraFeed({ camera }: { camera: Camera }) {
  const { src, status, onLoad, onError } = useFeed(camera.id)

  return (
    <div className="relative aspect-video overflow-hidden rounded-3xl bg-gray-900">
      {/* The 4:3 picture is a squeezed widescreen one, so stretch it back to 16:9. */}
      <img
        src={src}
        alt={`${camera.name} camera`}
        onLoad={onLoad}
        onError={onError}
        className={`size-full object-fill ${status === 'live' ? '' : 'invisible'}`}
      />
      {status !== 'live' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
          <p className="font-semibold text-white">{camera.name}</p>
          {status === 'loading' ? (
            <p className="text-sm text-gray-400">Loading…</p>
          ) : (
            <p role="alert" className="flex items-center gap-1 text-sm text-error-400">
              <Icon name="alert" className="size-4" />
              No picture. Retrying…
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export function CamerasView() {
  return (
    <div className="flex h-full justify-center [container-type:size]">
      {/* As wide as fits while two rows of 16:9 pictures stay on screen. */}
      <div className="grid w-[min(100cqw,calc((100cqh-0.75rem)*16/9+0.75rem))] grid-cols-2 content-center gap-3">
        {cameraService.getCameras().map(camera => <CameraFeed key={camera.id} camera={camera} />)}
      </div>
    </div>
  )
}
