const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Validates that a URL uses http: or https: and contains no embedded credentials.
 * Returns the normalized URL string or fallback.
 */
export function toSafeHttpUrl(rawValue, fallback = '') {
  const trimmed = typeof rawValue === 'string' ? rawValue.trim() : ''
  if (!trimmed) {
    return fallback
  }
  try {
    const parsed = new URL(trimmed)
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return fallback
    }
    if (parsed.username || parsed.password) {
      return fallback
    }
    return parsed.toString()
  } catch {
    return fallback
  }
}

/**
 * Builds a safe tel: href containing only an optional leading + and digits.
 */
export function toSafeTelHref(rawPhone) {
  const raw = typeof rawPhone === 'string' ? rawPhone.trim() : ''
  const normalized = raw.replace(/(?!^\+)[^0-9]/g, '')
  const digitsOnly = normalized.replace(/\D/g, '')
  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return ''
  }
  return `tel:${normalized}`
}

/**
 * Builds a safe WhatsApp chat link (https://wa.me/<digits>).
 * Automatically strips leading 0/00 and adds India country code (91) for 10-digit numbers
 * so WhatsApp can always find the number.
 */
export function toSafeWhatsAppHref(rawPhone) {
  const raw = typeof rawPhone === 'string' ? rawPhone.trim() : ''
  let digitsOnly = raw.replace(/\D/g, '')
  if (digitsOnly.startsWith('00')) {
    digitsOnly = digitsOnly.slice(2)
  } else if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    digitsOnly = digitsOnly.slice(1)
  }
  if (digitsOnly.length === 10) {
    digitsOnly = `91${digitsOnly}`
  }
  if (digitsOnly.length < 10 || digitsOnly.length > 15) {
    return ''
  }
  return `https://wa.me/${digitsOnly}`
}

const UPI_ID_PATTERN = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/

/**
 * Builds a safe UPI deep link (upi://pay?pa=...&pn=...&cu=INR).
 */
export function toSafeUpiHref(rawUpiId, rawPayeeName = '') {
  const upiId = typeof rawUpiId === 'string' ? rawUpiId.trim() : ''
  if (!UPI_ID_PATTERN.test(upiId)) {
    return ''
  }
  const payeeName = String(rawPayeeName || '').trim().slice(0, 100) || 'Shop'
  return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&cu=INR`
}

/**
 * Builds app-specific UPI payment links so users can pick Google Pay, PhonePe,
 * Paytm, BHIM, or any installed UPI app instead of jumping straight into a
 * single default app (like WhatsApp Pay).
 */
export function buildUpiAppLinks(rawUpiId, rawPayeeName = '') {
  const upiId = typeof rawUpiId === 'string' ? rawUpiId.trim() : ''
  if (!UPI_ID_PATTERN.test(upiId)) {
    return []
  }
  const payeeName = String(rawPayeeName || '').trim().slice(0, 100) || 'Shop'
  const query = `pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&cu=INR`
  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent || '')

  const makeLink = (scheme, androidPackage, iosPath = 'pay') =>
    isAndroid && androidPackage
      ? `intent://pay?${query}#Intent;scheme=upi;package=${androidPackage};end`
      : `${scheme}://${iosPath}?${query}`

  return [
    {
      id: 'gpay',
      label: 'Google Pay',
      href: makeLink('tez', 'com.google.android.apps.nbu.paisa.user', 'upi/pay'),
    },
    {
      id: 'phonepe',
      label: 'PhonePe',
      href: makeLink('phonepe', 'com.phonepe.app'),
    },
    {
      id: 'paytm',
      label: 'Paytm',
      href: makeLink('paytmmp', 'net.one97.paytm'),
    },
    {
      id: 'bhim',
      label: 'BHIM UPI',
      href: makeLink('bhim', 'in.org.npci.upiapp'),
    },
    {
      id: 'other',
      label: 'Other UPI App',
      href: `upi://pay?${query}`,
    },
  ]
}

/**
 * Validates an email address and builds a safe mailto: href.
 */
export function toSafeMailtoHref(rawEmail, { subject = '', body = '' } = {}) {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : ''
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return ''
  }
  const params = new URLSearchParams()
  if (subject) {
    params.set('subject', String(subject).slice(0, 200))
  }
  if (body) {
    params.set('body', String(body).slice(0, 2000))
  }
  const query = params.toString().replace(/\+/g, '%20')
  return query ? `mailto:${email}?${query}` : `mailto:${email}`
}

const GOOGLE_MAPS_HOST_PATTERN = /^(?:www\.|maps\.)?google\.[a-z.]{2,10}$/i

export function extractGoogleMapsHref(rawValue) {
  const trimmed = typeof rawValue === 'string' ? rawValue.trim() : ''
  if (!trimmed) {
    return ''
  }
  const iframeSrcMatch = trimmed.match(/<iframe[^>]*\ssrc=["'](https?:\/\/[^"'\s>]+)["']/i)
  if (iframeSrcMatch) {
    return toSafeHttpUrl(iframeSrcMatch[1], '')
  }
  const embeddedUrlMatch = trimmed.match(/https?:\/\/[^\s"'<>]+/i)
  if (embeddedUrlMatch && !/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return toSafeHttpUrl(embeddedUrlMatch[0], '')
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return toSafeHttpUrl(trimmed, '')
  }
  if (/^(maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.|(?:www\.)?google\.[a-z.]+\/maps)/i.test(trimmed)) {
    return toSafeHttpUrl(`https://${trimmed}`, '')
  }
  return toSafeHttpUrl(
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`,
    '',
  )
}

export function toSafeGoogleMapsOpenUrl(rawValue) {
  const href = extractGoogleMapsHref(rawValue)
  if (!href) {
    return ''
  }
  try {
    const parsed = new URL(href)
    if (
      GOOGLE_MAPS_HOST_PATTERN.test(parsed.hostname) &&
      parsed.pathname.toLowerCase().includes('/maps/embed')
    ) {
      const pb = parsed.searchParams.get('pb') || ''
      const coordMatch = pb.match(/!2d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/)
      if (coordMatch) {
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${coordMatch[2]},${coordMatch[1]}`)}`
      }
      const q = parsed.searchParams.get('q')
      if (q) {
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
      }
    }
    return href
  } catch {
    return href
  }
}

export function toSafeGoogleMapsEmbedUrl(rawValue, fallbackAddress = '') {
  const href = extractGoogleMapsHref(rawValue)
  if (href) {
    try {
      const parsed = new URL(href)
      if (parsed.protocol === 'https:' && GOOGLE_MAPS_HOST_PATTERN.test(parsed.hostname)) {
        const lowerPath = parsed.pathname.toLowerCase()
        if (lowerPath.includes('/maps/embed') || parsed.searchParams.get('output') === 'embed') {
          return parsed.toString()
        }
        const qParam = parsed.searchParams.get('q') || parsed.searchParams.get('query')
        if (qParam) {
          return `https://maps.google.com/maps?q=${encodeURIComponent(qParam)}&z=15&output=embed`
        }
        const atCoordMatch = parsed.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
        if (atCoordMatch) {
          return `https://maps.google.com/maps?q=${encodeURIComponent(`${atCoordMatch[1]},${atCoordMatch[2]}`)}&z=15&output=embed`
        }
        const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i)
        if (placeMatch) {
          const decodedPlace = decodeURIComponent(placeMatch[1]).replace(/\+/g, ' ')
          return `https://maps.google.com/maps?q=${encodeURIComponent(decodedPlace)}&z=15&output=embed`
        }
      }
    } catch {
      // Fall through to address fallback below
    }
  }

  const address = typeof fallbackAddress === 'string' ? fallbackAddress.trim() : ''
  if (href && address) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(address)}&z=15&output=embed`
  }
  return ''
}

export function formatRegionLocation(account) {
  if (!account || typeof account !== 'object') {
    return ''
  }
  const regionParts = [account.taluka, account.district, account.state]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)
  const base = regionParts.join(', ')
  const pin = typeof account.pincode === 'string' ? account.pincode.trim() : ''
  if (base && pin) {
    return `${base} - ${pin}`
  }
  return base || (pin ? `PIN ${pin}` : '')
}
