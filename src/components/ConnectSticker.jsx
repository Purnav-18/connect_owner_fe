import { QRCodeSVG } from 'qrcode.react'
import { toSafeTelHref } from '../utils/sanitize.js'
import { getSerialUrl } from '../utils/serialRoutes.js'

function ConnectSticker({
  serialNumber,
  contactNumber = '',
  isInactive = false,
  interactive = true,
  qrSize = 240,
}) {
  const recordUrl = getSerialUrl(serialNumber)
  const telHref = toSafeTelHref(contactNumber)

  return (
    <section
      className={`owner-sticker${interactive ? '' : ' is-preview-sticker'}`}
      aria-label={`Connect Owner QR sticker for CO ID ${serialNumber}`}
    >
      <div className="sticker-brand-panel">
        <div className="sticker-owner-emblem" aria-hidden="true">
          <svg viewBox="0 0 96 96" focusable="false">
            <circle cx="48" cy="31" r="17" />
            <path d="M17 81c2-19 14-30 31-30s29 11 31 30H17Z" />
            <path d="m40 52 8 13 8-13" className="emblem-shirt" />
            <path d="m45 63 3 5 3-5-3-7-3 7Z" className="emblem-tie" />
          </svg>
          <span>✓</span>
        </div>

        <h2 className="sticker-title">
          <span>Connect</span>
          <strong>Owner</strong>
        </h2>
        <div className="sticker-swoosh" aria-hidden="true" />
        <p className="sticker-instructions">
          Scan QR Code to
          <strong>{isInactive ? 'Add Details' : 'View Details'}</strong>
        </p>

        <div className="sticker-quick-actions">
          {isInactive ? (
            <a href={interactive ? recordUrl : undefined}>
              <svg
                className="is-outline"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v8M8 12h8" />
              </svg>
              <span>Add details</span>
            </a>
          ) : (
            <a href={interactive && telHref ? telHref : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M6.6 2.8 9.5 2l2.1 5-2.2 1.8a15 15 0 0 0 5.8 5.8l1.8-2.2 5 2.1-.8 2.9a3 3 0 0 1-3.3 2.2A18.2 18.2 0 0 1 4.4 6.1a3 3 0 0 1 2.2-3.3Z" />
              </svg>
              <span>Call</span>
            </a>
          )}
          <a href={interactive ? '#owner-record-details' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <circle cx="12" cy="7" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0H4Z" />
            </svg>
            <span>{isInactive ? 'Status' : 'Know More'}</span>
          </a>
          <a href={interactive ? recordUrl : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="m8.5 12.5 2 2a2.1 2.1 0 0 0 3 0l3.8-3.8" />
              <path d="m7.2 14.8-2 2a2.5 2.5 0 0 1-3.5-3.5l4.6-4.6a2.5 2.5 0 0 1 3.5 0l1 1" />
              <path d="m16.8 9.2 2-2a2.5 2.5 0 0 1 3.5 3.5l-4.6 4.6a2.5 2.5 0 0 1-3.5 0l-1-1" />
            </svg>
            <span>Connect</span>
          </a>
        </div>

        <div className="sticker-serial-tag" aria-label={`CO ID ${serialNumber}`}>
          CO ID {serialNumber}
        </div>
      </div>

      <aside className="sticker-qr-side">
        <div className="sticker-qr-frame">
          <div className="sticker-qr-white">
            <QRCodeSVG
              value={recordUrl}
              size={qrSize}
              level="M"
              includeMargin
              title={`Open details for CO ID ${serialNumber}`}
            />
          </div>
        </div>
        <a
          className="sticker-scan-button"
          href={interactive ? recordUrl : undefined}
        >
          <svg viewBox="0 0 32 40" aria-hidden="true" focusable="false">
            <rect x="5" y="2" width="22" height="36" rx="4" />
            <path d="M11 7h10M14 33h4" />
          </svg>
          <span>Scan &amp; <strong>Connect</strong></span>
        </a>
      </aside>
    </section>
  )
}

export default ConnectSticker
