import type { HttpHandler } from 'msw'
import { accountHandlers } from '../modules/account/account.mocks'
import { rewardsHandlers } from '../modules/account/rewards.mocks'
import { reviewHandlers } from '../modules/reviews/reviews.mocks'
import { catalogHandlers } from '../modules/catalog/catalog.mocks'
import { checkoutHandlers } from '../modules/checkout/checkout.mocks'
import { marketingHandlers } from '../modules/marketing/marketing.mocks'
import { pagesHandlers } from '../modules/pages/pages.mocks'
import { storeHandlers } from '../modules/store/store.mocks'

/** Every module's MSW handlers: the dev server (API_MOCKING=true), the e2e tests and the unit tests use the same ones. */
export const handlers: HttpHandler[] = [
  // First: its error stores answer every storefront call.
  ...storeHandlers,
  ...catalogHandlers,
  ...pagesHandlers,
  ...checkoutHandlers,
  ...marketingHandlers,
  ...accountHandlers,
  ...rewardsHandlers,
  ...reviewHandlers,
]
