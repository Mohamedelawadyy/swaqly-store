// Fixture: one module reaching into another's files (refused) next to the allowed imports.
export { getCategories } from '../catalog/catalog.api'
export { discountPercent } from '../catalog'
export { storefrontGet } from '../../shared/http'
export { formatMoney } from '../../shared/money'
