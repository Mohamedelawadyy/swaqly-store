import type { Category, StorefrontProduct } from '../../contract'
import categories from './categories.demo.json' with { type: 'json' }
import render from './render-index.demo.json' with { type: 'json' }

/**
 * The demo catalogue for GET /storefront/products and /storefront/filters: 30 products built from the home page's six,
 * newest first. Varied on purpose: prices, discounts, sold-out ones, ratings, material (select), size (multiselect) and
 * organic (boolean), across men, its child men-shirts, and women. The first six keep their real slugs, so their cards
 * open real product pages.
 */

const [men, women] = categories as unknown as Category[]

export const menShirts: Category = {
  ...men!,
  id: '01a20f95-7ccd-7512-ab6b-c662b4090001',
  parent_id: men!.id,
  name: { ar: 'قمصان', en: 'Shirts' },
  name_text: 'قمصان',
  slug: 'men-shirts',
  position: 1,
  products_count: 10,
}

export const catalogCategories: Category[] = [...(categories as unknown as Category[]), menShirts]

const bases = Object.values(render.data.products) as unknown as StorefrontProduct[]
const materials = ['cotton', 'linen', 'wool']
const sizes = ['S', 'M', 'L', 'XL']
const homes: Category[] = [menShirts, men!, women!]

export const catalogProducts: StorefrontProduct[] = Array.from({ length: 30 }, (_, i) => {
  const base = bases[i % bases.length]!
  const home = homes[i % 3]!
  const amount = 20000 + i * 3700
  const rated = i % 3 !== 0
  const count = rated ? 3 + i : 0
  return {
    ...base,
    id: i < bases.length ? base.id : `01a20f95-0000-7000-8000-${String(i).padStart(12, '0')}`,
    slug: i < bases.length ? base.slug : `${base.slug}-${i}`,
    name: i < bases.length ? base.name : `${base.name} ${i + 1}`,
    category: { id: home.id, slug: home.slug, name: home.name_text },
    price: { amount, compare_at_amount: i % 5 === 0 ? amount + 10000 : null, currency: 'EGP' },
    in_stock: i % 7 !== 3,
    custom_fields: { material: materials[i % 3]!, size: [sizes[i % 4]!, sizes[(i + 1) % 4]!], organic: i % 4 === 0 },
    rating_status: 'enabled',
    rating: { average: rated ? Math.round((3.4 + (i % 4) * 0.45) * 10) / 10 : 0, count, breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: count } },
  } as StorefrontProduct
})
