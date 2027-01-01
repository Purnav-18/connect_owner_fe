export const categories = [
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'property', label: 'Home & Shop' },
  { value: 'doctor', label: 'Doctor' },
]

export function getCategoryLabel(value) {
  if (value === 'car' || value === 'bike' || value === 'vehicle') {
    return 'Vehicle'
  }
  if (value === 'house' || value === 'shop' || value === 'property') {
    return 'Home & Shop'
  }
  return categories.find((category) => category.value === value)?.label || value
}
