import { useEffect, useId, useRef, useState } from 'react'
import { categories } from '../constants/categories.js'
import { UPI_ID_PATTERN, verifyUpiIdFormat } from '../utils/upi.js'
import {
  WEEK_DAYS,
  createEmptyDay,
  createEmptyWeeklySchedule,
  formatDuration,
  getDayTotalMinutes,
  getWeekTotalMinutes,
  hasAnySchedule,
  normalizeWeeklySchedule,
} from '../constants/schedule.js'
import {
  activateAccount,
  getLocationCatalog,
  getTalukasByDistrict,
  lookupPincode,
} from '../services/accountApi.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^\+?[0-9]{7,15}$/
const PINCODE_PATTERN = /^\d{6}$/
const PHONE_FORMAT_ERROR = 'Enter right format number (7–15 digits, e.g. +919876543210).'

function getPhoneLiveError(rawValue, required = false) {
  const value = String(rawValue || '').trim()
  if (!value) {
    return required ? 'Enter contact number.' : ''
  }
  if (!PHONE_PATTERN.test(value)) {
    return PHONE_FORMAT_ERROR
  }
  return ''
}

function validateRecordFields({ details, email, isVehicle, isDoctor }) {
  const errors = {}
  const trimmedEmail = String(email || '').trim()
  if (!trimmedEmail || trimmedEmail.length > 254 || !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address.'
  }
  if (!details.ownerName.trim()) {
    errors.ownerName = 'Enter owner name.'
  }
  const contactErr = getPhoneLiveError(details.contactNumber, true)
  if (contactErr) {
    errors.contactNumber = contactErr
  }
  const emergencyErr = getPhoneLiveError(details.emergencyNumber, false)
  if (emergencyErr) {
    errors.emergencyNumber = emergencyErr
  }
  if (!PINCODE_PATTERN.test(details.pincode.trim())) {
    errors.pincode = 'Enter a valid 6-digit PIN code.'
  }
  if (!details.state.trim()) {
    errors.state = 'Select a state.'
  }
  if (!details.district.trim()) {
    errors.district = 'Select a district.'
  }
  if (!details.taluka.trim()) {
    errors.taluka = 'Select or enter taluka / tehsil.'
  }
  if (!details.addressLine.trim()) {
    errors.addressLine = 'Enter address line.'
  }
  if (isVehicle) {
    if (!details.vehicleNumber.trim()) {
      errors.vehicleNumber = 'Enter vehicle registration number.'
    }
  }
  if (isDoctor) {
    const websiteUrl = details.websiteUrl.trim()
    if (!websiteUrl) {
      errors.websiteUrl = 'Enter the doctor website URL.'
    } else {
      try {
        if (/^[a-z][a-z0-9+.-]*:/i.test(websiteUrl) && !/^https?:\/\//i.test(websiteUrl)) {
          throw new Error('invalid protocol')
        }
        const parsed = new URL(/^https?:\/\//i.test(websiteUrl) ? websiteUrl : `https://${websiteUrl}`)
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
          errors.websiteUrl = 'Enter a valid public doctor website URL.'
        }
      } catch {
        errors.websiteUrl = 'Enter a valid doctor website URL.'
      }
    }
  }
  if (['property', 'house', 'shop'].includes(details.category)) {
    const wa = (details.whatsappNumber || '').trim()
    if (wa && !/^\+?[0-9]{7,15}$/.test(wa)) {
      errors.whatsappNumber = 'Enter a valid WhatsApp number (7 to 15 digits, optional +).'
    }
    const checkOptionalUrl = (value, field, label) => {
      const trimmed = (value || '').trim()
      if (!trimmed) return
      try {
        if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
          throw new Error('invalid protocol')
        }
        const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
          errors[field] = `Enter a valid ${label} URL.`
        }
      } catch {
        errors[field] = `Enter a valid ${label} URL.`
      }
    }
    checkOptionalUrl(details.instagramUrl, 'instagramUrl', 'Instagram')
    checkOptionalUrl(details.facebookUrl, 'facebookUrl', 'Facebook')
    checkOptionalUrl(details.googleReviewUrl, 'googleReviewUrl', 'Google Review')
    checkOptionalUrl(details.websiteUrl, 'websiteUrl', 'website')
    const upi = (details.upiId || '').trim()
    if (upi && !UPI_ID_PATTERN.test(upi)) {
      errors.upiId = 'Enter a valid UPI ID (for example, yourupi@okaxis).'
    }
    if (upi && !(details.upiName || '').trim()) {
      errors.upiName = 'Enter the UPI payee / shop name.'
    }
  }
  return errors
}

const initialDetails = {
  category: '',
  ownerName: '',
  contactNumber: '',
  emergencyNumber: '',
  vehicleNumber: '',
  propertyNumber: '',
  addressLine: '',
  state: '',
  district: '',
  taluka: '',
  pincode: '',
  locationUrl: '',
  instagramUrl: '',
  facebookUrl: '',
  whatsappNumber: '',
  googleReviewUrl: '',
  upiId: '',
  upiName: '',
  websiteUrl: '',
  hideAddress: false,
}

function RecordForm({ initialAccount, mode = 'edit', onSaved }) {
  const isActivation = mode === 'activate'
  const serialNumber = initialAccount?.serialNumber || ''
  const [email, setEmail] = useState(initialAccount?.email || '')
  const [details, setDetails] = useState(() => (
    initialAccount
      ? {
          ...initialDetails,
          category:
            isActivation
              ? ''
              : initialAccount.category === 'car' || initialAccount.category === 'bike'
                ? 'vehicle'
                : initialAccount.category === 'house' || initialAccount.category === 'shop'
                  ? 'property'
                  : initialAccount.category || initialDetails.category,
          ownerName: initialAccount.ownerName || '',
          contactNumber: initialAccount.contactNumber || '',
          emergencyNumber: initialAccount.emergencyNumber || '',
          vehicleNumber: initialAccount.vehicleNumber || '',
          propertyNumber: initialAccount.propertyNumber || '',
          addressLine: initialAccount.addressLine || '',
          state: initialAccount.state || '',
          district: initialAccount.district || '',
          taluka: initialAccount.taluka || '',
          pincode: initialAccount.pincode || '',
          locationUrl: initialAccount.locationUrl || '',
          instagramUrl: initialAccount.instagramUrl || '',
          facebookUrl: initialAccount.facebookUrl || '',
          whatsappNumber: initialAccount.whatsappNumber || '',
          googleReviewUrl: initialAccount.googleReviewUrl || '',
          upiId: initialAccount.upiId || '',
          upiName: initialAccount.upiName || '',
          websiteUrl: initialAccount.websiteUrl || '',
          hideAddress: Boolean(initialAccount.hideAddress),
        }
      : initialDetails
  ))
  const [weeklySchedule, setWeeklySchedule] = useState(() =>
    normalizeWeeklySchedule(initialAccount?.weeklySchedule),
  )
  const [showSchedule, setShowSchedule] = useState(() =>
    hasAnySchedule(initialAccount?.weeklySchedule),
  )
  const [locationCatalog, setLocationCatalog] = useState({
    states: [],
    districtsByState: {},
    allDistricts: [],
  })
  const [talukaOptions, setTalukaOptions] = useState([])
  const [pincodeSuggestions, setPincodeSuggestions] = useState([])
  const [pincodesByTaluka, setPincodesByTaluka] = useState({})
  const [isManualTaluka, setIsManualTaluka] = useState(false)
  const [pincodeStatus, setPincodeStatus] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [upiStatus, setUpiStatus] = useState(null)
  const [message, setMessage] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const pincodeListId = useId()
  const pincodeAbortRef = useRef(null)
  const talukaAbortRef = useRef(null)
  const isVehicle = ['vehicle', 'car', 'bike'].includes(details.category)
  const isProperty = ['property', 'house', 'shop'].includes(details.category)
  const isDoctor = details.category === 'doctor'
  const weekTotalMinutes = getWeekTotalMinutes(weeklySchedule)
  const mondayHasTimes = getDayTotalMinutes(weeklySchedule[0]) > 0

  useEffect(() => {
    let active = true
    getLocationCatalog()
      .then((catalog) => {
        if (active && catalog) {
          setLocationCatalog({
            states: Array.isArray(catalog.states) ? catalog.states : [],
            districtsByState: catalog.districtsByState || {},
            allDistricts: Array.isArray(catalog.allDistricts) ? catalog.allDistricts : [],
          })
        }
      })
      .catch(() => {
        // Manual input remains available if catalog fails to load
      })

    return () => {
      active = false
      pincodeAbortRef.current?.abort()
      talukaAbortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    const initialDistrict = initialAccount?.district?.trim()
    if (!initialDistrict) {
      return undefined
    }
    const controller = new AbortController()
    getTalukasByDistrict(initialDistrict, initialAccount?.state || '', controller.signal)
      .then((result) => {
        setTalukaOptions(Array.isArray(result?.talukas) ? result.talukas : [])
        setPincodeSuggestions(Array.isArray(result?.pincodes) ? result.pincodes : [])
        setPincodesByTaluka(result?.pincodesByTaluka || {})
      })
      .catch(() => {
        // Ignore background prefill errors
      })
    return () => controller.abort()
  }, [initialAccount?.district, initialAccount?.state])

  const stateList =
    details.state && !locationCatalog.states.includes(details.state)
      ? [details.state, ...locationCatalog.states]
      : locationCatalog.states

  const districtEntries = details.state
    ? (locationCatalog.districtsByState[details.state] || []).map((districtName) => ({
        district: districtName,
        state: details.state,
      }))
    : locationCatalog.allDistricts

  const districtOptions =
    details.district &&
    !districtEntries.some((entry) => entry.district === details.district)
      ? [{ district: details.district, state: details.state || '' }, ...districtEntries]
      : districtEntries

  const effectiveTalukaOptions =
    details.taluka &&
    talukaOptions.length > 0 &&
    !talukaOptions.includes(details.taluka)
      ? [details.taluka, ...talukaOptions]
      : talukaOptions

  const activePincodeSuggestions =
    details.taluka && Array.isArray(pincodesByTaluka[details.taluka]) && pincodesByTaluka[details.taluka].length > 0
      ? pincodesByTaluka[details.taluka]
      : pincodeSuggestions

  function findStateForDistrict(districtName) {
    const match = locationCatalog.allDistricts.find(
      (entry) => entry.district.toLowerCase() === String(districtName || '').toLowerCase(),
    )
    return match?.state || ''
  }

  async function loadTalukasForDistrict(districtName, stateName) {
    talukaAbortRef.current?.abort()
    if (!districtName) {
      setTalukaOptions([])
      setPincodeSuggestions([])
      setPincodesByTaluka({})
      return
    }
    const controller = new AbortController()
    talukaAbortRef.current = controller
    try {
      const result = await getTalukasByDistrict(districtName, stateName, controller.signal)
      if (talukaAbortRef.current !== controller) {
        return
      }
      setTalukaOptions(Array.isArray(result?.talukas) ? result.talukas : [])
      setPincodeSuggestions(Array.isArray(result?.pincodes) ? result.pincodes : [])
      setPincodesByTaluka(result?.pincodesByTaluka || {})
    } catch {
      // Keep manual taluka entry usable if request fails
    }
  }

  function handleStateChange(event) {
    const nextState = event.target.value
    talukaAbortRef.current?.abort()
    setDetails((current) => ({
      ...current,
      state: nextState,
      district: '',
      taluka: '',
    }))
    setFieldErrors((current) => ({
      ...current,
      state: '',
      district: '',
      taluka: '',
    }))
    setTalukaOptions([])
    setPincodeSuggestions([])
    setPincodesByTaluka({})
    setIsManualTaluka(false)
    setPincodeStatus(null)
    setMessage(null)
  }

  function handleDistrictChange(event) {
    const nextDistrict = event.target.value
    const resolvedState = details.state || findStateForDistrict(nextDistrict)
    setDetails((current) => ({
      ...current,
      state: resolvedState,
      district: nextDistrict,
      taluka: '',
    }))
    setFieldErrors((current) => ({
      ...current,
      state: '',
      district: '',
      taluka: '',
    }))
    setIsManualTaluka(false)
    setPincodeStatus(null)
    setMessage(null)
    loadTalukasForDistrict(nextDistrict, resolvedState)
  }

  function handleTalukaSelectChange(event) {
    const value = event.target.value
    setMessage(null)
    if (value === '__manual__') {
      setIsManualTaluka(true)
      setDetails((current) => ({ ...current, taluka: '' }))
      return
    }
    setIsManualTaluka(false)
    const matchingPincodes = pincodesByTaluka[value] || []
    setDetails((current) => ({
      ...current,
      taluka: value,
      pincode: !current.pincode && matchingPincodes.length === 1 ? matchingPincodes[0] : current.pincode,
    }))
    setFieldErrors((current) => ({
      ...current,
      taluka: '',
      ...(!details.pincode && matchingPincodes.length === 1 ? { pincode: '' } : {}),
    }))
  }

  async function handlePincodeChange(event) {
    const digitsOnly = event.target.value.replace(/\D/g, '').slice(0, 6)
    setDetails((current) => ({ ...current, pincode: digitsOnly }))
    setFieldErrors((current) => ({ ...current, pincode: '' }))
    setMessage(null)

    if (digitsOnly.length < 6) {
      pincodeAbortRef.current?.abort()
      setPincodeStatus(null)
      return
    }

    pincodeAbortRef.current?.abort()
    const controller = new AbortController()
    pincodeAbortRef.current = controller
    setPincodeStatus({ type: 'loading', text: 'Looking up PIN code…' })

    try {
      const result = await lookupPincode(digitsOnly, controller.signal)
      if (pincodeAbortRef.current !== controller) {
        return
      }
      const nextTalukas = Array.isArray(result.talukasInDistrict) ? result.talukasInDistrict : []
      const nextTaluka = result.taluka || nextTalukas[0] || ''
      setTalukaOptions(nextTalukas)
      setPincodeSuggestions(
        Array.isArray(result.pincodesInDistrict) ? result.pincodesInDistrict : [digitsOnly],
      )
      setPincodesByTaluka(result.pincodesByTaluka || {})
      setIsManualTaluka(false)
      setDetails((current) => ({
        ...current,
        pincode: digitsOnly,
        state: result.state || current.state,
        district: result.district || current.district,
        taluka: nextTaluka || current.taluka,
      }))
      setFieldErrors((current) => ({
        ...current,
        pincode: '',
        state: '',
        district: '',
        taluka: '',
      }))
      setPincodeStatus(null)
    } catch (error) {
      if (error?.name === 'AbortError' || pincodeAbortRef.current !== controller) {
        return
      }
      setPincodeStatus({
        type: 'error',
        text: 'PIN code not found — please select State, District & Taluka manually.',
      })
    }
  }

  function updateDetail(event) {
    const { name, type, value, checked } = event.target
    const nextValue = type === 'checkbox' ? checked : value
    setDetails((current) => ({ ...current, [name]: nextValue }))
    setFieldErrors((current) => {
      if (name === 'contactNumber' || name === 'emergencyNumber') {
        const trimmed = String(nextValue).trim()
        const hasBadChars = /[^0-9+]/.test(trimmed) || (trimmed.indexOf('+', 1) !== -1)
        const nextErr =
          hasBadChars || trimmed.length > 15
            ? PHONE_FORMAT_ERROR
            : PHONE_PATTERN.test(trimmed) || !trimmed
              ? ''
              : current[name]
        return nextErr === current[name] ? current : { ...current, [name]: nextErr }
      }
      return current[name] ? { ...current, [name]: '' } : current
    })
    setMessage(null)
  }

  function handlePhoneBlur(event) {
    const { name, value } = event.target
    const err = getPhoneLiveError(value, name === 'contactNumber')
    setFieldErrors((current) => ({ ...current, [name]: err }))
  }

  function updateScheduleSlot(dayKey, field, value) {
    setWeeklySchedule((current) =>
      current.map((entry) => (entry.day === dayKey ? { ...entry, [field]: value } : entry)),
    )
    setMessage(null)
  }

  function handleCopyMondayToAll() {
    const monday = weeklySchedule[0]
    if (!monday) {
      return
    }
    setWeeklySchedule((current) =>
      current.map((entry) => ({
        ...entry,
        morningOpen: monday.morningOpen,
        morningClose: monday.morningClose,
        eveningOpen: monday.eveningOpen,
        eveningClose: monday.eveningClose,
      })),
    )
    setMessage(null)
  }

  function handleClearDay(dayKey) {
    setWeeklySchedule((current) =>
      current.map((entry) => (entry.day === dayKey ? createEmptyDay(dayKey) : entry)),
    )
    setMessage(null)
  }

  function handleClearSchedule() {
    setWeeklySchedule(createEmptyWeeklySchedule())
    setMessage(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!details.category) {
      const error = 'Select what this CO ID is for.'
      setFieldErrors({ category: error })
      setMessage({ type: 'error', text: error })
      event.currentTarget.querySelector('#category')?.focus()
      return
    }
    const validationErrors = validateRecordFields({ details, email, isVehicle, isDoctor })
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors)
      const firstError = Object.values(validationErrors)[0]
      setMessage({ type: 'error', text: firstError })
      const firstInvalid = event.currentTarget.querySelector('[aria-invalid="true"]')
      if (firstInvalid && typeof firstInvalid.focus === 'function') {
        firstInvalid.focus()
      }
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)
    setMessage(null)

    try {
      const accountDetails = {
        ...details,
        serialNumber: serialNumber.trim(),
        email: email.trim(),
        ownerName: details.ownerName.trim(),
        contactNumber: details.contactNumber.trim(),
        emergencyNumber: details.emergencyNumber.trim(),
        vehicleNumber: details.vehicleNumber.trim(),
        propertyNumber: details.propertyNumber.trim(),
        addressLine: details.addressLine.trim(),
        state: details.state.trim(),
        district: details.district.trim(),
        taluka: details.taluka.trim(),
        pincode: details.pincode.trim(),
        locationUrl: details.locationUrl.trim(),
        instagramUrl: isProperty ? details.instagramUrl.trim() : '',
        facebookUrl: isProperty ? details.facebookUrl.trim() : '',
        whatsappNumber: isProperty ? details.whatsappNumber.replace(/[\s()-]/g, '').trim() : '',
        googleReviewUrl: isProperty ? details.googleReviewUrl.trim() : '',
        upiId: isProperty ? details.upiId.trim() : '',
        upiName: isProperty && details.upiId.trim() ? details.upiName.trim() : '',
        websiteUrl: isDoctor || isProperty ? details.websiteUrl.trim() : '',
        hideAddress: Boolean(details.hideAddress),
        weeklySchedule:
          !isVehicle && showSchedule && hasAnySchedule(weeklySchedule) ? weeklySchedule : undefined,
      }
      const result = await activateAccount(initialAccount.serialNumber, accountDetails)

      setMessage({
        type: 'success',
        text: `CO ID ${result.account.serialNumber} is now active.`,
      })
      onSaved?.(result.account, 'activated')
    } catch (error) {
      setMessage({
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

  return (
    <section aria-labelledby="record-form-title">
      <h2 id="record-form-title">
        {isActivation ? 'Add your details to activate this CO ID' : 'Edit account details'}
      </h2>

      <form
        className={`record-form${details.category ? '' : ' category-unselected'}`}
        noValidate
        onSubmit={handleSubmit}
      >
        {!isActivation && (
          <div className="field field-full">
            <label htmlFor="serial-number">CO ID</label>
            <input
              id="serial-number"
              name="serialNumber"
              type="text"
              value={serialNumber}
              disabled
              readOnly
              aria-readonly="true"
            />
          </div>
        )}

        <div className="field category-selector">
          <label htmlFor="category">This CO ID is for</label>
          <select
            id="category"
            name="category"
            value={details.category}
            onChange={updateDetail}
            className={fieldErrors.category ? 'is-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.category)}
            required
          >
            <option value="" disabled>
              Select a record type
            </option>
            {categories.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
          {fieldErrors.category && (
            <span className="field-error" role="alert">
              {fieldErrors.category}
            </span>
          )}
        </div>

        {!details.category && (
          <p className="field-hint field-full category-hint">
            Select a record type to see the details needed for this CO ID.
          </p>
        )}

        <div className="field">
          <label htmlFor="owner-email">Email address</label>
          <input
            id="owner-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            className={fieldErrors.email ? 'is-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.email)}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              setFieldErrors((current) => (current.email ? { ...current, email: '' } : current))
              setMessage(null)
            }}
            required
          />
          {fieldErrors.email && (
            <span className="field-error" role="alert">
              {fieldErrors.email}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="owner-name">Owner name</label>
          <input
            id="owner-name"
            name="ownerName"
            type="text"
            autoComplete="name"
            maxLength={100}
            className={fieldErrors.ownerName ? 'is-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.ownerName)}
            value={details.ownerName}
            onChange={updateDetail}
            required
          />
          {fieldErrors.ownerName && (
            <span className="field-error" role="alert">
              {fieldErrors.ownerName}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="contact-number">Contact number</label>
          <input
            id="contact-number"
            name="contactNumber"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+919876543210"
            className={fieldErrors.contactNumber ? 'is-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.contactNumber)}
            value={details.contactNumber}
            onChange={updateDetail}
            onBlur={handlePhoneBlur}
            required
          />
          {fieldErrors.contactNumber && (
            <span className="field-error" role="alert">
              {fieldErrors.contactNumber}
            </span>
          )}
        </div>

        <div className="field field-full">
          <label htmlFor="emergency-number">Emergency contact number (optional)</label>
          <input
            id="emergency-number"
            name="emergencyNumber"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+919876543210"
            className={fieldErrors.emergencyNumber ? 'is-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.emergencyNumber)}
            value={details.emergencyNumber}
            onChange={updateDetail}
            onBlur={handlePhoneBlur}
          />
          {fieldErrors.emergencyNumber ? (
            <span className="field-error" role="alert">
              {fieldErrors.emergencyNumber}
            </span>
          ) : (
            <span className="field-hint is-warning">Call only in emergency</span>
          )}
        </div>

        {isVehicle ? (
          <div className="field field-full">
            <label htmlFor="vehicle-number">Vehicle registration number</label>
            <input
              id="vehicle-number"
              name="vehicleNumber"
              type="text"
              maxLength={30}
              placeholder="e.g. MH12AB1234"
              className={fieldErrors.vehicleNumber ? 'is-invalid' : undefined}
              aria-invalid={Boolean(fieldErrors.vehicleNumber)}
              value={details.vehicleNumber}
              onChange={updateDetail}
              required
            />
            {fieldErrors.vehicleNumber && (
              <span className="field-error" role="alert">
                {fieldErrors.vehicleNumber}
              </span>
            )}
          </div>
        ) : (
          <>
            <div className="field field-full">
              <label htmlFor="location-url">Google Maps Embed URL or link (optional)</label>
              <input
                id="location-url"
                name="locationUrl"
                type="text"
                inputMode="url"
                autoComplete="url"
                maxLength={2000}
                placeholder='Paste Google Maps "Embed a map" link or <iframe> code'
                value={details.locationUrl}
                onChange={updateDetail}
              />
            </div>
            {isProperty && (
              <>
                <div className="field">
                  <label htmlFor="instagram-url">Instagram URL (optional)</label>
                  <input
                    id="instagram-url"
                    name="instagramUrl"
                    type="text"
                    inputMode="url"
                    autoComplete="url"
                    maxLength={2000}
                    placeholder="https://instagram.com/yourpage"
                    className={fieldErrors.instagramUrl ? 'is-invalid' : undefined}
                    aria-invalid={Boolean(fieldErrors.instagramUrl)}
                    value={details.instagramUrl}
                    onChange={updateDetail}
                  />
                  {fieldErrors.instagramUrl && (
                    <span className="field-error" role="alert">
                      {fieldErrors.instagramUrl}
                    </span>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="facebook-url">Facebook URL (optional)</label>
                  <input
                    id="facebook-url"
                    name="facebookUrl"
                    type="text"
                    inputMode="url"
                    autoComplete="url"
                    maxLength={2000}
                    placeholder="https://facebook.com/yourpage"
                    className={fieldErrors.facebookUrl ? 'is-invalid' : undefined}
                    aria-invalid={Boolean(fieldErrors.facebookUrl)}
                    value={details.facebookUrl}
                    onChange={updateDetail}
                  />
                  {fieldErrors.facebookUrl && (
                    <span className="field-error" role="alert">
                      {fieldErrors.facebookUrl}
                    </span>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="whatsapp-number">WhatsApp number (optional)</label>
                  <input
                    id="whatsapp-number"
                    name="whatsappNumber"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={16}
                    placeholder="+919876543210"
                    className={fieldErrors.whatsappNumber ? 'is-invalid' : undefined}
                    aria-invalid={Boolean(fieldErrors.whatsappNumber)}
                    value={details.whatsappNumber}
                    onChange={updateDetail}
                    onBlur={handlePhoneBlur}
                  />
                  {fieldErrors.whatsappNumber ? (
                    <span className="field-error" role="alert">
                      {fieldErrors.whatsappNumber}
                    </span>
                  ) : (
                    <span className="field-hint">
                      10-digit numbers auto-add +91 for WhatsApp.
                    </span>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="google-review-url">Google Review URL (optional)</label>
                  <input
                    id="google-review-url"
                    name="googleReviewUrl"
                    type="text"
                    inputMode="url"
                    autoComplete="url"
                    maxLength={2000}
                    placeholder="https://g.page/r/your-review-link"
                    className={fieldErrors.googleReviewUrl ? 'is-invalid' : undefined}
                    aria-invalid={Boolean(fieldErrors.googleReviewUrl)}
                    value={details.googleReviewUrl}
                    onChange={updateDetail}
                  />
                  {fieldErrors.googleReviewUrl && (
                    <span className="field-error" role="alert">
                      {fieldErrors.googleReviewUrl}
                    </span>
                  )}
                </div>
                <div className="field field-full">
                  <label htmlFor="property-website">Website URL (optional)</label>
                  <input
                    id="property-website"
                    name="websiteUrl"
                    type="text"
                    inputMode="url"
                    autoComplete="url"
                    maxLength={2000}
                    placeholder="https://example.com"
                    className={fieldErrors.websiteUrl ? 'is-invalid' : undefined}
                    aria-invalid={Boolean(fieldErrors.websiteUrl)}
                    value={details.websiteUrl}
                    onChange={updateDetail}
                  />
                  {fieldErrors.websiteUrl && (
                    <span className="field-error" role="alert">
                      {fieldErrors.websiteUrl}
                    </span>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="upi-id">UPI ID (optional)</label>
                  <div className="upi-verify-row">
                    <input
                      id="upi-id"
                      name="upiId"
                      type="text"
                      autoCapitalize="none"
                      autoCorrect="off"
                      maxLength={100}
                      placeholder="yourupi@okaxis"
                      className={fieldErrors.upiId ? 'is-invalid' : undefined}
                      aria-invalid={Boolean(fieldErrors.upiId)}
                      value={details.upiId}
                      onChange={(event) => {
                        updateDetail(event)
                        setUpiStatus(null)
                      }}
                    />
                    <button
                      type="button"
                      className="upi-verify-btn"
                      onClick={() => setUpiStatus(verifyUpiIdFormat(details.upiId))}
                    >
                      Verify
                    </button>
                  </div>
                  {fieldErrors.upiId ? (
                    <span className="field-error" role="alert">
                      {fieldErrors.upiId}
                    </span>
                  ) : upiStatus ? (
                    <span
                      className={`field-hint is-${upiStatus.status === 'error' ? 'warning' : upiStatus.status}`}
                      role="status"
                    >
                      {upiStatus.message}
                    </span>
                  ) : (
                    <span className="field-hint">
                      Checks format &amp; known bank handle locally.
                    </span>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="upi-name">
                    UPI Payee / Shop Name{details.upiId.trim() ? ' (required)' : ' (optional)'}
                  </label>
                  <input
                    id="upi-name"
                    name="upiName"
                    type="text"
                    maxLength={100}
                    placeholder="My Shop"
                    className={fieldErrors.upiName ? 'is-invalid' : undefined}
                    aria-invalid={Boolean(fieldErrors.upiName)}
                    value={details.upiName}
                    onChange={updateDetail}
                    required={Boolean(details.upiId.trim())}
                  />
                  {fieldErrors.upiName && (
                    <span className="field-error" role="alert">
                      {fieldErrors.upiName}
                    </span>
                  )}
                </div>
              </>
            )}
            {isDoctor && (
              <div className="field field-full">
                <label htmlFor="doctor-website">Official doctor or clinic website (required)</label>
                <input
                  id="doctor-website"
                  name="websiteUrl"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  maxLength={2000}
                  placeholder="https://example.com"
                  className={fieldErrors.websiteUrl ? 'is-invalid' : undefined}
                  aria-invalid={Boolean(fieldErrors.websiteUrl)}
                  value={details.websiteUrl}
                  onChange={updateDetail}
                  required
                />
                {fieldErrors.websiteUrl && (
                  <span className="field-error" role="alert">
                    {fieldErrors.websiteUrl}
                  </span>
                )}
              </div>
            )}
            <div className="field field-full">
              <label className="privacy-toggle-card" htmlFor="show-schedule-toggle">
                <input
                  id="show-schedule-toggle"
                  name="showSchedule"
                  type="checkbox"
                  checked={showSchedule}
                  onChange={(event) => setShowSchedule(event.target.checked)}
                />
                <span className="privacy-toggle-copy">
                  <strong>Show weekly opening hours</strong>
                  <span>
                    Turn on to add opening hours. Visitors will only see hours if you enable this
                    and enter times.
                  </span>
                </span>
              </label>
            </div>
            {showSchedule && (
            <div className="field field-full">
              <div className="schedule-editor-header">
                <div>
                  <span className="schedule-editor-title">Weekly opening hours (optional)</span>
                  <span className="schedule-editor-subtitle">
                    {weekTotalMinutes > 0
                      ? `Total open time: ${formatDuration(weekTotalMinutes)} / week`
                      : 'Add morning and evening times for each day'}
                  </span>
                </div>
                <div className="schedule-editor-actions">
                  <button
                    className="schedule-helper-button"
                    type="button"
                    onClick={handleCopyMondayToAll}
                    disabled={!mondayHasTimes}
                  >
                    Copy Monday to all
                  </button>
                  {hasAnySchedule(weeklySchedule) && (
                    <button
                      className="schedule-helper-button danger"
                      type="button"
                      onClick={handleClearSchedule}
                    >
                      Clear all
                    </button>
                  )}
                </div>
              </div>
              <div className="schedule-editor-wrap">
                <table className="schedule-input-table">
                  <thead>
                    <tr>
                      <th scope="col">Day</th>
                      <th scope="col">Morning (On / Off)</th>
                      <th scope="col">Evening (On / Off)</th>
                      <th scope="col">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {WEEK_DAYS.map((dayInfo, index) => {
                      const entry = weeklySchedule[index]
                      const dayMinutes = getDayTotalMinutes(entry)
                      const hasDaySlots = Boolean(
                        entry.morningOpen ||
                          entry.morningClose ||
                          entry.eveningOpen ||
                          entry.eveningClose,
                      )
                      return (
                        <tr key={dayInfo.key}>
                          <td className="schedule-day-cell">{dayInfo.shortLabel}</td>
                          <td>
                            <div className="schedule-time-pair">
                              <input
                                type="time"
                                aria-label={`${dayInfo.label} morning open time`}
                                value={entry.morningOpen}
                                onChange={(event) =>
                                  updateScheduleSlot(
                                    dayInfo.key,
                                    'morningOpen',
                                    event.target.value,
                                  )
                                }
                              />
                              <span aria-hidden="true">–</span>
                              <input
                                type="time"
                                aria-label={`${dayInfo.label} morning close time`}
                                value={entry.morningClose}
                                onChange={(event) =>
                                  updateScheduleSlot(
                                    dayInfo.key,
                                    'morningClose',
                                    event.target.value,
                                  )
                                }
                              />
                            </div>
                          </td>
                          <td>
                            <div className="schedule-time-pair">
                              <input
                                type="time"
                                aria-label={`${dayInfo.label} evening open time`}
                                value={entry.eveningOpen}
                                onChange={(event) =>
                                  updateScheduleSlot(
                                    dayInfo.key,
                                    'eveningOpen',
                                    event.target.value,
                                  )
                                }
                              />
                              <span aria-hidden="true">–</span>
                              <input
                                type="time"
                                aria-label={`${dayInfo.label} evening close time`}
                                value={entry.eveningClose}
                                onChange={(event) =>
                                  updateScheduleSlot(
                                    dayInfo.key,
                                    'eveningClose',
                                    event.target.value,
                                  )
                                }
                              />
                            </div>
                          </td>
                          <td className="schedule-total-cell">
                            <span
                              className={`schedule-duration ${dayMinutes === 0 ? 'closed' : ''}`}
                            >
                              {formatDuration(dayMinutes, 'Closed')}
                            </span>
                            {hasDaySlots && (
                              <button
                                className="schedule-clear-day"
                                type="button"
                                onClick={() => handleClearDay(dayInfo.key)}
                                aria-label={`Clear ${dayInfo.label} hours`}
                                title={`Clear ${dayInfo.label}`}
                              >
                                ×
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            )}
          </>
        )}

        <div className="field">
          <label htmlFor="location-pincode">PIN code</label>
          <input
            id="location-pincode"
            name="pincode"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            list={activePincodeSuggestions.length > 0 ? pincodeListId : undefined}
            placeholder="6-digit PIN code (auto-fills location)"
            maxLength={6}
            className={fieldErrors.pincode ? 'is-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.pincode)}
            value={details.pincode}
            onChange={handlePincodeChange}
            required
          />
          {activePincodeSuggestions.length > 0 && (
            <datalist id={pincodeListId}>
              {activePincodeSuggestions.slice(0, 50).map((pin) => (
                <option key={pin} value={pin} />
              ))}
            </datalist>
          )}
          {fieldErrors.pincode ? (
            <span className="field-error" role="alert">
              {fieldErrors.pincode}
            </span>
          ) : pincodeStatus ? (
            <span className={`field-hint is-${pincodeStatus.type}`} role="status">
              {pincodeStatus.text}
            </span>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="location-state">State</label>
          <select
            id="location-state"
            name="state"
            className={fieldErrors.state ? 'is-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.state)}
            value={details.state}
            onChange={handleStateChange}
            required
          >
            <option value="">All states &amp; UTs</option>
            {stateList.map((stateName) => (
              <option key={stateName} value={stateName}>
                {stateName}
              </option>
            ))}
          </select>
          {fieldErrors.state && (
            <span className="field-error" role="alert">
              {fieldErrors.state}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="location-district">District</label>
          <select
            id="location-district"
            name="district"
            className={fieldErrors.district ? 'is-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.district)}
            value={details.district}
            onChange={handleDistrictChange}
            required
          >
            <option value="">
              {details.state
                ? `Select district in ${details.state}`
                : 'Select district (all states)'}
            </option>
            {districtOptions.map((entry) => (
              <option key={`${entry.state}-${entry.district}`} value={entry.district}>
                {details.state ? entry.district : `${entry.district} (${entry.state})`}
              </option>
            ))}
          </select>
          {fieldErrors.district && (
            <span className="field-error" role="alert">
              {fieldErrors.district}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="location-taluka">Taluka / Tehsil</label>
          {effectiveTalukaOptions.length > 0 && !isManualTaluka ? (
            <select
              id="location-taluka"
              name="taluka"
              className={fieldErrors.taluka ? 'is-invalid' : undefined}
              aria-invalid={Boolean(fieldErrors.taluka)}
              value={details.taluka}
              onChange={handleTalukaSelectChange}
              required
            >
              <option value="">Select taluka</option>
              {effectiveTalukaOptions.map((talukaName) => (
                <option key={talukaName} value={talukaName}>
                  {talukaName}
                </option>
              ))}
              <option value="__manual__">Other (type manually)…</option>
            </select>
          ) : (
            <div className="taluka-manual-wrap">
              <input
                id="location-taluka"
                name="taluka"
                type="text"
                maxLength={100}
                placeholder={
                  details.district
                    ? 'Enter taluka / tehsil name'
                    : 'Select district first or type taluka'
                }
                className={fieldErrors.taluka ? 'is-invalid' : undefined}
                aria-invalid={Boolean(fieldErrors.taluka)}
                value={details.taluka}
                onChange={updateDetail}
                required
              />
              {effectiveTalukaOptions.length > 0 && isManualTaluka && (
                <button
                  type="button"
                  className="taluka-toggle-button"
                  onClick={() => setIsManualTaluka(false)}
                >
                  Choose from list
                </button>
              )}
            </div>
          )}
          {fieldErrors.taluka && (
            <span className="field-error" role="alert">
              {fieldErrors.taluka}
            </span>
          )}
        </div>

        <div className="field field-full">
          <label htmlFor="location-address-line">Address line</label>
          <input
            id="location-address-line"
            name="addressLine"
            type="text"
            autoComplete="street-address"
            maxLength={200}
            placeholder="House/Flat, Society, Street or Landmark"
            className={fieldErrors.addressLine ? 'is-invalid' : undefined}
            aria-invalid={Boolean(fieldErrors.addressLine)}
            value={details.addressLine}
            onChange={updateDetail}
            required
          />
          {fieldErrors.addressLine && (
            <span className="field-error" role="alert">
              {fieldErrors.addressLine}
            </span>
          )}
        </div>

        <div className="field field-full">
          <label className="privacy-toggle-card" htmlFor="hide-address-toggle">
            <input
              id="hide-address-toggle"
              name="hideAddress"
              type="checkbox"
              checked={Boolean(details.hideAddress)}
              onChange={updateDetail}
            />
            <span className="privacy-toggle-copy">
              <strong>Hide address on public lookup page</strong>
              <span>
                Your full address is saved securely with Connect, but visitors scanning your QR or
                CO ID will not see your address or location map.
              </span>
            </span>
          </label>
        </div>

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? isActivation ? 'Activating…' : 'Saving details…'
            : isActivation ? 'Activate serial' : 'Save owner details'}
          {!isSubmitting && <span aria-hidden="true">→</span>}
        </button>
      </form>

      {message && (
        <p className={`feedback ${message.type}`} role="status" aria-live="polite">
          {message.text}
        </p>
      )}
    </section>
  )
}

export default RecordForm
