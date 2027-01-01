export const UPI_ID_PATTERN = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/

const KNOWN_UPI_HANDLES = new Map([
  ['okaxis', 'Google Pay (Axis Bank)'],
  ['okhdfcbank', 'Google Pay (HDFC Bank)'],
  ['okicici', 'Google Pay (ICICI Bank)'],
  ['oksbi', 'Google Pay (SBI)'],
  ['ybl', 'PhonePe (Yes Bank)'],
  ['ibl', 'PhonePe (ICICI Bank)'],
  ['axl', 'PhonePe (Axis Bank)'],
  ['paytm', 'Paytm'],
  ['ptyes', 'Paytm (Yes Bank)'],
  ['ptaxis', 'Paytm (Axis Bank)'],
  ['pthdfc', 'Paytm (HDFC Bank)'],
  ['ptsbi', 'Paytm (SBI)'],
  ['apl', 'Amazon Pay'],
  ['rapl', 'Amazon Pay'],
  ['upi', 'BHIM / NPCI'],
  ['sbi', 'SBI'],
  ['icici', 'ICICI Bank'],
  ['hdfcbank', 'HDFC Bank'],
  ['axisbank', 'Axis Bank'],
  ['axisb', 'Axis Bank'],
  ['kotak', 'Kotak Mahindra Bank'],
  ['kotak811', 'Kotak 811'],
  ['barodampay', 'Bank of Baroda'],
  ['bob', 'Bank of Baroda'],
  ['pnb', 'Punjab National Bank'],
  ['cnrb', 'Canara Bank'],
  ['indus', 'IndusInd Bank'],
  ['federal', 'Federal Bank'],
  ['fbl', 'Federal Bank'],
  ['idbi', 'IDBI Bank'],
  ['unionbankofindia', 'Union Bank of India'],
  ['uboi', 'Union Bank of India'],
  ['boi', 'Bank of India'],
  ['centralbank', 'Central Bank of India'],
  ['iob', 'Indian Overseas Bank'],
  ['indianbank', 'Indian Bank'],
  ['mahb', 'Bank of Maharashtra'],
  ['aubank', 'AU Small Finance Bank'],
  ['idfcfirst', 'IDFC FIRST Bank'],
  ['idfcbank', 'IDFC FIRST Bank'],
  ['yesbank', 'Yes Bank'],
  ['rbl', 'RBL Bank'],
  ['dbs', 'DBS Bank'],
  ['hsbc', 'HSBC'],
  ['citi', 'Citi Bank'],
  ['postbank', 'India Post Payments Bank'],
  ['airtel', 'Airtel Payments Bank'],
  ['airtelpaymentsbank', 'Airtel Payments Bank'],
  ['jio', 'JioPay'],
  ['jiopay', 'JioPay'],
  ['freecharge', 'Freecharge'],
  ['mobikwik', 'MobiKwik'],
  ['sliceaxis', 'Slice'],
  ['jupiteraxis', 'Jupiter'],
  ['fi', 'Fi Money'],
  ['fam', 'FamPay'],
  ['naviaxis', 'Navi'],
  ['superyes', 'super.money'],
  ['cred', 'CRED'],
])

/**
 * Checks UPI ID syntax and matches the @handle against known Indian PSP handles.
 * Note: This performs local format/PSP verification only — confirming the live
 * bank account holder name requires a paid gateway API (e.g., Razorpay/Cashfree/Setu).
 */
export function verifyUpiIdFormat(rawValue) {
  const trimmed = String(rawValue || '').trim().toLowerCase()
  if (!trimmed) {
    return { valid: false, status: 'error', message: 'Enter a UPI ID to verify.' }
  }
  if (!UPI_ID_PATTERN.test(trimmed)) {
    return {
      valid: false,
      status: 'error',
      message: 'Invalid format. Use name@bank (e.g., yourupi@okaxis).',
    }
  }
  const [, handle = ''] = trimmed.split('@')
  const provider = KNOWN_UPI_HANDLES.get(handle)
  if (provider) {
    return {
      valid: true,
      status: 'success',
      provider,
      message: `Valid format · ${provider} handle (@${handle}).`,
    }
  }
  return {
    valid: true,
    status: 'warning',
    provider: '',
    message: `Valid format, but @${handle} is an unrecognised PSP handle — double-check before saving.`,
  }
}
