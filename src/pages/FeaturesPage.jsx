import { getContactPath, getHomePath } from '../utils/serialRoutes.js'

const FEATURE_CARDS = [
  {
    id: 'one-step-owner',
    badge: '01 · DIRECT CALL',
    title: 'One-Step Real Owner Connect',
    description:
      'One scan shows the verified owner name with tap-to-call—no middlemen or guesswork.',
  },
  {
    id: 'direct-location',
    badge: '02 · GOOGLE MAPS',
    title: 'Direct Google Maps Navigation',
    description:
      'Add a location link so anyone scanning or receiving your tag navigates straight to you.',
  },
  {
    id: 'shareable-scanner',
    badge: '03 · SCAN & SHARE',
    title: 'Shareable QR & Instant Scan',
    description:
      'Share your QR sticker or CO ID link so customers scan and view shop details immediately.',
  },
  {
    id: 'emergency-family',
    badge: '04 · EMERGENCY',
    title: 'Accident & Emergency Reach',
    description:
      'In vehicle accidents or urgencies, bystanders scan the tag to reach family contacts fast.',
  },
  {
    id: 'shop-home-schedule',
    badge: '05 · AVAILABILITY',
    title: 'Shop & Home Weekly Hours',
    description:
      'Display Morning & Evening hours across 7 days so visitors know when you are available.',
  },
  {
    id: 'no-app-required',
    badge: '06 · NO APP NEEDED',
    title: 'Works in Any Browser',
    description:
      'No mobile app needed—works via camera scan, uploaded QR photo, or CO ID lookup.',
  },
]

const USE_CASE_TAGS = [
  {
    label: 'Vehicle',
    detail: 'Parking alerts & emergency family reach',
  },
  {
    label: 'Shop',
    detail: 'Maps route, QR share & daily timings',
  },
  {
    label: 'House',
    detail: 'Direct location & availability status',
  },
  {
    label: 'Doctor',
    detail: 'Clinic details, timings & required official website',
  },
]

function renderFeatureIcon(id) {
  switch (id) {
    case 'one-step-owner':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6.6 2.8 9.5 2l2.1 5-2.2 1.8a15 15 0 0 0 5.8 5.8l1.8-2.2 5 2.1-.8 2.9a3 3 0 0 1-3.3 2.2A18.2 18.2 0 0 1 4.4 6.1a3 3 0 0 1 2.2-3.3Z" />
        </svg>
      )
    case 'direct-location':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z" />
          <circle cx="12" cy="11" r="2.3" />
        </svg>
      )
    case 'shareable-scanner':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2" />
          <rect x="7" y="7" width="4" height="4" rx="0.5" />
          <rect x="13" y="7" width="4" height="4" rx="0.5" />
          <rect x="7" y="13" width="4" height="4" rx="0.5" />
          <path d="M13 13h4v4h-2" />
        </svg>
      )
    case 'emergency-family':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 3 4 6.5v5.2c0 4.8 3.4 8.9 8 10.3 4.6-1.4 8-5.5 8-10.3V6.5L12 3Z" />
          <path d="M12 8.5v7M8.5 12h7" />
        </svg>
      )
    case 'shop-home-schedule':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.2 2" />
        </svg>
      )
    case 'no-app-required':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
          <path d="M10.5 18.5h3" />
        </svg>
      )
    default:
      return null
  }
}

function FeaturesPage({ onNavigateHome, onNavigateContact }) {
  return (
    <section className="features-page-shell" aria-labelledby="features-page-title">
      <header className="features-page-header">
        <div className="features-page-title-block">
          <span className="contact-support-eyebrow">WHY CHOOSE CONNECT OWNER</span>
          <h1 id="features-page-title">Why choose Connect Owner?</h1>
          <p>
            One QR tag for real-owner contact, Maps navigation, shop hours, and emergency reach.
          </p>
        </div>

        <div className="features-header-actions">
          <a
            className="features-primary-cta"
            href={getHomePath()}
            onClick={onNavigateHome}
          >
            Find or activate sticker →
          </a>
          <a
            className="features-secondary-cta"
            href={getContactPath()}
            onClick={onNavigateContact}
          >
            Contact support
          </a>
        </div>
      </header>

      <div className="features-grid">
        {FEATURE_CARDS.map((feature) => (
          <article key={feature.id} className="feature-card">
            <div className="feature-card-top">
              <span className="feature-card-icon" aria-hidden="true">
                {renderFeatureIcon(feature.id)}
              </span>
              <span className="feature-card-badge">{feature.badge}</span>
            </div>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
          </article>
        ))}
      </div>

      <section className="features-usecases-strip" aria-label="Use cases by record type">
        {USE_CASE_TAGS.map((tag) => (
          <div key={tag.label} className="feature-usecase-item">
            <strong>{tag.label}</strong>
            <span>{tag.detail}</span>
          </div>
        ))}
      </section>
    </section>
  )
}

export default FeaturesPage
