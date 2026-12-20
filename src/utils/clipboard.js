/**
 * Copies plain text to the system clipboard, falling back to a hidden textarea
 * when `navigator.clipboard` is unavailable (for example on non-HTTPS LAN URLs).
 * Mounts inside an open `<dialog>` when present so top-layer modality does not
 * block focus/selection.
 */
export async function copyTextToClipboard(text) {
  const value = String(text ?? '')
  if (!value) {
    throw new Error('Nothing to copy.')
  }

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.clipboard?.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(value)
      return
    } catch {
      // Fall through to execCommand fallback (for restricted contexts).
    }
  }

  if (typeof document === 'undefined') {
    throw new Error('Clipboard is unavailable.')
  }

  const activeElement = document.activeElement
  const mountTarget = document.querySelector('dialog[open]') || document.body
  const textarea = document.createElement('textarea')
  textarea.value = value
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.top = '0'
  textarea.style.left = '-9999px'
  textarea.style.opacity = '0'
  textarea.style.pointerEvents = 'none'

  mountTarget.appendChild(textarea)

  let copied = false
  try {
    textarea.focus({ preventScroll: true })
    textarea.select()
    textarea.setSelectionRange(0, value.length)
    copied = document.execCommand('copy')
  } finally {
    mountTarget.removeChild(textarea)
    if (activeElement && typeof activeElement.focus === 'function') {
      activeElement.focus({ preventScroll: true })
    }
  }

  if (!copied) {
    throw new Error('Could not copy to clipboard.')
  }
}
