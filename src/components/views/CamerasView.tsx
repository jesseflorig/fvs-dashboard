import { useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Camera } from '../../types/camera'
import type { CameraPreviews } from '../../types/settings'
import { cameraService } from '../../services/cameraService'
import { settingsService } from '../../services/settingsService'
import { Icon } from '../ui/Icon'
import { StatusLabel, type StatusTone } from '../ui/StatusLabel'

// The wait after each picture loads. The cameras send Frigate 5 frames a second.
const NEXT_FRAME_MS: Record<CameraPreviews, number> = { lighter: 1000, faster: 200 }
const RETRY_MS = 5000
const TIMEOUT_MS = 10_000
const HIDDEN_CHECK_MS = 1000

type FeedStatus = 'loading' | 'live' | 'failed'

/** Loads still pictures one after another, so a failed feed is noticed and retried. */
function useFeed(id: string, previews: CameraPreviews) {
  const [src, setSrc] = useState(() => cameraService.frameUrl(id, previews))
  const [status, setStatus] = useState<FeedStatus>('loading')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  function loadNext(delay: number) {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (document.hidden) loadNext(HIDDEN_CHECK_MS)
      else setSrc(cameraService.frameUrl(id, previews))
    }, delay)
  }

  function onLoad() {
    setStatus('live')
    loadNext(NEXT_FRAME_MS[previews])
  }

  function onError() {
    setStatus('failed')
    loadNext(RETRY_MS)
  }

  // Uses the current preview setting without restarting the timeout when it changes.
  const onTimeout = useEffectEvent(onError)

  // A layout effect, because a picture can fail before a normal effect runs. The timeout
  // would then replace the retry.
  useLayoutEffect(() => {
    timer.current = setTimeout(() => onTimeout(), TIMEOUT_MS)
    return () => clearTimeout(timer.current)
  }, [src])

  return { src, status, onLoad, onError }
}

const STATUS_LABELS: Record<FeedStatus, { text: string; tone: StatusTone }> = {
  loading: { text: 'Connecting', tone: 'neutral' },
  live: { text: 'Live', tone: 'good' },
  failed: { text: 'No signal', tone: 'bad' },
}

function CameraCard({ camera, previews }: { camera: Camera; previews: CameraPreviews }) {
  const { src, status, onLoad, onError } = useFeed(camera.id, previews)
  const { text, tone } = STATUS_LABELS[status]

  return (
    <a
      href={cameraService.homeAssistantUrl(camera.id)}
      target="_blank"
      rel="noreferrer"
      className="rounded-2xl glass p-3 hover:bg-white/15"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="truncate text-sm font-semibold uppercase text-white">{camera.name}</h2>
        <StatusLabel tone={tone} pulse={status === 'live'} dotOnlyOnPhones>{text}</StatusLabel>
      </div>
      {/* Keep the full 16:9 width and clip the encoded labels in the top and bottom 10%. */}
      <div className="relative aspect-[20/9] overflow-hidden rounded-xl bg-gray-900">
        <img
          src={src}
          alt={`${camera.name} live feed, opens in Home Assistant`}
          onLoad={onLoad}
          onError={onError}
          className={`absolute top-1/2 h-[125%] w-full -translate-y-1/2 object-fill ${status === 'live' ? '' : 'invisible'}`}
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
  const { cameraPreviews } = useSyncExternalStore(settingsService.subscribe, settingsService.getState)

  return (
    <div className="sm:h-full sm:[container-type:size]">
      {/* Phones scroll one column. Above that, the grid is as wide as fits while both rows stay
          on screen. 7.25rem is the height of everything except the pictures, and 3.75rem is the
          width of the card padding and the gap. */}
      <div className="mx-auto grid gap-3 sm:w-[min(100%,calc((100cqh-7.25rem)*16/9+3.75rem))] sm:grid-cols-2">
        {cameraService.getCameras().map(camera => <CameraCard key={camera.id} camera={camera} previews={cameraPreviews} />)}
      </div>
    </div>
  )
}
