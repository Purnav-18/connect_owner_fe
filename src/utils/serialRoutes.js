const basePath = import.meta.env.BASE_URL.replace(/\/+$/, '')

function getPathWithinBase(pathname) {
  let path = pathname

  if (basePath) {
    if (path === basePath) {
      path = ''
    } else if (path.startsWith(`${basePath}/`)) {
      path = path.slice(basePath.length)
    } else {
      return ''
    }
  }

  return path
}

export function getSerialNumberFromPath(pathname = window.location.pathname) {
  const path = getPathWithinBase(pathname)
  const serialNumber = path.replace(/^\/+|\/+$/g, '')
  return /^\d{1,32}$/.test(serialNumber) ? serialNumber : ''
}

export function isContactPath(pathname = window.location.pathname) {
  return getPathWithinBase(pathname).replace(/\/+$/g, '') === '/contact'
}

export function isFeaturesPath(pathname = window.location.pathname) {
  return getPathWithinBase(pathname).replace(/\/+$/g, '') === '/features'
}

export function isGuidePath(pathname = window.location.pathname) {
  return getPathWithinBase(pathname).replace(/\/+$/g, '') === '/how-to-use'
}

export function isBuyPath(pathname = window.location.pathname) {
  return getPathWithinBase(pathname).replace(/\/+$/g, '') === '/buy'
}

export function getSerialPath(serialNumber) {
  return `${basePath}/${encodeURIComponent(serialNumber)}`
}

export function getHomePath() {
  return `${basePath}/`
}

export function getContactPath() {
  return `${basePath}/contact`
}

export function getFeaturesPath() {
  return `${basePath}/features`
}

export function getGuidePath() {
  return `${basePath}/how-to-use`
}

export function getBuyPath() {
  return `${basePath}/buy`
}

export function getSerialUrl(serialNumber) {
  return new URL(getSerialPath(serialNumber), window.location.origin).toString()
}
