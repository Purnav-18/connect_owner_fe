import * as QRCodeModule from 'qrcode'

const createQrMatrix = QRCodeModule.create || QRCodeModule.default?.create

function fillRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.fill()
}

function strokeRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.stroke()
}

function drawQrCode(ctx, url, boxX, boxY, boxSize) {
  if (typeof createQrMatrix !== 'function') {
    throw new Error('QR code generator is unavailable.')
  }

  const qr = createQrMatrix(url, { errorCorrectionLevel: 'M' })
  const moduleCount = qr.modules.size
  const quietModules = 2
  const cellSize = boxSize / (moduleCount + quietModules * 2)

  ctx.fillStyle = '#0f172a'
  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      if (qr.modules.get(row, col)) {
        const rx = Math.floor(boxX + (col + quietModules) * cellSize)
        const ry = Math.floor(boxY + (row + quietModules) * cellSize)
        const rw = Math.ceil((col + quietModules + 1) * cellSize) - Math.floor((col + quietModules) * cellSize)
        const rh = Math.ceil((row + quietModules + 1) * cellSize) - Math.floor((row + quietModules) * cellSize)
        ctx.fillRect(rx, ry, rw, rh)
      }
    }
  }
}

/**
 * Renders the Connect Owner QR sticker as a crisp 1120x700 PNG Blob.
 */
export async function createStickerPngBlob({
  serialNumber,
  recordUrl,
  isInactive = false,
}) {
  if (typeof document === 'undefined') {
    throw new Error('Canvas is unavailable.')
  }

  const width = 1120
  const height = 700
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Could not initialize canvas context.')
  }

  const fontStack =
    'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'

  // Outer sticker card
  ctx.fillStyle = '#ffffff'
  fillRoundedRect(ctx, 0, 0, width, height, 42)
  ctx.strokeStyle = '#cbd4e3'
  ctx.lineWidth = 4
  strokeRoundedRect(ctx, 2, 2, width - 4, height - 4, 40)

  // Subtle inner hairline
  ctx.strokeStyle = 'rgba(32, 63, 107, 0.12)'
  ctx.lineWidth = 2
  strokeRoundedRect(ctx, 10, 10, width - 20, height - 20, 34)

  const leftCenterX = 280

  // Owner emblem circle
  const emblemY = 128
  const emblemR = 66
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(leftCenterX, emblemY, emblemR, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#113967'
  ctx.lineWidth = 8
  ctx.stroke()

  // Head + shoulders silhouette inside emblem
  ctx.fillStyle = '#10345f'
  ctx.beginPath()
  ctx.arc(leftCenterX, emblemY - 18, 20, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.ellipse(leftCenterX, emblemY + 34, 34, 24, 0, Math.PI, Math.PI * 2)
  ctx.fill()

  // White collar V + tie
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(leftCenterX - 11, emblemY + 11)
  ctx.lineTo(leftCenterX, emblemY + 29)
  ctx.lineTo(leftCenterX + 11, emblemY + 11)
  ctx.closePath()
  ctx.fill()

  // Green verified checkmark badge
  const checkX = leftCenterX + 49
  const checkY = emblemY + 41
  ctx.fillStyle = '#39b51c'
  ctx.beginPath()
  ctx.arc(checkX, checkY, 24, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 5
  ctx.stroke()

  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(checkX - 9, checkY + 1)
  ctx.lineTo(checkX - 2, checkY + 8)
  ctx.lineTo(checkX + 10, checkY - 7)
  ctx.stroke()

  // "Connect" + yellow "Owner" pill
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#09284f'
  ctx.font = `800 66px ${fontStack}`
  ctx.fillText('Connect', leftCenterX, 266)

  ctx.fillStyle = '#ffd900'
  fillRoundedRect(ctx, leftCenterX - 122, 282, 244, 72, 16)
  ctx.fillStyle = '#09284f'
  ctx.font = `800 64px ${fontStack}`
  ctx.fillText('Owner', leftCenterX, 339)

  // Curved blue swoosh
  ctx.strokeStyle = '#0879f5'
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(106, 390)
  ctx.quadraticCurveTo(leftCenterX, 360, 466, 378)
  ctx.stroke()

  // Scan instructions
  ctx.fillStyle = '#102e52'
  ctx.font = `600 32px ${fontStack}`
  ctx.fillText('Scan QR Code to', leftCenterX, 444)
  ctx.font = `800 37px ${fontStack}`
  ctx.fillText(isInactive ? 'Add Details' : 'View Details', leftCenterX, 490)

  // Bottom quick action labels + dividers
  const stripY = 566
  ctx.fillStyle = '#0c2b50'
  ctx.font = `700 22px ${fontStack}`
  const col1X = 128
  const col2X = 286
  const col3X = 444
  ctx.fillText(isInactive ? 'Add' : 'Call', col1X, stripY)
  ctx.fillText(isInactive ? 'Status' : 'Know More', col2X, stripY)
  ctx.fillText('Connect', col3X, stripY)

  ctx.strokeStyle = '#102f54'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(202, stripY - 22)
  ctx.lineTo(202, stripY + 8)
  ctx.moveTo(372, stripY - 22)
  ctx.lineTo(372, stripY + 8)
  ctx.stroke()

  // Plain CO ID below quick actions
  ctx.fillStyle = '#0c2b50'
  ctx.font = `700 20px "JetBrains Mono", ui-monospace, monospace`
  ctx.fillText(`CO ID ${serialNumber}`, leftCenterX, 640)

  // Right QR panel
  const rightX = 552
  const rightY = 18
  const rightW = width - rightX - 18
  const rightH = height - 36
  const rightCenterX = rightX + rightW / 2

  const qrGrad = ctx.createLinearGradient(rightX, rightY, rightX + rightW, rightY + rightH)
  qrGrad.addColorStop(0, '#0789ff')
  qrGrad.addColorStop(1, '#034bc9')
  ctx.fillStyle = qrGrad
  fillRoundedRect(ctx, rightX, rightY, rightW, rightH, 42)
  ctx.strokeStyle = '#0875f3'
  ctx.lineWidth = 8
  strokeRoundedRect(ctx, rightX, rightY, rightW, rightH, 42)

  // White QR inner frame
  const qrFrameSize = 486
  const qrFrameX = rightCenterX - qrFrameSize / 2
  const qrFrameY = rightY + 22
  ctx.fillStyle = '#ffffff'
  fillRoundedRect(ctx, qrFrameX, qrFrameY, qrFrameSize, qrFrameSize, 32)

  // Real scannable QR code
  drawQrCode(ctx, recordUrl, qrFrameX + 20, qrFrameY + 20, qrFrameSize - 40)

  // Bottom "Scan & Connect" navy pill
  const btnX = rightX + 22
  const btnY = qrFrameY + qrFrameSize + 18
  const btnW = rightW - 44
  const btnH = rightH - (qrFrameSize + 58)
  ctx.fillStyle = '#082653'
  fillRoundedRect(ctx, btnX, btnY, btnW, btnH, 28)

  ctx.font = `700 34px ${fontStack}`
  const textScan = 'Scan & '
  const textConnect = 'Connect'
  const scanWidth = ctx.measureText(textScan).width
  const connectWidth = ctx.measureText(textConnect).width
  const totalTextWidth = scanWidth + connectWidth
  const startX = rightCenterX - totalTextWidth / 2

  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(textScan, startX, btnY + btnH / 2 + 12)
  ctx.fillStyle = '#ffda00'
  ctx.fillText(textConnect, startX + scanWidth, btnY + btnH / 2 + 12)

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob)
      } else {
        reject(new Error('Could not create sticker PNG.'))
      }
    }, 'image/png')
  })
}
