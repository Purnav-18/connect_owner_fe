import { toSafeHttpUrl } from '../utils/sanitize.js'

function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim()
  if (!raw) {
    return '/api'
  }
  if (raw.startsWith('/')) {
    return raw.replace(/\/+$/, '') || '/api'
  }
  const safe = toSafeHttpUrl(raw, '')
  return safe ? safe.replace(/\/+$/, '') : '/api'
}

const API_BASE = resolveApiBaseUrl()

function apiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${API_BASE}${normalizedPath}`
}

async function request(path, options = {}) {
  const headers = {
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers || {}),
  }

  const response = await fetch(apiUrl(path), {
    ...options,
    headers,
    credentials: 'same-origin',
  })
  const responseText = await response.text()
  let result = null

  if (responseText) {
    try {
      result = JSON.parse(responseText)
    } catch {
      if (response.ok) {
        throw new Error('The server returned an invalid response. Please try again.')
      }
    }
  }

  if (!response.ok) {
    const error = new Error(
      result?.error ||
        `The server returned error ${response.status}. Make sure the backend and local MongoDB are running.`,
    )
    error.status = response.status
    throw error
  }

  if (!result) {
    throw new Error('The server returned an empty response. Please try again.')
  }

  return result
}

const ACCOUNT_CACHE_TTL_MS = 30 * 1000
const accountLookupCache = new Map()

export function activateAccount(serialNumber, details) {
  const key = String(serialNumber || '').trim()
  accountLookupCache.delete(key)
  return request(`/accounts/${encodeURIComponent(serialNumber)}/activate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(details),
  })
}

export async function findAccount(serialNumber, signal) {
  const key = String(serialNumber || '').trim()
  const cached = accountLookupCache.get(key)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data
  }
  const data = await request(`/accounts/${encodeURIComponent(serialNumber)}`, { signal })
  accountLookupCache.set(key, { data, expiresAt: Date.now() + ACCOUNT_CACHE_TTL_MS })
  return data
}

export function createOrder(orderPayload) {
  return request('/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(orderPayload),
  })
}

export function getOrderHistory({ query = '', orderNumbers = [] } = {}, signal) {
  const params = new URLSearchParams()
  if (query.trim()) {
    params.set('query', query.trim())
  } else if (Array.isArray(orderNumbers) && orderNumbers.length > 0) {
    params.set('orderNumbers', orderNumbers.join(','))
  }
  return request(`/orders/history?${params.toString()}`, { signal })
}

let locationCatalogPromise = null
const districtTalukasCache = new Map()
const pincodeLookupCache = new Map()

export function getLocationCatalog() {
  if (!locationCatalogPromise) {
    locationCatalogPromise = request('/locations/catalog').catch((error) => {
      locationCatalogPromise = null
      throw error
    })
  }
  return locationCatalogPromise
}

export async function getTalukasByDistrict(district, state = '', signal) {
  const cleanDistrict = String(district || '').trim()
  const cleanState = String(state || '').trim()
  if (!cleanDistrict) {
    return { talukas: [], pincodes: [], pincodesByTaluka: {} }
  }
  const cacheKey = `${cleanState.toLowerCase()}::${cleanDistrict.toLowerCase()}`
  if (districtTalukasCache.has(cacheKey)) {
    return districtTalukasCache.get(cacheKey)
  }
  const params = new URLSearchParams({ district: cleanDistrict })
  if (cleanState) {
    params.set('state', cleanState)
  }
  const data = await request(`/locations/talukas?${params.toString()}`, { signal })
  districtTalukasCache.set(cacheKey, data)
  return data
}

export async function lookupPincode(pincode, signal) {
  const clean = String(pincode || '').trim()
  if (pincodeLookupCache.has(clean)) {
    return pincodeLookupCache.get(clean)
  }
  const data = await request(`/locations/pincode/${encodeURIComponent(clean)}`, { signal })
  pincodeLookupCache.set(clean, data)
  return data
}
