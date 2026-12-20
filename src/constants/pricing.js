import { toSafeHttpUrl } from '../utils/sanitize.js'

export const PACKET_PRICING = {
  mrpPerPacket: 299,
  sellingPricePerPacket: 199,
  distributorProfitPerPacket: 30,
  distributorCostPerPacket: 169,
  deliveryCharge: 50,
  gstRate: 18,
  bulkMinQuantity: 10,
  bulkStepQuantity: 5,
  singleMaxQuantity: 9,
}

export const DISPATCH_METHOD_LABEL = 'Government Post (India Post)'
export const INDIA_POST_TRACKING_URL = toSafeHttpUrl(
  import.meta.env.VITE_INDIA_POST_TRACKING_URL,
  'https://www.indiapost.gov.in',
)

export const ORDER_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'shipped', label: 'Sent via Govt. Post' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
]

export function getOrderStatusLabel(status) {
  return ORDER_STATUS_OPTIONS.find((item) => item.value === status)?.label || 'Pending'
}

export function formatInr(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`
}

export function calculateOrderSummary(orderType, quantity) {
  const safeQty = Math.max(1, Number.parseInt(String(quantity || 1), 10) || 1)
  const mrpTotal = safeQty * PACKET_PRICING.mrpPerPacket
  const isBulk = orderType === 'bulk'
  const unitCost = isBulk
    ? PACKET_PRICING.distributorCostPerPacket
    : PACKET_PRICING.sellingPricePerPacket
  const profitPerPacket = isBulk ? PACKET_PRICING.distributorProfitPerPacket : 0
  const totalPayable = safeQty * unitCost
  const deliveryCharge = PACKET_PRICING.deliveryCharge
  const gstRate = PACKET_PRICING.gstRate
  const gstAmount = Math.round((totalPayable * gstRate) / (100 + gstRate))
  const subtotal = totalPayable - gstAmount
  const baseAmount = Math.max(0, subtotal - deliveryCharge)

  return {
    orderType: isBulk ? 'bulk' : 'single',
    quantity: safeQty,
    mrpPerPacket: PACKET_PRICING.mrpPerPacket,
    sellingPricePerPacket: PACKET_PRICING.sellingPricePerPacket,
    unitCost,
    profitPerPacket,
    mrpTotal,
    baseAmount,
    subtotal,
    deliveryCharge,
    gstRate,
    gstAmount,
    totalPayable,
    totalResaleValue: safeQty * PACKET_PRICING.sellingPricePerPacket,
    totalProfit: safeQty * profitPerPacket,
    totalSavingsVsMrp: mrpTotal - totalPayable,
  }
}
