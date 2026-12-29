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

const STATUS_LABELS: Record<FeedStatus, { text: string; color: string; dot: string }> = {
  loading: { text: 'Connecting', color: 'text-gray-300', dot: 'bg-gray-400' },
  live: { text: 'Live', color: 'text-success-400', dot: 'bg-success-400 motion-safe:animate-pulse' },
  failed: { text: 'No signal', color: 'text-error-400', dot: 'bg-error-400' },
}

function FeedStatusLabel({ status }: { status: FeedStatus }) {
  const { text, color, dot } = STATUS_LABELS[status]
  return (
    <span className={`flex shrink-0 items-center gap-1.5 text-sm font-medium ${color}`}>
      <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
      {/* Phones have room for the dot only. */}
      <span className="sr-only sm:not-sr-only">{text}</span>
    </span>
  )
}

function CameraCard({ camera }: { camera: Camera }) {
  const { src, status, onLoad, onError } = useFeed(camera.id)

  return (
    <a
      href={cameraService.homeAssistantUrl(camera.id)}
      target="_blank"
      rel="noreferrer"
      className="rounded-2xl glass p-3 hover:bg-white/15"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="truncate text-sm font-semibold uppercase text-white">{camera.name}</h2>
        <FeedStatusLabel status={status} />
      </div>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-gray-900">
        {/* The 4:3 picture is a squeezed widescreen one, so stretch it back to 16:9. */}
        <img
          src={src}
          alt={`${camera.name} live feed, opens in Home Assistant`}
          onLoad={onLoad}
          onError={onError}
          className={`size-full object-fill ${status === 'live' ? '' : 'invisible'}`}
        />
        {status === 'loading' && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-gray-400">Loading…</p>
        )}
        {status === 'failed' && (
          <p role="alert" className="absolute inset-0 flex items-center justify-center gap-1 text-sm text-error-400">
            <Icon name="alert" className="size-4" />
            No picture. Retrying…
          </p>
        )}
      </div>
    </a>
  )
}

export function CamerasView() {
  return (
    <div className="h-full [container-type:size]">
      {/* As wide as fits while both rows stay on screen. 7.25rem is the height of everything
          except the pictures, and 3.75rem is the width of the card padding and the gap. */}
      <div className="mx-auto grid w-[min(100%,calc((100cqh-7.25rem)*16/9+3.75rem))] grid-cols-2 gap-3">
        {cameraService.getCameras().map(camera => <CameraCard key={camera.id} camera={camera} />)}
      </div>
    </div>
  )
}
