import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { getSerialNumberFromPath } from '../utils/serialRoutes.js'

function extractSerialNumber(rawText) {
  const trimmed = typeof rawText === 'string' ? rawText.trim() : ''
  if (!trimmed) {
    return ''
  }
  if (/^\d{1,32}$/.test(trimmed)) {
    return trimmed
  }
  try {
    const url = new URL(trimmed)
    const fromBase = getSerialNumberFromPath(url.pathname)
    if (fromBase) {
      return fromBase
    }
    const tailMatch = url.pathname.match(/\/(\d{1,32})\/?$/)
    return tailMatch ? tailMatch[1] : ''
  } catch {
    return ''
  }
}

function QrScannerBody({ onClose, onDetected }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const onDetectedRef = useRef(onDetected)

  const [cameraState, setCameraState] = useState('starting')
  const [errorText, setErrorText] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    onDetectedRef.current = onDetected
  }, [onDetected])

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      const timerId = window.setTimeout(() => {
        setCameraState('unavailable')
        setErrorText(
          window.isSecureContext === false
            ? 'Live QR camera is blocked on non-HTTPS links. Open this site over HTTPS or localhost to scan QR codes directly.'
            : 'Live camera is not supported on this browser.',
        )
      }, 0)
      return () => window.clearTimeout(timerId)
    }

    let isCancelled = false
    let animationFrameId = 0
    let activeStream = null
    let isDetecting = false

    const barcodeDetector =
      typeof window.BarcodeDetector === 'function'
        ? new window.BarcodeDetector({ formats: ['qr_code'] })
        : null

    function stopCamera() {
      if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId)
        animationFrameId = 0
      }
      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop())
        activeStream = null
      }
    }

    function handleDecodedValue(rawValue) {
      const serial = extractSerialNumber(rawValue)
      if (serial) {
        stopCamera()
        onDetectedRef.current(serial)
        return true
      }
      setErrorText('QR code found, but it does not contain a Connect CO ID.')
      return false
    }

    async function scanFrame() {
      if (isCancelled) {
        return
      }

      const video = videoRef.current
      const canvas = canvasRef.current
      if (
        !isDetecting &&
        video &&
        canvas &&
        video.readyState >= video.HAVE_ENOUGH_DATA &&
        video.videoWidth > 0
      ) {
        isDetecting = true
        try {
          if (barcodeDetector) {
            try {
              const detected = await barcodeDetector.detect(video)
              for (const item of detected) {
                if (item?.rawValue && handleDecodedValue(item.rawValue)) {
                  return
                }
              }
            } catch {
              // Fall back to jsQR below if native detector fails on a frame
            }
          }

          const maxSide = 720
          const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight))
          const width = Math.max(1, Math.round(video.videoWidth * scale))
          const height = Math.max(1, Math.round(video.videoHeight * scale))
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width
            canvas.height = height
          }

          const context = canvas.getContext('2d', { willReadFrequently: true })
          if (context) {
            context.drawImage(video, 0, 0, width, height)
            const imageData = context.getImageData(0, 0, width, height)
            const code = jsQR(imageData.data, width, height, {
              inversionAttempts: 'attemptBoth',
            })
            if (code?.data && handleDecodedValue(code.data)) {
              return
            }
          }
        } finally {
          isDetecting = false
        }
      }

      if (!isCancelled) {
        animationFrameId = window.requestAnimationFrame(scanFrame)
      }
    }

    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      .then((stream) => {
        if (isCancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        activeStream = stream
        const video = videoRef.current
        if (video) {
          video.srcObject = stream
          video.play().catch(() => {})
        }
        setCameraState('ready')
        setErrorText('')
        animationFrameId = window.requestAnimationFrame(scanFrame)
      })
      .catch((error) => {
        if (isCancelled) {
          return
        }
        setCameraState('unavailable')
        setErrorText(
          error?.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access and tap Retry.'
            : 'Live camera could not start. Make sure no other app is using the camera and tap Retry.',
        )
      })

    return () => {
      isCancelled = true
      stopCamera()
    }
  }, [attempt])

  return (
    <section className="qr-scanner-modal">
      <div className="qr-scanner-header">
        <div>
          <h2 id="qr-scanner-title">Scan &amp; find CO ID</h2>
          <p>Point your camera at a Connect QR sticker to scan automatically.</p>
        </div>
        <button
          className="dashboard-secondary-button"
          type="button"
          onClick={onClose}
        >
          Close
        </button>
      </div>

      <div className="qr-scanner-body">
        {cameraState !== 'unavailable' ? (
          <div className="qr-camera-frame">
            <video ref={videoRef} playsInline muted autoPlay />
            <canvas ref={canvasRef} hidden />
            {cameraState === 'starting' && (
              <div className="qr-camera-overlay">Starting camera…</div>
            )}
            {cameraState === 'ready' && (
              <>
                <div className="qr-scan-reticle" aria-hidden="true" />
                <div className="qr-scan-status">Scanning QR code…</div>
              </>
            )}
          </div>
        ) : (
          <div className="qr-camera-unavailable">
            <p className="feedback error qr-scanner-feedback" role="alert">
              {errorText}
            </p>
            <button
              className="dashboard-secondary-button"
              type="button"
              onClick={() => {
                setCameraState('starting')
                setErrorText('')
                setAttempt((value) => value + 1)
              }}
            >
              Retry camera
            </button>
          </div>
        )}

        {cameraState !== 'unavailable' && errorText && (
          <p className="feedback error qr-scanner-feedback" role="alert">
            {errorText}
          </p>
        )}
      </div>
    </section>
  )
}

function QrScannerModal({ isOpen, onClose, onDetected }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }

    if (isOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  return (
    <dialog
      ref={dialogRef}
      className="qr-scanner-dialog"
      aria-labelledby="qr-scanner-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      {isOpen && <QrScannerBody onClose={onClose} onDetected={onDetected} />}
    </dialog>
  )
}

export default QrScannerModal
