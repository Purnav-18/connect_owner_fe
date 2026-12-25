export const categories = [
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'house', label: 'House' },
  { value: 'shop', label: 'Shop' },
  { value: 'doctor', label: 'Doctor' },
]

export function getCategoryLabel(value) {
  if (value === 'car' || value === 'bike' || value === 'vehicle') {
    return 'Vehicle'
  }
  return categories.find((category) => category.value === value)?.label || value
}
