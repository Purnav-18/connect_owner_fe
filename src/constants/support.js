import { toSafeHttpUrl, toSafeMailtoHref } from '../utils/sanitize.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const rawAppName = (import.meta.env.VITE_APP_NAME || '').trim() || 'Connect'
const rawAppTagline = (import.meta.env.VITE_APP_TAGLINE || '').trim() || 'Connect Owner'
const rawEmail = (import.meta.env.VITE_SUPPORT_EMAIL || '').trim().toLowerCase()

export const APP_NAME = rawAppName
export const APP_TAGLINE = rawAppTagline
export const SUPPORT_EMAIL = EMAIL_PATTERN.test(rawEmail)
  ? rawEmail
  : 'support@connectregistry.com'

export function buildSupportMailto({
  subject = `${APP_NAME} ${APP_TAGLINE} - Help & Support`,
  body = '',
} = {}) {
  return (
    toSafeMailtoHref(SUPPORT_EMAIL, { subject, body }) ||
    `mailto:${SUPPORT_EMAIL}`
  )
}

export const SUPPORT_MAILTO = buildSupportMailto()

export const SOCIAL_LINKS = [
  {
    id: 'instagram',
    label: 'Instagram',
    href: toSafeHttpUrl(import.meta.env.VITE_SOCIAL_INSTAGRAM, 'https://instagram.com'),
  },
  {
    id: 'x',
    label: 'X',
    href: toSafeHttpUrl(import.meta.env.VITE_SOCIAL_X, 'https://x.com'),
  },
  {
    id: 'facebook',
    label: 'Facebook',
    href: toSafeHttpUrl(import.meta.env.VITE_SOCIAL_FACEBOOK, 'https://facebook.com'),
  },
  {
    id: 'youtube',
    label: 'YouTube',
    href: toSafeHttpUrl(import.meta.env.VITE_SOCIAL_YOUTUBE, 'https://youtube.com'),
  },
]
