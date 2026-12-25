import { useEffect, useState } from 'react'
import SocialLinks from '../components/SocialLinks.jsx'
import { copyTextToClipboard } from '../utils/clipboard.js'
import {
  buildSupportMailto,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO,
} from '../constants/support.js'

const SUPPORT_TOPICS = [
  'Sticker activation help',
  'Update or clear owner details',
  'Lost or damaged QR sticker',
  'General question or feedback',
]

function ContactPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [serialNumber, setSerialNumber] = useState('')
  const [topic, setTopic] = useState(SUPPORT_TOPICS[0])
  const [messageText, setMessageText] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [copiedEmail, setCopiedEmail] = useState(false)

  useEffect(() => {
    if (!copiedEmail) {
      return undefined
    }
    const timer = window.setTimeout(() => setCopiedEmail(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedEmail])

  async function handleCopySupportEmail() {
    try {
      await copyTextToClipboard(SUPPORT_EMAIL)
      setCopiedEmail(true)
    } catch {
      window.location.href = SUPPORT_MAILTO
    }
  }

  function handleComposeEmail(event) {
    event.preventDefault()
    const trimmedMessage = messageText.trim()
    if (!trimmedMessage) {
      setFeedback({
        type: 'error',
        text: 'Please write a short message before opening your email client.',
      })
      return
    }

    const lines = [
      `Topic: ${topic}`,
      name.trim() ? `Name: ${name.trim()}` : null,
      email.trim() ? `Reply Email: ${email.trim()}` : null,
      serialNumber.trim() ? `CO ID: ${serialNumber.trim()}` : null,
      '',
      trimmedMessage,
    ].filter((line) => line !== null)

    const mailtoHref = buildSupportMailto({
      subject: `[Connect Support] ${topic}${serialNumber.trim() ? ` (${serialNumber.trim()})` : ''}`,
      body: lines.join('\n'),
    })

    setFeedback({
      type: 'success',
      text: `Opening your email client to message ${SUPPORT_EMAIL}.`,
    })
    window.location.href = mailtoHref
  }

  return (
    <section className="contact-page-shell" aria-labelledby="contact-page-title">
      <header className="contact-page-header">
        <div className="contact-page-title-row">
          <span className="contact-support-eyebrow">CONTACT &amp; SUPPORT</span>
          <h1 id="contact-page-title">Connect with our team</h1>
        </div>
        <p>
          For sticker, record, or account help, email{' '}
          <a href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>.
        </p>
      </header>

      <div className="contact-page-grid">
        <article className="contact-direct-card">
          <div className="contact-email-box">
            <span className="contact-box-label">TEAM SUPPORT EMAIL</span>
            <a className="contact-email-address" href={SUPPORT_MAILTO}>
              {SUPPORT_EMAIL}
            </a>
            <p>
              Mail this address for any sticker, CO ID record, or account assistance. Include your
              CO ID if your question is about a specific tag.
            </p>
            <div className="contact-support-actions">
              <a className="contact-email-primary" href={SUPPORT_MAILTO}>
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m4 7 8 6 8-6" />
                </svg>
                <span>Mail team directly</span>
              </a>
              <button
                type="button"
                className="contact-copy-button"
                onClick={handleCopySupportEmail}
              >
                {copiedEmail ? 'Email copied' : 'Copy email'}
              </button>
            </div>
          </div>

          <div className="contact-help-topics">
            <h2>How our team can help</h2>
            <ul>
              <li>Activating an unassigned vehicle, house, shop, or doctor sticker</li>
              <li>Updating contact numbers, property addresses, or shop hours</li>
              <li>Clearing or transferring an existing CO ID record</li>
              <li>Reporting QR sticker issues or technical errors</li>
            </ul>
          </div>

          <div className="contact-social-row">
            <span>Follow Connect</span>
            <SocialLinks />
          </div>
        </article>

        <article className="contact-form-card">
          <div className="contact-form-header">
            <h2>Prepare a support email</h2>
            <p>Fill out the details below to draft an email to {SUPPORT_EMAIL}.</p>
          </div>

          <form className="contact-form" onSubmit={handleComposeEmail} noValidate>
            <div className="contact-form-row">
              <div className="contact-field">
                <label htmlFor="contact-name">Your name</label>
                <input
                  id="contact-name"
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
              <div className="contact-field">
                <label htmlFor="contact-email">Your email</label>
                <input
                  id="contact-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
            </div>

            <div className="contact-form-row">
              <div className="contact-field">
                <label htmlFor="contact-topic">Help topic</label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                >
                  {SUPPORT_TOPICS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div className="contact-field">
                <label htmlFor="contact-serial">CO ID (optional)</label>
                <input
                  id="contact-serial"
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter 8-digit CO ID"
                  value={serialNumber}
                  onChange={(event) => setSerialNumber(event.target.value)}
                />
              </div>
            </div>

            <div className="contact-field">
              <label htmlFor="contact-message">How can we help?</label>
              <textarea
                id="contact-message"
                rows="2"
                placeholder="Describe your issue or request..."
                value={messageText}
                onChange={(event) => {
                  setMessageText(event.target.value)
                  if (feedback) {
                    setFeedback(null)
                  }
                }}
              />
            </div>

            {feedback && (
              <p className={`feedback ${feedback.type}`} role="status" aria-live="polite">
                {feedback.text}
              </p>
            )}

            <button type="submit" className="contact-submit-button">
              Send email to {SUPPORT_EMAIL}
            </button>
          </form>
        </article>
      </div>
    </section>
  )
}

export default ContactPage
