import { useEffect, useRef, useState } from 'react'
import {
  calculateOrderSummary,
  DISPATCH_METHOD_LABEL,
  formatInr,
  getOrderStatusLabel,
  INDIA_POST_TRACKING_URL,
  PACKET_PRICING,
} from '../constants/pricing.js'
import { createOrder, getOrderHistory } from '../services/accountApi.js'
import { copyTextToClipboard } from '../utils/clipboard.js'
import { getHomePath } from '../utils/serialRoutes.js'

const BULK_PRESETS = [10, 15, 25, 50]
const SINGLE_PRESETS = [1, 2, 4]
const RECENT_ORDERS_KEY = 'connect_recent_order_numbers'
const SAVED_ADDRESS_KEY = 'connect_saved_delivery_address'

const emptyAddress = {
  buyerName: '',
  businessName: '',
  phone: '',
  email: '',
  city: '',
  pincode: '',
  deliveryAddress: '',
}

function readSavedOrderNumbers() {
  try {
    const raw = window.localStorage.getItem(RECENT_ORDERS_KEY)
    const parsed = JSON.parse(raw || '[]')
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === 'string' && /^ORD-/i.test(item)).slice(0, 25)
      : []
  } catch {
    return []
  }
}

function saveOrderNumber(orderNumber) {
  try {
    const existing = readSavedOrderNumbers()
    const next = [orderNumber, ...existing.filter((item) => item !== orderNumber)].slice(0, 25)
    window.localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(next))
    return next
  } catch {
    return [orderNumber]
  }
}

function readSavedAddress() {
  try {
    const raw = window.localStorage.getItem(SAVED_ADDRESS_KEY)
    const parsed = JSON.parse(raw || 'null')
    if (!parsed || typeof parsed !== 'object') {
      return emptyAddress
    }
    return {
      buyerName: typeof parsed.buyerName === 'string' ? parsed.buyerName : '',
      businessName: typeof parsed.businessName === 'string' ? parsed.businessName : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
      email: typeof parsed.email === 'string' ? parsed.email : '',
      city: typeof parsed.city === 'string' ? parsed.city : '',
      pincode: typeof parsed.pincode === 'string' ? parsed.pincode : '',
      deliveryAddress: typeof parsed.deliveryAddress === 'string' ? parsed.deliveryAddress : '',
    }
  } catch {
    return emptyAddress
  }
}

function persistSavedAddress(address) {
  try {
    window.localStorage.setItem(SAVED_ADDRESS_KEY, JSON.stringify(address))
  } catch {
    // Ignore storage quota / private mode failures
  }
}

function hasRequiredAddress(address, orderType) {
  if (!address) {
    return false
  }
  const hasBase =
    address.buyerName.trim() &&
    address.phone.trim() &&
    address.email.trim() &&
    address.city.trim() &&
    address.pincode.trim() &&
    address.deliveryAddress.trim()
  if (!hasBase) {
    return false
  }
  if (orderType === 'bulk' && !address.businessName.trim()) {
    return false
  }
  return true
}

function formatHistoryDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date)
}

function BuyPage({ onNavigateHome }) {
  const addressDialogRef = useRef(null)
  const [activeTab, setActiveTab] = useState('order')
  const [orderType, setOrderType] = useState('single')
  const [singleQuantity, setSingleQuantity] = useState(1)
  const [bulkQuantity, setBulkQuantity] = useState(PACKET_PRICING.bulkMinQuantity)
  const [savedAddress, setSavedAddress] = useState(() => readSavedAddress())
  const [addressDraft, setAddressDraft] = useState(() => readSavedAddress())
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false)
  const [addressModalFeedback, setAddressModalFeedback] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [confirmedOrder, setConfirmedOrder] = useState(null)

  const [savedOrderNumbers, setSavedOrderNumbers] = useState(() => readSavedOrderNumbers())
  const [historySearch, setHistorySearch] = useState('')
  const [activeHistoryQuery, setActiveHistoryQuery] = useState('')
  const [historyOrders, setHistoryOrders] = useState([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [historyRefreshCount, setHistoryRefreshCount] = useState(0)
  const [copiedTrackingOrder, setCopiedTrackingOrder] = useState('')

  useEffect(() => {
    if (!copiedTrackingOrder) {
      return undefined
    }
    const timer = window.setTimeout(() => setCopiedTrackingOrder(''), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedTrackingOrder])

  async function handleCopyTrackingId(orderNumber, trackingId) {
    try {
      await copyTextToClipboard(trackingId)
      setCopiedTrackingOrder(orderNumber)
    } catch {
      window.open(INDIA_POST_TRACKING_URL, '_blank', 'noopener,noreferrer')
    }
  }

  const activeQuantity = orderType === 'bulk' ? bulkQuantity : singleQuantity
  const summary = calculateOrderSummary(orderType, activeQuantity)
  const hasSavedAddress = Boolean(
    savedAddress.buyerName.trim() &&
      savedAddress.phone.trim() &&
      savedAddress.email.trim() &&
      savedAddress.city.trim() &&
      savedAddress.pincode.trim() &&
      savedAddress.deliveryAddress.trim(),
  )
  const isReadyForOrder = hasRequiredAddress(savedAddress, orderType)

  useEffect(() => {
    const dialog = addressDialogRef.current
    if (!dialog) {
      return
    }
    if (isAddressModalOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isAddressModalOpen && dialog.open) {
      dialog.close()
    }
  }, [isAddressModalOpen])

  useEffect(() => {
    if (activeTab !== 'history') {
      return undefined
    }
    if (!activeHistoryQuery && savedOrderNumbers.length === 0) {
      return undefined
    }

    const controller = new AbortController()
    let active = true

    getOrderHistory(
      activeHistoryQuery
        ? { query: activeHistoryQuery }
        : { orderNumbers: savedOrderNumbers },
      controller.signal,
    )
      .then((result) => {
        if (active) {
          setHistoryOrders(result.orders || [])
          setHistoryError('')
        }
      })
      .catch((error) => {
        if (active && error.name !== 'AbortError') {
          setHistoryError(
            error instanceof TypeError
              ? 'Could not reach the server. Check that the backend and local MongoDB are running.'
              : error.message,
          )
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingHistory(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [activeTab, activeHistoryQuery, savedOrderNumbers, historyRefreshCount])

  function openHistoryTab(queryValue = '') {
    setActiveTab('history')
    setHistoryError('')
    const trimmed = queryValue.trim()
    if (trimmed) {
      setHistorySearch(trimmed)
      setActiveHistoryQuery(trimmed)
      setIsLoadingHistory(true)
    } else if (savedOrderNumbers.length > 0) {
      setIsLoadingHistory(true)
      setHistoryRefreshCount((count) => count + 1)
    }
  }

  function openAddressModal() {
    setAddressDraft(savedAddress)
    setAddressModalFeedback('')
    setIsAddressModalOpen(true)
  }

  function updateAddressDraft(field, value) {
    setAddressDraft((current) => ({ ...current, [field]: value }))
    if (addressModalFeedback) {
      setAddressModalFeedback('')
    }
  }

  function handleSaveAddress(event) {
    event.preventDefault()
    const trimmed = {
      buyerName: addressDraft.buyerName.trim(),
      businessName: addressDraft.businessName.trim(),
      phone: addressDraft.phone.trim(),
      email: addressDraft.email.trim(),
      city: addressDraft.city.trim(),
      pincode: addressDraft.pincode.trim(),
      deliveryAddress: addressDraft.deliveryAddress.trim(),
    }

    if (
      !trimmed.buyerName ||
      !trimmed.phone ||
      !trimmed.email ||
      !trimmed.city ||
      !trimmed.pincode ||
      !trimmed.deliveryAddress
    ) {
      setAddressModalFeedback('Please complete all required contact and address fields.')
      return
    }
    if (orderType === 'bulk' && !trimmed.businessName) {
      setAddressModalFeedback('Please enter your shop or distributor business name.')
      return
    }

    setSavedAddress(trimmed)
    persistSavedAddress(trimmed)
    setIsAddressModalOpen(false)
    setFeedback(null)
  }

  function handleSelectType(nextType) {
    setOrderType(nextType)
    setFeedback(null)
    setConfirmedOrder(null)
  }

  function stepSingleQuantity(delta) {
    setSingleQuantity((current) =>
      Math.min(PACKET_PRICING.singleMaxQuantity, Math.max(1, current + delta)),
    )
    setFeedback(null)
  }

  function stepBulkQuantity(delta) {
    setBulkQuantity((current) =>
      Math.max(PACKET_PRICING.bulkMinQuantity, current + delta),
    )
    setFeedback(null)
  }

  function handleBulkInputBlur() {
    setBulkQuantity((current) => {
      const numeric = Number.parseInt(String(current || 0), 10)
      if (!Number.isFinite(numeric) || numeric <= PACKET_PRICING.bulkMinQuantity) {
        return PACKET_PRICING.bulkMinQuantity
      }
      const stepsAboveMin = Math.round(
        (numeric - PACKET_PRICING.bulkMinQuantity) / PACKET_PRICING.bulkStepQuantity,
      )
      return (
        PACKET_PRICING.bulkMinQuantity +
        Math.max(0, stepsAboveMin) * PACKET_PRICING.bulkStepQuantity
      )
    })
  }

  async function handleConfirmOrder() {
    setFeedback(null)

    if (orderType === 'bulk') {
      if (
        bulkQuantity < PACKET_PRICING.bulkMinQuantity ||
        (bulkQuantity - PACKET_PRICING.bulkMinQuantity) % PACKET_PRICING.bulkStepQuantity !== 0
      ) {
        setFeedback({
          type: 'error',
          text: 'Distributor bulk orders start at 10 packets and increase by +5 (10, 15, 20, 25…).',
        })
        return
      }
    }

    if (!isReadyForOrder) {
      setFeedback({
        type: 'error',
        text:
          orderType === 'bulk' && hasSavedAddress && !savedAddress.businessName.trim()
            ? 'Please add your shop / distributor name in the delivery address before placing a bulk order.'
            : 'Please add and save your delivery address first.',
      })
      openAddressModal()
      return
    }

    setIsSubmitting(true)
    try {
      const result = await createOrder({
        orderType,
        quantity: activeQuantity,
        buyerName: savedAddress.buyerName.trim(),
        businessName: savedAddress.businessName.trim(),
        phone: savedAddress.phone.trim(),
        email: savedAddress.email.trim(),
        city: savedAddress.city.trim(),
        pincode: savedAddress.pincode.trim(),
        deliveryAddress: savedAddress.deliveryAddress.trim(),
      })
      const nextSaved = saveOrderNumber(result.order.orderNumber)
      setSavedOrderNumbers(nextSaved)
      setConfirmedOrder(result.order)
    } catch (error) {
      setFeedback({
        type: 'error',
        text:
          error instanceof TypeError
            ? 'Could not reach the server. Check that the backend and local MongoDB are running.'
            : error.message,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleHistoryLookupSubmit(event) {
    event.preventDefault()
    const trimmed = historySearch.trim()
    setHistoryError('')
    setActiveHistoryQuery(trimmed)
    if (trimmed || savedOrderNumbers.length > 0) {
      setIsLoadingHistory(true)
      setHistoryRefreshCount((count) => count + 1)
    } else {
      setHistoryOrders([])
    }
  }

  function handleResetHistorySearch() {
    setHistorySearch('')
    setActiveHistoryQuery('')
    setHistoryError('')
    if (savedOrderNumbers.length > 0) {
      setIsLoadingHistory(true)
      setHistoryRefreshCount((count) => count + 1)
    } else {
      setHistoryOrders([])
    }
  }

  function handleStartNewOrder() {
    setConfirmedOrder(null)
    setFeedback(null)
  }

  return (
    <section className="buy-page-shell" aria-labelledby="buy-page-title">
      <div className="buy-topbar-row">
        <div className="buy-tab-switch" role="tablist" aria-label="Order options">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'order'}
            className={activeTab === 'order' ? 'is-active' : ''}
            onClick={() => setActiveTab('order')}
          >
            Order Packets
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            className={activeTab === 'history' ? 'is-active' : ''}
            onClick={() => openHistoryTab(activeHistoryQuery)}
          >
            Order History
            {savedOrderNumbers.length > 0 && (
              <span className="buy-tab-count">{savedOrderNumbers.length}</span>
            )}
          </button>
        </div>

        <div className="buy-dispatch-badge">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m4 7 8 6 8-6" />
          </svg>
          <span>Dispatched via {DISPATCH_METHOD_LABEL}</span>
        </div>
      </div>

      {activeTab === 'history' ? (
        <section className="buy-history-panel" aria-label="Order history">
          <div className="buy-history-header">
            <div>
              <span className="contact-support-eyebrow">ORDER HISTORY</span>
              <h1 id="buy-page-title">Your Connect packet orders</h1>
              <p>
                All orders are sent via <strong>{DISPATCH_METHOD_LABEL}</strong>. To track parcel
                delivery, visit the official India Post tracking website with your tracking ID.
              </p>
            </div>

            <form className="buy-history-search" onSubmit={handleHistoryLookupSubmit}>
              <input
                type="search"
                placeholder="Order ID (ORD-...), phone, or email…"
                aria-label="Search order history by Order ID, phone, or email"
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
              />
              <button type="submit" className="features-primary-cta">
                Find orders
              </button>
              {activeHistoryQuery && (
                <button
                  type="button"
                  className="features-secondary-cta"
                  onClick={handleResetHistorySearch}
                >
                  Recent
                </button>
              )}
              <a
                className="buy-indiapost-link"
                href={INDIA_POST_TRACKING_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Track on India Post ↗
              </a>
            </form>
          </div>

          {isLoadingHistory ? (
            <p className="dashboard-empty" role="status">
              Loading your order history…
            </p>
          ) : historyError ? (
            <p className="feedback error" role="alert">
              {historyError}
            </p>
          ) : historyOrders.length === 0 ? (
            <div className="buy-history-empty">
              <strong>
                {activeHistoryQuery
                  ? 'No orders matched that Order ID, phone, or email.'
                  : 'No orders found on this device yet.'}
              </strong>
              <p>
                Enter your Order ID, phone number, or email above to track an order, or place a new
                packet order.
              </p>
              <button
                type="button"
                className="features-primary-cta"
                onClick={() => setActiveTab('order')}
              >
                Order Connect packets →
              </button>
            </div>
          ) : (
            <div className="buy-history-list">
              {historyOrders.map((order) => (
                <article key={order.orderNumber} className="buy-history-card">
                  <div className="buy-history-card-top">
                    <div>
                      <code className="serial-code">{order.orderNumber}</code>
                      <span className={`order-type-pill is-${order.orderType}`}>
                        {order.orderType === 'bulk' ? 'Bulk Distributor' : 'Single User'}
                      </span>
                    </div>
                    <span className={`order-status-pill is-${order.status}`}>
                      {getOrderStatusLabel(order.status)}
                    </span>
                  </div>

                  <div className="buy-history-meta-grid">
                    <div>
                      <span>Buyer</span>
                      <strong>
                        {order.buyerName}
                        {order.businessName ? ` · ${order.businessName}` : ''}
                      </strong>
                    </div>
                    <div>
                      <span>Quantity &amp; Total Bill</span>
                      <strong>
                        {order.quantity} packets · {formatInr(order.totalAmount)} (incl.{' '}
                        {formatInr(order.deliveryCharge ?? PACKET_PRICING.deliveryCharge)} post +{' '}
                        {order.gstRate ?? PACKET_PRICING.gstRate}% GST{' '}
                        {formatInr(order.gstAmount ?? 0)})
                      </strong>
                    </div>
                    <div>
                      <span>Destination</span>
                      <strong>
                        {order.city} · {order.pincode}
                      </strong>
                    </div>
                    <div>
                      <span>Delivery Method</span>
                      <strong>{order.dispatchMethod || DISPATCH_METHOD_LABEL}</strong>
                    </div>
                    {order.orderType === 'bulk' && (
                      <div>
                        <span>Distributor Profit (at ₹199)</span>
                        <strong className="is-profit-text">
                          {formatInr(order.totalProfit)}
                        </strong>
                      </div>
                    )}
                    <div>
                      <span>Ordered On</span>
                      <strong>{formatHistoryDate(order.createdAt)}</strong>
                    </div>
                  </div>

                  <div className="buy-history-track-bar">
                    <div className="buy-history-track-id">
                      <span>India Post Tracking ID:</span>
                      {order.trackingId ? (
                        <>
                          <code className="serial-code">{order.trackingId}</code>
                          <button
                            type="button"
                            className="buy-tracking-copy-btn"
                            onClick={() => handleCopyTrackingId(order.orderNumber, order.trackingId)}
                          >
                            {copiedTrackingOrder === order.orderNumber ? 'Copied' : 'Copy ID'}
                          </button>
                        </>
                      ) : (
                        <em>Will appear here once dispatched by post</em>
                      )}
                    </div>
                    <a
                      className="buy-indiapost-card-link"
                      href={INDIA_POST_TRACKING_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Post Office Track Page ↗
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="buy-page-grid">
          <div className="buy-plans-column">
            <header className="buy-page-header">
              <span className="contact-support-eyebrow">BUY CONNECT PACKETS</span>
              <h1 id="buy-page-title">Single user &amp; bulk distributor orders</h1>
              <p>
                MRP {formatInr(PACKET_PRICING.mrpPerPacket)} per packet — selling at{' '}
                <strong>{formatInr(PACKET_PRICING.sellingPricePerPacket)}</strong> (user) or{' '}
                <strong>{formatInr(PACKET_PRICING.distributorCostPerPacket)}</strong> (distributor
                wholesale, earn {formatInr(PACKET_PRICING.distributorProfitPerPacket)}/pc).
              </p>
            </header>

            <div className="buy-mode-cards" role="radiogroup" aria-label="Purchase type">
              <button
                type="button"
                role="radio"
                aria-checked={orderType === 'single'}
                className={`buy-mode-card${orderType === 'single' ? ' is-selected' : ''}`}
                onClick={() => handleSelectType('single')}
              >
                <div className="buy-mode-top">
                  <span className="buy-mode-badge">FOR USER · ₹100 OFF</span>
                  <span className="buy-mode-check" aria-hidden="true">
                    {orderType === 'single' ? 'Selected' : 'Select'}
                  </span>
                </div>
                <h2>Single Packet</h2>
                <div className="buy-price-row">
                  <strong>{formatInr(PACKET_PRICING.sellingPricePerPacket)}</strong>
                  <span className="buy-price-mrp">{formatInr(PACKET_PRICING.mrpPerPacket)}</span>
                  <span className="buy-price-unit">/ packet</span>
                </div>
                <p>For personal vehicle, house, shop, or doctor owners (1–9 packets).</p>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={orderType === 'bulk'}
                className={`buy-mode-card${orderType === 'bulk' ? ' is-selected' : ''}`}
                onClick={() => handleSelectType('bulk')}
              >
                <div className="buy-mode-top">
                  <span className="buy-mode-badge is-distributor">
                    FOR DISTRIBUTOR · EARN ₹30/PC
                  </span>
                  <span className="buy-mode-check" aria-hidden="true">
                    {orderType === 'bulk' ? 'Selected' : 'Select'}
                  </span>
                </div>
                <h2>Bulk Distributor</h2>
                <div className="buy-price-row">
                  <strong>{formatInr(PACKET_PRICING.distributorCostPerPacket)}</strong>
                  <span className="buy-price-mrp">
                    {formatInr(PACKET_PRICING.sellingPricePerPacket)}
                  </span>
                  <span className="buy-price-unit">/ packet cost · sell at ₹199</span>
                </div>
                <p>Minimum 10 packets, increases in +5 steps (10, 15, 20, 25…).</p>
              </button>
            </div>

            <section className="buy-quantity-card" aria-label="Packet quantity and earnings">
              <div className="buy-quantity-header">
                <div>
                  <strong>
                    {orderType === 'bulk'
                      ? 'Bulk quantity (min 10, +5 step)'
                      : 'Packet quantity (1–9 packets)'}
                  </strong>
                  <span>
                    {orderType === 'bulk'
                      ? `Sell each packet at ${formatInr(PACKET_PRICING.sellingPricePerPacket)} and earn ${formatInr(PACKET_PRICING.distributorProfitPerPacket)} profit per packet`
                      : `Instant ${formatInr(PACKET_PRICING.mrpPerPacket - PACKET_PRICING.sellingPricePerPacket)} discount per packet off ₹299 MRP`}
                  </span>
                </div>

                <div className="buy-stepper">
                  <button
                    type="button"
                    aria-label={
                      orderType === 'bulk' ? 'Decrease by 5 packets' : 'Decrease by 1 packet'
                    }
                    onClick={() =>
                      orderType === 'bulk' ? stepBulkQuantity(-5) : stepSingleQuantity(-1)
                    }
                    disabled={
                      orderType === 'bulk'
                        ? bulkQuantity <= PACKET_PRICING.bulkMinQuantity
                        : singleQuantity <= 1
                    }
                  >
                    {orderType === 'bulk' ? '-5' : '−'}
                  </button>
                  {orderType === 'bulk' ? (
                    <input
                      type="number"
                      min={PACKET_PRICING.bulkMinQuantity}
                      step={PACKET_PRICING.bulkStepQuantity}
                      value={bulkQuantity}
                      aria-label="Bulk packet quantity"
                      onChange={(event) => {
                        const val = Number.parseInt(event.target.value, 10)
                        setBulkQuantity(Number.isNaN(val) ? PACKET_PRICING.bulkMinQuantity : val)
                        setFeedback(null)
                      }}
                      onBlur={handleBulkInputBlur}
                    />
                  ) : (
                    <span className="buy-stepper-value">{singleQuantity}</span>
                  )}
                  <button
                    type="button"
                    aria-label={
                      orderType === 'bulk' ? 'Increase by 5 packets' : 'Increase by 1 packet'
                    }
                    onClick={() =>
                      orderType === 'bulk' ? stepBulkQuantity(5) : stepSingleQuantity(1)
                    }
                    disabled={
                      orderType === 'single' &&
                      singleQuantity >= PACKET_PRICING.singleMaxQuantity
                    }
                  >
                    {orderType === 'bulk' ? '+5' : '+'}
                  </button>
                </div>
              </div>

              <div className="buy-presets-row">
                <span>Quick select:</span>
                {(orderType === 'bulk' ? BULK_PRESETS : SINGLE_PRESETS).map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    className={`buy-preset-chip${activeQuantity === qty ? ' is-active' : ''}`}
                    onClick={() => {
                      if (orderType === 'bulk') {
                        setBulkQuantity(qty)
                      } else {
                        setSingleQuantity(qty)
                      }
                      setFeedback(null)
                    }}
                  >
                    {qty} {qty === 1 ? 'packet' : 'packets'}
                  </button>
                ))}
              </div>

              {orderType === 'bulk' ? (
                <div className="buy-profit-strip">
                  <div>
                    <span>Resale Value (₹199)</span>
                    <strong>{formatInr(summary.totalResaleValue)}</strong>
                  </div>
                  <div>
                    <span>Your Bulk Total (₹169)</span>
                    <strong>{formatInr(summary.totalPayable)}</strong>
                  </div>
                  <div className="is-profit">
                    <span>Your Profit (₹30/pc)</span>
                    <strong>{formatInr(summary.totalProfit)}</strong>
                  </div>
                </div>
              ) : (
                <div className="buy-profit-strip">
                  <div>
                    <span>MRP Total (₹299)</span>
                    <strong>{formatInr(summary.mrpTotal)}</strong>
                  </div>
                  <div>
                    <span>Offer Discount</span>
                    <strong>-{formatInr(summary.totalSavingsVsMrp)}</strong>
                  </div>
                  <div className="is-profit">
                    <span>All-Inclusive Price</span>
                    <strong>{formatInr(summary.totalPayable)}</strong>
                  </div>
                </div>
              )}
            </section>
          </div>

          <article className="buy-checkout-card">
            {confirmedOrder ? (
              <div className="buy-confirmation-box" role="status" aria-live="polite">
                <span className="account-status active">Order Received</span>
                <h2>Thank you, {confirmedOrder.buyerName}!</h2>
                <p>
                  Your {confirmedOrder.orderType === 'bulk' ? 'distributor bulk' : 'single packet'}{' '}
                  order <strong>{confirmedOrder.orderNumber}</strong> is confirmed and will be{' '}
                  <strong>sent to you by {DISPATCH_METHOD_LABEL}</strong> at your delivery address.
                </p>

                <dl className="buy-confirm-summary">
                  <div>
                    <dt>Order ID</dt>
                    <dd>{confirmedOrder.orderNumber}</dd>
                  </div>
                  <div>
                    <dt>Dispatch method</dt>
                    <dd>{confirmedOrder.dispatchMethod || DISPATCH_METHOD_LABEL}</dd>
                  </div>
                  <div>
                    <dt>Quantity &amp; Rate</dt>
                    <dd>
                      {confirmedOrder.quantity} packets · {formatInr(confirmedOrder.unitCost)}/pc
                    </dd>
                  </div>
                  <div>
                    <dt>Included Charges</dt>
                    <dd>
                      {formatInr(confirmedOrder.deliveryCharge ?? PACKET_PRICING.deliveryCharge)}{' '}
                      post · {formatInr(confirmedOrder.gstAmount ?? 0)} (18% GST)
                    </dd>
                  </div>
                  <div className="is-full-span">
                    <dt>Total payable (all-inclusive)</dt>
                    <dd>
                      <strong>{formatInr(confirmedOrder.totalAmount)}</strong>
                    </dd>
                  </div>
                  {confirmedOrder.orderType === 'bulk' && (
                    <div className="is-full-span">
                      <dt>Expected distributor profit</dt>
                      <dd className="is-profit-text">
                        {formatInr(confirmedOrder.totalProfit)} (when sold at ₹199)
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="buy-confirm-actions">
                  <button
                    type="button"
                    className="contact-submit-button"
                    onClick={() => openHistoryTab(confirmedOrder.orderNumber)}
                  >
                    View Order History →
                  </button>
                  <button
                    type="button"
                    className="features-secondary-cta"
                    onClick={handleStartNewOrder}
                  >
                    Order more
                  </button>
                  <a
                    href={getHomePath()}
                    className="features-secondary-cta"
                    onClick={onNavigateHome}
                  >
                    CO ID lookup
                  </a>
                </div>
              </div>
            ) : (
              <div className="buy-checkout-stack">
                <section className="buy-invoice-card" aria-label="Order price breakdown">
                  <div className="buy-invoice-head">
                    <h2>Order summary &amp; GST invoice</h2>
                    <span className={`order-type-pill is-${orderType}`}>
                      {orderType === 'bulk' ? 'Bulk Distributor' : 'Single User'}
                    </span>
                  </div>

                  <dl className="buy-invoice-rows">
                    <div>
                      <dt>
                        MRP Total ({summary.quantity} × {formatInr(summary.mrpPerPacket)})
                      </dt>
                      <dd className="is-muted">{formatInr(summary.mrpTotal)}</dd>
                    </div>
                    <div>
                      <dt>
                        {orderType === 'bulk'
                          ? 'Distributor Wholesale Discount'
                          : 'Offer Discount (₹100/packet)'}
                      </dt>
                      <dd className="is-discount">-{formatInr(summary.totalSavingsVsMrp)}</dd>
                    </div>
                    <div>
                      <dt>Product Base Value (excl. post &amp; GST)</dt>
                      <dd>{formatInr(summary.baseAmount)}</dd>
                    </div>
                    <div>
                      <dt>Govt. Post Delivery (Included)</dt>
                      <dd>{formatInr(summary.deliveryCharge)}</dd>
                    </div>
                    <div>
                      <dt>GST ({summary.gstRate}% Included)</dt>
                      <dd>{formatInr(summary.gstAmount)}</dd>
                    </div>
                    <div className="is-total-row">
                      <dt>Total Payable (All-Inclusive)</dt>
                      <dd>{formatInr(summary.totalPayable)}</dd>
                    </div>
                    {orderType === 'bulk' && (
                      <div className="is-profit-row">
                        <dt>Your Distributor Profit (Sell at ₹199 · Earn ₹30/pc)</dt>
                        <dd>{formatInr(summary.totalProfit)}</dd>
                      </div>
                    )}
                  </dl>
                </section>

                <section className="buy-address-card" aria-label="Delivery address">
                  <div className="buy-address-head">
                    <div>
                      <strong>Delivery Address</strong>
                      <span>Sent by {DISPATCH_METHOD_LABEL}</span>
                    </div>
                    <button
                      type="button"
                      className="buy-address-btn"
                      onClick={openAddressModal}
                    >
                      {hasSavedAddress ? 'Edit address' : '+ Add delivery address'}
                    </button>
                  </div>

                  {hasSavedAddress ? (
                    <div className="buy-saved-address">
                      <div className="buy-saved-name">
                        <strong>{savedAddress.buyerName}</strong>
                        {savedAddress.businessName && (
                          <span>{savedAddress.businessName}</span>
                        )}
                      </div>
                      <p>
                        {savedAddress.deliveryAddress}, {savedAddress.city} –{' '}
                        {savedAddress.pincode}
                      </p>
                      <div className="buy-saved-contact">
                        <span>{savedAddress.phone}</span>
                        <span>·</span>
                        <span>{savedAddress.email}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="buy-address-empty">
                      No delivery address added yet. Click <strong>+ Add delivery address</strong>{' '}
                      to save your name, contact, and postal address.
                    </p>
                  )}
                </section>

                {feedback && (
                  <p className={`feedback ${feedback.type}`} role="status" aria-live="polite">
                    {feedback.text}
                  </p>
                )}

                <button
                  type="button"
                  className="contact-submit-button buy-confirm-btn"
                  onClick={handleConfirmOrder}
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? 'Submitting order…'
                    : isReadyForOrder
                      ? `Confirm Order · ${formatInr(summary.totalPayable)}`
                      : `Add Address & Order · ${formatInr(summary.totalPayable)}`}
                </button>
              </div>
            )}
          </article>
        </div>
      )}

      <dialog
        ref={addressDialogRef}
        className="buy-address-dialog"
        aria-labelledby="address-modal-title"
        onClose={() => setIsAddressModalOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setIsAddressModalOpen(false)
          }
        }}
      >
        <section className="buy-address-modal">
          <div className="dashboard-form-heading">
            <div>
              <h2 id="address-modal-title">Delivery &amp; Contact Address</h2>
              <p className="section-intro">
                Packets will be dispatched to this address via {DISPATCH_METHOD_LABEL}.
              </p>
            </div>
            <button
              type="button"
              className="dashboard-secondary-button"
              onClick={() => setIsAddressModalOpen(false)}
            >
              Close
            </button>
          </div>

          <form className="contact-form" onSubmit={handleSaveAddress}>
            <div className="contact-form-row">
              <div className="contact-field">
                <label htmlFor="modal-buy-name">Full name</label>
                <input
                  id="modal-buy-name"
                  type="text"
                  maxLength={100}
                  placeholder="Enter full name"
                  value={addressDraft.buyerName}
                  onChange={(event) => updateAddressDraft('buyerName', event.target.value)}
                  required
                />
              </div>
              <div className="contact-field">
                <label htmlFor="modal-buy-phone">Phone number</label>
                <input
                  id="modal-buy-phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="+919876543210"
                  pattern="\+?[0-9]{7,15}"
                  value={addressDraft.phone}
                  onChange={(event) => updateAddressDraft('phone', event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="contact-form-row">
              <div className="contact-field">
                <label htmlFor="modal-buy-email">Email address</label>
                <input
                  id="modal-buy-email"
                  type="email"
                  maxLength={254}
                  placeholder="you@example.com"
                  value={addressDraft.email}
                  onChange={(event) => updateAddressDraft('email', event.target.value)}
                  required
                />
              </div>
              <div className="contact-field">
                <label htmlFor="modal-buy-business">
                  {orderType === 'bulk'
                    ? 'Shop / Distributor name'
                    : 'Business name (optional)'}
                </label>
                <input
                  id="modal-buy-business"
                  type="text"
                  maxLength={120}
                  placeholder={orderType === 'bulk' ? 'e.g. City Auto Traders' : 'Optional'}
                  value={addressDraft.businessName}
                  onChange={(event) => updateAddressDraft('businessName', event.target.value)}
                  required={orderType === 'bulk'}
                />
              </div>
            </div>

            <div className="contact-form-row">
              <div className="contact-field">
                <label htmlFor="modal-buy-city">City</label>
                <input
                  id="modal-buy-city"
                  type="text"
                  maxLength={80}
                  placeholder="Enter city"
                  value={addressDraft.city}
                  onChange={(event) => updateAddressDraft('city', event.target.value)}
                  required
                />
              </div>
              <div className="contact-field">
                <label htmlFor="modal-buy-pincode">PIN code</label>
                <input
                  id="modal-buy-pincode"
                  type="text"
                  maxLength={12}
                  placeholder="e.g. 411001"
                  value={addressDraft.pincode}
                  onChange={(event) => updateAddressDraft('pincode', event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="contact-field">
              <label htmlFor="modal-buy-address">Delivery address</label>
              <textarea
                id="modal-buy-address"
                rows="2"
                maxLength={300}
                placeholder="House / shop no., street, landmark..."
                value={addressDraft.deliveryAddress}
                onChange={(event) => updateAddressDraft('deliveryAddress', event.target.value)}
                required
              />
            </div>

            {addressModalFeedback && (
              <p className="feedback error" role="alert">
                {addressModalFeedback}
              </p>
            )}

            <div className="buy-address-modal-actions">
              <button
                type="button"
                className="features-secondary-cta"
                onClick={() => setIsAddressModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="contact-submit-button">
                Save Address
              </button>
            </div>
          </form>
        </section>
      </dialog>
    </section>
  )
}

export default BuyPage
