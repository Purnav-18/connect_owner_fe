import { Suspense, lazy, useEffect, useState } from 'react'
import SerialLookup from '../components/SerialLookup.jsx'
import SocialLinks from '../components/SocialLinks.jsx'
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../constants/support.js'

const BuyPage = lazy(() => import('./BuyPage.jsx'))
const ContactPage = lazy(() => import('./ContactPage.jsx'))
const isBuySystemEnabled =
  String(import.meta.env.VITE_ENABLE_BUY_SYSTEM || '').trim().toLowerCase() === 'true'
const FeaturesPage = lazy(() => import('./FeaturesPage.jsx'))
const GuidePage = lazy(() => import('./GuidePage.jsx'))
import {
  getBuyPath,
  getContactPath,
  getFeaturesPath,
  getGuidePath,
  getHomePath,
  getSerialNumberFromPath,
  getSerialPath,
  isBuyPath,
  isContactPath,
  isFeaturesPath,
  isGuidePath,
} from '../utils/serialRoutes.js'
import '../App.css'

const supportedTypes = [
  { id: 'vehicle', label: 'Vehicle' },
  { id: 'house', label: 'House' },
  { id: 'shop', label: 'Shop' },
]

function getRouteFromLocation() {
  if (isContactPath()) {
    return { page: 'contact', serialNumber: '' }
  }
  if (isFeaturesPath()) {
    return { page: 'features', serialNumber: '' }
  }
  if (isGuidePath()) {
    return { page: 'guide', serialNumber: '' }
  }
  if (isBuySystemEnabled && isBuyPath()) {
    return { page: 'buy', serialNumber: '' }
  }
  const serialNumber = getSerialNumberFromPath()
  return {
    page: serialNumber ? 'details' : 'home',
    serialNumber,
  }
}

function AccountPage() {
  const [lookupRoute, setLookupRoute] = useState(() => ({
    ...getRouteFromLocation(),
    account: null,
    requestId: 0,
  }))
  const [activeLookupSerial, setActiveLookupSerial] = useState(() => {
    const initial = getRouteFromLocation()
    return initial.page === 'details' ? initial.serialNumber : ''
  })
  const [activeLookupAccount, setActiveLookupAccount] = useState(null)

  useEffect(() => {
    function handlePopState() {
      const next = getRouteFromLocation()
      if (next.page === 'details') {
        setActiveLookupSerial(next.serialNumber)
        setActiveLookupAccount(null)
      } else if (next.page === 'home') {
        setActiveLookupSerial('')
        setActiveLookupAccount(null)
      }
      setLookupRoute((current) => ({
        ...next,
        account: null,
        requestId: current.requestId + 1,
      }))
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  function showLookup(serialNumber, prefetchedAccount = null) {
    setActiveLookupSerial(serialNumber)
    setActiveLookupAccount(
      prefetchedAccount && prefetchedAccount.status !== 'inactive' ? prefetchedAccount : null,
    )
    window.history.pushState(null, '', getSerialPath(serialNumber))
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setLookupRoute((current) => ({
      page: 'details',
      serialNumber,
      account: prefetchedAccount,
      requestId: current.requestId + 1,
    }))
  }

  function showContact(event) {
    event?.preventDefault()
    window.history.pushState(null, '', getContactPath())
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setLookupRoute((current) => ({
      page: 'contact',
      serialNumber: '',
      requestId: current.requestId + 1,
    }))
  }

  function showFeatures(event) {
    event?.preventDefault()
    window.history.pushState(null, '', getFeaturesPath())
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setLookupRoute((current) => ({
      page: 'features',
      serialNumber: '',
      requestId: current.requestId + 1,
    }))
  }

  function showGuide(event) {
    event?.preventDefault()
    window.history.pushState(null, '', getGuidePath())
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setLookupRoute((current) => ({
      page: 'guide',
      serialNumber: '',
      requestId: current.requestId + 1,
    }))
  }

  function showBuy(event) {
    event?.preventDefault()
    window.history.pushState(null, '', getBuyPath())
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setLookupRoute((current) => ({
      page: 'buy',
      serialNumber: '',
      requestId: current.requestId + 1,
    }))
  }

  function resetLookup(event) {
    event?.preventDefault()
    setActiveLookupSerial('')
    setActiveLookupAccount(null)
    window.history.pushState(null, '', getHomePath())
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setLookupRoute((current) => ({
      page: 'home',
      serialNumber: '',
      account: null,
      requestId: current.requestId + 1,
    }))
  }

  function openLookupTab(event) {
    event?.preventDefault()
    if (lookupRoute.page === 'details') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    if (activeLookupSerial) {
      showLookup(activeLookupSerial, activeLookupAccount)
      return
    }
    resetLookup(event)
  }

  const isHomeRoute = lookupRoute.page === 'home'
  const isBuyRoute = lookupRoute.page === 'buy'
  const isGuideRoute = lookupRoute.page === 'guide'
  const isFeaturesRoute = lookupRoute.page === 'features'
  const isContactRoute = lookupRoute.page === 'contact'
  const isDetailsRoute = lookupRoute.page === 'details'

  return (
    <div className="public-shell">
      <header className="public-navbar">
        <div className="public-navbar-inner">
          <a
            className="public-brand"
            href={getHomePath()}
            onClick={!isHomeRoute ? resetLookup : undefined}
          >
            <span className="public-brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2" />
              </svg>
            </span>
            <span className="public-brand-text">
              <strong>{(import.meta.env.VITE_APP_NAME || '').trim() || 'Connect'}</strong>
              <span>{(import.meta.env.VITE_APP_TAGLINE || '').trim() || 'Connect Owner'}</span>
            </span>
          </a>

          <nav className="public-nav-tabs" aria-label="Primary navigation">
            {!isHomeRoute && (
              <a
                className="lookup-back-button public-nav-desktop-back"
                href={getHomePath()}
                onClick={resetLookup}
              >
                {isDetailsRoute ? '← Back to lookup' : '← Lookup'}
              </a>
            )}
            <a
              className={`public-nav-link public-nav-mobile-only${
                isHomeRoute || isDetailsRoute ? ' is-active' : ''
              }`}
              href={activeLookupSerial ? getSerialPath(activeLookupSerial) : getHomePath()}
              onClick={openLookupTab}
            >
              <span className="public-nav-tab-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </span>
              <span className="public-nav-tab-label">Lookup</span>
            </a>
            {isBuySystemEnabled && (
              <a
                className={`public-nav-link public-nav-buy${isBuyRoute ? ' is-active' : ''}`}
                href={getBuyPath()}
                onClick={showBuy}
              >
                <span className="public-nav-tab-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path d="M6 7h12l1 13H5L6 7Z" />
                    <path d="M9 7a3 3 0 0 1 6 0" />
                  </svg>
                </span>
                <span className="public-nav-tab-label">Buy Packet</span>
              </a>
            )}
            <a
              className={`public-nav-link${isGuideRoute ? ' is-active' : ''}`}
              href={getGuidePath()}
              onClick={showGuide}
            >
              <span className="public-nav-tab-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z" />
                  <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5A2.5 2.5 0 0 1 20 22V5.5Z" />
                </svg>
              </span>
              <span className="public-nav-tab-label">How to Use</span>
            </a>
            <a
              className={`public-nav-link${isFeaturesRoute ? ' is-active' : ''}`}
              href={getFeaturesPath()}
              onClick={showFeatures}
            >
              <span className="public-nav-tab-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <rect x="3" y="3" width="8" height="8" rx="2" />
                  <rect x="13" y="3" width="8" height="8" rx="2" />
                  <rect x="3" y="13" width="8" height="8" rx="2" />
                  <rect x="13" y="13" width="8" height="8" rx="2" />
                </svg>
              </span>
              <span className="public-nav-tab-label">Features</span>
            </a>
            <a
              className={`public-nav-link${isContactRoute ? ' is-active' : ''}`}
              href={getContactPath()}
              onClick={showContact}
            >
              <span className="public-nav-tab-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <rect x="3" y="5" width="18" height="14" rx="2.5" />
                  <path d="m4 7 8 6 8-6" />
                </svg>
              </span>
              <span className="public-nav-tab-label">Contact</span>
            </a>
          </nav>

          {isDetailsRoute && (
            <div className="public-nav-utility is-details-mobile-only">
              <a
                className="lookup-back-button"
                href={getHomePath()}
                onClick={resetLookup}
              >
                ← Back to lookup
              </a>
            </div>
          )}
        </div>
      </header>

      <main className={`public-main${isDetailsRoute ? '' : ' public-main-fit'}`}>
        {isHomeRoute && (
          <div className="lookup-hero-grid">
            <section className="lookup-hero-copy" aria-labelledby="page-title">
              <div className="lookup-hero-intro">
                <span className="hero-pill">QR &amp; CO ID TAGS</span>
                <h1 id="page-title">Owner details, all in one place.</h1>
                <p className="hero-lead">
                  Look up a vehicle, house, or shop owner using the CO ID on any
                  Connect sticker—or enter an inactive CO ID to activate it in seconds.
                </p>
              </div>

              <div className="lookup-highlights">
                <article className="highlight-item">
                  <span className="highlight-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      <path d="M6.6 2.8 9.5 2l2.1 5-2.2 1.8a15 15 0 0 0 5.8 5.8l1.8-2.2 5 2.1-.8 2.9a3 3 0 0 1-3.3 2.2A18.2 18.2 0 0 1 4.4 6.1a3 3 0 0 1 2.2-3.3Z" />
                    </svg>
                  </span>
                  <div>
                    <h2>Instant owner contact</h2>
                    <p>Reach the registered owner directly with one tap.</p>
                  </div>
                </article>
                <article className="highlight-item">
                  <span className="highlight-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z" />
                      <circle cx="12" cy="11" r="2.2" />
                    </svg>
                  </span>
                  <div>
                    <h2>Maps &amp; shop schedule</h2>
                    <p>Open Google Maps directions and check daily opening hours.</p>
                  </div>
                </article>
                <article className="highlight-item">
                  <span className="highlight-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      <rect x="4" y="4" width="16" height="16" rx="3" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                  </span>
                  <div>
                    <h2>Printable QR sticker</h2>
                    <p>Generate and print a ready-to-scan owner sticker anytime.</p>
                  </div>
                </article>
              </div>

              <div className="supported-types" aria-label="Supported record types">
                <span>Supported tags:</span>
                <ul>
                  {supportedTypes.map((type) => (
                    <li key={type.id}>{type.label}</li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="lookup-form-card" aria-label="Find CO ID record">
              <div className="lookup-form-header">
                <h2>Find a CO ID record</h2>
                <p>Enter the numeric CO ID printed on your sticker.</p>
              </div>
              <SerialLookup
                key={lookupRoute.requestId}
                initialSerialNumber={lookupRoute.serialNumber}
                onSubmitSerial={showLookup}
              />
              {isBuySystemEnabled && (
                <div className="lookup-form-footer">
                  <span>Need a sticker?</span>{' '}
                  <a className="lookup-buy-link" href={getBuyPath()} onClick={showBuy}>
                    Order single (₹199) or distributor bulk →
                  </a>
                </div>
              )}
            </section>
          </div>
        )}

        {((isBuySystemEnabled && isBuyRoute) ||
          isGuideRoute ||
          isFeaturesRoute ||
          isContactRoute) && (
          <Suspense
            fallback={
              <div className="page-loading-state" role="status">
                Loading page…
              </div>
            }
          >
            {isBuySystemEnabled && isBuyRoute && <BuyPage onNavigateHome={resetLookup} />}

            {isGuideRoute && (
              <GuidePage
                onNavigateHome={resetLookup}
                onNavigateContact={showContact}
              />
            )}

            {isFeaturesRoute && (
              <FeaturesPage
                onNavigateHome={resetLookup}
                onNavigateContact={showContact}
              />
            )}

            {isContactRoute && <ContactPage />}
          </Suspense>
        )}

        {isDetailsRoute && (
          <section
            className="details-page-shell"
            aria-label={`Record ${lookupRoute.serialNumber}`}
          >
            <SerialLookup
              key={lookupRoute.requestId}
              initialSerialNumber={lookupRoute.serialNumber}
              initialAccount={lookupRoute.account}
              onSubmitSerial={showLookup}
            />
          </section>
        )}
      </main>

      <footer className="public-footer">
        <div className="public-footer-inner">
          <span>Connect Owner</span>
          <div className="public-footer-right">
            <span className="public-footer-contact">
              Help: <a href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>
            </span>
            <SocialLinks />
          </div>
        </div>
      </footer>
    </div>
  )
}

export default AccountPage
