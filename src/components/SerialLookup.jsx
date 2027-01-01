import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { getCategoryLabel } from '../constants/categories.js'
import { hasAnySchedule } from '../constants/schedule.js'
import ConnectSticker from './ConnectSticker.jsx'
import RecordForm from './RecordForm.jsx'
import WeeklyScheduleTable from './WeeklyScheduleTable.jsx'
import { copyTextToClipboard } from '../utils/clipboard.js'
import {
  buildUpiAppLinks,
  formatRegionLocation,
  toSafeHttpUrl,
  toSafeGoogleMapsEmbedUrl,
  toSafeGoogleMapsOpenUrl,
  toSafeMailtoHref,
  toSafeTelHref,
  toSafeUpiHref,
  toSafeWhatsAppHref,
} from '../utils/sanitize.js'
import { getSerialUrl } from '../utils/serialRoutes.js'
import { buildStructuredShareText } from '../utils/shareRecord.js'
import { createStickerPngBlob } from '../utils/stickerPng.js'
import { findAccount } from '../services/accountApi.js'

const QrScannerModal = lazy(() => import('./QrScannerModal.jsx'))

function formatCreatedAt(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'Not available'
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function getCategoryIcon(category) {
  switch (category) {
    case 'doctor':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M9 3h6v4a3 3 0 0 1-6 0V3Z" />
          <path d="M12 10v3M9.5 11.5h5" />
          <path d="M7 4H5v4a7 7 0 0 0 14 0V4h-2" />
          <circle cx="12" cy="17" r="1.5" />
        </svg>
      )
    case 'vehicle':
    case 'car':
    case 'bike':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M5 17h14M6 17v2M18 17v2M4 12l2-5h12l2 5v5H4v-5Z" />
          <circle cx="7.5" cy="14.5" r="1" />
          <circle cx="16.5" cy="14.5" r="1" />
        </svg>
      )
    case 'shop':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 10h16v10H4zM3 10l1.5-5h15L21 10" />
          <path d="M9 20v-5h6v5" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="m3 11 9-7 9 7v9H3v-9Z" />
          <path d="M9 20v-6h6v6" />
        </svg>
      )
  }
}

function CopyStatusIcon({ copied }) {
  return copied ? (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="m5 12 5 5 9-9" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

function getLookupErrorMessage(error) {
  if (error instanceof TypeError) {
    return 'Could not reach the server. Check that the backend and local MongoDB are running.'
  }
  if (error?.status === 404) {
    return 'Record not found. Please check the CO ID and try again.'
  }
  return error?.message || 'Unable to check that CO ID right now.'
}

function SerialLookup({
  initialSerialNumber,
  initialAccount,
  createdAt,
  onSubmitSerial,
  displayOnly = false,
}) {
  const [serialNumber, setSerialNumber] = useState(
    initialSerialNumber || initialAccount?.serialNumber || '',
  )
  const [account, setAccount] = useState(initialAccount || null)
  const [message, setMessage] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(initialSerialNumber && !initialAccount))
  const [isScannerOpen, setIsScannerOpen] = useState(false)
  const [isEmergencyCallOpen, setIsEmergencyCallOpen] = useState(false)
  const [isLocationOpen, setIsLocationOpen] = useState(false)
  const [isScheduleOpen, setIsScheduleOpen] = useState(false)
  const [isPayOpen, setIsPayOpen] = useState(false)
  const [copiedField, setCopiedField] = useState('')
  const [shareNotice, setShareNotice] = useState('')
  const preparedStickerRef = useRef(null)
  const lookupAbortRef = useRef(null)
  const emergencyDialogRef = useRef(null)
  const locationDialogRef = useRef(null)
  const scheduleDialogRef = useRef(null)
  const payDialogRef = useRef(null)

  useEffect(() => () => lookupAbortRef.current?.abort(), [])

  useEffect(() => {
    const dialog = emergencyDialogRef.current
    if (!dialog) {
      return
    }
    if (isEmergencyCallOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [isEmergencyCallOpen])

  useEffect(() => {
    const dialog = locationDialogRef.current
    if (!dialog) {
      return
    }
    if (isLocationOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [isLocationOpen])

  useEffect(() => {
    const dialog = scheduleDialogRef.current
    if (!dialog) {
      return
    }
    if (isScheduleOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [isScheduleOpen])

  useEffect(() => {
    const dialog = payDialogRef.current
    if (!dialog) {
      return
    }
    if (isPayOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [isPayOpen])

  useEffect(() => {
    if (!copiedField) {
      return undefined
    }
    const timer = window.setTimeout(() => setCopiedField(''), 1800)
    return () => window.clearTimeout(timer)
  }, [copiedField])

  useEffect(() => {
    if (!shareNotice) {
      return undefined
    }
    const timer = window.setTimeout(() => setShareNotice(''), 4500)
    return () => window.clearTimeout(timer)
  }, [shareNotice])

  async function handleCopyValue(fieldKey, text) {
    try {
      await copyTextToClipboard(text)
      setCopiedField(fieldKey)
    } catch {
      // Ignore if clipboard access is blocked
    }
  }

  useEffect(() => {
    if (initialAccount || !initialSerialNumber) {
      return undefined
    }

    const controller = new AbortController()
    let isCurrentRequest = true

    findAccount(initialSerialNumber, controller.signal)
      .then((result) => {
        if (isCurrentRequest) {
          setAccount(result.account)
        }
      })
      .catch((error) => {
        if (isCurrentRequest && error.name !== 'AbortError') {
          setMessage({
            type: 'error',
            status: error.status,
            text: getLookupErrorMessage(error),
          })
        }
      })
      .finally(() => {
        if (isCurrentRequest) {
          setIsLoading(false)
        }
      })

    return () => {
      isCurrentRequest = false
      controller.abort()
    }
  }, [initialAccount, initialSerialNumber])

  async function performLookup(rawSerial) {
    const trimmed = String(rawSerial || '').trim()
    if (!trimmed) {
      return
    }

    lookupAbortRef.current?.abort()
    const controller = new AbortController()
    lookupAbortRef.current = controller
    setMessage(null)
    setIsLoading(true)

    try {
      const result = await findAccount(trimmed, controller.signal)
      if (lookupAbortRef.current !== controller) {
        return
      }
      onSubmitSerial(trimmed, result.account)
    } catch (error) {
      if (error?.name === 'AbortError' || lookupAbortRef.current !== controller) {
        return
      }
      setMessage({
        type: 'error',
        status: error.status,
        text: getLookupErrorMessage(error),
      })
    } finally {
      if (lookupAbortRef.current === controller) {
        setIsLoading(false)
      }
    }
  }

  useEffect(() => {
    preparedStickerRef.current = null
    if (displayOnly || !account?.serialNumber || account.status === 'inactive') {
      return undefined
    }
    let cancelled = false
    const recordUrl = getSerialUrl(account.serialNumber)
    createStickerPngBlob({
      serialNumber: account.serialNumber,
      recordUrl,
      isInactive: false,
    })
      .then((blob) => {
        if (cancelled || typeof File !== 'function') {
          return
        }
        preparedStickerRef.current = new File(
          [blob],
          `connect-sticker-${account.serialNumber}.png`,
          { type: 'image/png' },
        )
      })
      .catch(() => {
        if (!cancelled) {
          preparedStickerRef.current = null
        }
      })
    return () => {
      cancelled = true
      preparedStickerRef.current = null
    }
  }, [account?.serialNumber, account?.status, displayOnly])

  async function handleDirectShare() {
    if (!account) {
      return
    }
    setShareNotice('')
    const shareUrl = getSerialUrl(account.serialNumber)
    const structuredText = buildStructuredShareText(account, shareUrl, locationHref)
    const title = `Connect Owner Card CO ID ${account.serialNumber} — ${account.ownerName}`
    const stickerFile = preparedStickerRef.current

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const filePayload =
        stickerFile &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ title, text: structuredText, files: [stickerFile] })
          ? { title, text: structuredText, files: [stickerFile] }
          : null

      try {
        await navigator.share(
          filePayload || {
            title,
            text: structuredText,
            url: shareUrl,
          },
        )
        return
      } catch (error) {
        if (error?.name === 'AbortError') {
          return
        }
        if (filePayload) {
          try {
            await navigator.share({
              title,
              text: structuredText,
              url: shareUrl,
            })
            return
          } catch (fallbackError) {
            if (fallbackError?.name === 'AbortError') {
              return
            }
          }
        }
      }
    }

    await handleCopyValue('share', structuredText)
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setShareNotice(
        'Mobile system share requires HTTPS (open this site on https://) — full details copied instead.',
      )
    } else {
      setShareNotice('System share is unavailable in this browser — full details copied.')
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    performLookup(serialNumber)
  }

  const isVehicle = account && ['vehicle', 'car', 'bike'].includes(account.category)
  const isProperty = account && ['property', 'house', 'shop'].includes(account.category)
  const regionLocation = formatRegionLocation(account)
  const heroSubtitle = account
    ? (isVehicle ? account.vehicleNumber : account.propertyNumber) || ''
    : ''
  const locationHref = account ? toSafeGoogleMapsOpenUrl(account.locationUrl) : ''
  const locationEmbedHref = account
    ? toSafeGoogleMapsEmbedUrl(account.locationUrl, account.addressLine)
    : ''
  const websiteHref = account ? toSafeHttpUrl(account.websiteUrl) : ''
  const instagramHref = isProperty && account ? toSafeHttpUrl(account.instagramUrl) : ''
  const facebookHref = isProperty && account ? toSafeHttpUrl(account.facebookUrl) : ''
  const whatsappHref = isProperty && account ? toSafeWhatsAppHref(account.whatsappNumber) : ''
  const googleReviewHref = isProperty && account ? toSafeHttpUrl(account.googleReviewUrl) : ''
  const upiHref =
    isProperty && account
      ? toSafeUpiHref(account.upiId, account.upiName || account.ownerName)
      : ''
  const upiAppLinks =
    isProperty && account
      ? buildUpiAppLinks(account.upiId, account.upiName || account.ownerName)
      : []
  const contactTelHref = account ? toSafeTelHref(account.contactNumber) : ''
  const emergencyTelHref = account ? toSafeTelHref(account.emergencyNumber) : ''
  const contactMailtoHref = account ? toSafeMailtoHref(account.email) : ''
  const hasLocationDetails = Boolean(
    account && (account.hideAddress || account.addressLine || regionLocation || (!isVehicle && locationHref)),
  )
  const hasScheduleDetails = Boolean(account && !isVehicle && hasAnySchedule(account.weeklySchedule))
  const isInactive = account?.status === 'inactive'
  const ownerInitials = account?.ownerName
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

  const showSearchForm = !displayOnly && !initialSerialNumber

  return (
    <section aria-label={displayOnly ? 'Account details and QR sticker' : 'CO ID lookup'}>
      {showSearchForm && (
        <>
          <form className="record-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="lookup-serial-number">CO ID</label>
              <input
                id="lookup-serial-number"
                name="serialNumber"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Enter 8-digit CO ID"
                value={serialNumber}
                onChange={(event) => {
                  setSerialNumber(event.target.value)
                  setAccount(null)
                  setMessage(null)
                }}
                pattern="[0-9]{1,32}"
                maxLength={32}
                required
              />
            </div>
            <button type="submit" disabled={isLoading}>
              {isLoading ? 'Searching…' : 'Find details'}
              {!isLoading && <span aria-hidden="true">→</span>}
            </button>
          </form>

          <div className="lookup-divider" aria-hidden="true">
            <span>or</span>
          </div>

          <button
            className="scan-find-button"
            type="button"
            onClick={() => setIsScannerOpen(true)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2" />
              <rect x="7" y="7" width="4" height="4" rx="0.5" />
              <rect x="13" y="7" width="4" height="4" rx="0.5" />
              <rect x="7" y="13" width="4" height="4" rx="0.5" />
              <path d="M13 13h4v4h-2" />
            </svg>
            <span>Scan &amp; find CO ID account</span>
          </button>

          {isScannerOpen && (
            <Suspense fallback={null}>
              <QrScannerModal
                isOpen={isScannerOpen}
                onClose={() => setIsScannerOpen(false)}
                onDetected={(scannedSerial) => {
                  setIsScannerOpen(false)
                  setSerialNumber(scannedSerial)
                  performLookup(scannedSerial)
                }}
              />
            </Suspense>
          )}
        </>
      )}

      {!displayOnly && isLoading && (
        initialSerialNumber ? (
          <div className="details-status-card is-loading" role="status" aria-live="polite">
            <span className="details-status-spinner" aria-hidden="true" />
            <div>
              <strong>Loading CO ID record {initialSerialNumber}</strong>
              <p>Fetching verified owner details…</p>
            </div>
          </div>
        ) : (
          <p className="feedback" role="status">
            Loading record details…
          </p>
        )
      )}

      {!displayOnly && message && (
        initialSerialNumber ? (
          <div className={`details-status-card is-${message.type || 'info'}`} role="status" aria-live="polite">
            {message.status === 404 ? (
              <strong>{message.text}</strong>
            ) : (
              <div>
                <strong>{message.type === 'error' ? 'Record unavailable' : 'Record update'}</strong>
                <p>{message.text}</p>
              </div>
            )}
          </div>
        ) : (
          <p className={`feedback ${message.type}`} role="status" aria-live="polite">
            {message.text}
          </p>
        )
      )}

      {account && isInactive && !displayOnly && (
        <div className="activation-panel">
          <div className="activation-panel-header">
            <div>
              <span className="hero-pill">NEW CO ID ACTIVATION</span>
              <h2>Activate CO ID {account.serialNumber}</h2>
              <p className="section-intro">
                Add the owner and asset details, including a required email address, to
                activate this sticker.
              </p>
            </div>
            <span className="account-status inactive">Inactive</span>
          </div>
          <RecordForm
            key={account.serialNumber}
            initialAccount={account}
            mode="activate"
            onSaved={(updatedAccount) => setAccount(updatedAccount)}
          />
        </div>
      )}

      {account && (!isInactive || displayOnly) && (
        displayOnly ? (
          <article className="owner-card owner-card-admin-view" aria-live="polite">
            <section
              className="owner-record-details"
              id="owner-record-details"
              aria-labelledby="owner-record-title"
            >
              <header className="owner-record-heading">
                <div className="owner-avatar" aria-hidden="true">
                  {ownerInitials || (isInactive ? '·' : '?')}
                </div>
                <div className="owner-name">
                  <span>{isInactive ? 'CO ID STATUS' : 'REGISTERED OWNER'}</span>
                  <h3 id="owner-record-title">
                    {isInactive ? 'Awaiting activation' : account.ownerName}
                  </h3>
                </div>
              </header>

              <dl className="admin-view-details">
                <div>
                  <dt>Contact</dt>
                  <dd>
                    {!isInactive && account.contactNumber ? (
                      contactTelHref ? (
                        <a className="contact-link" href={contactTelHref}>
                          {account.contactNumber}
                        </a>
                      ) : (
                        account.contactNumber
                      )
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>
                    {!isInactive && account.email ? (
                      contactMailtoHref ? (
                        <a className="contact-link" href={contactMailtoHref}>
                          {account.email}
                        </a>
                      ) : (
                        account.email
                      )
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Vehicle / property</dt>
                  <dd>
                    {!isInactive
                      ? (isVehicle ? account.vehicleNumber : account.propertyNumber) || '—'
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt>Account created</dt>
                  <dd>
                    <time dateTime={createdAt || undefined}>{formatCreatedAt(createdAt)}</time>
                  </dd>
                </div>
                <div className="admin-view-detail-full">
                  <dt>Address</dt>
                  <dd>{!isInactive ? account.addressLine || '—' : '—'}</dd>
                </div>
                {!isVehicle && (
                  <div className="admin-view-detail-full">
                    <dt>Location</dt>
                    <dd>
                      {!isInactive && locationHref ? (
                        <a
                          className="contact-link"
                          href={locationHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={locationHref}
                        >
                          Open in Google Maps ↗
                        </a>
                      ) : (
                        '—'
                      )}
                    </dd>
                  </div>
                )}
              </dl>
              {!isInactive && !isVehicle && hasAnySchedule(account.weeklySchedule) && (
                <WeeklyScheduleTable schedule={account.weeklySchedule} compact />
              )}
            </section>

            <div className="owner-sticker-stage">
              <ConnectSticker
                serialNumber={account.serialNumber}
                contactNumber={account.contactNumber}
                isInactive={isInactive}
              />
            </div>
          </article>
        ) : (
          <article className="owner-details-page owner-details-page-simple" aria-live="polite">
            <div className="owner-simple-layout">
              <section className="owner-hero-card owner-simple-hero-card" aria-labelledby="owner-record-title">
              <div className="owner-hero-strip">
                <div className="owner-hero-badges">
                  <span className="owner-hero-verified">
                    <span className="owner-verified-dot" aria-hidden="true" />
                    Verified Active
                  </span>
                </div>

                <button
                  type="button"
                  className="owner-serial-pill"
                  onClick={() => handleCopyValue('serial', account.serialNumber)}
                  aria-label={copiedField === 'serial' ? 'CO ID copied' : 'Copy CO ID'}
                  title={copiedField === 'serial' ? 'Copied' : 'Copy CO ID'}
                >
                  <span className="serial-label">CO ID</span>
                  <strong className="serial-value">{account.serialNumber}</strong>
                  <span
                    className={`owner-serial-copy${
                      copiedField === 'serial' ? ' is-copied' : ''
                    }`}
                  >
                    <CopyStatusIcon copied={copiedField === 'serial'} />
                  </span>
                </button>
              </div>

              <div className="owner-hero-body">
                <div className="owner-hero-identity">
                  <div className="owner-avatar" aria-hidden="true">
                    {ownerInitials || '?'}
                  </div>
                  <div className="owner-name">
                    <div className="owner-name-top">
                      <span>REGISTERED OWNER</span>
                      <span
                        className="owner-category-chip"
                        title={getCategoryLabel(account.category)}
                      >
                        {getCategoryIcon(account.category)}
                        <span>{getCategoryLabel(account.category)}</span>
                      </span>
                    </div>
                    <h1 id="owner-record-title">{account.ownerName}</h1>
                    {heroSubtitle && <p className="owner-hero-sub">{heroSubtitle}</p>}
                  </div>
                </div>

                <div className="owner-quick-actions owner-quick-actions-simple">
                  {contactTelHref && (
                    <a className="owner-action-row is-call" href={contactTelHref}>
                      <span className="owner-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path d="M6.6 2.8 9.5 2l2.1 5-2.2 1.8a15 15 0 0 0 5.8 5.8l1.8-2.2 5 2.1-.8 2.9a3 3 0 0 1-3.3 2.2A18.2 18.2 0 0 1 4.4 6.1a3 3 0 0 1 2.2-3.3Z" />
                        </svg>
                      </span>
                      <span className="owner-row-label">Call</span>
                      <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </a>
                  )}
                  {emergencyTelHref && (
                    <button
                      type="button"
                      className="owner-action-row is-emergency"
                      onClick={() => setIsEmergencyCallOpen(true)}
                    >
                      <span className="owner-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path d="M6.6 2.8 9.5 2l2.1 5-2.2 1.8a15 15 0 0 0 5.8 5.8l1.8-2.2 5 2.1-.8 2.9a3 3 0 0 1-3.3 2.2A18.2 18.2 0 0 1 4.4 6.1a3 3 0 0 1 2.2-3.3Z" />
                        </svg>
                      </span>
                      <span className="owner-row-label">Emergency Call</span>
                      <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </button>
                  )}
                  {upiHref && (
              <dialog
                ref={payDialogRef}
                className="owner-info-dialog"
                aria-labelledby="pay-modal-title"
                onClose={() => setIsPayOpen(false)}
                onClick={(event) => {
                  if (event.target === event.currentTarget) {
                    setIsPayOpen(false)
                  }
                }}
              >
                <section className="owner-info-modal">
                  <div className="owner-info-modal-header">
                    <div className="owner-info-modal-title">
                      <span className="owner-fact-icon is-address" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path d="M6 4h11M6 9h11M6 4h4a4 4 0 0 1 0 8H6l7 8" />
                        </svg>
                      </span>
                      <div>
                        <h2 id="pay-modal-title">Pay via UPI</h2>
                        <p>{account.upiName || account.ownerName}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="owner-info-close-btn"
                      onClick={() => setIsPayOpen(false)}
                      aria-label="Close payment modal"
                    >
                      ×
                    </button>
                  </div>

                  <div className="owner-info-modal-body">
                    <div className="owner-upi-id-box">
                      <div>
                        <span>UPI ID</span>
                        <strong>{account.upiId}</strong>
                      </div>
                      <button
                        type="button"
                        className="upi-verify-btn"
                        onClick={() => handleCopyValue('upi', account.upiId)}
                      >
                        {copiedField === 'upi' ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    <div className="owner-upi-apps-list">
                      {upiAppLinks.map((app) => (
                        <a
                          key={app.id}
                          className={`owner-action-row is-upi-app is-upi-${app.id}`}
                          href={app.href}
                        >
                          <span className="owner-row-label">{app.label}</span>
                          <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="m9 6 6 6-6 6" />
                          </svg>
                        </a>
                      ))}
                    </div>
                  </div>
                </section>
              </dialog>
            )}

            {hasLocationDetails && (
                    <button
                      type="button"
                      className="owner-action-row is-location"
                      onClick={() => setIsLocationOpen(true)}
                    >
                      <span className="owner-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z" />
                          <circle cx="12" cy="11" r="2.2" />
                        </svg>
                      </span>
                      <span className="owner-row-label">Location</span>
                      <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </button>
                  )}
                  {hasScheduleDetails && (
                    <button
                      type="button"
                      className="owner-action-row is-hours"
                      onClick={() => setIsScheduleOpen(true)}
                    >
                      <span className="owner-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 7v5l3 2" />
                        </svg>
                      </span>
                      <span className="owner-row-label">Opening Hours</span>
                      <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </button>
                  )}
                  {whatsappHref && (
                    <a
                      className="owner-action-row is-whatsapp"
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="owner-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path d="M20.5 11.8a8.5 8.5 0 0 1-12.6 7.5L3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 20.5 11.8Z" />
                          <path d="M9.4 8.9c.2-.4.5-.4.7-.4h.6c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .5-.1.6l-.5.6c-.1.1-.1.3 0 .5a6.6 6.6 0 0 0 2.5 2.1c.2.1.4.1.5 0l.6-.7c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5s-.1.9-.5 1.3c-.4.4-1.2.6-1.9.4-1-.3-2.3-.9-3.6-2.1a10.4 10.4 0 0 1-2.2-3.2c-.3-.7-.2-1.5.3-2.2Z" />
                        </svg>
                      </span>
                      <span className="owner-row-label">WhatsApp</span>
                      <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </a>
                  )}
                  {instagramHref && (
                    <a
                      className="owner-action-row is-instagram"
                      href={instagramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="owner-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <rect x="3" y="3" width="18" height="18" rx="5" />
                          <circle cx="12" cy="12" r="4" />
                          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                        </svg>
                      </span>
                      <span className="owner-row-label">Instagram</span>
                      <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </a>
                  )}
                  {facebookHref && (
                    <a
                      className="owner-action-row is-facebook"
                      href={facebookHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="owner-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path d="M14 9h3V5h-3a4 4 0 0 0-4 4v3H7v4h3v5h4v-5h3l1-4h-4V9Z" />
                        </svg>
                      </span>
                      <span className="owner-row-label">Facebook</span>
                      <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </a>
                  )}
                  {googleReviewHref && (
                    <a
                      className="owner-action-row is-review"
                      href={googleReviewHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="owner-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.9 6.6 19.8l1-6.1-4.4-4.3 6.1-.9L12 3Z" />
                        </svg>
                      </span>
                      <span className="owner-row-label">Google Review</span>
                      <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </a>
                  )}
                  {upiHref && (
                    <button
                      type="button"
                      className="owner-action-row is-pay"
                      onClick={() => setIsPayOpen(true)}
                    >
                      <span className="owner-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path d="M6 4h11M6 9h11M6 4h4a4 4 0 0 1 0 8H6l7 8" />
                        </svg>
                      </span>
                      <span className="owner-row-label">
                        Pay Now{account.upiName ? ` · ${account.upiName}` : ''}
                      </span>
                      <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </button>
                  )}
                  {websiteHref && (
                    <a
                      className="owner-action-row is-website"
                      href={websiteHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="owner-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <circle cx="12" cy="12" r="9" />
                          <path d="M3.5 12h17M12 3c2.2 2.5 3.3 5.5 3.3 9S14.2 18.5 12 21c-2.2-2.5-3.3-5.5-3.3-9S9.8 5.5 12 3Z" />
                        </svg>
                      </span>
                      <span className="owner-row-label">Website</span>
                      <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </a>
                  )}
                  <button
                    className="owner-action-row is-share"
                    type="button"
                    onClick={handleDirectShare}
                  >
                    <span className="owner-row-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" focusable="false">
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <path d="M8.6 13.5 15.4 17.5M15.4 6.5 8.6 10.5" />
                      </svg>
                    </span>
                    <span className="owner-row-label">
                      {copiedField === 'share' ? 'Copied!' : 'Share'}
                    </span>
                    <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                  </button>
                </div>
              </div>
              {shareNotice && (
                <p className="owner-share-notice" role="status" aria-live="polite">
                  {shareNotice}
                </p>
              )}
            </section>

            <aside className="owner-simple-sticker-wrap">
              <div className="owner-sticker-section">
                <div className="sticker-section-header">
                  <div>
                    <h2>QR sticker</h2>
                  </div>
                  <button
                    className="owner-action-secondary"
                    type="button"
                    onClick={() => window.print()}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                      <rect x="6" y="14" width="12" height="7" />
                    </svg>
                    <span>Print</span>
                  </button>
                </div>
                <div className="owner-sticker-stage">
                  <ConnectSticker
                    serialNumber={account.serialNumber}
                    contactNumber={account.contactNumber}
                    isInactive={isInactive}
                  />
                </div>
                <p className="owner-sticker-footnote">
                  Scan to open this page or print a copy.
                </p>
                <p className="owner-sticker-footnote">
                  Works on any phone camera—no app download required.
                </p>
              </div>
            </aside>
            </div>

            {upiHref && (
              <dialog
                ref={payDialogRef}
                className="owner-info-dialog"
                aria-labelledby="pay-modal-title"
                onClose={() => setIsPayOpen(false)}
                onClick={(event) => {
                  if (event.target === event.currentTarget) {
                    setIsPayOpen(false)
                  }
                }}
              >
                <section className="owner-info-modal">
                  <div className="owner-info-modal-header">
                    <div className="owner-info-modal-title">
                      <span className="owner-fact-icon is-address" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path d="M6 4h11M6 9h11M6 4h4a4 4 0 0 1 0 8H6l7 8" />
                        </svg>
                      </span>
                      <div>
                        <h2 id="pay-modal-title">Pay via UPI</h2>
                        <p>{account.upiName || account.ownerName}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="owner-info-close-btn"
                      onClick={() => setIsPayOpen(false)}
                      aria-label="Close payment modal"
                    >
                      ×
                    </button>
                  </div>

                  <div className="owner-info-modal-body">
                    <div className="owner-upi-id-box">
                      <div>
                        <span>UPI ID</span>
                        <strong>{account.upiId}</strong>
                      </div>
                      <button
                        type="button"
                        className="upi-verify-btn"
                        onClick={() => handleCopyValue('upi', account.upiId)}
                      >
                        {copiedField === 'upi' ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    <div className="owner-upi-apps-list">
                      {upiAppLinks.map((app) => (
                        <a
                          key={app.id}
                          className={`owner-action-row is-upi-app is-upi-${app.id}`}
                          href={app.href}
                        >
                          <span className="owner-row-label">{app.label}</span>
                          <svg className="owner-row-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="m9 6 6 6-6 6" />
                          </svg>
                        </a>
                      ))}
                    </div>
                  </div>
                </section>
              </dialog>
            )}

            {hasLocationDetails && (
              <dialog
                ref={locationDialogRef}
                className="owner-info-dialog"
                aria-labelledby="location-modal-title"
                onClose={() => setIsLocationOpen(false)}
                onClick={(event) => {
                  if (event.target === event.currentTarget) {
                    setIsLocationOpen(false)
                  }
                }}
              >
                <section className="owner-info-modal">
                  <div className="owner-info-modal-header">
                    <div className="owner-info-modal-title">
                      <span className="owner-fact-icon is-address" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z" />
                          <circle cx="12" cy="11" r="2.2" />
                        </svg>
                      </span>
                      <div>
                        <h2 id="location-modal-title">Address &amp; Location</h2>
                        <p>{account.ownerName}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="owner-info-close-btn"
                      onClick={() => setIsLocationOpen(false)}
                      aria-label="Close location modal"
                    >
                      ×
                    </button>
                  </div>

                  <div className="owner-info-modal-body">
                    {account.hideAddress ? (
                      <div className="owner-fact-tile owner-fact-full owner-fact-private">
                        <span className="owner-fact-icon is-private" aria-hidden="true">
                          <svg viewBox="0 0 24 24" focusable="false">
                            <rect x="4" y="11" width="16" height="9" rx="2" />
                            <path d="M8 11V7a4 4 0 1 1 8 0v4" />
                          </svg>
                        </span>
                        <div className="owner-fact-copy">
                          <dt>Privacy enabled</dt>
                          <dd>Address hidden by owner for privacy.</dd>
                        </div>
                      </div>
                    ) : (
                      (account.addressLine || regionLocation) && (
                        <div className="owner-location-address-box">
                          {account.addressLine && <p className="owner-location-line">{account.addressLine}</p>}
                          {regionLocation && <p className="owner-location-region">{regionLocation}</p>}
                        </div>
                      )
                    )}

                    {!isVehicle && locationHref && (
                      <div className="owner-location-map-block">
                        {isLocationOpen && locationEmbedHref && (
                          <div className="owner-mini-map-wrap">
                            <iframe
                              className="owner-mini-map-frame"
                              src={locationEmbedHref}
                              title={`Map location for ${account.ownerName || 'owner'}`}
                              loading="lazy"
                              referrerPolicy="no-referrer-when-downgrade"
                              allowFullScreen
                            />
                          </div>
                        )}
                        <a
                          className="owner-action-primary owner-modal-map-btn"
                          href={locationHref}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z" />
                            <circle cx="12" cy="11" r="2.2" />
                          </svg>
                          <span>Open in Google Maps</span>
                        </a>
                      </div>
                    )}
                  </div>
                </section>
              </dialog>
            )}

            {hasScheduleDetails && (
              <dialog
                ref={scheduleDialogRef}
                className="owner-info-dialog"
                aria-labelledby="schedule-modal-title"
                onClose={() => setIsScheduleOpen(false)}
                onClick={(event) => {
                  if (event.target === event.currentTarget) {
                    setIsScheduleOpen(false)
                  }
                }}
              >
                <section className="owner-info-modal">
                  <div className="owner-info-modal-header">
                    <div className="owner-info-modal-title">
                      <span className="owner-fact-icon is-asset" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 7v5l3 2" />
                        </svg>
                      </span>
                      <div>
                        <h2 id="schedule-modal-title">Opening Hours</h2>
                        <p>{account.ownerName}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="owner-info-close-btn"
                      onClick={() => setIsScheduleOpen(false)}
                      aria-label="Close hours modal"
                    >
                      ×
                    </button>
                  </div>
                  <div className="owner-info-modal-body">
                    <WeeklyScheduleTable schedule={account.weeklySchedule} compact />
                  </div>
                </section>
              </dialog>
            )}

            {emergencyTelHref && (
              <dialog
                ref={emergencyDialogRef}
                className="emergency-call-dialog"
                aria-labelledby="emergency-call-modal-title"
                onClose={() => setIsEmergencyCallOpen(false)}
                onClick={(event) => {
                  if (event.target === event.currentTarget) {
                    setIsEmergencyCallOpen(false)
                  }
                }}
              >
                <section className="emergency-call-modal">
                  <div className="emergency-call-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      <path d="M12 9v4M12 17h.01" />
                      <path d="M10.3 3.9 2.6 17.1a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                    </svg>
                  </div>
                  <h2 id="emergency-call-modal-title">Emergency call confirmation</h2>
                  <p>
                    Call this number <strong>only in a real emergency</strong> involving{' '}
                    <strong>{account.ownerName}</strong>. For normal enquiries, use the primary
                    owner contact instead.
                  </p>
                  <div className="emergency-call-number-box">
                    <span>Emergency number</span>
                    <strong>{account.emergencyNumber}</strong>
                  </div>
                  <div className="emergency-call-actions">
                    <button
                      type="button"
                      className="dashboard-secondary-button"
                      onClick={() => setIsEmergencyCallOpen(false)}
                    >
                      Cancel
                    </button>
                    <a
                      className="emergency-confirm-call-btn"
                      href={emergencyTelHref}
                      onClick={() => setIsEmergencyCallOpen(false)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="M6.6 2.8 9.5 2l2.1 5-2.2 1.8a15 15 0 0 0 5.8 5.8l1.8-2.2 5 2.1-.8 2.9a3 3 0 0 1-3.3 2.2A18.2 18.2 0 0 1 4.4 6.1a3 3 0 0 1 2.2-3.3Z" />
                      </svg>
                      <span>Yes, call now</span>
                    </a>
                  </div>
                </section>
              </dialog>
            )}
          </article>
        )
      )}
    </section>
  )
}

export default SerialLookup
