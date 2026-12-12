/**
 * Souqly API v1 — TypeScript types.
 *
 * Mirrors the Laravel resources in each module's Http/Resources folder (Modules/<Module>/app/Http/Resources).
 * Conventions:
 *   - every amount is an integer in MINOR units (EGP 250.00 → 25000)
 *   - ids are UUID strings, except User.id (number) and Order.number (number)
 *   - dates are ISO-8601 strings
 *   - since November 20, every `message` (success and error, validation included) is written in the request's
 *     language (Accept-Language → the account's locale → the store's default_locale → accounts.default_locale):
 *     show it as it is, and branch on `code` / `errors.reason`, never on the text
 *   - since 22 November (audit wave 1): states are named, never null (close_reason "none", prepaid_method "none",
 *     held_reason "none", claim_status "none" …); every reason code comes with a *_label / *_text in the request's
 *     language; fields marked @deprecated are kept for one release only
 */

// ── Envelope ────────────────────────────────────────────────────────────

export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
  errors: null;
  code: null;
  /** Present on paginated lists only. */
  meta?: PageMeta;
}

export interface ApiFailure {
  success: false;
  message: string;
  data: null;
  /** Validation: { "field.path": ["message", ...] }. Business errors: details object. Otherwise null. */
  errors: Record<string, unknown> | null;
  code: ErrorCode;
}

export interface PageMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export type ErrorCode =
  | 'validation_failed' // 422 — errors: { field: [messages] }. Since 25 November also any text holding the NUL character (code 0, \u0000) in the query, the body or a key: message validation_failed.nul_character, errors under each field's dotted path
  | 'unauthenticated' // 401 — no/expired token → go to login
  | 'invalid_credentials' // 401 — wrong email or password (422 on change-password)
  | 'too_many_attempts' // 429 — login locked (per email + address, or per account from any address); errors: { retry_after: seconds }. Since 22 November also wrong two-step codes, counted per account on their own and cleared only by a right code (…/login of a two-step account and …/2fa/verify)
  | 'invalid_reset_token' // 422 — reset link wrong or expired
  | 'invalid_verification_link' // 403
  | 'forbidden' // 403 — signed in, but lacks the permission for this area (also: a manual discount or delivery fee sent without 'pricing'). Handing out more than you hold: errors: { permissions }. Platform area without its permission: errors: { requires }. Since 22 November: a billing decision without 'billing' (errors: { requires: ['billing'], fields }) and reopening a closed store without being a super administrator. Since audit wave 3: a dashboard quote with use_credit without 'loyalty' (message forbidden.credit_needs_loyalty) and setting another administrator's password without being a super administrator (forbidden.admin_set_password). Since phase 1a: POST /admin/store/blueprint by anyone but the owner (forbidden.blueprint_owner_only)
  | 'origin_not_allowed' // 403 — dashboard API called from an unlisted website
  | 'owner_protected' // 403 — the owner cannot be edited via staff management
  | 'rejected' // 422 — order refused by the anti-bot check
  | 'order_not_accepted' // 422 — the store does not take this shopper's orders; show "please contact the store"
  | 'import_invalid' // 422 — customer import file unusable; errors: { expected_columns }
  | 'phone_verification_required' // 422 — checkout: confirm the number with a code first; errors: { phone }
  | 'otp_too_soon' // 429 — a code was just sent; errors: { retry_after } seconds
  | 'otp_limit_reached' // 429 — too many codes for this number this hour (in this store, or across all stores: then errors: { retry_after })
  | 'otp_invalid' // 422 — wrong code; errors: { attempts_left }
  | 'otp_expired' // 422 — code expired, already used, or too many wrong tries: request a new one
  | 'message_not_sent' // 503 — the code could not be delivered; let the shopper retry
  | 'message_daily_cap_reached' // 429 — the store sent messaging.per_store_daily_cap messages today; try again tomorrow
  | 'webhook_signature_invalid' // 401 — POST /webhooks/whatsapp without a valid X-Hub-Signature-256 (Meta's servers only)
  | 'webhook_verify_token_invalid' // 403 — GET /webhooks/whatsapp with a wrong hub.verify_token (Meta's servers only)
  | 'verification_expired' // 422 — the verification_token is missing, expired or not for this store: verify again
  | 'account_exists' // 409 — this number already has an account: sign in or reset the password
  | 'account_not_found' // 404 — reset-password for a number with no account: offer sign-up
  | 'idempotency_key_reused' // 409 — this Idempotency-Key belongs to another shopper's order: generate a new key and retry
  | 'customer_has_account' // 409 — merge: the source has its own account; merge the other record into it instead
  | 'custom_field_limit_reached' // 422
  | 'option_in_use' // 409 — errors: { options: { [value]: rowsUsingIt } }
  | 'no_store' // 403 — account has no store
  | 'store_suspended' // 403 — dashboard; errors: { reason: 'billing' | 'platform' }. With 'billing', /admin/billing* can still be READ, and (since audit wave 3, D-20) POST billing/invoices/{id}/claim and POST/DELETE billing/plan-change work; every other write is refused
  | 'not_found' // 404. Since audit wave 1 also a malformed id in the URL ("abc" where a UUID is expected), never a 500
  | 'store_not_found' // 404 — storefront: unknown X-Store
  | 'store_unavailable' // 503 — storefront: store suspended
  | 'product_unavailable' // 422 — errors: { product_ids: string[] }
  | 'variant_required' // 422 — errors: { product_id: string }
  | 'out_of_stock' // 422 — errors: { items: OutOfStockItem[] }
  | 'coupon_invalid' // 422 — errors: { reason: CouponRefusal, min_subtotal_amount? }; translate from reason
  | 'payment_method_unavailable' // 422
  | 'invalid_status_transition' // 409 — errors: { allowed: OrderStatus[] }
  | 'order_status_changed' // 409 — a scheduled job found the order changed meanwhile and left it; errors: { status }. Dashboard calls do not get it today: refresh the order if they ever do
  | 'order_confirmation_not_requested' // 409 — since phase 1a (F-3): POST /storefront/orders/track/{token}/confirm or /decline on an order whose WhatsApp confirmation was never asked (confirmation_status not_applicable or skipped); errors: { confirmation_status }. Hide the buttons when PublicOrder.confirmation_can_answer is false
  | 'email_not_sent' // 503 — POST /auth/email/resend could not send the email: offer a retry (other emails never fail the request)
  // ── Since November 20 (the owner's decisions, wave 1) ──
  | 'payment_not_allowed' // 409 — order money: money received can be recorded only while pending / confirmed / processing, or (since 22 November) on a delivered order with due_amount above 0; errors: PaymentNotAllowedErrors
  | 'payment_exceeds_due' // 422 — order money: more than is left to pay; errors: { due_amount }
  | 'refund_exceeds_due' // 422 — order money: more than is owed back; errors: { refund_outstanding_amount }
  | 'payment_already_reversed' // 409 — order money: that line was already reversed
  | 'payment_not_reversible' // 409 — order money: a reversal line, money received on a delivered order, or more refunded than would be left received (errors: { status } / { refunded_amount }); since 22 November a line with method 'exchange' (errors: { reference }); platform invoices: not a received payment, or already reversed; since themes phase D also money was given back on the invoice (errors: { refunded_amount })
  | 'stock_changed' // 409 — PATCH product/variant: the stock is no longer expected_stock_quantity; errors: StockChangedErrors
  | 'stock_insufficient' // 409 — PATCH product/variant: stock_adjustment would take the stock below zero; errors: StockChangedErrors
  | 'return_window_passed' // 409 — delivered → returned after billing.return_window_days; errors: ReturnWindowPassedErrors
  | 'two_factor_challenge_expired' // 401 — POST …/2fa/verify: the challenge ran out or was used: back to the password. Since 22 November also closed after accounts.two_factor_challenge_max_attempts wrong codes, or by a new password, a sign-out everywhere or a disabled account
  | 'invalid_two_factor_code' // 401 on …/2fa/verify; 422 on confirm / disable / recovery-codes (errors: { code })
  | 'two_factor_already_enabled' // 409 — …/2fa/setup while it is on
  | 'two_factor_not_pending' // 409 — …/2fa/confirm without a setup in progress
  | 'two_factor_not_enabled' // 409 — …/2fa/recovery-codes while it is off
  | 'two_factor_setup_required' // 403 — platform: two-step sign-in is required and not set up; only auth/me, auth/logout, auth/2fa/setup and auth/2fa/confirm work
  | 'two_factor_required_by_platform' // 409 — platform: an administrator cannot turn it off while the platform requires it (a super administrator can reset it)
  | 'duplicate_payment_reference' // 409 — platform pay: the reference is on another payment; errors: DuplicatePaymentReferenceErrors. Send confirm_duplicate: true to record it anyway
  | 'payment_exceeds_balance' // 422 — platform pay: amount above balance_amount; errors: { amount, balance_amount }
  | 'invoice_has_payments' // 409 — platform void: money was received on it; errors: { paid_amount }. Reverse the payments first
  | 'confirmation_required' // 409 — platform plan update lowers a limit / turns a feature off for stores on it; since 22 November also an add-on update or a refresh of its holders that takes something away; errors: ConfirmationRequiredErrors. Send confirm: true
  // ── Since November 20 (the owner's decisions, wave 2) ──
  | 'return_not_allowed' // 409 — POST /admin/orders/{id}/returns or /exchange on an order that is not delivered; errors: { status }
  | 'return_lines_invalid' // 422 — a returned line is not in the order, or more than its returnable_quantity; errors: ReturnLinesInvalidErrors
  | 'coupon_first_order_only' // 422 — the coupon is for a first order and this customer has ordered before; errors: { reason: 'first_order_only' }
  | 'coupon_used_up_for_customer' // 422 — this customer used the coupon max_uses_per_customer times; errors: CouponUsedUpErrors
  | 'store_on_holiday' // 409 — storefront order while the store's holiday stops orders; errors: StoreOnHolidayErrors
  | 'store_winding_down' // 409 — storefront: a new order / quote / reorder; dashboard: creating a product, coupon, order or exchange, while the store winds down (editing and activating existing products and coupons stays allowed). Since audit wave 3 also buying a template licence (errors: { store_status })
  | 'store_closed' // 410 storefront (the store is gone) · 403 dashboard (the owner may only read; staff nothing) · 409 platform close of a closed store, and (since 22 November) a PATCH that changes a closed store's status: reopen it instead. Since audit wave 3 also 409 on POST /platform/stores/{id}/addons and /overrides for a closed store (removing still works)
  | 'terms_acceptance_required' // 403 — the owner must accept the platform's current terms first; errors: TermsAcceptanceRequiredErrors (staff are not stopped)
  | 'terms_version_mismatch' // 422 — POST /admin/store/terms/accept with a version that is not in force; errors: TermsVersionMismatchErrors
  | 'invalid_phone' // 422 — the owner's phone is not a real number; errors: { phone }
  | 'phone_already_verified' // 409 — this phone is already the owner's confirmed phone
  | 'close_request_open' // 409 — a request to close the store is already open
  | 'no_close_request' // 404 — acknowledge / withdraw with no open request
  | 'close_not_requested' // 409 — platform close: the owner has not asked
  | 'close_not_acknowledged' // 409 — platform close: the owner has not acknowledged what the store owes
  | 'close_obligations_changed' // 409 — platform close: what the store owes changed since the owner acknowledged it (the request goes back to them); errors: { obligations: StoreObligations }
  | 'email_taken' // 409 — platform ownership transfer: the email belongs to an account of another store
  | 'already_owner' // 409 — platform ownership transfer: that account already owns the store
  | 'not_over_limit' // 409 — POST /admin/billing/over-limit/keep for a key that is not above the limit; errors: { key }
  | 'too_many_kept' // 422 — more chosen than the plan allows; errors: { key, limit }
  | 'unknown_items' // 422 — ids not of this store or not counted toward the limit; errors: { key, ids }
  | 'message_allowance_reached' // 402 — the cycle's messages are used up and the plan allows no extra ones (or the store is on trial). Shopper: a generic message
  | 'store_email_unverified' // 403 — a shopper's verification code while the store owner's email is not verified. Shopper: the same generic message
  | 'customer_merged' // 409 — the customer was merged into another record and is read-only; errors: { merged_into_id }
  | 'privacy_request_handled' // 409 — the privacy request was already handled
  | 'unsubscribe_link_invalid' // 404 — the unsubscribe link is wrong
  | 'invalid_parent' // 422 — category
  | 'credit_requires_account' // 422 — use_credit sent by a guest: ask them to sign in
  | 'referral_invalid' // 422 — errors: { reason: ReferralRefusal }; translate from reason and drop the code
  | 'insufficient_credit' // 422 — errors: { balance }
  | 'points_insufficient' // 422 — errors: { balance, min_redeem_points? }
  | 'points_unavailable' // 422 — the store has points turned off
  | 'feature_not_in_plan' // 402 — errors: { entitlement, plan }; offer an upgrade. Since themes phase B also creating or restoring an alternate template (entitlement alternate_templates)
  | 'capability_off' // 409 — the store's business does not use this (business types plan F-1); errors: { capability, state, blocked_by: 'capability' | 'requirement', requires? }. Its data is kept; switching it on shows it again
  | 'capability_requires' // 409 — PATCH capabilities: switching on a capability without one it needs; errors: { capability, requires }
  | 'capability_required_by' // 409 — PATCH capabilities: switching off a capability another one that stays on needs; errors: { capability, required_by }
  | 'capability_toggle_limit_reached' // 429 — the store's team switched blueprints.capability_toggle_per_day capabilities in the last 24 hours; errors: { limit, used, asked }
  | 'blueprint_unchanged' // 409 — POST /admin/store/blueprint with the store's own blueprint; errors: { blueprint }
  | 'blueprint_change_cooldown' // 409 — the blueprint changed less than blueprints.change_cooldown_days ago; errors: { available_at, cooldown_days }
  | 'plan_limit_reached' // 402 — errors: { entitlement, limit, used, plan }; offer an upgrade. Since themes phase B also creating or restoring a free-form page past max_pages. Since audit wave 2 also restoring a product (max_products) and an upload past max_media_storage_mb (errors: StorageQuotaErrors)
  | 'order_limit_reached' // 402 — the monthly order allowance is used up and the plan's policy blocks this order. Storefront: no details, show a generic "the store cannot take orders right now". Dashboard order entry: errors: OrderLimitReachedErrors
  | 'plan_in_use' // 409 — platform: retire the plan instead; errors: { stores_count, is_trial_plan }. Since audit wave 2 DELETE retires (never deletes) and answers this while a store is on it OR a subscription points at it (scheduled downgrade, upgrade waiting, lapsed plan): errors: { stores_count, subscriptions_referencing, is_trial_plan }
  | 'addon_in_use' // 409 — platform: since audit wave 2 DELETE retires the add-on; refused while stores hold it
  | 'default_plan_required' // 409 — platform: make another plan the default first
  | 'already_on_plan' // 409 — plan change to the plan the store already has
  | 'billing_overdue' // 409 — plan change while an invoice is overdue: send them to the invoice. Since themes phase D also buying a template (POST /admin/theme-licenses)
  | 'owner_only' // 403 — only the store owner changes the plan; since wave 2 also accepts the terms, confirms the owner's phone and asks to close the store; since themes phase D also buys a template or cancels a purchase request
  | 'invoice_not_open' // 409 — the invoice is already paid or void: reload it
  | 'payment_being_confirmed' // 409 — a transfer was reported for the pending upgrade: wait for the platform; errors: { invoice_id }. Since themes phase D also cancelling a template purchase request whose transfer was reported or partly paid
  | 'plan_unavailable' // 409 — platform: the plan this invoice was for was deleted; void it
  | 'no_payment_claim' // 409 — platform: nothing was reported on this invoice
  | 'invoice_unpaid' // 409 — upgrade while the renewal invoice is open; errors: { invoice_id, number }: send them to pay it
  | 'order_not_editable' // 409 — the name, the address and the amount paid in advance can be changed only until the order ships; errors: { status }
  | 'category_in_use' // 409 — a custom field applies to this category only; errors: { fields: { id, key, label }[] }
  | 'review_identity_required' // 401 — reviews: neither a customer token nor a tracking_token was sent. NOT a reason to sign the shopper out
  | 'review_sign_in_required' // 401 — reviews: a tracking_token for a customer who has an account. NOT a sign-out: send them to sign in, then repeat with the customer token
  | 'reviews_disabled' // 403 — the store does not take reviews (writing and editing; deleting still works)
  | 'review_not_allowed' // 403 — the store blocked this customer: no new review and no edits (deleting still works)
  | 'review_purchase_required' // 403 — only someone the product was delivered to (within the store's window) may review it
  | 'review_photos_disabled' // 403 — photo upload: the store (or its plan) takes no photos (store.reviews.max_photos is 0), or reviews are off
  | 'review_limit_reached' // 429 — too many reviews today, or too many uploaded photos waiting for a review
  | 'review_exists' // 409 — one review per customer per product; errors: { review_id }: offer to edit that one
  | 'review_not_editable' // 409 — the edit period is over (or the store allows no edits): reload the review
  | 'review_own' // 422 — voting on or reporting your own review
  | 'review_not_yours' // 409 — dashboard: a customer's review cannot be edited or deleted; publish, reject or hide it
  | 'invalid_review_status' // 409 — dashboard: publish / reject / hide from the wrong status; errors: { status }: reload the review
  // ── Since November 20 (themes, phase A) ──
  | 'theme_license_required' // 402 — publishing a trial theme (a paid template not bought yet); errors: { theme_id, license_status }. It can still be edited. Since phase E also updating a paid template's theme without an active licence (errors: { theme_id, license_status, reason: 'license_required' }): buy it, then every update is free
  | 'theme_library_full' // 402 — adding, duplicating or restoring past the plan's max_store_themes (since phase E also updating: an update is a new theme); errors: { entitlement: 'max_store_themes', limit, used, plan }: archive one or upgrade
  | 'theme_is_published' // 409 — archiving the published theme (publish another first), or publishing the one already published
  | 'theme_is_archived' // 409 — duplicating, publishing or editing the settings of an archived theme (since phase E also updating it): restore it first
  | 'theme_not_archived' // 409 — restoring a theme that is not archived
  | 'theme_not_available' // 409 — the template is not in the catalogue (errors: { theme, status }); platform: publishing a template with no released version; 404 on GET /storefront/theme when the store has no published theme
  | 'theme_document_invalid' // 422 — settings (or a manifest) do not fit; errors: { "settings.color_primary": [messages] } by path. Since 22 November rich text is checked by an HTML5 tokenizer (refused, never cleaned): a bare "<", malformed HTML (with line and column), an unclosed or mismatched tag; links refuse a backslash, "//" and "/\"
  | 'theme_reference_invalid' // 422 — the document points at an image, product, category or page that is not this store's (or an archived image); errors by path
  | 'theme_version_exists' // 409 — platform: that version number is already uploaded; errors: { version }. Since audit wave 1 also when two uploads of the same number race: the second gets it
  | 'theme_version_not_draft' // 409 — platform: only a draft version is released; errors: { status }
  | 'theme_version_not_newer' // 409 — platform: the version must be newer than the latest released; errors: { latest }
  | 'theme_version_not_released' // 409 — platform: only a released version is withdrawn; errors: { status }
  | 'theme_version_in_use' // 409 — platform: stores have themes on it; errors: { stores_count }
  | 'theme_version_unsupported_sections' // 409 — platform release: the deployed storefront lacks some sections; errors: { sections: { type, version }[], capabilities_url }
  | 'theme_compatibility_unchecked' // 409 — platform release with no capabilities address set: send confirm_unchecked: true and a reason (3+ characters); errors: { capabilities_url: null, requires }
  | 'storefront_capabilities_unavailable' // 502 — platform release: the storefront's capabilities list could not be read; errors: { url, status }. Retry later
  | 'invalid_theme_status_transition' // 409 — platform: a template state change that is not allowed; errors: { from, to }
  | 'theme_default_required' // 409 — platform: the default template must be free and published, and there is always one
  | 'media_state' // 409 — archiving an archived image, or restoring an active one: reload it
  | 'template_suffix_taken' // 409 — themes phase B: this theme already has a template of that type with that name (maybe archived); errors: { template_id, status }: restore it instead
  | 'template_is_default' // 409 — archiving a page type's default template (only alternates are archived)
  | 'template_is_archived' // 409 — saving, publishing or rolling back an archived template: restore it first
  | 'template_not_archived' // 409 — restoring a template that is not archived
  | 'preview_token_invalid' // 401 — storefront: the preview token is bad; errors: { reason: PreviewTokenInvalidReason } ('malformed' | 'signature' | 'expired' | 'other_store' | 'unknown' | 'revoked' | 'theme_archived' | 'version_unavailable'; the last three since phase C). Drop the preview cookie and show "open the preview again from the dashboard"
  | 'preview_token_already_revoked' // 409 — themes phase C: revoking a preview token a second time (a revocation is recorded once, never undone): reload the list
  | 'theme_missing_alternates' // 409 — themes phase C: publishing a theme that lacks alternates products, categories or pages ask for; errors: { missing: { type, suffix, count }[], requires: ['confirm_fallback'] }: confirm, then send confirm_fallback: true
  | 'page_slug_reserved' // 422 — a free-form page on a reserved storefront path (themes.reserved_paths, or starting with "_"); errors: { slug, reserved_paths }
  | 'page_slug_taken' // 409 — another page of the store (maybe archived) has that slug; errors: { page_id, status }
  | 'page_is_archived' // 409 — editing, publishing or unpublishing an archived page: restore it first
  | 'page_not_archived' // 409 — restoring a page that is not archived
  | 'page_state' // 409 — publishing a published page, or unpublishing a draft; errors: { status }
  | 'notification_not_failed' // 409 — resending a storefront notification that has not failed; errors: { status }
  // ── Since themes phase D (paid templates and licences) ──
  | 'theme_not_purchasable' // 409 — buying a free template (add it instead); errors: { theme, pricing_type }
  | 'license_already_active' // 409 — buying or granting a template the store already holds an active licence for; errors: { license_id, theme }
  | 'license_request_open' // 409 — a purchase request for this template waits for payment; errors: { license_id, invoice_id, theme }: open its invoice, or cancel it first
  | 'license_not_pending' // 409 — cancelling a request that no longer waits for payment; errors: { status }: reload it
  | 'license_not_active' // 409 — platform: revoking or transferring a licence that is not active; errors: { status }
  | 'license_not_refundable' // 409 — platform refund: not active, or not a purchase (a grant or a transfer is revoked instead); errors: { status } / { source }
  | 'refund_window_passed' // 409 — platform refund after themes.refund_window_days; errors: { activated_at, refund_window_days, refundable_until }. No override
  | 'license_transfer_same_store' // 422 — platform transfer to the store that holds it; errors: { to_store_id: [message] }
  | 'invoice_not_paid' // 409 — platform refund: the licence's invoice is not paid (a payment was reversed); errors: { status }
  | 'refund_exceeds_paid' // 422 — platform refund: amount above what was paid and not already given back; errors: { amount: [message], refundable_amount }
  // ── Since themes phase E (versions and updates) ──
  | 'theme_no_newer_version' // 409 — updating a theme: no released version newer than its own (errors: { current }), the version asked for is not released (errors: { version }) or not newer (errors: { version, current })
  | 'theme_migration_missing' // 409 — updating a theme: no chain of migrations leads from its version to the one asked for (or to any newer one); errors: { from, to }
  | 'invoice_nothing_paid' // 409 — platform refund-and-cancel of a licence request with nothing paid on its invoice (errors: { paid_amount }): cancel it with /cancel instead
  | 'invoice_not_purchase' // 409 — platform refund-and-cancel: the invoice is not a purchase waiting for its payment; errors: { kind }
  | 'role_in_use' // 409 — deleting a role someone holds; errors: { staff: RoleRef[] } (store) or { admins: RoleRef[] } (platform)
  | 'last_super_admin' // 409 — platform: disabling or demoting the last active super administrator
  | 'account_disabled' // 403 — platform: this administrator account is disabled (sign-in, or any call with an old token). Since November 20 also a deactivated store team member signing in (errors: { status: 'disabled' | 'disabled_over_limit' })
  | 'too_many_requests' // 429
  | 'bad_request' // 400 — malformed request
  | 'method_not_allowed' // 405
  | 'conflict' // 409 — a generic conflict with no more specific code. Since audit wave 1 also: another request created the same thing a moment earlier (a unique row both were told was free): reload and try again
  | 'payload_too_large' // 413 — the upload is bigger than the server accepts: ask for a smaller file
  | 'unavailable' // 503 — maintenance mode: retry later
  | 'http_error' // any other HTTP error status
  | 'server_error' // 500
  // ── Since 22 November (audit wave 0) ──
  | 'custom_field_purge_not_allowed' // 422 — DELETE /admin/custom-fields/{id}?force=1: a field is only archived, never deleted for good; nothing changed
  | 'store_not_closed' // 409 — platform: POST /platform/stores/{id}/reopen on a store that is not closed
  | 'entitlement_ended' // 409 — platform: removing an override or an add-on that has already ended
  // ── Since 22 November (audit wave 1) ──
  | 'out_of_range' // 422 — a number larger than the database can hold slipped past validation: show the message, nothing was saved
  | 'idempotency_key_conflict' // 409 — this Idempotency-Key was already used on this route for a DIFFERENT request (another order, another body): a new action needs a new key
  | 'idempotency_key_in_progress' // 409 — the first request with this Idempotency-Key is still running: wait a moment, then reload (or retry with the SAME key)
  // ── Since 23 November (audit wave 2) ──
  | 'rules_violated_by_existing' // 409 — custom field: a PATCH that tightens rules / makes it required / widens its categories, or a restore, while stored rows would break it; errors: RulesViolatedErrors. Send confirm_existing_violations: true to save anyway
  | 'coupon_archived' // 409 — PATCH on an archived coupon (create a new one with another code)
  | 'customer_not_archived' // 409 — POST /admin/customers/{id}/unarchive on a customer not archived for an erase request; errors: { archive_reason }
  | 'marketing_consent_locked' // 409 — the team switching marketing on for a customer who asked to be erased; errors: { marketing_consent_lock: 'erase_request' }. Only the shopper can switch it on
  | 'return_already_restocked' // 409 — late restock of a return already put back; errors: { restocked_later_at }
  | 'return_nothing_to_restock' // 409 — late restock: the return was restocked at the time, or nothing in it tracks stock
  | 'review_order_unproven' // 403 — guest review link (tracking_token) before the order is delivered or the phone is proven by code
  | 'otp_destination_not_allowed' // 422 — a verification code to a country the store does not send to; errors: { country, allowed_countries }
  | 'account_not_yet_active' // 403 — a new owner's account signing in before access_starts_at; errors: { starts_at }
  | 'ownership_transfer_conflict' // 409 — platform: another ownership transfer of this store at the same moment: reload
  | 'store_not_operating' // 409 — platform billing run: closed store (errors: { status, can_force: false }) or suspended store (errors: { status, can_force: true }: send force: true and a reason)
  | 'refund_not_allowed' // 409 — platform: money is given back only on a template licence invoice; errors: { kind }
  // ── Since 26 November (phase 1a, F-4 shipping zones) ──
  | 'shipping_region_invalid' // 422 — a region that is unknown, of another country, or archived; errors: { region, reason: 'unknown' | 'other_country' | 'archived' }
  | 'shipping_region_not_served' // 422 — zones mode, the region is in no zone and the store's unlisted_region is refuse; errors: { region }
  | 'shipping_region_taken' // 409 — a region of another active zone of the store; errors: { regions, zone_id }
  | 'shipping_zones_limit_reached' // 409 — limits.max_shipping_zones active zones already; errors: { limit }
  | 'shipping_zone_state' // 409 — archiving an archived zone, or restoring an active one; errors: { status }
  | 'shipping_zone_eta_invalid' // 422 — eta.min above eta.max; errors: { eta_min, eta_max }
  | 'payment_method_unavailable_in_zone' // 422 — storefront: cash on delivery in a zone with cod not_allowed; errors: { zone_id, region }
  | 'geo_region_exists' // 409 — platform: a region with this code exists (restore it if archived); errors: { code }
  | 'geo_region_code_invalid' // 422 — platform: not an ISO 3166-2 code of the country; errors: { code, country }
  | 'geo_region_state' // 409 — platform: archiving an archived region, or restoring an active one; errors: { code, status }
  | 'geo_region_not_found' // 422 — platform: a courier code for a region the platform does not have; errors: { region_code }
  | 'theme_version_last_released' // 409 — platform withdraw: the last released version of a published or default template; errors: { theme, version, is_default }
  | 'theme_version_in_chain' // 409 — platform withdraw: stores update to newer versions only through it; errors: { version, update_paths }
  | 'misconfigured' // 503 — GET /health on a production install that is misconfigured; errors: { problems: ProductionProblem[] | 'hidden' } (since audit wave 3 the list only with X-Health-Token)
  // ── Since 24 November (audit wave 3) ──
  | 'product_slug_taken' // 409 — a slug the merchant sent belongs to another product of the store (archived ones too): it is never renamed silently any more; errors: SlugTakenErrors ({ product_id, status })
  | 'category_slug_taken' // 409 — the same for a category; errors: SlugTakenErrors ({ category_id, status })
  | 'product_changed' // 409 — PATCH /admin/products/{id} with expected_updated_at: someone saved the product since; errors: ProductChangedErrors ({ updated_at }). Reload and repeat the change
  | 'over_limit_keep_waits' // 409 — POST /admin/billing/over-limit/keep while the store is suspended for not paying (D-20): it waits for reactivation
  | 'password_change_required' // 403 — platform: a super administrator set this administrator's password; only auth/me, auth/logout and auth/change-password work until it is changed
  | 'store_not_active'; // 409 — platform: granting or transferring a licence to a store that is not active (errors: { store_id, store_status }); dashboard: buying a licence while suspended or closed (errors: { store_status })

export interface OutOfStockItem {
  product_id: string;
  variant_id: string | null;
  name: string;
  requested: number;
  available: number;
}

// ── Shared ──────────────────────────────────────────────────────────────

export type Locale = 'ar' | 'en';

/** A translatable value as the dashboard sends and receives it. At least one language is filled in. */
export type Translations = Partial<Record<Locale, string | null>>;

export type ProductType = 'physical' | 'digital' | 'service' | 'subscription' | 'bundle' | 'rental';
export type ProductStatus = 'draft' | 'active' | 'archived';

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'returned';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type PaymentMethod = 'cod';
export type OrderSource = 'storefront' | 'dashboard' | 'whatsapp' | 'instagram' | 'facebook' | 'phone';

/**
 * How the merchant received money before delivery (a deposit, or all of it).
 * The platform only records it; it does not move money.
 */
export type PrepaidMethod = 'instapay' | 'wallet' | 'bank_transfer' | 'cash' | 'card' | 'other';

/**
 * AdminOrder.prepaid_method since 22 November (audit wave 1): "none" when nothing was received in advance (it was null
 * before — a value that changed in place). On input "none" is accepted and means the same as null.
 */
export type PrepaidMethodState = PrepaidMethod | 'none';

/**
 * Why an order was cancelled or returned.
 * Counts against the customer's delivery risk: customer_changed_mind, customer_unreachable,
 * refused_at_door, other — and an order closed with NO reason.
 * Does not count: out_of_stock, merchant_error, expired, fake_order, duplicate, exchange.
 * 'expired' is what the system sets on an unconfirmed storefront order it cancels, and 'exchange'
 * what POST /admin/orders/{id}/exchange sets: show them, but do not offer them in the reason picker.
 * Since wave 2: fake_order (someone used this number), duplicate (the same order placed twice).
 * Since 22 November (audit wave 1) two named states replace null — the value changed in place:
 *   none: the order has not ended (was null) · not_recorded: cancelled or returned before reasons were asked for
 *   (was null; it counts against the customer, as before). Neither can be chosen (422): see ChoosableCloseReason.
 */
export type CloseReason =
  | 'customer_changed_mind'
  | 'customer_unreachable'
  | 'refused_at_door'
  | 'out_of_stock'
  | 'merchant_error'
  | 'expired'
  | 'other'
  | 'fake_order'
  | 'duplicate'
  | 'exchange'
  | 'none'
  | 'not_recorded'
  /**
   * Since phase 1a (F-3): the shopper pressed "Cancel" on the WhatsApp confirmation or the tracking page (set by the system).
   * Counts against the customer only when settings.confirmation.decline_counts_against_customer is true (V-8, default false).
   */
  | 'declined_on_confirmation';

/** The reasons a person may pick (reason picker, OrderStatusInput.reason): the system sets expired, exchange, none, not_recorded and declined_on_confirmation. */
export type ChoosableCloseReason = Exclude<CloseReason, 'expired' | 'exchange' | 'none' | 'not_recorded' | 'declined_on_confirmation'>;

/**
 * Since phase 1a (F-3): where an order's WhatsApp confirmation stands (always present).
 * not_applicable: never asked (placed before F-3, or an exchange's new order) · queued: waiting for send_after_minutes
 * (or the store's holiday to end) · sent · reminded · confirmed / declined: the shopper answered · no_reply: it expired
 * unanswered · failed: the provider refused it or reported it undelivered (the tracking page still takes an answer) ·
 * skipped: never sent, see ConfirmationSkipReason.
 */
export type ConfirmationStatus =
  | 'not_applicable' | 'queued' | 'sent' | 'reminded' | 'confirmed' | 'declined' | 'no_reply' | 'failed' | 'skipped';

/**
 * Since phase 1a (F-3): why the confirmation was not sent (none unless confirmation_status is skipped).
 * allowance_reached: the plan's message allowance is used up (the order is never blocked; Dashboard.confirmation.skipped_allowance_count).
 * no_whatsapp_number: the phone cannot have WhatsApp (not a mobile). channel_not_configured: the platform has no working provider.
 * order_not_pending: the team confirmed or cancelled it before the message went out.
 */
export type ConfirmationSkipReason =
  | 'none' | 'setting_off' | 'not_cod' | 'trusted_customer' | 'source_not_included' | 'allowance_reached'
  | 'no_whatsapp_number' | 'daily_cap_reached' | 'store_email_unverified' | 'channel_not_configured' | 'order_not_pending';

/** Since phase 1a (F-3): what the shopper's answer did. late_answer: the order had already moved or been answered, nothing changed. */
export type ConfirmationOutcome = 'confirmed' | 'marked_confirmed' | 'declined' | 'marked_declined' | 'late_answer';

/** Since phase 1a (F-3): one step of an order's confirmation (AdminOrder.confirmation_events, detail only; append-only). */
export interface OrderConfirmationEvent extends ChangeRecord<ConfirmationStatus> {
  event: 'queued' | 'sent' | 'delivered' | 'read' | 'reminded' | 'answered_confirm' | 'answered_cancel' | 'late_answer' | 'no_reply' | 'failed' | 'skipped';
  /** The message the step is about (null: no message). by.type is customer for an answer (details.via whatsapp | tracking_page), system otherwise. */
  message_log_id: number | null;
}

/** Since phase 1a (F-3): POST /storefront/orders/track/{token}/confirm and /decline. */
export interface ConfirmationAnswerResult {
  outcome: ConfirmationOutcome;
  order: PublicOrder;
}

/**
 * Worked out over the customer's last settings.risk.window_orders finished orders
 * (delivered, or cancelled/returned for a reason that counts against them):
 * trusted → low · none finished → new · refused ≥ risk.high_min_refused AND
 * refused share ≥ risk.high_min_refused_percent → high · refused ≥ 1 → medium · else low.
 */
export type CodRisk = 'new' | 'low' | 'medium' | 'high';

export type BlueprintKey = 'retail' | 'fashion' | 'restaurant' | 'services' | 'digital' | 'wholesale';

/** Dashboard areas a blueprint switches on. Use it to build the sidebar. */
export type StoreModule = 'catalog' | 'variants' | 'orders' | 'customers' | 'coupons' | 'shipping' | 'delivery';

export type CustomFieldType =
  | 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'multiselect'
  | 'date' | 'url' | 'email' | 'phone' | 'color' | 'image';
export type CustomFieldEntity = 'product' | 'order' | 'customer';
/** multiselect values are string[]; everything else is a scalar. */
export type CustomFieldValue = string | number | boolean | string[] | null;
export type CustomFieldValues = Record<string, CustomFieldValue>;

/**
 * Limits the merchant set on one field. Which keys can appear depends on the type:
 * text/textarea → min_length, max_length · number → min, max · date → min_date, max_date (YYYY-MM-DD).
 */
export interface CustomFieldRules {
  min_length?: number;
  max_length?: number;
  min?: number;
  max?: number;
  min_date?: string;
  max_date?: string;
}

export interface CustomField {
  id: string;
  entity: CustomFieldEntity;
  /** The key inside custom_fields objects. Fixed after creation. */
  key: string;
  type: CustomFieldType;
  label: Translations;
  /** Label in the request's language. */
  label_text: string;
  /** For "select" and "multiselect". */
  options: { value: string; label: Translations; label_text: string }[];
  rules: CustomFieldRules;
  /** Pre-fill new forms with this. The API also applies it when the field is left out on create. */
  default_value: CustomFieldValue;
  placeholder: Translations | null;
  placeholder_text: string | null;
  help_text: Translations | null;
  help_text_text: string | null;
  /** Fields sharing a group are rendered together under this heading. null = no group. */
  group: Translations | null;
  group_text: string | null;
  is_required: boolean;
  /** Can be used in ?fields[key]=… and appears in GET /storefront/filters. select / multiselect / boolean only. */
  is_filterable: boolean;
  show_on_storefront: boolean;
  position: number;
  /** Product fields: show the field only for these categories. Empty = every product. Dashboard only. */
  category_ids?: string[];
  /** Set = archived: hidden from forms and filters, existing values kept. Dashboard only. */
  archived_at: string | null;
  /** Since wave 2, dashboard: none · merchant (archived by the store) · over_limit (above the plan's limit: back by itself when the plan has room). */
  archived_reason?: CustomFieldArchivedReason;
  /** Since audit wave 2, dashboard: who archived it (type none while active; system for the plan's limit). */
  archived_by?: ChangeActor;
  /** Since audit wave 2, dashboard: the reason given when archiving ('' when none, or while active). */
  archived_note?: string;
}

/** Why a custom field is archived. */
export type CustomFieldArchivedReason = 'none' | 'merchant' | 'over_limit';

/** POST /admin/custom-fields. entity, key and type cannot be changed afterwards. */
export interface CustomFieldInput {
  entity: CustomFieldEntity;
  /** lowercase letters, digits, underscore; starts with a letter. */
  key: string;
  type: CustomFieldType;
  label: Translations;
  /** Required for select / multiselect, not allowed for other types. Up to 100. */
  options?: { value: string; label: Translations }[];
  rules?: CustomFieldRules;
  default_value?: CustomFieldValue;
  placeholder?: Translations | null;
  help_text?: Translations | null;
  group?: Translations | null;
  is_required?: boolean;
  is_filterable?: boolean;
  show_on_storefront?: boolean;
  position?: number;
  /** Product fields only. */
  category_ids?: string[];
}

/** A checkout answer as stored on the order, with the labels of the day. */
export interface CustomFieldEntry {
  key: string;
  type: CustomFieldType;
  label: Translations;
  label_text: string;
  value: CustomFieldValue;
  value_label: Translations | null;
  /** Ready to display. */
  value_text: string;
}

/** ?fields[key]=value — an array means "any of these". Booleans as true/false. */
export type CustomFieldFilters = Record<string, string | boolean | string[]>;

export interface StoreSettings {
  branding: { logo_url: string | null; primary_color: string };
  /** Since audit wave 1 phone and whatsapp must be real numbers (read in the store's country without a country code), else 422. */
  contact: { phone: string | null; whatsapp: string | null; email: string | null };
  shipping: {
    /** Up to 100,000,000,000 (since audit wave 1). */
    flat_rate_amount: number;
    /** Since audit wave 1: none, or free when the goods (after the discount) reach over_amount (0–100,000,000,000). */
    free_shipping: FreeShippingSetting;
    /**
     * @deprecated Since audit wave 1: worked out from free_shipping (null = none). Still shown and still accepted on PATCH
     * (null → mode none) for one release; free_shipping wins when both are sent.
     */
    free_over_amount: number | null;
    /** Since phase 1a (F-4): flat (default, one fee) · zones (the zone of the address's region; 409 capability_off without shipping_zones). */
    mode: 'flat' | 'zones';
    /** Since phase 1a (F-4): a region in no zone pays the flat fee (flat_rate, default) or is not served (refuse). */
    unlisted_region: 'flat_rate' | 'refuse';
  };
  checkout: { cod_enabled: boolean; phone_verification: PhoneVerificationPolicy };
  orders: {
    /**
     * A storefront order nobody confirmed for this long is cancelled by the system
     * (close_reason "expired"; stock, coupon use, credit given back). Orders the merchant
     * entered are never touched. Since audit wave 1: { mode: after_hours, hours } (default 48 · 1–720) or { mode: never }.
     */
    pending_expiry: PendingExpirySetting;
    /**
     * @deprecated Since audit wave 1: worked out from pending_expiry (null = never). Still shown and accepted on PATCH
     * (null → mode never) for one release.
     */
    pending_expires_after_hours: number | null;
    /**
     * The store's first order number. Default 1001 · 1–1,000,000,000. Can be changed only
     * until the store has its first order: after that, a different value is refused with
     * 422 on 'settings.orders.first_number' (sending the same value is fine).
     */
    first_number: number;
    /**
     * Money owed back to a customer (refund_status due / partly_refunded) for longer than this,
     * counted from the cancellation or return, is "overdue" (Dashboard.refunds_overdue, ?refund_overdue=1).
     * Default 3 · 1–60. Since November 20.
     */
    refund_overdue_days: number;
  };
  /**
   * Since phase 1a (F-3): the WhatsApp confirmation of cash-on-delivery orders. A new store starts with mode whatsapp,
   * a store from before F-3 with off (V-7).
   */
  confirmation: {
    mode: 'off' | 'whatsapp';
    /** Default cod_only (prepaid orders need no confirmation). */
    applies_to: 'cod_only' | 'all';
    /** Default storefront (orders the team keys in are usually confirmed already). */
    sources: 'storefront' | 'storefront_and_dashboard';
    /** Default 2 · 0–120. */
    send_after_minutes: number;
    /** One reminder: default after_minutes, minutes 180 · 30–1440. */
    reminder: { mode: 'after_minutes' | 'none'; minutes: number };
    /** mark_only records the answer and leaves the move to the team. */
    on_confirm: 'confirm_order' | 'mark_only';
    on_cancel: 'cancel_order' | 'mark_only';
    /** Default true: customers the store marked trusted get no message. */
    skip_trusted: boolean;
    /** Default false (V-8): a cancel on the confirmation counts in the customer's risk mark only when true. */
    decline_counts_against_customer: boolean;
  };
  /** How cod_risk is worked out (see CodRisk). */
  risk: {
    /** Only the customer's last this-many finished orders count. Default 10 · 3–100. */
    window_orders: number;
    /** "high" needs at least this many refusals… Default 2 · 1–20. */
    high_min_refused: number;
    /** …making up at least this share (%) of those orders. Default 50 · 1–100. */
    high_min_refused_percent: number;
  };
  catalog: {
    /** The home screen lists products with this many in stock or fewer. Default 5 · 0–10000. */
    low_stock_at: number;
  };
  /** Product reviews. The merchant changes any of these at any time (permission 'settings'). */
  reviews: ReviewSettings;
  /** Amounts are minor units. Both programmes are off by default. */
  loyalty: {
    points: {
      enabled: boolean;
      /** earn_points for every earn_per_amount spent on goods. */
      earn_points: number;
      earn_per_amount: number;
      /** One point becomes this much store credit. */
      point_value_amount: number;
      min_redeem_points: number;
      /** Since audit wave 1: lapse after `months` (default 12 · 1–120) of no earning or redeeming, or never. */
      expiry: PointsExpirySetting;
      /**
       * @deprecated Since audit wave 1: worked out from expiry (null = never). Still shown and accepted on PATCH
       * (null → mode never) for one release.
       */
      expire_after_months: number | null;
    };
    referrals: {
      enabled: boolean;
      referee_discount_amount: number;
      referrer_reward_amount: number;
      /**
       * The friend's first order must come to at least this (goods). Default 10000 = twice the friend's discount (since wave 2).
       * Since audit wave 2 below 2 × referee_discount_amount → 422 on settings.loyalty.referrals.min_order_amount.
       */
      min_order_amount: number;
      /** Friends one customer can bring in per calendar month (the store's calendar). */
      monthly_limit: number;
    };
  };
  /**
   * The store's clock (a PHP time-zone name). Default "Africa/Cairo"; unknown → 422. The dashboard's days, the
   * from/to date filters, coupon dates and the monthly referral limit are counted on it. Since wave 2.
   */
  timezone: string;
  /**
   * Holiday mode (since wave 2). Switching it on needs `until`; since audit wave 2 `until` is required while it is on, after
   * today (the store's clock) and at most orders.holiday.max_days away (platform, default 90) → 422 fields.holiday_too_long.
   */
  holiday: HolidaySettings;
  /** Since audit wave 2: where verification codes may go. */
  otp: StoreOtpSettings;
}

/** settings.otp (since audit wave 2). */
export interface StoreOtpSettings {
  /** store_country (default: only numbers of the store's own country) · listed (the store's country and allowed_countries). */
  destinations: 'store_country' | 'listed';
  /** Up to 20 ISO codes in capitals ("SA", "AE"); the list sent replaces the old one. Another country → 422 otp_destination_not_allowed. */
  allowed_countries: string[];
  /** Codes sent in one hour that make the owner be emailed (once that hour). Default 50 · 5–100000. */
  alert_per_hour: number;
}

/**
 * Settings that are a named mode with a number beside it (since audit wave 1; rule: no "null means never").
 * The number is kept when the mode is off, so switching back on restores it. PATCH may send the mode alone, the number
 * alone, or both. Each replaced one old key (null = the off mode), still shown and accepted for one release.
 */
export interface FreeShippingSetting {
  mode: 'over_amount' | 'none';
  over_amount: number;
}
/** settings.orders.pending_expiry. hours: 1–720. */
export interface PendingExpirySetting {
  mode: 'after_hours' | 'never';
  hours: number;
}
/** settings.reviews.window. days: 1–3650. */
export interface ReviewWindowSetting {
  mode: 'days' | 'always';
  days: number;
}
/** settings.loyalty.points.expiry. months: 1–120. */
export interface PointsExpirySetting {
  mode: 'after_inactivity' | 'never';
  months: number;
}

/** settings.holiday — what the merchant set. GET /admin/store → holiday says whether it is on right now. */
export interface HolidaySettings {
  enabled: boolean;
  /** The store-local date (YYYY-MM-DD) the store is back: the holiday ends by itself at the start of it. After today, or 422. */
  until: string | null;
  /** Shown on the storefront. Up to 500 characters each. */
  message: { ar: string | null; en: string | null };
  /** The storefront takes no orders during it (409 store_on_holiday). */
  stop_orders: boolean;
  /** Set by the system when a holiday ends; ignored when sent. Unconfirmed orders get their whole expiry period again from it. */
  last_ended_at: string | null;
}

/** store.holiday (GET /admin/store, GET /storefront/store): holiday mode as it stands now. Everything null / false when it is off. */
export interface HolidayStatus {
  active: boolean;
  until: string | null;
  /** The instant it ends (the start of `until` on the store's clock). */
  ends_at: string | null;
  message: { ar: string | null; en: string | null };
  /** In the request's language. */
  message_text: string | null;
  stop_orders: boolean;
}

/**
 * When a storefront order needs a phone number confirmed by code:
 * off (default) · always · new_and_risky (everyone except customers with a clean record:
 * active, at least one delivered order, none refused).
 */
export type PhoneVerificationPolicy = 'off' | 'new_and_risky' | 'always';

export interface Address {
  city: string;
  area?: string | null;
  street: string;
  building?: string | null;
  notes?: string | null;
  /**
   * Since phase 1a (F-4): a region code of the store's country (GET /storefront/shipping/regions); in zones mode it picks
   * the fee. On orders always present: 'unknown' for orders placed before regions, with region_name as it was (or null).
   */
  region?: string | 'unknown';
  region_name?: Translations | null;
}

// ── Platform & auth ─────────────────────────────────────────────────────

export interface Blueprint {
  key: BlueprintKey;
  label: Record<Locale, string>;
  default_product_type: ProductType;
  modules: StoreModule[];
  /** Since phase 1a: the capabilities a new store of this kind starts with. */
  capabilities: CapabilityKey[];
}

export interface SlugAvailability {
  slug: string;
  valid: boolean;
  available: boolean;
  domain: string;
}

/** One per dashboard area; it covers viewing and changing that area. */
/** 'loyalty' = adding or removing a customer's store credit and points. */
/** 'pricing' = a manual discount or a different delivery fee on an order entered by hand (create and quote). */
/** 'reviews' = reading, publishing, refusing, hiding and answering product reviews, and entering one by hand. */
/** 'payments' (since November 20) = recording and reversing money received for and refunded on an order (with 'orders'); also needed for prepaid_* on the order form. */
/** 'themes' (since November 20, themes phase A) = design: the theme library, theme settings, page templates, free-form pages and the media library. */
export type Permission = 'products' | 'orders' | 'customers' | 'coupons' | 'custom_fields' | 'loyalty' | 'pricing' | 'payments' | 'reviews' | 'themes' | 'settings' | 'staff';

/** A permission with its names, for building checklists (GET /admin/permissions, GET /platform/permissions). */
export interface PermissionDefinition<K extends string = Permission> {
  key: K;
  label: { ar: string; en: string };
}

/** A role as it appears on an account: just enough to show a chip. */
export interface RoleRef {
  id: string;
  name: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  email_verified: boolean;
  phone: string | null;
  /** 'owner' is an account flag, not a role: the owner holds everything and cannot be locked out. */
  role: 'owner' | 'staff';
  /**
   * Since November 20, always present: the language of this account's emails, and of the API's messages when a request
   * sends no Accept-Language. A new account starts in its store's default_locale. Changed with PATCH /auth/me.
   */
  locale: Locale;
  /**
   * disabled = deactivated (DELETE /admin/staff/{id}): cannot sign in, kept for the record. disabled_over_limit (since wave 2):
   * above the plan's staff limit after its grace period, back by itself when the plan has room. Always present.
   */
  status: UserStatus;
  /** When it was deactivated; null while active. */
  disabled_at: string | null;
  /**
   * EFFECTIVE permissions: the account's own ones together with those of every role it holds,
   * in catalogue order. The owner has all of them. Hide the areas that are missing; the API answers 403 "forbidden" for them.
   */
  permissions: Permission[];
  /** Given to this account directly, on top of its roles. Always [] for the owner. */
  direct_permissions: Permission[];
  /** The store roles this account holds, by name. Always [] for the owner. */
  roles: RoleRef[];
}

/** POST /admin/staff. Both role_ids and permissions are optional (a member may start with nothing). */
export interface StaffInput {
  name: string;
  email: string;
  phone?: string | null;
  /** Min 8 chars, with letters and numbers. */
  password: string;
  /** Ids of THIS store's roles. Another store's id → 422 on role_ids.N. */
  role_ids?: string[];
  /** Permissions of their own, on top of the roles. */
  permissions?: Permission[];
}

/** PATCH /admin/staff/{id}. role_ids and permissions each replace their list when sent. */
export interface StaffUpdateInput {
  name?: string;
  phone?: string | null;
  role_ids?: string[];
  permissions?: Permission[];
}

/** GET /admin/roles — one of the store's roles. */
export interface StoreRole {
  id: string;
  /** 2–60 chars, unique in the store. */
  name: string;
  /** Up to 200 chars. */
  description: string | null;
  /** In catalogue order, without repeats. */
  permissions: Permission[];
  /** The ready-made role it started as ('order_manager', 'customer_service', …); null = made by the store. Informational only. */
  preset_key: string | null;
  /** Team members holding it. */
  staff_count: number;
  created_at: string;
  updated_at: string;
}

/** POST /admin/roles (name and permissions required) · PATCH /admin/roles/{id} (all optional; permissions replaces the list). */
export interface StoreRoleInput {
  name: string;
  description?: string | null;
  permissions: Permission[];
}

/** errors of 409 role_in_use on DELETE /admin/roles/{id}. */
export interface StoreRoleInUseErrors {
  staff: RoleRef[];
}

/** errors of 403 forbidden when handing out (by role or directly) permissions you do not hold. */
export interface BeyondPermissionsErrors<K extends string = Permission> {
  permissions: K[];
}

/**
 * Since audit wave 3: who did an audited action, the same in the store's and the platform's log. type merchant (store log) or
 * platform_admin (platform log) with the account's id as a string, or system (id null, name "system").
 */
export interface AuditActor {
  type: 'merchant' | 'platform_admin' | 'system';
  id: string | null;
  name: string;
}

/**
 * GET /admin/audit-log. Since audit wave 3 the same shape as the platform's log (PlatformAuditEntry): id, action, subject_id,
 * actor, details, ip, at. Filter action matches the text as typed ("%" and "_" are plain characters).
 */
export interface AuditLogEntry {
  id: number;
  /** "POST admin/orders/{id}/status", "auth.login", "auth.password_changed", "auth.password_reset" … */
  action: string;
  subject_id: string | null;
  /** Since audit wave 3: who did it. */
  actor: AuditActor;
  /** What was sent (never passwords, codes, tokens or files, at any depth). Since audit wave 3 always an object ({} when nothing was sent), kept whole. */
  details: Record<string, unknown>;
  ip: string | null;
  at: string;
  /** @deprecated Since audit wave 3: use actor. Kept for one release. */
  user: { id: number | null; name: string | null } | null;
}

/** The store as its own team sees it. */
export interface Store {
  id: string;
  name: string;
  slug: string;
  domain: string;
  /** Since wave 2 four values: winding_down (no new products, coupons, orders; the rest works) and closed (the owner reads only). */
  status: TenantStatus;
  plan: string;
  blueprint: BlueprintKey;
  modules: StoreModule[];
  default_product_type: ProductType;
  default_locale: Locale;
  currency: string;
  /** ISO 3166-1 alpha-2 ("EG"). A phone typed without a country code is read as this country's. */
  country: string;
  settings: StoreSettings;
  /** What the plan gives right now. Lock the matching parts of the dashboard from this. */
  entitlements: Entitlements;
  /** During a trial the trial plan's terms apply; `plan` is what the store falls back to. */
  on_trial: boolean;
  trial_ends_at: string | null;
  /** past_due: show a warning. restricted: moved to the default plan for not paying. */
  billing_status: BillingStatus;
  /** Suspended for unpaid invoices: only the billing pages work until the payment is confirmed. (Since wave 2 true only while status is "suspended".) */
  suspended_for_billing: boolean;
  // ── Since wave 2: every field always present ──
  /** The store's clock (settings.timezone). Show the store's dates in it. */
  timezone: string;
  /** Holiday mode right now. */
  holiday: HolidayStatus;
  /** settings.orders.first_number can be changed only while this is false. */
  has_orders: boolean;
  /** Why the store is in its status. */
  status_reason: StoreStatusReason;
  status_changed_at: string | null;
  /** Winding down for unpaid invoices: when it will be suspended unless they are paid; null otherwise. */
  wind_down_ends_at: string | null;
  trial_status: TrialStatus;
  /** billing.trial.requires_verified_phone: the trial starts once the owner's phone is confirmed. */
  trial_requires_verified_phone: boolean;
  trial_days: number;
  /** The owner's confirmed phone (E.164), or null. */
  owner_phone: string | null;
  owner_phone_verified: boolean;
  owner_phone_verified_at: string | null;
  /** The platform's terms in force, and their address (null = not set). */
  terms_version: string;
  terms_url: string | null;
  /** The version this store accepted ("" = none yet). */
  terms_accepted_version: string;
  terms_accepted_at: string | null;
  terms_accepted_by: { id: number | null; name: string };
  /** The owner must accept terms_version before using the dashboard (403 terms_acceptance_required). Staff are not stopped. */
  terms_pending: boolean;
  /** Why the store cannot send messages to shoppers now; the _text is ready to show. */
  messaging_blocked_reason: MessagingBlockedReason;
  messaging_blocked_reason_text: { ar: string; en: string };
  /** A delivered order can be returned (whole or in part) for this many days after delivered_at (billing.return_window_days). */
  return_window_days: number;
}

/** active · winding_down · suspended · closed (since wave 2). */
export type TenantStatus = 'active' | 'winding_down' | 'suspended' | 'closed';

/** none · billing (unpaid invoices) · platform (an admin's decision) · owner_request (closed at the owner's request). */
export type StoreStatusReason = 'none' | 'billing' | 'platform' | 'owner_request';

/** One trial per confirmed owner phone (since wave 2). */
export type TrialStatus = 'none' | 'awaiting_phone' | 'active' | 'ended' | 'refused_used_phone';

/** none · owner_email_unverified (shoppers' codes need it) · message_allowance_reached (no extra messages on this plan, or on trial). */
export type MessagingBlockedReason = 'none' | 'owner_email_unverified' | 'message_allowance_reached';

export interface Session {
  /** Always false on a session (true only on a TwoFactorChallenge, which carries no token). */
  two_factor_required: false;
  token: string;
  token_type: 'Bearer';
  /** Call POST /auth/refresh before this, or the next request gets 401. */
  expires_at: string | null;
  user: User;
  store: Store | null;
}

/** active | disabled (a deactivated team member) | disabled_over_limit (above the plan's staff limit; since wave 2). */
export type UserStatus = 'active' | 'disabled' | 'disabled_over_limit';

// ── Two-step sign-in (merchant /auth/2fa/*, platform /platform/auth/2fa/*) ──

/** disabled: off · pending: set up, waiting for the first code · active: on. */
export type TwoFactorStatus = 'disabled' | 'pending' | 'active';

/** GET /auth/me (two_factor), GET /platform/auth/me and every PlatformAdmin. Every field, always. */
export interface TwoFactorSummary {
  enabled: boolean;
  status: TwoFactorStatus;
  /** When it was turned on; null unless active. */
  confirmed_at: string | null;
  /** Unused recovery codes; 0 unless active. */
  recovery_codes_left: number;
}

/**
 * POST /auth/login (or /platform/auth/login) when the account has two-step sign-in on: NO token yet.
 * Send the challenge with a code to …/2fa/verify before challenge_expires_at (accounts.two_factor_challenge_minutes, default 5).
 */
export interface TwoFactorChallenge {
  two_factor_required: true;
  challenge: string;
  challenge_expires_at: string;
  methods: ('totp' | 'recovery_code')[];
}

/** What POST /auth/login answers: check two_factor_required first. */
export type LoginResult = Session | TwoFactorChallenge;

/** GET /auth/me */
export interface AuthMe {
  user: User;
  store: Store | null;
  two_factor: TwoFactorSummary;
}

/**
 * PATCH /auth/me: the signed-in person's own name, phone and (since November 20) locale. The email is not changed here.
 * Answers the same shape as GET /auth/me (AuthMe) with the message "Your settings are saved."; a changed locale is
 * recorded in the audit log (auth.locale_changed).
 */
export interface ProfileUpdateInput {
  name?: string;
  phone?: string | null;
  locale?: Locale;
}

/** POST …/2fa/setup — not on yet: show a QR of otpauth_uri (and the secret to type by hand), then confirm with a code. */
export interface TwoFactorSetup {
  secret: string;
  otpauth_uri: string;
  status: 'pending';
  two_factor: TwoFactorSummary;
}

/** POST …/2fa/confirm and …/2fa/recovery-codes — the recovery codes in plain text, shown this once ("abcde-12345"). */
export interface TwoFactorRecoveryCodes {
  recovery_codes: string[];
  two_factor: TwoFactorSummary;
}

/** A code from the app, or one of the recovery codes (each works once). */
export type TwoFactorCodeInput = { code: string; recovery_code?: never } | { recovery_code: string; code?: never };

export interface RegisterInput {
  store_name: string;
  /** Subdomain: a-z, 0-9 and dashes, 3-63 chars. Generated from the name when omitted. */
  slug?: string;
  blueprint?: BlueprintKey;
  currency?: string;
  /** ISO 3166-1 alpha-2; default "EG". Cannot be changed later. */
  country?: string;
  locale?: Locale;
  name: string;
  email: string;
  phone?: string;
  /** Min 8 chars, with letters and numbers. */
  password: string;
  /** Since wave 2: required, the platform's terms accepted (422 without). */
  accept_terms: true;
  /** Since wave 2: required, the version from GET /platform/terms. Not the one in force → 422 on terms_version: fetch the terms again. */
  terms_version: string;
}

/** GET /platform/terms (public): the terms in force. */
export interface PlatformTerms {
  version: string;
  /** null = not set. */
  url: string | null;
}

/** One acceptance of the platform's terms (append-only). */
export interface TermsAcceptance {
  id: string;
  version: string;
  url: string;
  source: 'registration' | 'dashboard';
  by: { id: number | null; name: string };
  at: string;
}

/** POST /admin/store/terms/accept (owner only). */
export interface TermsAccepted {
  terms_version: string;
  terms_url: string | null;
  terms_accepted_version: string;
  terms_accepted_at: string | null;
  terms_accepted_by: { id: number | null; name: string };
  terms_pending: boolean;
  /** Newest first, up to pagination.detail_history_limit, default 200, since audit wave 1 (was 50). */
  acceptances: TermsAcceptance[];
}

/** errors of 403 terms_acceptance_required. */
export interface TermsAcceptanceRequiredErrors {
  version: string;
  url: string | null;
  accepted_version: string;
}

/** errors of 422 terms_version_mismatch. */
export interface TermsVersionMismatchErrors {
  version: string[];
  current_version: string;
}

/** POST /admin/store/owner-phone/code (owner only): sent by the platform, outside the store's message allowance. */
export interface OwnerPhoneCodeSent {
  /** E.164. */
  phone: string;
  expires_in: number;
  resend_in: number;
  code_length: number;
}

/** POST /admin/store/owner-phone/verify (owner only). */
export interface OwnerPhoneVerified {
  trial_status: TrialStatus;
  trial_requires_verified_phone: boolean;
  trial_days: number;
  owner_phone: string | null;
  owner_phone_verified: boolean;
  owner_phone_verified_at: string | null;
  on_trial: boolean;
  trial_ends_at: string | null;
}

/** What the store still owes, as it stands (closing the store). Money in minor units; every figure present, 0 when none. */
export interface StoreObligations {
  store_credit: { customers: number; total_amount: number };
  points: { customers: number; total_points: number };
  /** Cancelled / returned orders whose money has not all been handed back. */
  refunds_due: { orders: number; total_amount: number };
  /** Orders not yet delivered, cancelled or returned, by status. */
  open_orders: { orders: number; by_status: Partial<Record<OrderStatus, number>> };
  unpaid_platform_invoices: { invoices: number; balance_amount: number };
  /**
   * Since audit wave 2: what the store has run up with the platform and is not invoiced yet (commission, order and message
   * overage, the fixed fee due). Counted in nothing_owed; when the platform closes the store it goes on a last invoice.
   */
  uninvoiced_platform_charges: {
    commission_amount: number;
    order_overage_amount: number;
    message_overage_amount: number;
    fee_due_amount: number;
    total_amount: number;
    currency: string;
  };
  nothing_owed: boolean;
}

/** reopened (since 22 November): the store was closed, then reopened by a super administrator. */
export type CloseRequestStatus = 'awaiting_acknowledgement' | 'acknowledged' | 'confirmed' | 'withdrawn' | 'reopened';

/** The owner's request to close the store. */
export interface StoreCloseRequest {
  id: string;
  status: CloseRequestStatus;
  reason: string;
  /** As they stood when last listed. */
  obligations: StoreObligations;
  requested_by: { id: number | null; name: string };
  requested_at: string | null;
  acknowledged: boolean;
  acknowledged_at: string | null;
  /** What the owner acknowledged (the platform closes only if nothing changed since). */
  acknowledged_obligations: StoreObligations | null;
  withdrawn_at: string | null;
  /** Since audit wave 2: the owner's reason for withdrawing ('' when none was given). */
  withdraw_reason: string;
  /**
   * Since audit wave 2: every step of the request, oldest first (append-only). event: requested · acknowledged · reset (what
   * the store owes changed: back to the owner) · withdrawn · confirmed · reopened · duplicate_closed (a duplicate open request
   * repaired). Requests from before were backfilled.
   */
  events: ChangeRecord<string | null>[];
  confirmed_by: { id: number | null; name: string };
  confirm_reason: string;
  confirmed_at: string | null;
  /** Since 22 November: who reopened the store, why and when (id null, name "", reason "" and at null until then). */
  reopened_by: { id: number | null; name: string };
  reopen_reason: string;
  reopened_at: string | null;
}

/** GET /admin/store/close-request (owner only). */
export interface CloseRequestOverview {
  /** The open request; null when there is none. */
  request: StoreCloseRequest | null;
  obligations_now: StoreObligations;
}

// ── Dashboard (admin) ───────────────────────────────────────────────────

export interface Category {
  id: string;
  parent_id: string | null;
  name: Translations;
  name_text: string;
  slug: string;
  image_url: string | null;
  position: number;
  is_active: boolean;
  products_count?: number;
  /** Since themes phase B: "default", or the alternate category template it is shown with (GET /storefront/render says which one is used). */
  template_suffix: string;
  /** Since audit wave 2: active · archived (hidden from shoppers like a switched-off category, with its whole branch). */
  status: CategoryStatus;
  /** Since audit wave 2: set while archived. */
  archived_at: string | null;
  /** Since audit wave 2: type none while not archived. */
  archived_by: ChangeActor;
  /** Since audit wave 2: the reason given ('' when none). */
  archived_note: string;
}

/** Since audit wave 2. */
export type CategoryStatus = 'active' | 'archived';

export interface AdminVariant {
  id: string;
  sku: string | null;
  /** e.g. { size: "L", color: "black" } */
  options: Record<string, string>;
  /** null = uses the product price (price_source "product"). */
  price_amount: number | null;
  /** Since audit wave 1: own (price_amount is the variant's) · product (it sells at the product's price). */
  price_source: VariantPriceSource;
  /** Since audit wave 1: the price it actually sells at, whichever the source. */
  effective_price_amount: number;
  /** null = stock not tracked (stock_tracking "not_tracked"). */
  stock_quantity: number | null;
  /** Since audit wave 1. */
  stock_tracking: VariantStockTracking;
}

/**
 * Since audit wave 1, a product's stock by name: tracked (stock_quantity counts) · not_tracked (stock_quantity null:
 * always available) · per_variant (the product has variants: each variant says its own).
 */
export type ProductStockTracking = 'tracked' | 'not_tracked' | 'per_variant';
export type VariantStockTracking = 'tracked' | 'not_tracked';
/** own: the variant has its own price · product: it uses the product's price. */
export type VariantPriceSource = 'own' | 'product';

export interface AdminProduct {
  id: string;
  type: ProductType;
  status: ProductStatus;
  name: Translations;
  slug: string;
  description: Translations;
  sku: string | null;
  category_id: string | null;
  category: { id: string; name: Translations } | null;
  price_amount: number;
  compare_at_amount: number | null;
  currency: string;
  /** null = stock not tracked. Ignored when the product has variants. */
  stock_quantity: number | null;
  /** Since audit wave 1: say "not tracked" / "per variant" from this instead of reading null. */
  stock_tracking: ProductStockTracking;
  images: string[];
  custom_fields: CustomFieldValues;
  variants: AdminVariant[];
  /** From published reviews only. Always present here (count 0 when there are none), even if the store switched reviews off. */
  rating: ProductRating;
  /** Since wave 2: active · paused_over_limit (above the plan's product limit: off the storefront, still editable here). */
  plan_status: ProductPlanStatus;
  plan_paused_at: string | null;
  /** Since audit wave 2 (D-24): set while status is archived (DELETE archives, never deletes). */
  archived_at: string | null;
  /** Since audit wave 2: who archived it (type none otherwise). */
  archived_by: ChangeActor;
  /** Since audit wave 2: the reason given ('' when none). */
  archived_note: string;
  /** Since themes phase B: the media library ids of images, in the same order (the addresses in images stay). Filled for existing products by a queued job. */
  image_media_ids: string[];
  /** Since themes phase B: "default", or an alternate product template of the published theme (product.offer → "offer"). */
  template_suffix: string;
  created_at: string;
  updated_at: string;
}

export type ProductPlanStatus = 'active' | 'paused_over_limit';

/** POST body. For PATCH every field is optional. */
export interface ProductInput {
  name: Translations;
  price_amount: number;
  type?: ProductType;
  status?: ProductStatus;
  description?: Translations | null;
  slug?: string;
  sku?: string | null;
  category_id?: string | null;
  compare_at_amount?: number | null;
  /**
   * Since November 20, on PATCH: stock that is TRACKED changes only by stock_adjustment, or by
   * stock_quantity together with expected_stock_quantity. stock_quantity alone → 422 (unless it is the
   * same number). On untracked stock a number alone starts tracking. On create it is just the stock.
   */
  stock_quantity?: number | null;
  /** PATCH: added to the stock as it is now, atomically (+5 / −2; not 0). Below zero → 409 stock_insufficient; untracked → 422. Not with stock_quantity. */
  stock_adjustment?: number;
  /** PATCH, with stock_quantity: the number the merchant saw. Moved since → 409 stock_changed (errors.current_stock_quantity). */
  expected_stock_quantity?: number | null;
  /**
   * Since audit wave 2: why the stock changed (kept on the stock movement; '' when left out). On create, stock_adjustment and
   * expected_stock_quantity (product or variant) → 422 fields.new_product_stock: send stock_quantity only.
   */
  stock_reason?: string;
  /**
   * Since audit wave 3, PATCH only (on create → 422): the updated_at the editor read. Someone saved the product since (compared
   * to the second; a sale or a stock change also moves it) → 409 product_changed with errors.updated_at. Optional: without it the
   * PATCH merges onto the product as it is when locked.
   */
  expected_updated_at?: string;
  images?: string[];
  custom_fields?: CustomFieldValues;
  /**
   * Since themes phase B: "default", or an ACTIVE product alternate of the published theme; otherwise 422 on template_suffix.
   * Checked only when it changes, so an alternate archived since does not block other edits. Lower-case letters, digits, "_", "-" (1–40).
   */
  template_suffix?: string;
  /**
   * When sent, REPLACES the product's variants: entries with an id are updated (an id of another product → 422
   * variants.N.id); entries without one update the variant with the same options (an archived one comes back) or are
   * created; existing ones left out are ARCHIVED, never deleted (since audit wave 2, D-29). Two entries with the same
   * options → 422 fields.variant_options_duplicate; compare_at_amount must be above the price (fields.compare_at_above_price).
   * An existing variant's stock follows the same rules as the product's (stock_adjustment, or
   * stock_quantity + expected_stock_quantity); a new one starts from stock_quantity only.
   */
  variants?: {
    id?: string;
    sku?: string | null;
    /** At least one entry. */
    options: Record<string, string>;
    price_amount?: number | null;
    stock_quantity?: number | null;
    stock_adjustment?: number;
    expected_stock_quantity?: number | null;
  }[];
}

/**
 * Since audit wave 3: errors of 409 product_slug_taken (product_id) and 409 category_slug_taken (category_id). A slug the
 * merchant sends is kept exactly or refused; only a slug the server makes from the name gets -2, -3. status: the other row's
 * status (it may be archived: offer to open it, or pick another slug).
 */
export interface SlugTakenErrors {
  product_id?: string;
  category_id?: string;
  status: string;
}

/** Since audit wave 3: errors of 409 product_changed — the product's updated_at now. */
export interface ProductChangedErrors {
  updated_at: string | null;
}

/** errors of 409 stock_changed and 409 stock_insufficient. null = the stock is not tracked now. */
export interface StockChangedErrors {
  current_stock_quantity: number | null;
}

export interface OrderItem {
  id: string;
  product_id: string | null;
  variant_id: string | null;
  name: Translations;
  name_text: string;
  options: Record<string, string>;
  sku: string | null;
  image: string | null;
  unit_amount: number;
  quantity: number;
  total_amount: number;
  /** Since wave 2: pieces that came back, and how many can still be returned (quantity − returned_quantity). */
  returned_quantity: number;
  returnable_quantity: number;
}

/**
 * What one timeline entry records (since wave 2). Entries other than status_changed have from === to.
 * Since 22 November: payment_collected (money received on the delivered order, the note and who) and
 * money_corrected (a data repair of the order's money; the note says what; dashboard only, never on PublicOrder).
 */
/**
 * OrderTimelineEntry.note_code (since audit wave 1). expired_unconfirmed { hours } · closed_after_shipping { days }
 * · exchanged_to { number } (the new order) · exchange_for { number } (the order the goods came from) · none.
 */
export type OrderNoteCode =
  | 'none' | 'expired_unconfirmed' | 'closed_after_shipping' | 'exchanged_to' | 'exchange_for'
  // Since audit wave 2: restocked_later { pieces } · restock_skipped { quantity, product } · the data repair's
  // repair_exchange_old / repair_exchange_new / repair_exchange_new_points / repair_payment_status (params in note_params).
  | 'restocked_later' | 'restock_skipped' | 'repair_exchange_old' | 'repair_exchange_new' | 'repair_exchange_new_points' | 'repair_payment_status';

/**
 * restock_skipped (since audit wave 2): a cancelled or returned piece whose variant no longer exists was not put back ·
 * restocked (since audit wave 2): a return's pieces put back in stock later (POST …/returns/{returnId}/restock).
 */
export type TimelineEvent = 'status_changed' | 'returned_partly' | 'exchange_created' | 'exchange_placed' | 'payment_collected' | 'money_corrected' | 'restock_skipped' | 'restocked';

export interface OrderTimelineEntry {
  /** Since wave 2. */
  event: TimelineEvent;
  /** The return this entry is about (returned_partly, exchange_*); null otherwise. */
  order_return_id: string | null;
  /** exchange_created: the new order · exchange_placed: the order the goods came from; null otherwise. */
  related_order_id: string | null;
  from: OrderStatus | null;
  to: OrderStatus;
  /** Since audit wave 1: why the order ended, on the entry that ended it; "none" on every other entry. */
  close_reason: CloseReason;
  /**
   * @deprecated Since audit wave 1 the same as note_text (null when empty), now in the request's language. Use note_text;
   * kept for one release.
   */
  note: string | null;
  /** Since audit wave 1: none (a person's words, or no note) · or the system's own note, written in the request's language. */
  note_code: OrderNoteCode;
  /** The values in the system's note ({ hours } · { days } · { number }); {} for none. */
  note_params: Record<string, string | number>;
  /** Since audit wave 1, always present: the note to show, in the request's language ('' = no note). */
  note_text: string;
  /** Staff member's name as it was at the time (kept even if renamed or deactivated); null for shopper/system actions. */
  by: string | null;
  /** Since November 20. null = not a team member. */
  user_id: number | null;
  /** The same name as `by`. */
  user_name: string | null;
  at: string;
}

/** Where handing money back stands (cancelled / returned orders). none = nothing owed. */
export type RefundStatus = 'none' | 'due' | 'partly_refunded' | 'refunded';

/** received: money in (in advance, or at the door) · refunded: handed back · reversed: cancels an earlier line. */
export type OrderPaymentKind = 'received' | 'refunded' | 'reversed';

/** How the money moved: the prepaid methods, or 'exchange' (set by the system on an exchange). */
export type OrderPaymentMethod = PrepaidMethod | 'exchange';

/** One line of an order's money record (append-only). */
export interface OrderPayment {
  id: string;
  kind: OrderPaymentKind;
  /** Always positive; kind says which way. */
  amount: number;
  /** 'exchange' (since wave 2): value moved between an order and its exchange order by the system; never typed by hand. */
  method: OrderPaymentMethod;
  reference: string | null;
  note: string | null;
  /** Collected at or after delivery: at the door when a person marked the order delivered, or (since 22 November) recorded later on a delivered order. */
  on_delivery: boolean;
  /** A reversed line: the line it cancels, and why. */
  reverses_id: string | null;
  /** Since audit wave 2 in the request's language: the system's reason (from reason_code), or the person's words. */
  reason: string | null;
  /** Since audit wave 2: none (a person's words, or no reason) · data_repair (written by the exchange-money repair). */
  reason_code: OrderPaymentReasonCode;
  /** This line was cancelled by a later reversed line. */
  reversed: boolean;
  reversed_by_payment_id: string | null;
  /** name: as the team member was called then; "system" or "migrated" when nobody did (id null). */
  recorded_by: { id: number | null; name: string };
  at: string;
}

/** The order's money fields, as they stand after the call. */
export interface OrderMoneySummary {
  id: string;
  number: number;
  total_amount: number;
  credit_amount: number;
  prepaid_amount: number;
  /** Since 22 November: received at or after delivery. */
  collected_amount: number;
  /** total_amount − credit_amount − prepaid_amount − collected_amount (never below 0). */
  due_amount: number;
  payment_status: PaymentStatus;
  refund_due_amount: number;
  refunded_amount: number;
  refund_outstanding_amount: number;
  refund_status: RefundStatus;
}

/** GET /admin/orders/{id}/payments — oldest first. */
export interface OrderMoney {
  order: OrderMoneySummary;
  payments: OrderPayment[];
}

/** POST /admin/orders/{id}/payments and …/payments/{paymentId}/reverse (201): the new line, then the whole record. */
export interface OrderPaymentRecorded extends OrderMoney {
  payment: OrderPayment;
}

/**
 * POST /admin/orders/{id}/payments — needs 'orders' and 'payments'.
 * received: only while pending / confirmed / processing, or (since 22 November) on a delivered order while due_amount > 0, recorded
 * on_delivery with a payment_collected timeline entry (409 payment_not_allowed otherwise), at most due_amount (422 payment_exceeds_due).
 * refunded: at most refund_outstanding_amount (422 refund_exceeds_due).
 */
export interface OrderPaymentInput {
  kind: 'received' | 'refunded';
  /** Minor units, ≥ 1. */
  amount: number;
  method: PrepaidMethod;
  /** Up to 120 characters. */
  reference?: string | null;
  /** Up to 500 characters. */
  note?: string | null;
}

/** errors of 409 payment_not_allowed (due_amount since 22 November). */
export interface PaymentNotAllowedErrors {
  status: OrderStatus;
  due_amount: number;
}

/** errors of 409 return_window_passed. */
export interface ReturnWindowPassedErrors {
  delivered_at: string;
  return_window_days: number;
  window_closed_at: string;
}

// ── Returns and exchanges (since wave 2) ──

/** none: nothing came back · partial: some pieces (the order stays delivered) · full: every piece (the order is "returned"). */
export type ReturnStatus = 'none' | 'partial' | 'full';

/** return: the goods came back · exchange: they came back to be replaced by a new, linked order. */
export type ReturnKind = 'return' | 'exchange';

/** collect: the customer pays `amount` on the new order · refund: the merchant hands `amount` back on the old one · none. */
export interface ExchangeDifference {
  direction: 'collect' | 'refund' | 'none';
  amount: number;
}

export interface OrderReturnLine {
  order_item_id: string;
  quantity: number;
  unit_amount: number;
  goods_amount: number;
  /** Put back in stock (0 when not asked, or the line's stock is not tracked). */
  restocked_quantity: number;
}

/** One return of an order (append-only). Amounts in minor units, shared out by the value of the pieces. */
export interface OrderReturn {
  id: string;
  order_id: string;
  kind: ReturnKind;
  reason: CloseReason;
  note: string | null;
  restock: boolean;
  /** Since audit wave 2: put back in stock later (POST …/returns/{returnId}/restock): when and by whom; null while not. */
  restocked_later: { at: string; by: { id: number | null; name: string } } | null;
  /** Since audit wave 2: the pieces can still be put back (restock false and not restocked later). Show the "put back in stock" button only then. */
  can_restock: boolean;
  /** It brought the last pieces back: the order became "returned". */
  is_full: boolean;
  goods_amount: number;
  /** The pieces' share of the order's discount. */
  discount_amount: number;
  /** goods_amount − discount_amount. */
  net_amount: number;
  /** Cash owed back for it (part of the order's refund_due_amount). */
  refund_amount: number;
  /** The store-credit part, and how much of it went back to the customer's credit. */
  credit_amount: number;
  credit_returned_amount: number;
  points_reclaimed: number;
  commission_reversed_amount: number;
  /** An exchange: the new order, the value applied to it, and the difference. order_id null for a plain return. */
  exchange: {
    order_id: string | null;
    /** credit_applied_amount + cash_applied_amount. */
    applied_amount: number;
    /** Since 22 November: the store-credit part, the new order's credit_amount (back as credit if it is cancelled or returned). */
    credit_applied_amount: number;
    /** Since 22 November: the cash part, a "received" line (method exchange, never reversible) on the new order. */
    cash_applied_amount: number;
    difference: ExchangeDifference;
    collect_amount: number;
    refund_amount: number;
  };
  lines: OrderReturnLine[];
  /** name: as the team member was called then ("system" when nobody did). */
  created_by: { id: number | null; name: string };
  at: string;
}

export interface ReturnLineInput {
  order_item_id: string;
  /** 1 … the line's returnable_quantity. */
  quantity: number;
}

/** POST /admin/orders/{id}/returns ("orders"). The order must be delivered and within the return window. */
export interface OrderReturnInput {
  /** 1 … orders.max_lines lines, each order_item_id once. */
  lines: ReturnLineInput[];
  /** Required: any close reason but 'expired' and (since audit wave 2) 'exchange' (422: use POST …/exchange). */
  reason: ChoosableCloseReason;
  /** Required: put the pieces back in stock (only lines that took stock are). */
  restock: boolean;
  /** Up to 500 characters. */
  note?: string | null;
}

/** POST /admin/orders/{id}/exchange ("orders"; "pricing" for manual_discount_amount / shipping_amount). */
export interface OrderExchangeInput {
  lines: ReturnLineInput[];
  restock: boolean;
  note?: string | null;
  /** The replacement goods, priced like a new order (quote them first with orders.quote). */
  items: CartLine[];
  shipping_amount?: number;
  manual_discount_amount?: number;
  manual_discount_reason?: string | null;
  /** Default: the old order's address. */
  shipping_address?: Address | null;
  /** Since audit wave 3 (replaces notes): the customer's note on the new order, shown to them. Up to 1000 characters. */
  customer_notes?: string | null;
  /** Since audit wave 3: the team's own note on the new order (dashboard only). Up to 1000 characters. */
  internal_notes?: string | null;
}

/** 201 of POST /admin/orders/{id}/returns. */
export interface OrderReturnRecorded {
  return: OrderReturn;
  order: AdminOrder;
}

/** 201 of POST /admin/orders/{id}/exchange. */
export interface OrderExchangeRecorded extends OrderReturnRecorded {
  difference: ExchangeDifference;
  new_order: AdminOrder;
}

/** errors of 422 return_lines_invalid. */
export interface ReturnLinesInvalidErrors {
  lines: { order_item_id: string; reason: 'not_in_order' | 'quantity'; returnable_quantity?: number }[];
}

export interface AdminOrder {
  id: string;
  /** Per-store sequence starting at 1001. Display as "#1001". */
  number: number;
  status: OrderStatus;
  /** The only statuses the API will accept next. Render action buttons from this. */
  allowed_transitions: OrderStatus[];
  /** The customer is on the watch list (or blocked and entered by hand). Flag it before shipping. */
  requires_review: boolean;
  /** For the shopper's tracking link: {storefront}/track/{tracking_token}. */
  tracking_token: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  source: OrderSource;
  currency: string;
  subtotal_amount: number;
  discount_amount: number;
  shipping_amount: number;
  /**
   * Since audit wave 3: the store's usual delivery fee for this order when it was placed (shipping_amount may be a fee agreed
   * by hand), and where that number came from. Commission and the health report read it.
   */
  normal_shipping_amount: number;
  normal_shipping_source: NormalShippingSource;
  total_amount: number;
  coupon_code: string | null;
  /** The friend's code the discount came from. */
  referral_code: string | null;
  /** Paid from store credit. */
  credit_amount: number;
  /** Received by the merchant before delivery: a deposit, or all of it. 0 = nothing. */
  prepaid_amount: number;
  /** Since audit wave 1: "none" when nothing was received in advance (it was null). */
  prepaid_method: PrepaidMethodState;
  prepaid_note: string | null;
  /** Since 22 November: received at or after delivery (the cash at the door, or brought back later). */
  collected_amount: number;
  /** Left to collect: total_amount - credit_amount - prepaid_amount - collected_amount (never below 0). Show this to the courier. */
  due_amount: number;
  /** The part of discount_amount the merchant gave by hand (discount_amount = coupon/referral discount + this), and why. */
  manual_discount_amount: number;
  manual_discount_reason: string | null;
  /**
   * Cancelled or returned orders: why. Since audit wave 1 never null: "none" while the order has not ended,
   * "not_recorded" for one closed before reasons were asked for (both were null before).
   */
  close_reason: CloseReason;
  /**
   * Cancelled or returned: the cash the merchant has to hand back = everything recorded as received and not
   * reversed (in advance, and at the door when a person marked it delivered). The platform does not move money:
   * the merchant hands it back and records it (POST /admin/orders/{id}/payments, kind "refunded"). 0 = nothing to return.
   */
  refund_due_amount: number;
  /** Since November 20, always present: handed back so far (recorded, not reversed). */
  refunded_amount: number;
  /** Since November 20, always present: refund_due_amount − refunded_amount (never below 0). */
  refund_outstanding_amount: number;
  /** Since November 20, always present ("none" when nothing is owed). */
  refund_status: RefundStatus;
  /** When it was confirmed (kept as it moves on); null if it never was. Always present. */
  confirmed_at: string | null;
  /** When it was delivered (kept if it is returned); null if it never was. Always present. */
  delivered_at: string | null;
  /** Detail endpoints: the money record, oldest first. */
  payments?: OrderPayment[];
  /** When the order entered its current status. null on orders older than this field. */
  status_changed_at: string | null;
  /** At "shipped" for longer than the platform's alert period: ask the merchant to mark it delivered or returned. */
  needs_closing: boolean;
  /**
   * Marked delivered by the system after the closing period (orders:close-shipped), not by a person:
   * nobody confirmed the money was collected. Such an order is "paid" only if nothing was left to collect,
   * and returned afterwards it owes back only the amount paid in advance. Badge: "closed automatically — confirm the money".
   */
  delivered_automatically: boolean;
  /**
   * The number was shown to belong to whoever placed the order: signed in, a verified code, or entered by the merchant.
   * false: an unproven storefront order — its details stayed on the order (not the customer record) and it is not
   * in the shopper's account. Old storefront orders are false, old merchant orders true.
   */
  phone_proven: boolean;
  /** Since wave 2, always present: how much came back (see returns). A partial return leaves the order delivered. */
  return_status: ReturnStatus;
  /** What came back, after its share of the discount (sum of returns[].net_amount). */
  returned_amount: number;
  /** An exchange: the order this one replaces goods of, and the order that replaced goods of this one. null = none. */
  exchange_for_order_id: string | null;
  exchanged_by_order_id: string | null;
  /** Detail endpoints: every return, oldest first. */
  returns?: OrderReturn[];
  /** Given to the customer when the order was delivered. */
  points_earned: number;
  /** name is as typed for THIS order; the customer record may carry another. phone is E.164. */
  customer: {
    id: string;
    name: string;
    phone: string;
    /** The number as written locally, e.g. "010 01234567". */
    phone_display: string;
    email: string | null;
    /** Since audit wave 1 always present (lists and detail alike). */
    status: CustomerStatus;
    /** Since audit wave 1 always present (lists and detail alike). */
    cod_risk: CodRisk;
  };
  shipping_address: Address | null;
  /** Since phase 1a (F-4): what the fee was worked out from, and the zone as it was when the order was placed. */
  shipping_fee_basis: ShippingFeeBasis;
  shipping_zone: ShippingZoneRef;
  /**
   * Since phase 1a (F-4), dashboard only: whether the address's region (after any correction) still lies in that zone.
   * matches · differs (a corrected address moved it out; the fee was not changed, the team decides) · not_applicable (no zone).
   */
  shipping_zone_check: 'matches' | 'differs' | 'not_applicable';
  /** Since phase 1a (F-3): the WhatsApp confirmation (always present). */
  confirmation_status: ConfirmationStatus;
  confirmation_skip_reason: ConfirmationSkipReason;
  /** When it went out / when the shopper answered (null: not yet, or never). */
  confirmation_requested_at: string | null;
  confirmation_answered_at: string | null;
  /** Since phase 1a (F-3): the language the shopper placed it in (the confirmation is written in it); not_recorded before F-3. */
  shopper_locale: 'ar' | 'en' | 'not_recorded';
  /** Since phase 1a (F-3), detail only (GET /admin/orders/{id} and every answer that returns one order): each step, oldest first. */
  confirmation_events?: OrderConfirmationEvent[];
  /**
   * Since audit wave 3 (BREAKING: replaces notes): what the customer wrote, shown to them on tracking and in their account.
   * Read-only on the dashboard (PATCH does not change it).
   */
  customer_notes: string | null;
  /** Since audit wave 3: the team's own note, dashboard only (never on PublicOrder). PATCH changes it in any status (recorded in corrections). */
  internal_notes: string | null;
  custom_fields: CustomFieldValues;
  /** The checkout answers ready to display. Use this, not custom_fields, on the order screen. */
  custom_field_entries: CustomFieldEntry[];
  /** List endpoints. */
  items_count?: number;
  /** Detail endpoints. */
  items?: OrderItem[];
  /** Detail endpoints. */
  timeline?: OrderTimelineEntry[];
  /**
   * Detail endpoints, since audit wave 2: corrections of customer_name, shipping_address or internal_notes (notes on rows
   * from before audit wave 3) after the order was placed, oldest first. event details_corrected; from and to hold only the
   * fields changed ({ internal_notes: "…" }).
   */
  corrections?: ChangeRecord<Record<string, unknown>>[];
  placed_at: string;
}

/**
 * Since audit wave 3: where AdminOrder.normal_shipping_amount came from — checkout (worked out when the order was placed; a
 * quote always says checkout) · backfilled_from_settings (an older order: the store's settings at the time of the repair) · none.
 */
export type NormalShippingSource = 'checkout' | 'backfilled_from_settings' | 'none';

/** watch: orders go through but are flagged for review · blocked: the storefront refuses their orders. */
export type CustomerStatus = 'active' | 'watch' | 'blocked';

/**
 * Since audit wave 2: changing an address's label or place ARCHIVES it (reason edited) and saves the new wording as a new
 * address: the PATCH answers with a NEW id. Replace the old id in your state with the one returned. Only is_default edits in place.
 */
export interface CustomerAddress {
  id: string;
  label: string | null;
  city: string;
  area: string | null;
  street: string;
  building: string | null;
  notes: string | null;
  /** Since phase 1a (F-4): a region code of the store's country, or 'unknown' (saved before regions). */
  region: string | 'unknown';
  /**
   * Exactly one default while any address exists. Since audit wave 3 is_default: false on the current default → 422
   * fields.address_default_required: move the default by making another address the default.
   */
  is_default: boolean;
  last_used_at: string | null;
}

/** Who made the last change to a customer's marketing consent (since wave 2). legacy = given before the source was recorded. */
export type MarketingConsentSource = 'shopper' | 'merchant' | 'import' | 'legacy' | 'none';

/** Why a customer is archived (hidden from the default lists, kept whole). */
export type CustomerArchiveReason = 'none' | 'erase_request' | 'merged';

/** ?archived= on the customer list and export: exclude (default) · include · only. */
export type ArchivedFilter = 'exclude' | 'include' | 'only';

export interface Customer {
  id: string;
  name: string;
  /** Always international (E.164): "+201001234567". The customer's identity; cannot be edited. */
  phone: string;
  /** As written locally: "010 01234567". */
  phone_display: string;
  /** The shopper confirmed the number with a code. */
  phone_verified: boolean;
  /** The shopper signed up (has a password), rather than only ordering as a guest. */
  has_account: boolean;
  email: string | null;
  notes: string | null;
  status: CustomerStatus;
  tags: string[];
  marketing_consent: boolean;
  marketing_consent_at: string | null;
  // ── Since wave 2: every field always present ──
  marketing_consent_source: MarketingConsentSource;
  marketing_consent_changed_at: string | null;
  /** For the unsubscribe link: {storefront}/unsubscribe/{token} (GET/POST /storefront/unsubscribe/{token}). */
  unsubscribe_token: string;
  /** Archived (an erase request, or merged into another record): hidden from the default list and export, kept whole. */
  archived: boolean;
  archived_at: string | null;
  archive_reason: CustomerArchiveReason;
  /** Since audit wave 2: why it was archived before a merge archived it as merged (none · erase_request). */
  previous_archive_reason: 'none' | 'erase_request';
  /**
   * Since audit wave 2 (D-30): none · erase_request — the customer asked to be erased: the team cannot switch marketing on
   * (409 marketing_consent_locked); only the shopper can, at checkout or in their account.
   */
  marketing_consent_lock: MarketingConsentLock;
  /** Merged into another record: read-only (409 customer_merged on any change); open merged_into_id instead. */
  merged: boolean;
  merged_into_id: string | null;
  merged_at: string | null;
  /** The team member who merged it, by the name they had then; null when not merged. */
  merged_by: { user_id: number | null; name: string | null } | null;
  custom_fields: CustomFieldValues;
  /** Lifetime counts (history is kept). refused_count leaves out orders closed as out_of_stock, merchant_error or expired. */
  stats: { orders_count: number; delivered_count: number; refused_count: number; spent_amount: number };
  /** Looks only at the most recent finished orders (see CodRisk), so it can differ from what stats suggests. */
  cod_risk: CodRisk;
  /** The merchant vouches for this customer: cod_risk is "low" whatever the history says. */
  trusted: boolean;
  credit_balance: number;
  points_balance: number;
  /**
   * Since November 20, always present (0 = none): credit / points taken back after the customer had spent them
   * (a returned order's points, a reversed reward). What is added next settles it first.
   */
  credit_debt: number;
  points_debt: number;
  referral_code: string | null;
  /** Detail endpoints only. Default first, then most recently used. */
  addresses?: CustomerAddress[];
  created_at: string;
}

export interface CustomerInput {
  name: string;
  /** Any common way of writing it; must be a real number. */
  phone: string;
  email?: string | null;
  notes?: string | null;
  status?: CustomerStatus;
  /** Up to 20, each up to 40 characters. */
  tags?: string[] | null;
  marketing_consent?: boolean;
  custom_fields?: CustomFieldValues;
}

/** PATCH /admin/customers/{id}. The phone cannot be changed. */
export type CustomerUpdateInput = Partial<Omit<CustomerInput, 'phone'>> & {
  /** true: "I know this customer" → cod_risk becomes "low". false takes it back. */
  trusted?: boolean;
};

/** Result of POST /admin/customers/import. With dry_run nothing is saved. */
export interface CustomerImportReport {
  dry_run: boolean;
  /** Non-blank rows read. */
  total: number;
  created: number;
  updated: number;
  /** row is the spreadsheet row number (the header is row 1). */
  skipped: { row: number; reason: string }[];
  /** The file itself: kept on the private disk by a real import. id, url and expires_at are null unless kept. */
  file: {
    id: string | null;
    status: 'kept' | 'dry_run' | 'storage_failed';
    url: string | null;
    expires_at: string | null;
  };
}

/** A spreadsheet a real customer import kept (GET /admin/customers/import-files). Never deleted. */
export interface CustomerImportFile {
  id: string;
  original_name: string;
  size_bytes: number;
  rows_total: number;
  /** Rows that created or updated a customer. */
  rows_imported: number;
  rows_skipped: number;
  status: 'kept';
  /** null = the system. */
  uploaded_by_user_id: number | null;
  uploaded_by_name: string;
  uploaded_at: string;
}

/** POST /admin/customers/import-files/{id}/link: a new signed link, working for security.signed_url_minutes. */
export interface PrivateFileLink {
  id: string;
  url: string;
  expires_at: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  /** percent: 1-100 · fixed: amount in minor units. */
  value: number;
  /** null = no minimum (still null on purpose: "no bound"). */
  min_subtotal_amount: number | null;
  /** Uses in all. null = no limit (then max_uses_unlimited is true); read max_uses_unlimited, the null is kept for one release. */
  max_uses: number | null;
  /** Since audit wave 1. */
  max_uses_unlimited: boolean;
  used_count: number;
  /** Since wave 2: uses per customer (their number and the numbers merged into them). 0 = no limit (then max_uses_per_customer_unlimited is true). */
  max_uses_per_customer: number;
  max_uses_per_customer_unlimited: boolean;
  /** Since wave 2: only for a customer's first order (a cancelled order does not count). */
  first_order_only: boolean;
  /** Instants. Sent as a date or a time without an offset, they are read on the store's clock; a bare ends_at date lasts the whole day. */
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  /** Since audit wave 2 (D-07): none · archived (DELETE archives; it works nowhere and its code stays reserved). */
  archive_status: 'none' | 'archived';
  archived_at: string | null;
  /** null while not archived. */
  archived_by: { id: number | null; name: string } | null;
  /** Since audit wave 1: where it stands now, by the same checks as at checkout (in that order). Badge from this. */
  status: CouponStatus;
  /** Its name in the request's language. */
  status_label: string;
}

/**
 * archived (since audit wave 2) · inactive (switched off) · scheduled (starts_at ahead) · expired (ends_at passed) ·
 * used_up (max_uses reached) · active.
 */
export type CouponStatus = 'archived' | 'inactive' | 'scheduled' | 'expired' | 'used_up' | 'active';

/** POST /admin/coupons (code, type, value required) · PATCH /admin/coupons/{id} (all optional). */
export interface CouponInput {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  min_subtotal_amount?: number | null;
  max_uses?: number | null;
  /** 0–1,000,000; 0 = no limit (default). */
  max_uses_per_customer?: number;
  first_order_only?: boolean;
  starts_at?: string | null;
  /**
   * Since audit wave 3: a date without a time ends at the END of that day (a one-day coupon: the same date in both). The pair in
   * force is checked (what is sent over what is stored): an end at or before the start → 422 fields.coupon_ends_before_start on
   * the field sent. null = no end.
   */
  ends_at?: string | null;
  is_active?: boolean;
}

/** errors of 422 coupon_used_up_for_customer. */
export interface CouponUsedUpErrors {
  reason: 'used_up_for_customer';
  max_uses_per_customer: number;
  used: number;
}

/** errors of 409 store_on_holiday. */
export interface StoreOnHolidayErrors {
  until: string | null;
  ends_at: string | null;
}

/** errors of 409 customer_merged. */
export interface CustomerMergedErrors {
  merged_into_id: string;
}

// ── Privacy without deletion (since wave 2) ──

/** access: "what do you hold about me?" · stop_marketing · erase_request: consent off + archived, nothing deleted. */
export type PrivacyRequestType = 'access' | 'stop_marketing' | 'erase_request';
export type PrivacyRequestStatus = 'open' | 'handled';
export type PrivacyRequestOutcome = 'none' | 'access_provided' | 'marketing_stopped' | 'archived';

export interface PrivacyRequest {
  id: string;
  customer_id: string;
  type: PrivacyRequestType;
  status: PrivacyRequestStatus;
  outcome: PrivacyRequestOutcome;
  note: string | null;
  recorded_by_user_id: number | null;
  recorded_by_name: string | null;
  recorded_at: string | null;
  handled_by_user_id: number | null;
  handled_by_name: string | null;
  handled_at: string | null;
  handling_note: string | null;
}

/** POST /admin/customers/{id}/privacy-requests. */
export interface PrivacyRequestInput {
  type: PrivacyRequestType;
  /** Up to 2000 characters. */
  note?: string | null;
}

/** Where a consent change came from. shopper is the default; consent given at checkout is source 'shopper' with channel 'checkout'. */
export type ConsentChannel = 'shopper' | 'checkout' | 'sign_up' | 'account' | 'unsubscribe_link' | 'dashboard' | 'privacy_request' | 'merge' | 'import';

/** GET /admin/customers/{id}/consent-history — append-only, newest first. */
export interface ConsentChange {
  id: string;
  from: boolean;
  to: boolean;
  source: MarketingConsentSource;
  channel: ConsentChannel;
  changed_by_user_id: number | null;
  changed_by_name: string | null;
  note: string | null;
  changed_at: string | null;
}

/**
 * GET /admin/customers/{id}/privacy-export — everything stored about the customer, as rows (audited).
 * Keys: generated_at, store, customer, phone_numbers, merged_records, addresses (archived ones too), phone_aliases, orders,
 * order_items, order_status_changes, order_payments, store_credit_entries, point_entries, referrals, reviews, review_photos,
 * review_history, marketing_consent_history, privacy_requests, sessions, messages, verification_codes_requested.
 */
export type CustomerPrivacyExport = Record<string, unknown>;

/** GET / POST /storefront/unsubscribe/{token} (no sign-in). Nothing personal: the link may be forwarded. */
export interface UnsubscribeState {
  marketing_consent: boolean;
  marketing_consent_source: MarketingConsentSource;
  marketing_consent_changed_at: string | null;
}

// ── CSV exports (since wave 2) ──

/** GET /admin/exports/orders ("orders"): the order list's filters + from / to (placed, store dates). */
export interface OrderExportQuery {
  search?: string;
  status?: OrderStatus;
  payment_status?: PaymentStatus;
  source?: OrderSource;
  customer_id?: string;
  requires_review?: boolean;
  /** Since audit wave 3: the same filters as the orders list. */
  needs_closing?: boolean;
  close_reason?: CloseReason;
  refund_status?: RefundStatus;
  /** Since audit wave 3. */
  refund_overdue?: boolean;
  return_status?: ReturnStatus;
  from?: string;
  to?: string;
}

/** GET /admin/exports/customers ("customers"). from / to: when added. */
export interface CustomerExportQuery {
  search?: string;
  status?: CustomerStatus;
  tag?: string;
  cod_risk?: CodRisk;
  marketing_consent?: boolean;
  archived?: ArchivedFilter;
  from?: string;
  to?: string;
}

/** GET /admin/exports/products ("products"). from / to: when added. */
export interface ProductExportQuery {
  search?: string;
  status?: ProductStatus;
  type?: ProductType;
  category_id?: string;
  fields?: CustomFieldFilters;
  from?: string;
  to?: string;
}

/** A downloaded file (CSV, UTF-8 with a byte-order mark). */
export interface FileDownload {
  blob: Blob;
  /** e.g. "orders-2026-11-20-153000.csv". */
  filename: string;
}

export interface PeriodTotals {
  orders_count: number;
  revenue_amount: number;
}

export interface Dashboard {
  today: PeriodTotals;
  last_7_days: PeriodTotals;
  last_30_days: PeriodTotals;
  pending_orders: number;
  /** Orders at "shipped" for longer than the platform's alert period. Link to orders.list({ needs_closing: true }). */
  orders_needing_closing: number;
  /** Cancelled / returned orders still owing the customer money after refund_overdue_days. Link to orders.list({ refund_overdue: true }). */
  refunds_overdue: number;
  /** The store's settings.orders.refund_overdue_days that refunds_overdue was counted with. */
  refund_overdue_days: number;
  /** The store's own threshold (settings.catalog.low_stock_at) that low_stock_products was built with. */
  low_stock_at: number;
  /** Reviews waiting for the store to read them (status "pending"). null for staff without the 'reviews' permission. */
  reviews_pending: number | null;
  products_count: number;
  /**
   * Since phase 1a (F-3): the confirmation rate over the last 30 days: of the confirmations sent (sent_count), how many the
   * shopper confirmed. rate_percent = confirmed ÷ sent (0 with rate_state none_sent). skipped_allowance_count: orders that got
   * no message because the plan's message allowance was used up.
   */
  confirmation: {
    mode: 'off' | 'whatsapp';
    days: number;
    sent_count: number;
    confirmed_count: number;
    declined_count: number;
    no_reply_count: number;
    skipped_allowance_count: number;
    rate_percent: number;
    rate_state: 'measured' | 'none_sent';
  };
  /** What the store owes its customers. */
  /** null for staff who may see neither customers nor balances. */
  loyalty: { credit_outstanding_amount: number; points_outstanding: number } | null;
  /** One entry per day, oldest first: 14 by default, or ?chart_days= (7–90) — see DashboardQuery. */
  sales_by_day: ({ date: string } & PeriodTotals)[];
  /** Last 30 days. */
  orders_by_status: Partial<Record<OrderStatus, number>>;
  /** On sale, stock tracked, and at low_stock_at or fewer (on the product or on one of its options). Up to 10. */
  low_stock_products: AdminProduct[];
  recent_orders: AdminOrder[];
  /** Since wave 2: the store's clock the days above are counted on (settings.timezone). */
  timezone: string;
}

/** GET /admin/dashboard query. */
export interface DashboardQuery {
  /** Days in sales_by_day. Default 14 · 7–90 (422 outside). */
  chart_days?: number;
}

/**
 * 201 of POST /admin/media. url and path as before (older screens read only those), and since November 20 the whole
 * media item: its id is what theme settings point at ({ mediaId: id }).
 */
export type MediaUpload = MediaAsset;

// ── Media library (since November 20, themes phase A) ──

/** upload: POST /admin/media · migrated: registered from an address the store already used (the logo when stores moved to themes). */
export type MediaSource = 'upload' | 'migrated';
export type MediaStatus = 'active' | 'archived';
export type MediaVariantsStatus = 'not_generated' | 'generated' | 'failed';
export type MediaEventName = 'uploaded' | 'alt_changed' | 'archived' | 'restored';

/** One image of the store's library. Every field always present. Nothing is deleted: an image is archived. */
export interface MediaAsset {
  id: string;
  kind: 'image';
  source: MediaSource;
  /** null = no address to serve (a migrated item whose address is gone): it cannot go in a product or a field. */
  url: string | null;
  /** '' for a migrated address that is not on our disk. */
  path: string;
  /** null = not known (a migrated address). */
  width: number | null;
  height: number | null;
  bytes: number | null;
  mime: string;
  /** Both languages always present, '' when not written. */
  alt: { ar: string; en: string };
  /** The generated sizes: [] until they are generated (not built yet). */
  variants: unknown[];
  variants_status: MediaVariantsStatus;
  status: MediaStatus;
  archived_at: string | null;
  archived_by: { id: number | null; name: string };
  /** id null = the system (a migration). */
  uploaded_by: { id: number | null; name: string };
  created_at: string;
  updated_at: string;
}

/** One change of a media item (append-only). changes: { field: { from, to } }, {} when nothing but the event. */
export interface MediaAssetEvent {
  id: string;
  event: MediaEventName;
  changes: Record<string, { from: unknown; to: unknown }>;
  by: { type: 'merchant' | 'system'; id: number | null; name: string };
  at: string;
}

/** GET /admin/media/{id}: with its history. */
export interface MediaAssetDetail extends MediaAsset {
  events: MediaAssetEvent[];
}

/** GET /admin/media. Newest first; paginated (PageMeta). */
export type MediaQuery = {
  /** Default 'active'. */
  status?: MediaStatus | 'all';
  /** Looks in the alt text of either language (up to 100 characters). */
  search?: string;
  page?: number;
  /** Default 30 · 1–100. */
  per_page?: number;
};

/** PATCH /admin/media/{id}: a language left out keeps its text; null or '' empties it. Up to 300 characters each. */
export interface MediaAltInput {
  alt: { ar?: string | null; en?: string | null };
}

// ── Themes and templates (since November 20, themes phase A) ──

/** A text in both languages, both always present ('' when not written). */
export interface Bilingual {
  ar: string;
  en: string;
}

/** Who did it: a platform administrator (id) or the system (id null, name "system"). */
export interface PlatformActor {
  id: number | null;
  name: string;
}

/** Who did it in a store: a team member (merchant) or the system (a migration, a new store, a plan change). */
export interface StoreActor {
  type: 'merchant' | 'system';
  id: number | null;
  name: string;
}

export type ThemePricingType = 'free' | 'paid';
/** draft → in_review → published → retired; in_review may go back to draft, retired back to published. */
export type ThemeStatus = 'draft' | 'in_review' | 'published' | 'retired';
/** A version never changes once released. */
export type ThemeVersionStatus = 'draft' | 'released' | 'withdrawn';
/** pending: not released yet · checked: against the storefront's capabilities list · unchecked_confirmed: released without it, with a reason. */
export type ThemeCompatibilityStatus = 'pending' | 'checked' | 'unchecked_confirmed';
/** The store's themes: exactly one published, the others unpublished or archived. */
export type StoreThemeRole = 'published' | 'unpublished' | 'archived';
/**
 * A store theme's state: not_required: a free template · trial: a paid one the store holds no active licence for (edit
 * and preview, not publish) · licensed: the store holds an active licence (since phase D: trials become licensed when a
 * licence starts, and licensed themes become trials again when it is refunded, revoked or transferred).
 * Not to be confused with ThemeLicenseState, the state of the licence itself.
 */
export type ThemeLicenseStatus = 'not_required' | 'trial' | 'licensed';
/** added: from the catalogue (or at store creation) · duplicated · updated: to a newer version (phase E) · migrated: an existing store's first theme. */
export type StoreThemeOrigin = 'added' | 'duplicated' | 'updated' | 'migrated';
export type StoreThemeArchivedReason = 'none' | 'merchant' | 'over_limit';
/** created: the first revision (settings, or a new alternate template, published at once) · saved: a draft · published · restored: a rollback (phase B) · migrated: phase E. */
export type ThemeRevisionKind = 'created' | 'saved' | 'published' | 'restored' | 'migrated';
/** merchant · license_fallback (phase D) · migration (existing stores moved to the default template) · store_created (a new store). */
export type ThemePublicationReason = 'merchant' | 'license_fallback' | 'migration' | 'store_created';
export type StoreThemeEventName =
  | 'added' | 'duplicated' | 'renamed' | 'published' | 'unpublished' | 'archived' | 'restored'
  | 'settings_saved' | 'settings_published' | 'migrated'
  // Since phase B:
  | 'template_created' | 'template_saved' | 'template_published' | 'template_archived' | 'template_restored'
  | 'revision_restored' | 'revisions_archived'
  // Since phase D: trial ↔ licensed, with changes.theme_license_id and the reason (license_activated, license_granted,
  // license_transferred_in, license_refunded, license_revoked, license_transferred, license_fallback).
  | 'license_changed'
  // Since phase E: an update to a newer version was made from this theme (changes.update_store_theme_id, changes.version,
  // changes.update_report_id); the new theme's own "added" event has changes.origin.to 'updated' and changes.update_report_id.
  | 'update_created';
export type ThemeTemplateType = 'index' | 'product' | 'category' | 'page' | 'cart' | 'search' | 'account' | 'not_found' | 'header' | 'footer';
/** Every cache-refresh notification (listed since phase B: GET /admin/storefront-notifications). */
export type StorefrontNotificationStatus = 'pending' | 'sent' | 'failed' | 'skipped_not_configured';

/** A version in short: catalogue entries, the template's versions, the library. */
export interface ThemeVersionSummary {
  id: string;
  /** "1.0.0" */
  version: string;
  status: ThemeVersionStatus;
  schema_version: number;
  changelog: Bilingual;
  released_at: string | null;
}

/** GET /admin/theme-catalog — one template as merchants see it (published, with a released version). */
export interface ThemeCatalogEntry {
  id: string;
  /** Fixed for good ("souqly-basic"). */
  key: string;
  name: Bilingual;
  description: Bilingual;
  pricing_type: ThemePricingType;
  /** Minor units in currency; 0 for free. One price and currency per template, like plans. */
  price_amount: number;
  currency: string;
  is_default: boolean;
  /** Since phase C: platform images, in display order (before: https addresses). */
  preview_images: ThemePreviewImage[];
  tags: string[];
  latest_version: ThemeVersionSummary | null;
  /**
   * Since phase C, the store's own state: not_required (free) · none (paid, no theme on it) · trial (a paid template the
   * store is trying, outside the archive) · licensed (since phase D: the store holds an active licence, whatever its themes).
   */
  license_status: ThemeCatalogLicenseStatus;
  /** Since phase C: true only when add_blocked_reason is none. A free template is added at once; a paid one as a trial (licensed when the store holds a licence). */
  addable: boolean;
  /** Since phase C: why it cannot be added now. library_full: max_store_themes reached · not_available: left the catalogue. */
  add_blocked_reason: ThemeCatalogAddBlockedReason;
  /** Since phase D: the store's licence that has not ended (pending_payment or active), or null. */
  license: ThemeCatalogLicense | null;
  /** Since phase D: whether the store can ask to buy it now (the owner only: POST /admin/theme-licenses). True only when purchase_blocked_reason is none. */
  purchasable: boolean;
  /** Since phase D: why it cannot be bought now. */
  purchase_blocked_reason: ThemeCatalogPurchaseBlockedReason;
  /** The store's themes on this template, outside the archive. */
  in_library_count: number;
}

/** Since phase C. */
export type ThemeCatalogLicenseStatus = 'none' | 'not_required' | 'trial' | 'licensed';
export type ThemeCatalogAddBlockedReason = 'none' | 'library_full' | 'not_available';
/**
 * Since phase D. none: it can be bought · free: nothing to buy · not_published: not available in the catalogue ·
 * already_licensed: the store holds an active licence · request_open: a purchase request waits for its invoice to be paid.
 */
export type ThemeCatalogPurchaseBlockedReason = 'none' | 'free' | 'not_published' | 'already_licensed' | 'request_open';
/** Since phase D: the store's open licence on a catalogue card (open it with admin.themeLicenses.get(id)). */
export interface ThemeCatalogLicense {
  id: string;
  status: 'pending_payment' | 'active';
  /** The purchase invoice; null for a grant or a transfer. */
  invoice_id: string | null;
  activated_at: string | null;
}
/** featured: the default first, then free before paid, then by key (the default) · newest: latest release first · name: in the request's language. */
export type ThemeCatalogSort = 'featured' | 'newest' | 'name';

/** One catalogue image (since phase C): a platform image (POST /platform/media), every key always present. */
export interface ThemePreviewImage {
  /** null only for an address that could not be registered (none after the migration). */
  media_id: string | null;
  url: string;
  /** null = not known (an address migrated from before phase C). */
  width: number | null;
  height: number | null;
  alt: Bilingual;
}

/** GET /admin/theme-catalog (since phase C: filtered, sorted and paged). */
export type ThemeCatalogQuery = {
  pricing?: ThemePricingType;
  /** a-z, digits and "-", 1–40. */
  tag?: string;
  /** In the name, Arabic or English (case-insensitive), up to 100 characters. */
  search?: string;
  sort?: ThemeCatalogSort;
  page?: number;
  /** Default themes.catalog_per_page (24) · 1 to themes.max_per_page (100); above it: 422 (since phase D both are settings). */
  per_page?: number;
};

/** meta of GET /admin/theme-catalog: page numbers, the sort used, and the library's use against the plan (limit null = none). */
export interface ThemeCatalogListMeta extends PageMeta {
  sort: ThemeCatalogSort;
  library: { used: number; limit: number | null };
}

/** One section of a catalogue version (GET /admin/theme-catalog/{key}). */
export interface ThemeCatalogSection {
  type: string;
  version: number;
  /** Since phase C: never empty — the manifest's label, else lang labels.theme_sections.{type}, else the type itself. */
  name: Bilingual;
  /** The manifest's own label, as written ('' where it leaves a language empty). */
  label: Bilingual;
  /** Since phase C: the page template types it may be placed on (at least one). */
  templates: ThemeTemplateType[];
}

/** GET /admin/theme-catalog/{key}: the entry plus its released versions (newest first) and what the latest one holds. */
export interface ThemeCatalogDetail extends ThemeCatalogEntry {
  versions: ThemeVersionSummary[];
  sections: ThemeCatalogSection[];
  setting_groups: { group: string; label: Bilingual }[];
  presets: { id: string; label: Bilingual }[];
}

/** One revision in short (settings, or a page template from phase B). Numbered within the theme from 1. */
export interface ThemeRevisionSummary {
  id: string;
  number: number;
  target: 'settings' | 'template';
  /** The page template; null for settings. */
  store_theme_template_id: string | null;
  kind: ThemeRevisionKind;
  note: string;
  /** Since phase B: active, or archived (beyond themes.revisions_kept; still listed with status=archived and restorable). */
  status: ThemeRevisionStatus;
  archived_at: string | null;
  by: StoreActor;
  at: string;
}

export type ThemeRevisionStatus = 'active' | 'archived';

/** One theme of the store's library (GET /admin/themes and every library action). */
export interface StoreTheme {
  id: string;
  name: string;
  role: StoreThemeRole;
  license_status: ThemeLicenseStatus;
  origin: StoreThemeOrigin;
  /** The source of a duplicate (or of an updated copy); null otherwise. */
  parent_store_theme_id: string | null;
  theme: { id: string; key: string; name: Bilingual; pricing_type: ThemePricingType; status: ThemeStatus };
  version: { id: string; version: string; status: ThemeVersionStatus };
  /** A newer released version of the same template exists (since phase E GET /admin/themes/{id}/updates says whether it can be reached and what blocks it). */
  update_available: boolean;
  latest_version: { id: string; version: string } | null;
  /** The published settings revision. */
  settings_revision: ThemeRevisionSummary | null;
  /** The draft differs from the published values. */
  settings_has_unpublished_changes: boolean;
  published_at: string | null;
  archived_at: string | null;
  archived_reason: StoreThemeArchivedReason;
  created_by: StoreActor;
  created_at: string;
  updated_at: string;
}

/** meta of GET /admin/themes: the plan's allowance outside the archive (null = no limit) and how many there are. */
export interface StoreThemeListMeta {
  limit: number | null;
  used: number;
}

/** One change of a store theme (append-only). changes: { field: { from, to } }. reason: the publication reason, or the note. */
export interface StoreThemeEvent {
  id: string;
  store_theme_id: string;
  event: StoreThemeEventName;
  changes: Record<string, { from: unknown; to: unknown }>;
  reason: string;
  by: StoreActor;
  at: string;
}

/** One time a theme was published (append-only). */
export interface StoreThemePublication {
  id: string;
  store_theme_id: string;
  /** The theme it replaced; null for the store's first. */
  previous_store_theme_id: string | null;
  theme_id: string;
  theme_version_id: string;
  settings_revision_id: string | null;
  reason: ThemePublicationReason;
  note: string;
  by: StoreActor;
  at: string;
}

/** GET /admin/themes/{id}: with its history and every publication. */
export interface StoreThemeDetail extends StoreTheme {
  events: StoreThemeEvent[];
  publications: StoreThemePublication[];
}

/** GET /admin/themes ?role= (default all): the published theme first, then the others, newest first. */
export type StoreThemeQuery = {
  role?: StoreThemeRole | 'all';
};

/** The kinds of setting field a manifest may declare. */
export type ThemeFieldType =
  | 'text' | 'richtext' | 'number' | 'range' | 'checkbox' | 'select' | 'color' | 'font'
  | 'image' | 'product' | 'category' | 'page' | 'link';

/** One field of the settings form, as the manifest declares it. Build the input from type. */
export interface ThemeSettingField {
  /** The key in draft / published. */
  id: string;
  type: ThemeFieldType;
  label: Bilingual;
  info?: Bilingual;
  default: ThemeSettingValue;
  /** select and font. */
  options?: { value: string; label: Bilingual }[];
  /** number and range (range: min, max and step required). */
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** text and richtext. */
  maxLength?: number;
}

export interface ThemeSettingGroup {
  group: string;
  label: Bilingual;
  fields: ThemeSettingField[];
}

/** A ready-made set of values (souqly-basic: "dark", "warm"): apply it to the form, then save. */
export interface ThemePreset {
  id: string;
  label: Bilingual;
  settings: ThemeSettingValues;
}

/** An image is always a media library id, never an address. */
export interface MediaRef {
  mediaId: string;
}

export type ThemeEntityRef = { type: 'product' | 'category' | 'page'; id: string };
export type ThemeLinkValue = { type: 'none' } | { type: 'url'; url: string } | ThemeEntityRef;

/**
 * A setting's value by field type: text / richtext → Bilingual (both languages) · number / range → number ·
 * checkbox → boolean · select / font → one option's value · color → "#RRGGBB" · image → MediaRef | null ·
 * product / category / page → ThemeEntityRef | null · link → ThemeLinkValue | null.
 */
export type ThemeSettingValue = string | number | boolean | Bilingual | MediaRef | ThemeEntityRef | ThemeLinkValue | null;
export type ThemeSettingValues = Record<string, ThemeSettingValue>;

/** What the documents point at, by id: { id, url, width, height, alt, variants, status }. An archived one is still listed: show a fallback. */
export interface ThemeMediaEntry {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  alt: { ar: string; en: string };
  variants: unknown[];
  status: MediaStatus;
}

/** GET /admin/themes/{id}/settings, and the answer of PUT …/settings and POST …/settings/publish. */
export interface ThemeSettingsScreen {
  store_theme_id: string;
  role: StoreThemeRole;
  license_status: ThemeLicenseStatus;
  version: { id: string; version: string; schema_version: number };
  /** The form: groups and fields from the version's manifest. */
  groups: ThemeSettingGroup[];
  presets: ThemePreset[];
  /** The working values (every field). */
  draft: ThemeSettingValues;
  /** What the storefront shows (on the published theme). */
  published: ThemeSettingValues;
  published_revision: ThemeRevisionSummary | null;
  /** The newest settings revision, saved or published. */
  last_revision: ThemeRevisionSummary | null;
  has_unpublished_changes: boolean;
  /** Every image the draft and the published values point at, by id. */
  media: Record<string, ThemeMediaEntry>;
}

/** PUT /admin/themes/{id}/settings: fields left out keep their draft value. note: up to 500 characters. */
export interface ThemeSettingsInput {
  settings: ThemeSettingValues;
  note?: string | null;
}

/** A page-template document (the header and footer groups in phase A). */
export interface ThemeTemplateDocument {
  schemaVersion: 1;
  sections: unknown[];
  [key: string]: unknown;
}

/** The header or footer of GET /storefront/theme: the published document and its revision. */
export interface StorefrontThemeGroup {
  template_id: string | null;
  document: ThemeTemplateDocument;
  revision: { id: string; number: number } | null;
}

/**
 * GET /storefront/theme — what the storefront renders every page with. Published values only, never a draft.
 * 404 theme_not_available when the store has no published theme.
 */
export interface StorefrontTheme {
  /** null with a catalogue preview token (phase C): no store theme exists yet. */
  store_theme_id: string | null;
  theme: { key: string; name: Bilingual };
  version: { id: string; version: string; schema_version: number };
  settings: ThemeSettingValues;
  settings_revision: { id: string; number: number } | null;
  header: StorefrontThemeGroup;
  footer: StorefrontThemeGroup;
  /** The newest published revision number in this answer: put it in the cache key. */
  revision: number;
  published_at: string | null;
  /** Every image the settings, header and footer point at. */
  media: Record<string, ThemeMediaEntry>;
  /** Since phase B: true = the drafts of the theme a preview token names (never cache or index it). */
  preview: boolean;
  /**
   * Since phase C: none · store_theme (a library theme's drafts) · catalog_version (a catalogue version's default settings,
   * header and footer before it is added; settings_revision null, revision 0, published_at null).
   */
  preview_kind: PreviewKind;
  /** Since phase B: what the header and footer point at, as GET /storefront/render gives it. */
  data: StorefrontRenderData;
  /** Since phase B: "store:{id}", "theme:{id}" and what data holds; clear the cached answer when a notification names one. */
  cache_tags: string[];
  /** Since phase E: where the logo and primary colour come from (the theme setting logo_source; custom on a version without it). */
  logo_source: ThemeLogoSource;
  /** Since phase E: the logo and primary colour to SHOW (draw these, not settings.logo / settings.color_primary, which stay the theme's own values). */
  brand: StorefrontBrand;
}

/** Since phase B, the events a cache-refresh notification may carry. */
export type StorefrontNotificationEvent =
  | 'theme_published' | 'theme_settings_published'
  | 'template_published' | 'template_archived' | 'template_restored'
  | 'page_published' | 'page_updated' | 'page_unpublished' | 'page_archived'
  | 'product_created' | 'product_updated' | 'product_price_changed' | 'product_stock_changed' | 'product_archived' | 'product_deleted'
  | 'category_changed'
  // Since phase E: the store's branding logo or primary colour changed (tags ["store:{id}"]; payload { branding: { logo_url, primary_color } }).
  | 'store_branding_changed';

/**
 * The body the storefront's POST /api/revalidate receives (signed: see the frontend guide, sections 20.6 and 20.16).
 * Clear every cached answer whose cache_tags share a tag with tags.
 */
export interface StorefrontRevalidateBody {
  id: string;
  event: StorefrontNotificationEvent;
  store_id: string;
  /** "store:{id}" always, then "theme:{id}", "template:{id}", "page:{id}", "product:{id}" or "category:{id}". */
  tags: string[];
  /** Depends on the event, e.g. { store_theme_id, template_id, template_type, suffix, revision }, { page_id, slug }, { product_id, changes }. */
  payload: Record<string, unknown>;
  sent_at: string;
}

// ── Themes, phase B: page templates, revisions, preview, free-form pages, render (since November 20) ──

export type ThemeTemplateStatus = 'active' | 'archived';
/** Only these three types have alternates. */
export type AlternateTemplateType = 'product' | 'category' | 'page';

/** One page template of a theme (GET /admin/themes/{id}/templates). Every field always present. */
export interface ThemeTemplateSummary {
  id: string;
  store_theme_id: string;
  template_type: ThemeTemplateType;
  /** "default", or the alternate's name. */
  suffix: string;
  /** "product", or "product.offer". */
  handle: string;
  is_default: boolean;
  status: ThemeTemplateStatus;
  archived_at: string | null;
  published_revision: ThemeRevisionSummary | null;
  /** The draft differs from the published document. */
  has_unpublished_changes: boolean;
  /** Products, categories or pages that chose this alternate (0 for a default). */
  used_by_count: number;
  /** system: the templates a theme starts with · merchant: an alternate. */
  created_by: StoreActor;
  created_at: string | null;
  updated_at: string | null;
}

/** meta of GET /admin/themes/{id}/templates. */
export interface ThemeTemplateListMeta {
  /** The plan allows alternates (feature alternate_templates; off on free). */
  alternate_templates: boolean;
  alternate_types: AlternateTemplateType[];
}

/** One template for the editor (GET, PUT, publish, archive and restore of /admin/themes/{id}/templates/{templateId}). */
export interface ThemeTemplateDetail extends ThemeTemplateSummary {
  draft: ThemeTemplateDocument;
  published: ThemeTemplateDocument;
  last_revision: ThemeRevisionSummary | null;
  editor: {
    /** The manifest's section definitions that may be placed on this type (settings, blocks, limits). */
    sections: Record<string, unknown>[];
    /** The definitions of the blocks those sections allow. */
    blocks: Record<string, unknown>[];
    /** section id → type: present once each, never removed or duplicated. */
    locked_sections: Record<string, string>;
    limits: { max_sections_per_template: number; max_blocks_per_section: number; max_document_kb: number };
  };
  /** Every image the draft and the published document point at. */
  media: Record<string, ThemeMediaEntry>;
}

/** POST /admin/themes/{id}/templates/{templateId}/archive adds who falls back to the default template. */
export interface ThemeTemplateArchived extends ThemeTemplateDetail {
  falls_back: {
    type: ThemeTemplateType;
    suffix: string;
    count: number;
    items: { id: string; slug: string; name: Bilingual }[];
  };
}

/** POST /admin/themes/{id}/templates: published at once as a copy of the type's default (or of copy_from_template_id). */
export interface ThemeTemplateInput {
  template_type: AlternateTemplateType;
  /** Lower-case letters, digits, "_" and "-" (1–40), not "default". */
  suffix: string;
  copy_from_template_id?: string | null;
}

/** PUT /admin/themes/{id}/templates/{templateId}: the whole document; a "saved" revision. */
export interface ThemeTemplateSaveInput {
  document: ThemeTemplateDocument;
  note?: string | null;
}

/** GET /admin/themes/{id}/revisions. */
export type ThemeRevisionQuery = {
  target?: 'settings' | 'template';
  template_id?: string;
  /** active (the default) · archived · all. */
  status?: ThemeRevisionStatus | 'all';
  kind?: ThemeRevisionKind;
  page?: number;
  /** Default themes.list_per_page (30; it was 20 before phase D) · 1 to themes.max_per_page (100). */
  per_page?: number;
};

/** A revision in the list (and, with document and media, GET …/revisions/{revisionId} and the rollback's answer). */
export interface ThemeRevision extends ThemeRevisionSummary {
  template: { id: string; template_type: ThemeTemplateType; suffix: string; handle: string; status: ThemeTemplateStatus } | null;
  document?: ThemeTemplateDocument | ThemeSettingValues;
  media?: Record<string, ThemeMediaEntry>;
}

/** meta of GET /admin/themes/{id}/revisions. */
export interface ThemeRevisionListMeta extends PageMeta {
  revisions_kept: number;
}

/** POST /admin/themes/{id}/preview-token. Keep it in a preview-only cookie; send it as X-Preview-Token. */
export interface PreviewToken {
  /** "pv1.{payload}.{random}.{signature}"; only its hash is stored. */
  token: string;
  store_theme_id: string;
  expires_at: string;
  expires_in_minutes: number;
  header: 'X-Preview-Token';
  query_parameter: 'preview_token';
  issued_by: { id: number | null; name: string };
}

/** revoked and version_unavailable (the version withdrawn, or its template left the catalogue) since phase C. */
export type PreviewTokenInvalidReason =
  | 'malformed' | 'signature' | 'expired' | 'other_store' | 'unknown' | 'revoked' | 'theme_archived' | 'version_unavailable';

// ── Themes, phase C: catalogue previews, preview-token list and revocation, platform media and usage (since November 20) ──

/** What a preview answer shows (since phase C): none · store_theme (a library theme's drafts) · catalog_version (a catalogue version's defaults). */
export type PreviewKind = 'none' | 'store_theme' | 'catalog_version';
export type PreviewTokenKind = 'store_theme' | 'catalog_version';
/** revoked wins over expired: it was ended on purpose. */
export type PreviewTokenStatus = 'active' | 'expired' | 'revoked';

/**
 * POST /admin/theme-catalog/{key}/preview-token: preview a released version (the latest, or version) with the store's own
 * products, categories and published pages before adding it. Nothing is added to the library. Used exactly like PreviewToken.
 */
export interface CatalogPreviewToken {
  token: string;
  kind: 'catalog_version';
  store_theme_id: null;
  theme: { key: string; name: Bilingual };
  version: { id: string; version: string };
  expires_at: string;
  expires_in_minutes: number;
  header: 'X-Preview-Token';
  query_parameter: 'preview_token';
  issued_by: { id: number | null; name: string };
}

/** POST /admin/theme-catalog/{key}/preview-token. */
export interface CatalogPreviewTokenInput {
  /** "1.2.0": a released version of the template; left out = the latest. Unknown or not released: 404. */
  version?: string;
}

/**
 * One issued preview token (GET /admin/themes/{id}/preview-tokens, GET /admin/theme-catalog/{key}/preview-tokens, and the
 * revoke answer). Every field always present; the token itself is never shown again.
 */
export interface PreviewTokenRecord {
  id: string;
  kind: PreviewTokenKind;
  /** store_theme tokens; null for catalog_version. */
  store_theme_id: string | null;
  /** catalog_version tokens; null for store_theme. */
  theme_version_id: string | null;
  status: PreviewTokenStatus;
  expires_at: string | null;
  issued_by: { id: number | null; name: string };
  issued_at: string | null;
  /** null when not revoked. Append-only, once. */
  /** by.type: merchant (a store account) · platform_admin (since phase D: support revoked it, by.id the administrator). */
  revocation: { reason: string; by: { type: 'merchant' | 'platform_admin'; id: number | null; name: string }; at: string | null } | null;
}

export type PreviewTokenQuery = {
  /** all (the default) · active · expired · revoked. */
  status?: PreviewTokenStatus | 'all';
  page?: number;
  /** Default themes.list_per_page (30) · 1 to themes.max_per_page (100); above it: 422 (since phase D both are settings). */
  per_page?: number;
};

/** GET /platform/stores/{id}/theme-preview-tokens (since phase D): the same filters, plus the token kind. */
export type PlatformPreviewTokenQuery = PreviewTokenQuery & { kind?: PreviewTokenKind };

/** meta of the preview-token lists: page numbers and the status filter used. */
export interface PreviewTokenListMeta extends PageMeta {
  status: PreviewTokenStatus | 'all';
}

/** One alternate a publish would lose (409 theme_missing_alternates, errors.missing). */
export interface MissingAlternate {
  type: AlternateTemplateType;
  suffix: string;
  /** How many products, categories or pages (not archived) ask for it. */
  count: number;
}

/** POST /admin/themes/{id}/publish. */
export interface StoreThemePublishInput {
  note?: string | null;
  /** Since phase C: publish even when alternates are missing (409 theme_missing_alternates); they show with the default, and the note records which. */
  confirm_fallback?: boolean;
}

export type PageStatus = 'draft' | 'published' | 'archived';
export type PageArchivedReason = 'none' | 'merchant' | 'over_limit';
export type PageEventName = 'created' | 'updated' | 'published' | 'unpublished' | 'archived' | 'restored';

/** A free-form page in the dashboard (GET /admin/pages and every page action). */
export interface StorePage {
  id: string;
  slug: string;
  title: Bilingual;
  /** Rich text in both languages, only the allowed tags. */
  body: Bilingual;
  template_suffix: string;
  seo: { title: Bilingual; description: Bilingual };
  status: PageStatus;
  published_at: string | null;
  archived_at: string | null;
  archived_reason: PageArchivedReason;
  created_by: StoreActor;
  created_at: string | null;
  updated_at: string | null;
}

/** One change of a page (append-only). reason: merchant or over_limit for archiving. */
export interface PageEvent {
  id: string;
  page_id: string;
  event: PageEventName;
  changes: Record<string, { from: unknown; to: unknown }>;
  reason: string;
  by: StoreActor;
  at: string | null;
}

/** GET /admin/pages/{id}. */
export interface StorePageDetail extends StorePage {
  events: PageEvent[];
}

/** meta of GET /admin/pages: pages outside the archive against the plan's max_pages (limit null = none). */
export interface StorePageListMeta extends PageMeta {
  limit: number | null;
  used: number;
}

export type StorePageQuery = {
  /** all (the default) · draft · published · archived. */
  status?: PageStatus | 'all';
  /** The slug, or the title in either language. */
  search?: string;
  page?: number;
  /** Default themes.list_per_page (30; it was 20 before phase D) · 1 to themes.max_per_page (100). */
  per_page?: number;
};

/** POST /admin/pages (slug and title required) and PATCH /admin/pages/{id} (anything left out stays). */
export interface StorePageInput {
  /** Lower-case letters and digits in words joined by "-" (max 120); unique in the store; not reserved. */
  slug: string;
  /** At least one language filled in (max 200 each). */
  title: Partial<Bilingual>;
  /** Up to themes.page_body_max_chars characters per language; tags outside the allowlist are refused (422), not cleaned. */
  body?: Partial<Bilingual> | null;
  template_suffix?: string;
  seo?: { title?: Partial<Bilingual>; description?: Partial<Bilingual> } | null;
}

/** GET /storefront/pages/{slug}: a published page (a draft too with a theme's preview token; published only with a catalogue one). */
export interface StorefrontPage {
  id: string;
  slug: string;
  title: Bilingual;
  body: Bilingual;
  template_suffix: string;
  seo: { title: Bilingual; description: Bilingual };
  status: PageStatus;
  published_at: string | null;
  updated_at: string | null;
  cache_tags: string[];
  preview: boolean;
}

/** index | product | category | page | cart | search | account | not_found. */
export type StorefrontRenderType = 'index' | 'product' | 'category' | 'page' | 'cart' | 'search' | 'account' | 'not_found';
/** none · not_found: no active alternate of that name in the theme · not_in_plan: the plan's alternate_templates is off. */
export type TemplateFallbackReason = 'none' | 'not_found' | 'not_in_plan';

/**
 * Everything the documents point at, loaded together. A reference missing here is not available now (archived, a
 * draft, deleted, hidden, above the plan): render the section's safe fallback, never an error.
 */
export interface StorefrontRenderData {
  products: Record<string, StorefrontProduct>;
  categories: Record<string, Category>;
  pages: Record<string, { id: string; slug: string; title: Bilingual; status: PageStatus }>;
  media: Record<string, ThemeMediaEntry>;
  /** Per section id: productGrid → { products: ids in order }, categoryList → { categories: ids in order }. */
  sections: Record<string, { products?: string[]; categories?: string[] }>;
}

/**
 * GET /storefront/render?path=… — one storefront path resolved to a page type and template, with everything to draw it.
 * An unknown path (or a product, category or page not on sale, visible or published) answers HTTP 404 with this same
 * body: type not_found and the not_found template. Cache by path + revision; never cache when preview is true.
 */
export interface StorefrontRender {
  path: string;
  type: StorefrontRenderType;
  http_status: 200 | 404;
  /** store_theme_id and settings_revision are null in a catalogue preview (phase C). */
  theme: { store_theme_id: string | null; key: string; name: Bilingual; version: string; settings_revision: number | null };
  template: {
    /** null in a catalogue preview: the version's own default, no store template exists. */
    id: string | null;
    type: ThemeTemplateType;
    suffix: string;
    handle: string;
    /** What the product, category or page asked for (or the preview's template parameter). */
    requested_suffix: string;
    /** true: the default template is shown in place of the requested alternate. */
    fallback: boolean;
    fallback_reason: TemplateFallbackReason;
  };
  document: ThemeTemplateDocument;
  /**
   * published, or draft in a preview, or (since phase C) catalog_default: a catalogue version's default document for the
   * page type, before the template is added. That version has no alternates: one asked for is shown with the default
   * (fallback true, fallback_reason not_found).
   */
  document_source: 'published' | 'draft' | 'catalog_default';
  /** The template's published revision: part of the cache key. */
  revision: { id: string; number: number } | null;
  entity:
    | ({ type: 'product' } & StorefrontProduct)
    | ({ type: 'category' } & Category)
    | ({ type: 'page' } & Omit<StorefrontPage, 'cache_tags' | 'preview'>)
    | null;
  data: StorefrontRenderData;
  /** store, theme, template, the entity and everything in data, e.g. "product:{id}" ("theme_version:{id}" in a catalogue preview). */
  cache_tags: string[];
  preview: boolean;
  /** Since phase C: none · store_theme · catalog_version. */
  preview_kind: PreviewKind;
}

export interface StorefrontNotificationRetry {
  id: string;
  from_status: StorefrontNotificationStatus;
  from_attempts: number;
  from_error: string;
  by: { type: 'merchant' | 'platform_admin'; id: number | null; name: string };
  at: string | null;
}

/** GET /admin/storefront-notifications and GET /platform/stores/{id}/storefront-notifications. */
export interface StorefrontNotification {
  id: string;
  event: StorefrontNotificationEvent;
  tags: string[];
  payload: Record<string, unknown>;
  target_url: string;
  status: StorefrontNotificationStatus;
  attempts: number;
  response_status: number | null;
  /** "" when none; "http_500", "revalidate_url_not_set" … */
  last_error: string;
  last_attempt_at: string | null;
  sent_at: string | null;
  created_at: string | null;
  /** Every resend, with who asked (append-only). */
  retries: StorefrontNotificationRetry[];
}

export type StorefrontNotificationQuery = {
  status?: StorefrontNotificationStatus;
  event?: StorefrontNotificationEvent;
  page?: number;
  /** Default themes.list_per_page (30; it was 20 before phase D) · 1 to themes.max_per_page (100). */
  per_page?: number;
};

/** meta: configured false = no revalidate address or secret: every notification is skipped_not_configured. */
export interface StorefrontNotificationListMeta extends PageMeta {
  configured: boolean;
}

// ── Themes, platform side (themes.manage) ──

/** GET /platform/themes (every state) and the base of the platform's view. */
export interface PlatformTheme {
  id: string;
  key: string;
  name: Bilingual;
  description: Bilingual;
  pricing_type: ThemePricingType;
  price_amount: number;
  currency: string;
  status: ThemeStatus;
  /** Exactly one on the platform: free and published. */
  is_default: boolean;
  /** Since phase C: platform images in display order (see ThemePreviewImage). */
  preview_images: ThemePreviewImage[];
  tags: string[];
  latest_version_id: string | null;
  latest_version: ThemeVersionSummary | null;
  created_by: PlatformActor;
  created_at: string;
  updated_at: string;
}

/** Since phase C: how many stores use a template (from the theme_store_usages counter table). */
export interface ThemeStoreStats {
  /** Stores whose published theme is on it. */
  published: number;
  /** Stores with at least one theme on it outside the archive (the published one included). */
  in_library: number;
  /** Stores that ever had a theme on it, archived ones included. */
  ever: number;
}

/** One row of GET /platform/themes (since phase C: with counts, the stores using it and its history). */
export interface PlatformThemeListItem extends PlatformTheme {
  versions_count: number;
  released_versions_count: number;
  stores: ThemeStoreStats;
  /** Every change of its state, price, default or images, oldest first, with the reason. */
  history: ThemeStatusChange[];
}

/** GET /platform/themes (since phase C: filtered and paged). */
export type PlatformThemeQuery = {
  status?: ThemeStatus;
  pricing?: ThemePricingType;
  tag?: string;
  /** In the name (Arabic or English) or the key, up to 100 characters. */
  search?: string;
  page?: number;
  /** Default themes.list_per_page (30) · 1 to themes.max_per_page (100); above it: 422 (since phase D both are settings). */
  per_page?: number;
};

/** in_library (the default): a theme on it outside the archive · published: the store's published theme is on it · any: archived ones too. */
export type ThemeStoreUsageFilter = 'in_library' | 'published' | 'any';

/** One store of GET /platform/themes/{id}/stores (since phase C). Most recently changed first. */
export interface ThemeStoreUsageRow {
  store: { id: string; name: string; slug: string; status: TenantStatus; plan: string };
  /** The store's themes on this template outside the archive. */
  library_count: number;
  archived_count: number;
  is_published: boolean;
  published_store_theme_id: string | null;
  published_version: { id: string; version: string } | null;
  first_added_at: string | null;
  last_changed_at: string | null;
}

export type ThemeStoreUsageQuery = { usage?: ThemeStoreUsageFilter; page?: number; per_page?: number };

export interface ThemeStoreUsageListMeta extends PageMeta {
  usage: ThemeStoreUsageFilter;
  theme: { id: string; key: string };
}

/** upload (POST /platform/media) · migrated (an address a template used before phase C). */
export type PlatformMediaSource = 'upload' | 'migrated';
export type PlatformMediaStatus = 'active' | 'archived';

/** One of the platform's own images (since phase C): the catalogue's preview images, which belong to no store. Never deleted. */
export interface PlatformMediaAsset {
  id: string;
  kind: 'image';
  source: PlatformMediaSource;
  url: string;
  /** '' for a migrated address that is not on our disk. */
  path: string;
  /** null = not known (migrated). */
  width: number | null;
  height: number | null;
  bytes: number | null;
  mime: string;
  alt: Bilingual;
  status: PlatformMediaStatus;
  uploaded_by: { type: 'platform_admin' | 'system'; id: number | null; name: string };
  created_at: string | null;
  updated_at: string | null;
}

/**
 * One change of a platform image (append-only): uploaded, migrated; since phase D alt_changed (changes.alt and
 * changes.templates_updated: the template keys whose preview_images took the new text), archived (changes.reason and
 * changes.still_shown_by: the templates still showing it) and restored (changes.reason).
 */
export interface PlatformMediaAssetEvent {
  id: string;
  event: 'uploaded' | 'migrated' | 'alt_changed' | 'archived' | 'restored';
  changes: Record<string, { from: unknown; to: unknown }>;
  by: { type: 'platform_admin' | 'system'; id: number | null; name: string };
  created_at: string | null;
}

/** GET /platform/media/{id}, and (since phase D) the answer of PATCH, archive and restore. */
export interface PlatformMediaAssetDetail extends PlatformMediaAsset {
  /** Since phase D: the keys of the templates whose catalogue images include it. */
  used_by: string[];
  events: PlatformMediaAssetEvent[];
}

/** GET /platform/media (since phase D: the status filter; both states when left out). */
export type PlatformMediaQuery = {
  status?: PlatformMediaStatus;
  page?: number;
  /** Default themes.list_per_page (30) · 1 to themes.max_per_page (100). */
  per_page?: number;
};

/** PATCH /platform/media/{id} (since phase D): a language left out keeps its text (each up to 300 characters). */
export interface PlatformMediaAltInput {
  alt: { ar?: string | null; en?: string | null };
}

// ── Themes, phase D: paid templates and their licences (commit f095d16) ─────

/** A licence's own state (not the store theme's license_status). Only pending_payment and active are "open": at most one per store and template. */
export type ThemeLicenseState = 'pending_payment' | 'active' | 'refunded' | 'revoked' | 'transferred' | 'cancelled';
/** purchase: bought by the owner · grant: given by the platform · transfer: moved from another store · free: reserved (never created: a free template needs no licence). */
export type ThemeLicenseSource = 'free' | 'purchase' | 'grant' | 'transfer';
/**
 * The switch to the default template after a licence ended: none (it did not end, or was cancelled) · scheduled (at
 * fallback_at, themes.license_fallback_days after the end) · applied (the default template was published) · not_needed
 * (the store was licensed again, or its published theme is on another template).
 */
export type ThemeLicenseFallbackStatus = 'none' | 'scheduled' | 'applied' | 'not_needed';
export type ThemeLicenseEventName =
  | 'requested' | 'cancelled' | 'activated' | 'refunded' | 'revoked' | 'transferred_out' | 'transferred_in' | 'granted'
  | 'fallback_scheduled' | 'fallback_applied' | 'fallback_not_needed'
  // Since phase E: past due with part of it paid (changes: payment_state, paid_amount, balance_amount, due_at, owner_reminded).
  | 'payment_overdue';

/** One change of a licence (append-only), oldest first. */
export interface ThemeLicenseEvent {
  id: string;
  theme_license_id: string;
  event: ThemeLicenseEventName;
  /** Minor units: the price asked (requested), the amount paid (activated), the amount given back (refunded); 0 otherwise. */
  amount: number;
  currency: string;
  /** '' when none. fallback_not_needed: licensed_again | not_published; fallback_applied: license_ended. */
  reason: string;
  /** Since phase E: the reason as a code where there is one (cancelled, refunded, revoked, transferred_out), '' otherwise; reason_label its text in the reader's language. */
  reason_code: ThemeLicenseEndReasonCode;
  reason_label: string;
  changes: Record<string, { from: unknown; to: unknown }>;
  /** merchant (a store account) · platform_admin · system (a lapse, the scheduled switch, a payment recorded without an administrator). */
  actor: { type: 'merchant' | 'platform_admin' | 'system'; id: number | null; name: string };
  at: string | null;
}

/** A template licence, every field always present (GET /admin/theme-licenses and the platform's detail). */
export interface ThemeLicense {
  id: string;
  store_id: string;
  theme: { id: string; key: string; name: Bilingual; pricing_type: ThemePricingType; status: ThemeStatus };
  source: ThemeLicenseSource;
  status: ThemeLicenseState;
  /** What this store was charged (the template's price when it asked); 0 for a grant or a transfer. Minor units. */
  price_amount: number;
  currency: string;
  /** Given back on a refund (0 until then). */
  refunded_amount: number;
  /** The purchase invoice; null for a grant or a transfer. */
  invoice_id: string | null;
  /** Since audit wave 3 on the dashboard: only { id, number, status } (InvoiceRef) for an account without the "settings" permission. */
  invoice: {
    id: string;
    number: string;
    status: InvoiceStatus;
    total_amount: number;
    paid_amount: number;
    balance_amount: number;
    refunded_amount: number;
    due_at: string | null;
    is_overdue: boolean;
  } | InvoiceRef | null;
  requested_at: string | null;
  activated_at: string | null;
  ended_at: string | null;
  /** Why it ended or was cancelled, as written at the time ('' while it has not). */
  end_reason: string;
  /** Since phase E: the same as a code, and its text in the reader's language (show the label). */
  end_reason_code: ThemeLicenseEndReasonCode;
  end_reason_label: string;
  /** Since phase E: none · awaiting · overdue_unpaid · overdue_partly_paid (the platform decides). */
  payment_state: ThemeLicensePaymentState;
  /** Since phase E: when it was found past due with part of it paid (the owner reminded once); null otherwise. */
  payment_overdue_at: string | null;
  /** A purchase that started: the platform may refund it until then (themes.refund_window_days); null otherwise. */
  refundable_until: string | null;
  /** When the store switches to the default template if it still shows this one; null unless it ended. */
  fallback_at: string | null;
  fallback_status: ThemeLicenseFallbackStatus;
  fallback_settled_at: string | null;
  /** The default-template theme the switch published (null until applied). */
  fallback_store_theme_id: string | null;
  transferred_from: { store_id: string; license_id: string | null } | null;
  transferred_to: { store_id: string; license_id: string | null } | null;
  created_by: { type: 'merchant' | 'platform_admin'; id: number | null; name: string };
  created_at: string | null;
  updated_at: string | null;
  /** Every change, oldest first (always in the lists and details of this API). */
  events: ThemeLicenseEvent[];
}

/** GET /admin/theme-licenses/{id}, and the answers of POST /admin/theme-licenses and …/cancel. */
export interface ThemeLicenseDetail {
  license: ThemeLicense;
  /**
   * The purchase invoice in full (lines, payments, refunds, and pay while unpaid); null for a grant or a transfer.
   * Since audit wave 3 only InvoiceRef ({ id, number, status }) for an account without the "settings" permission (the owner sees it all).
   */
  invoice: Invoice | InvoiceRef | null;
}

/** Since audit wave 3: an invoice as a team member without "settings" sees it on the licence screens. Test 'lines' in invoice for the full one. */
export interface InvoiceRef {
  id: string;
  number: string;
  status: InvoiceStatus;
}

/** GET /admin/theme-licenses. Newest first; paged. */
export type ThemeLicenseQuery = {
  status?: ThemeLicenseState;
  /** A template key. */
  theme?: string;
  page?: number;
  /** Default themes.list_per_page (30) · 1 to themes.max_per_page (100). */
  per_page?: number;
};

/** The store on the platform's licence screens. */
export interface ThemeLicenseStore {
  id: string | null;
  name: string;
  slug: string;
  status: TenantStatus | null;
  plan: string;
}

/** GET /platform/theme-licenses/{id}, and the answers of refund, revoke, cancel and grant. */
export interface PlatformThemeLicenseDetail extends ThemeLicenseDetail {
  store: ThemeLicenseStore;
}

/** POST /platform/theme-licenses/{id}/transfer: the licence that ended here and the one that started there. */
export interface ThemeLicenseTransferResult {
  from: PlatformThemeLicenseDetail;
  to: PlatformThemeLicenseDetail;
}

/** One row of GET /platform/theme-licenses (from the platform's copy: no history; open the licence for it). */
export interface PlatformThemeLicenseRow {
  id: string;
  store: ThemeLicenseStore;
  theme: { id: string; key: string; name: Bilingual };
  source: ThemeLicenseSource;
  status: ThemeLicenseState;
  invoice_id: string | null;
  price_amount: number;
  refunded_amount: number;
  currency: string;
  requested_at: string | null;
  activated_at: string | null;
  ended_at: string | null;
  fallback_at: string | null;
  fallback_status: ThemeLicenseFallbackStatus;
  /** Since phase E. */
  payment_state: ThemeLicensePaymentState;
  invoice_due_at: string | null;
  payment_overdue_at: string | null;
  end_reason_code: ThemeLicenseEndReasonCode;
  end_reason_label: string;
  updated_at: string | null;
}

/** GET /platform/theme-licenses. Newest first; paged. */
export type PlatformThemeLicenseQuery = {
  status?: ThemeLicenseState;
  source?: ThemeLicenseSource;
  /** A template key. */
  theme?: string;
  store_id?: string;
  fallback_status?: ThemeLicenseFallbackStatus;
  /** Since phase E: pending_payment requests only (overdue_partly_paid = waiting for the platform's decision). */
  payment_state?: Exclude<ThemeLicensePaymentState, 'none'>;
  page?: number;
  /** Default themes.list_per_page (30) · 1 to themes.max_per_page (100). */
  per_page?: number;
};

/** meta of GET /platform/stores/{id}/theme-licenses (not paged: every licence of the store). */
export interface StoreThemeLicensesMeta {
  store: ThemeLicenseStore;
}

/** POST /platform/stores/{id}/theme-licenses: a grant, active at once. reason 3–500. */
export interface ThemeLicenseGrantInput {
  theme_key: string;
  reason: string;
}

/** POST /platform/theme-licenses/{id}/refund. amount in minor units (the price paid when left out; never more than paid and not already given back). */
export interface ThemeLicenseRefundInput {
  reason: string;
  amount?: number | null;
}

/** POST /platform/theme-licenses/{id}/transfer. reason 3–500. */
export interface ThemeLicenseTransferInput {
  to_store_id: string;
  reason: string;
}

/** GET /platform/reports/themes. Dates "YYYY-MM-DD", both optional and inclusive (to on or after from). */
export type ThemeReportQuery = {
  from?: string | null;
  to?: string | null;
  /** A template key. */
  theme?: string;
  pricing?: ThemePricingType;
};

/** Revenue in one currency: sales (purchases activated in the range) less refunds (licences refunded in the range). */
export interface ThemeReportRevenue {
  currency: string;
  sales_amount: number;
  refunded_amount: number;
  net_amount: number;
}

/** One template in the report. activated…cancelled count what happened in the range; *_now and stores are as of now. */
export interface ThemeReportRow {
  theme: {
    id: string;
    key: string;
    name: Bilingual;
    pricing_type: ThemePricingType;
    price_amount: number;
    currency: string;
    status: ThemeStatus;
    is_default: boolean;
  };
  licenses: {
    active_now: number;
    pending_now: number;
    activated: number;
    purchased: number;
    granted: number;
    transferred_in: number;
    refunded: number;
    revoked: number;
    transferred_out: number;
    cancelled: number;
  };
  /** One line per currency ([] when nothing was sold or refunded). A payment reversed after activation is not taken off. */
  revenue: ThemeReportRevenue[];
  stores: ThemeStoreStats;
}

export interface ThemeReportMeta {
  from: string | null;
  to: string | null;
  /** The revenue added up per currency. */
  totals: ThemeReportRevenue[];
}

/** meta of a "theme_license" invoice line (since phase D). */
export interface ThemeLicenseLineMeta {
  theme_id: string;
  theme_key: string;
  /** The template's latest released version when it was asked for. */
  theme_version: string | null;
  theme_license_id: string;
}

/** A version, every field (the platform's view). manifest only on upload and GET …/versions/{versionId}. */
export interface ThemeVersion {
  id: string;
  theme_id: string;
  version: string;
  schema_version: number;
  status: ThemeVersionStatus;
  changelog: Bilingual;
  /** The versions that have a migration to this one (phase E). */
  migrates_from: string[];
  section_types: { type: string; version: number }[];
  compatibility: {
    status: ThemeCompatibilityStatus;
    /** '' when unchecked. */
    source_url: string;
    checked_sections: { type: string; version: number }[];
    /** Why it was released unchecked ('' when checked). */
    reason: string;
    by: PlatformActor;
    at: string | null;
  };
  uploaded_by: PlatformActor;
  released_at: string | null;
  released_by: PlatformActor;
  withdrawn_at: string | null;
  withdrawn_by: PlatformActor;
  withdrawn_reason: string;
  created_at: string;
  manifest?: Record<string, unknown>;
}

/** One change of a template's or a version's state, price or default (append-only), with its reason. */
export interface ThemeStatusChange {
  id: string;
  theme_id: string;
  theme_version_id: string | null;
  subject: 'theme' | 'version';
  /** preview_images since phase C (from and to: the platform image ids, in order). */
  field: 'status' | 'price' | 'is_default' | 'preview_images';
  from: unknown;
  to: unknown;
  reason: string;
  by: { type: 'platform_admin' | 'system'; id: number | null; name: string };
  at: string;
}

/** GET /platform/themes/{id}, and the answer of create and update: with every version (newest first) and its history. */
export interface PlatformThemeDetail extends PlatformTheme {
  /** Since phase C. */
  versions_count: number;
  released_versions_count: number;
  stores: ThemeStoreStats;
  versions: ThemeVersion[];
  history: ThemeStatusChange[];
}

/** POST /platform/themes. Starts as a draft. A change of price, state or default (PATCH) needs a reason. */
export interface PlatformThemeInput {
  /** a-z, digits and "-", starting with a letter, 2–60; fixed for good. */
  key: string;
  name: Translations;
  description?: { ar?: string | null; en?: string | null };
  pricing_type: ThemePricingType;
  /** Required when paid; minor units. */
  price_amount?: number;
  /** One of the platform's billing currencies. */
  currency?: string;
  /**
   * Since phase C: up to 12 platform image ids (uuid, distinct; upload with POST /platform/media), in display order. Not an
   * active platform image: 422 on preview_images.{i}. A change is recorded in history (field preview_images).
   */
  preview_images?: string[];
  /** Up to 20, a-z, digits and "-". */
  tags?: string[];
  reason?: string | null;
}

/** PATCH /platform/themes/{id}. */
export type PlatformThemeUpdateInput = Partial<Omit<PlatformThemeInput, 'key'>> & {
  status?: ThemeStatus;
  is_default?: boolean;
};

/** POST /platform/themes/{id}/versions: the manifest as JSON (schemaVersion 1). Refused with 422 theme_document_invalid by path. */
export interface ThemeVersionInput {
  manifest: Record<string, unknown>;
  changelog: Translations;
  /**
   * "1.0.0"-style versions, up to 50: the earlier versions stores may update from, each needing a chain of migrations to
   * this one (since phase E; the manifest's own "migrations" [{ from, steps }] say how). Left out: every earlier version a chain reaches.
   */
  migrates_from?: string[];
}

/** POST …/versions/{versionId}/release. Without a capabilities address: confirm_unchecked true and a reason (3+ characters). */
export interface ThemeReleaseInput {
  confirm_unchecked?: boolean;
  reason?: string | null;
}

// ── Themes, phase E: versions and updates (commit 9095523) ─────────────

/**
 * Why a theme cannot be updated now: none · no_newer_version · no_migration_path (no chain of migrations leads from its
 * version to a newer one) · license_required (a paid template without an active licence; with one every update is free)
 * · library_full (the plan's max_store_themes: an update is a new theme in the library).
 */
export type ThemeUpdateBlockedReason = 'none' | 'no_newer_version' | 'no_migration_path' | 'license_required' | 'library_full';
/** not_required (a free template) · licensed (the store holds an active licence) · missing (a paid template without one). */
export type ThemeUpdateLicense = 'not_required' | 'licensed' | 'missing';

/** One newer released version in GET /admin/themes/{id}/updates, newest first. */
export interface ThemeUpdateVersion extends ThemeVersionSummary {
  /** The earlier versions stores may update from (each with a chain of migrations to this one). */
  migrates_from: string[];
  /** The versions an update passes through, in order (["1.0.0", "1.1.0"]); null = no chain from this theme's version. */
  chain: string[] | null;
  /** Never no_newer_version here; no_migration_path when chain is null. */
  blocked_reason: ThemeUpdateBlockedReason;
}

/** How many of each, over every document of an update. */
export interface ThemeUpdateTotals {
  carried: number;
  renamed: number;
  defaulted: number;
  removed: number;
  dropped: number;
  added_sections: number;
}

/** An update already made, in short (GET …/updates reports, newest first). */
export interface ThemeUpdateReportSummary {
  id: string;
  /** The theme that was updated (it stays in the library as it was). */
  source_store_theme_id: string;
  /** The new unpublished theme the update made (origin updated). */
  store_theme_id: string;
  from_version: { id: string; version: string };
  to_version: { id: string; version: string };
  chain: string[];
  totals: ThemeUpdateTotals;
  by: { type: 'merchant' | 'system'; id: number | null; name: string };
  at: string | null;
}

/** GET /admin/themes/{id}/updates. Needs "themes". */
export interface ThemeUpdates {
  store_theme_id: string;
  theme: { id: string; key: string; name: Bilingual; pricing_type: ThemePricingType };
  current_version: { id: string; version: string };
  /** Where an update without "version" goes: the newest version a chain reaches (null when none). */
  latest_version: { id: string; version: string } | null;
  update_blocked_reason: ThemeUpdateBlockedReason;
  license: ThemeUpdateLicense;
  /** Themes outside the archive against the plan's max_store_themes (limit null = no limit). */
  library: { limit: number | null; used: number; full: boolean };
  versions: ThemeUpdateVersion[];
  /** The updates already made from this theme, newest first. */
  reports: ThemeUpdateReportSummary[];
}

/** POST /admin/themes/{id}/update. Every field optional. */
export interface ThemeUpdateInput {
  /** A released version newer than the theme's ("1.1.0"); left out: the newest one a chain reaches. */
  version?: string | null;
  /** The new theme's name, 1–80; left out: "{the theme's name} ({version})". */
  name?: string | null;
  /** true: the report alone (report.id null), nothing made; the licence and library checks are skipped (see update_blocked_reason). */
  dry_run?: boolean;
}

/** renamed.kind */
export type ThemeMigrationRenameKind = 'setting' | 'value' | 'section_type' | 'section_version' | 'section_setting' | 'block_type';
/**
 * defaulted.why: step (a set_default or upgrade_section default) · new_field (a field new in the version) · replaced_invalid
 * (the old value no longer fits; dropped lists it too) · locked / unlocked (a section's locked flag set by the new version).
 */
export type ThemeMigrationDefaultReason = 'step' | 'new_field' | 'replaced_invalid' | 'locked' | 'unlocked';
/**
 * dropped.reason — what could not be carried, never silently: unknown_field · invalid_value · unknown_section ·
 * section_not_allowed (on this template type) · section_version_unsupported · limit_sections · limit_max_per_page ·
 * limit_blocks · duplicate_id · block_not_allowed · locked_duplicate · locked_id_taken (its id is a locked section's).
 */
export type ThemeMigrationDropReason =
  | 'unknown_field' | 'invalid_value' | 'unknown_section' | 'section_not_allowed' | 'section_version_unsupported'
  | 'limit_sections' | 'limit_max_per_page' | 'limit_blocks' | 'duplicate_id' | 'block_not_allowed' | 'locked_duplicate'
  | 'locked_id_taken';

/** What happened to one document: the settings or one page template, its published version and its draft each on their own. */
export interface ThemeMigrationTarget {
  target: 'settings' | 'template';
  /** null for the settings. */
  template_type: ThemeTemplateType | null;
  /** "default" or an alternate's name; null for the settings. */
  suffix: string | null;
  template_status: ThemeTemplateStatus | null;
  document: 'published' | 'draft';
  /** Kept as they were: setting ids; "sections.<id>" and "sections.<id>.blocks.<id>" for templates. */
  carried: string[];
  renamed: { kind: ThemeMigrationRenameKind; path: string; from: unknown; to: unknown }[];
  /** A value the merchant did not set. */
  defaulted: { path: string; value: unknown; why: ThemeMigrationDefaultReason }[];
  /** Removed on purpose by the version (remove_setting, remove_section_type). */
  removed: { path: string; reason: 'removed_by_version'; value: unknown }[];
  /** details: e.g. { type, max }, { type, version, supported }, { value, errors }. */
  dropped: { path: string; reason: ThemeMigrationDropReason; details: Record<string, unknown> }[];
  /** position: start · end · after:<id>; reason: step (add_section_to_template) · locked_required (a locked section the version requires). */
  added_sections: { id: string; type: string; position: string; reason: 'step' | 'locked_required' }[];
}

/** GET /admin/themes/{id}/update-reports/{reportId} (from the theme updated or the one it made), and a real update's report. */
export interface ThemeUpdateReport extends ThemeUpdateReportSummary {
  targets: ThemeMigrationTarget[];
}

/** A dry run's report: nothing was made, so no id, themes, who or when. */
export interface ThemeUpdatePreviewReport {
  id: null;
  from_version: { id: string; version: string };
  to_version: { id: string; version: string };
  chain: string[];
  totals: ThemeUpdateTotals;
  targets: ThemeMigrationTarget[];
}

/**
 * POST /admin/themes/{id}/update: 201 store_theme_updated (store_theme: the new unpublished theme, origin updated,
 * parent_store_theme_id the theme updated) · 200 store_theme_update_preview with dry_run (store_theme null).
 */
export interface ThemeUpdateResult {
  dry_run: boolean;
  store_theme: StoreTheme | null;
  report: ThemeUpdateReport | ThemeUpdatePreviewReport;
  /** none after a real update; on a dry run what would stop it (license_required, library_full …). */
  update_blocked_reason: ThemeUpdateBlockedReason;
}

/** store_branding: the store's branding logo and primary colour · custom: the theme's own logo and color_primary (the default). */
export type ThemeLogoSource = 'store_branding' | 'custom';

/** Since audit wave 3: StorefrontBrand.logo.status. */
export type StorefrontLogoStatus = 'none' | 'active' | 'archived' | 'missing';

/** GET /storefront/theme (and a catalogue preview): the logo and primary colour as they are to be shown. */
export interface StorefrontBrand {
  /** Whether this version has the logo_source setting (false, e.g. souqly-basic 1.0.0: always custom). */
  logo_source_setting: boolean;
  /** store_branding: url = the store's branding.logo_url (media_id null); custom: the theme's logo image (url from the media library). url null = no logo. */
  logo: {
    source: ThemeLogoSource;
    media_id: string | null;
    /** Since audit wave 3: null unless status is active (an archived or missing image gives no address: show no logo). */
    url: string | null;
    /** Since audit wave 3: none (no logo chosen) · active · archived (the image was archived) · missing (the id points at nothing). */
    status: StorefrontLogoStatus;
  };
  /** store_branding: the store's primary_color; a store without a valid colour keeps the theme's own (source custom). */
  color_primary: { source: ThemeLogoSource; value: string | null };
}

/**
 * A licence waiting for money (worked out, never stored): none (not waiting) · awaiting (not due yet) · overdue_unpaid
 * (past due, nothing paid: it lapses at the store's next billing run) · overdue_partly_paid (past due with part paid,
 * payment_overdue_at set: it waits for the platform to record the rest or refund-and-cancel).
 */
export type ThemeLicensePaymentState = 'none' | 'awaiting' | 'overdue_unpaid' | 'overdue_partly_paid';
/** Why a licence ended, as a code ('' while it has not); end_reason_label is its text in the reader's language. */
export type ThemeLicenseEndReasonCode =
  | '' | 'lapsed_unpaid' | 'cancelled_by_owner' | 'cancelled_by_platform' | 'invoice_voided' | 'paid_refunded_cancelled'
  | 'refunded' | 'revoked' | 'transferred';
// ── Storefront ──────────────────────────────────────────────────────────

/** GET /storefront/store — call once at boot. */
export interface PublicStore {
  name: string;
  slug: string;
  blueprint: BlueprintKey;
  default_locale: Locale;
  /** The locale this response was rendered in. */
  locale: Locale;
  currency: string;
  /** ISO 3166-1 alpha-2. Use it to preselect the country in the phone input. */
  country: string;
  /** Since wave 2: the store's clock (a time-zone name); "today" and the store's dates are on it. */
  timezone: string;
  /** Since wave 2: holiday mode now. active → a banner with message_text; stop_orders → no checkout (409 store_on_holiday). */
  holiday: HolidayStatus;
  /** Since wave 2: false while the store winds down — browsing, tracking and accounts work; checkout answers 409 store_winding_down. */
  accepting_orders: boolean;
  /** powered_by: show the platform's mark in the footer (some plans remove it). */
  branding: StoreSettings['branding'] & { powered_by: boolean };
  contact: StoreSettings['contact'];
  shipping: StoreSettings['shipping'];
  payment_methods: PaymentMethod[];
  /** Unless "off", placeOrder may fail with "phone_verification_required": then run the code flow and retry. */
  phone_verification: PhoneVerificationPolicy;
  /** Since phase 1a: every capability, on or off. Show only what is on; a field of a capability that is off does not apply. */
  capabilities: Record<CapabilityKey, CapabilityState>;
  /** What the review block and the review form need. Already narrowed by the store's plan. */
  reviews: StorefrontReviewsConfig;
  /** What to advertise. null = the store does not run that programme. */
  loyalty: {
    points: { earn_points: number; earn_per_amount: number; point_value_amount: number } | null;
    referrals: { friend_discount_amount: number; reward_amount: number; min_order_amount: number } | null;
  };
  /** Product attributes to show on the product page (values are in product.custom_fields). */
  product_fields: CustomField[];
  /** Extra questions to render in the checkout form (send answers in order.custom_fields). */
  checkout_fields: CustomField[];
}

/** Since audit wave 3 there is no sku here (BREAKING: it is the merchant's own code, not for shoppers; the dashboard keeps it). */
export interface StorefrontVariant {
  id: string;
  options: Record<string, string>;
  /** Already resolved: the variant's own price or the product's. */
  price_amount: number;
  /** Since audit wave 1: whether price_amount is the variant's own or the product's. */
  price_source: VariantPriceSource;
  /** Since audit wave 3: the product's "was" price, only when it is above THIS variant's price; null = no was-price to show for it. */
  compare_at_amount: number | null;
  in_stock: boolean;
  /** Since audit wave 1 (not_tracked: always in stock). */
  stock_tracking: VariantStockTracking;
}

/** Text fields are already in the request's language. */
export interface StorefrontProduct {
  id: string;
  type: ProductType;
  slug: string;
  name: string;
  description: string | null;
  category: { id: string; slug: string; name: string } | null;
  price: { amount: number; compare_at_amount: number | null; currency: string };
  images: string[];
  in_stock: boolean;
  /** Since audit wave 1 (not_tracked: always in stock). */
  stock_tracking: ProductStockTracking;
  requires_shipping: boolean;
  custom_fields: CustomFieldValues;
  /** Empty = buy the product itself. Non-empty = the shopper must pick one. */
  variants: StorefrontVariant[];
  /** Since audit wave 3: enabled · disabled (the store takes no reviews: draw no stars at all). Branch on this, not on rating === null. */
  rating_status: RatingStatus;
  /** From published reviews. null while rating_status is disabled. */
  rating: ProductRating | null;
  /** Since themes phase B: the page template it asked for (GET /storefront/render says which one is used). */
  template_suffix: string;
}

/** Since audit wave 3: StorefrontProduct.rating_status. */
export type RatingStatus = 'enabled' | 'disabled';

/** GET /storefront/filters — one entry per filterable field that at least one product uses. */
export interface StorefrontFilter {
  key: string;
  type: 'select' | 'multiselect' | 'boolean';
  label_text: string;
  /** Boolean fields: values are "true" / "false". Options no product has are left out. */
  options: { value: string; label_text: string; count: number }[];
}

export interface CartLine {
  product_id: string;
  variant_id?: string | null;
  quantity: number;
}

export interface Quote {
  items: {
    product_id: string;
    variant_id: string | null;
    name: string;
    options: Record<string, string>;
    image: string | null;
    unit_amount: number;
    quantity: number;
    total_amount: number;
  }[];
  subtotal_amount: number;
  discount_amount: number;
  /** The part of discount_amount given by hand. Always 0 on the storefront. */
  manual_discount_amount: number;
  shipping_amount: number;
  /** Since audit wave 3: the store's usual fee for this cart before any fee agreed by hand — what the order will keep. */
  normal_shipping_amount: number;
  /** Since audit wave 3: always checkout on a quote. */
  normal_shipping_source: 'checkout';
  total_amount: number;
  currency: string;
  /** false → hide the address form. */
  requires_shipping: boolean;
  coupon_code: string | null;
  /** Set when a friend's code was accepted; its discount is inside discount_amount. */
  referral_code: string | null;
  /** With use_credit: the part paid from store credit, and what is left to pay. */
  credit_amount: number;
  due_amount: number;
  /**
   * The signed-in shopper's balance (send their token with the quote). null for a guest. Since audit wave 3 on the dashboard
   * quote with use_credit (needs "loyalty"): the balance of the customer found by customer.phone, null when the number is new;
   * credit_amount is then what placing the order will take.
   */
  credit_balance: number | null;
  /** Points this order gives once delivered. 0 when the store has points off. */
  points_to_earn: number;
  /** Since phase 1a (F-4): where shipping_amount came from. Send shipping_address.region with the quote. */
  shipping: QuoteShipping;
}

export interface PlaceOrderInput {
  items: CartLine[];
  /**
   * phone: any common form ("0100 123 4567", "+20 100 123 4567"); must be a real number.
   * marketing_consent: true opts in; checkout never opts anyone out.
   * An existing customer's saved name is replaced only when the number is verified
   * (signed in, or phone_verification_token for that number).
   * Signed-in shoppers may leave `customer` out: name and phone come from the account.
   */
  customer?: { name?: string; phone?: string; email?: string | null; marketing_consent?: boolean };
  /** From verifyOtp. Keep it (it lasts 30 days) and send it with every guest order. */
  phone_verification_token?: string | null;
  /** Required when the quote says requires_shipping. */
  shipping_address?: Address | null;
  payment_method?: PaymentMethod;
  coupon_code?: string | null;
  /** A friend's code: first order only, verified phone required, not together with coupon_code. */
  referral_code?: string | null;
  /**
   * Pay as much as possible from store credit. Storefront: signed-in shoppers only (a guest → 422 credit_requires_account).
   * Dashboard "new order": the customer's credit, for staff with the 'loyalty' permission (403 "forbidden" without it).
   */
  use_credit?: boolean;
  /**
   * Since audit wave 3 (BREAKING: replaces notes, which is no longer read): the customer's own note ("leave it at the gate"),
   * shown to them on tracking and in their account. Up to 1000 characters.
   */
  customer_notes?: string | null;
  /** Since audit wave 3, dashboard "new order" only (ignored from shoppers): the team's own note. Up to 1000 characters. */
  internal_notes?: string | null;
  custom_fields?: CustomFieldValues;
  /** Dashboard "new order" only. */
  source?: OrderSource;
}

/**
 * A price agreed by hand, on an order the merchant enters. Needs the 'pricing' permission:
 * without it, manual_discount_amount > 0 or ANY shipping_amount (even 0) answers 403 "forbidden".
 * Leave both out for staff who lack it. The storefront ignores them.
 */
export interface OrderAdjustments {
  /** Minor units, on top of any coupon. More than subtotal − coupon discount → 422 on this field. */
  manual_discount_amount?: number | null;
  /** Required when manual_discount_amount > 0. Up to 300 characters. Kept on the order. */
  manual_discount_reason?: string | null;
  /**
   * Replaces the store's delivery fee for this order. 0 = free delivery. Leave out (or null) for the usual fee.
   * Ignored (0) when nothing in the order ships (quote: requires_shipping false): hide the input then.
   */
  shipping_amount?: number | null;
}

/**
 * Money the merchant received before delivery. Since November 20 an amount above 0 needs 'payments' too
 * (403 forbidden without it), and every change is written on the order's money record (a higher amount the
 * same way = a line for the difference; anything else = the old lines reversed + a new one).
 * More than total_amount − credit_amount is lowered to that, not refused.
 */
export interface OrderPrepayment {
  /**
   * Minor units. 0 removes the prepayment (method and note are cleared with it). Since wave 2 more than
   * total_amount − credit_amount is refused (422 on prepaid_amount, the message states the most allowed), no longer lowered quietly.
   */
  prepaid_amount?: number;
  /** Since audit wave 1 "none" is accepted too (the same as null), so the value read back can be sent as it is. */
  prepaid_method?: PrepaidMethodState | null;
  /** Up to 300 characters, e.g. the transfer's reference. */
  prepaid_note?: string | null;
}

/** POST /admin/orders — the checkout body plus what only the merchant can set. source "storefront" is refused. */
export type AdminOrderInput = PlaceOrderInput & OrderAdjustments & OrderPrepayment;

/** POST /admin/orders/quote — price the "new order" form before saving. */
export interface AdminQuoteInput extends OrderAdjustments {
  items: CartLine[];
  coupon_code?: string | null;
  /** The number typed in the form: the coupon's per-customer rules and (with use_credit) the credit are those of that customer. */
  customer?: { phone?: string };
  /** Since audit wave 3: preview paying from that customer's credit. Needs "loyalty" (403 forbidden without it). */
  use_credit?: boolean;
}

/**
 * PATCH /admin/orders/{id}. internal_notes can always change; the rest only while the order is
 * pending / confirmed / processing — afterwards 409 "order_not_editable".
 * Since audit wave 3 notes is gone (BREAKING): the team edits only internal_notes; the customer's customer_notes is theirs.
 */
export interface OrderUpdateInput extends OrderPrepayment {
  /** Since audit wave 3. Up to 1000 characters; recorded in corrections. */
  internal_notes?: string | null;
  customer_name?: string;
  shipping_address?: Address;
}

/** POST /admin/orders/{id}/status */
export interface OrderStatusInput {
  /** One of order.allowed_transitions. */
  status: OrderStatus;
  /** Up to 500 characters; shown on the timeline. */
  note?: string | null;
  /**
   * REQUIRED for cancelled / returned since wave 2 (422 without); ignored otherwise. Unknown value, 'expired' or
   * 'exchange' → 422. Whether it counts against the customer: see CloseReason.
   */
  reason?: ChoosableCloseReason | null;
}

// ── Shopper accounts ────────────────────────────────────────────────────

/** POST /storefront/otp/request */
export interface OtpSent {
  /** Seconds the code stays valid. */
  expires_in: number;
  /** Seconds before another code can be requested: drive the "resend" countdown from it. */
  resend_in: number;
}

/** POST /storefront/otp/verify */
export interface PhoneProof {
  /** Store it per store + phone. Present it to register, resetPassword or placeOrder. */
  verification_token: string;
  expires_at: string;
  /** E.164. */
  phone: string;
  /** true → offer "sign in" / "reset password"; false → offer "create account". */
  has_account: boolean;
}

/** A shopper's own view of their account. No merchant-side fields. */
export interface Account {
  name: string;
  phone: string;
  phone_display: string;
  email: string | null;
  marketing_consent: boolean;
  /** Details: GET /storefront/me/loyalty */
  credit_balance: number;
  points_balance: number;
}

export interface CustomerSession {
  /** Send as "Authorization: Bearer …" on /storefront/me, /storefront/auth/* and (optionally) /storefront/orders. */
  token: string;
  token_type: 'Bearer';
  /** 90 days. There is no refresh: sign in again after it. */
  expires_at: string;
  customer: Account;
}

/** POST /storefront/me/orders/{number}/reorder */
export interface ReorderResult {
  /** Still buyable: put these in the cart, then quote. */
  items: CartLine[];
  /** No longer sold, or its options changed. */
  unavailable: { name: string; options: Record<string, string> }[];
}

export interface PublicOrder {
  number: number;
  /** Put it in the tracking link shown on the confirmation page; fetch with trackOrder(token). */
  tracking_token: string;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  currency: string;
  subtotal_amount: number;
  discount_amount: number;
  shipping_amount: number;
  total_amount: number;
  coupon_code: string | null;
  /** The friend's code the discount came from. */
  referral_code: string | null;
  /** Paid from store credit. */
  credit_amount: number;
  /** Already paid to the store before delivery. Above 0: show "paid in advance". */
  prepaid_amount: number;
  /** Since 22 November: paid to the store at or after delivery. */
  collected_amount: number;
  /** Left to pay: total_amount - credit_amount - prepaid_amount - collected_amount (never below 0). */
  due_amount: number;
  /** Since wave 2: none · partial ("partly returned") · full. */
  return_status: ReturnStatus;
  /** Given to the customer when the order was delivered. */
  points_earned: number;
  customer_name: string;
  shipping_address: Address | null;
  /** Since phase 1a (F-4): what the fee was worked out from, and the zone as it was. */
  shipping_fee_basis: ShippingFeeBasis;
  shipping_zone: ShippingZoneRef;
  /** Since phase 1a (F-3): where the WhatsApp confirmation stands. */
  confirmation_status: ConfirmationStatus;
  /** Since phase 1a (F-3): show "Confirm" / "Cancel" (POST …/track/{token}/confirm, /decline) only while this is true. */
  confirmation_can_answer: boolean;
  /** Since audit wave 3 (BREAKING: replaces notes): the shopper's own note. The team's internal_notes are never here. */
  customer_notes: string | null;
  items: {
    /** To link back to the product (it may since have been removed from the store). */
    product_id: string | null;
    name: string;
    options: Record<string, string>;
    image: string | null;
    unit_amount: number;
    quantity: number;
    total_amount: number;
    /** Since wave 2. */
    returned_quantity: number;
  }[];
  /** event since wave 2 (a partial return or an exchange keeps the status). */
  timeline: { event: TimelineEvent; status: OrderStatus; at: string }[];
  placed_at: string;
}

// ── Loyalty: store credit, points, referrals ─────────────────────────────

/** debt_recorded: what had to be taken back was already spent (credit_debt grows) · debt_settled: credit added afterwards went to that debt. */
export type CreditReason =
  | 'manual' | 'order_payment' | 'order_refund' | 'points_redeemed' | 'referral_reward' | 'referral_reversed' | 'merged'
  | 'debt_recorded' | 'debt_settled';

/** review_reward: a product review was published · review_reversed: it was then refused, hidden or deleted. debt_*: as for credit. */
export type PointReason =
  | 'order_earned' | 'order_reversed' | 'redeemed' | 'expired' | 'manual' | 'merged' | 'review_reward' | 'review_reversed'
  | 'debt_recorded' | 'debt_settled';

/**
 * Since audit wave 2 referrals are never deleted: cancelled (the friend's order never happened) · superseded (set aside in a
 * customer merge). Neither counts in invited_count or the monthly limit.
 */
export type ReferralStatus = 'pending' | 'rewarded' | 'void' | 'cancelled' | 'superseded';

/** Since audit wave 2: a system note on a credit or points line. none = a person's words (or no note). */
export type LedgerNoteCode = 'none' | 'exchange_applied' | 'returned_goods' | 'repair_exchange' | 'settles_debt' | 'used_before_taken_back';

/** One line of a statement. Positive = added, negative = taken. */
interface LedgerEntryBase {
  id: string;
  balance_after: number;
  /** Since November 20, always present: what this line did to the customer's debt (+ recorded, − settled), and the debt after it. */
  debt_change: number;
  debt_after: number;
  /** Since audit wave 1: the reason's name in the request's language (show it instead of mapping `reason` yourself). */
  reason_label: string;
  order_number: number | null;
  /**
   * The note to show: since audit wave 2 in the request's language — the system's note from note_code, or the merchant's
   * words on a manual change (the shopper sees it too). null = no note.
   */
  note: string | null;
  /** Since audit wave 2. */
  note_code: LedgerNoteCode;
  /** Since audit wave 2: the values in the system's note ({ from, to } order numbers …); {} for none. */
  note_params: Record<string, string | number>;
  /** Dashboard only: the team member behind the line, by the name they had then. */
  by?: string | null;
  /** Dashboard only (since November 20). */
  user_id?: number | null;
  created_at: string;
}

export interface CreditEntry extends LedgerEntryBase {
  /** Minor units. */
  amount: number;
  reason: CreditReason;
}

export interface PointEntry extends LedgerEntryBase {
  points: number;
  reason: PointReason;
}

/**
 * LoyaltySummary.points.expiry_status (since audit wave 1): disabled (the store has points off) · never (this store's
 * points never lapse) · no_balance (nothing to lapse) · scheduled (they lapse at expires_at).
 */
export type PointsExpiryStatus = 'disabled' | 'never' | 'no_balance' | 'scheduled';

/** GET /storefront/me/loyalty — everything for the shopper's rewards page. */
export interface LoyaltySummary {
  credit: { balance_amount: number; currency: string };
  points: {
    enabled: boolean;
    balance: number;
    /** What the whole balance would become as store credit. */
    worth_amount: number;
    point_value_amount: number;
    min_redeem_points: number;
    can_redeem: boolean;
    /** Since audit wave 1: why expires_at is (or is not) set. */
    expiry_status: PointsExpiryStatus;
    /** When all points lapse if nothing is earned or redeemed before then. Set only when expiry_status is "scheduled". */
    expires_at: string | null;
  };
  referral: {
    enabled: boolean;
    /** null when the store has referrals off. Build the share link from it. */
    code: string | null;
    friend_discount_amount: number;
    reward_amount: number;
    min_order_amount: number;
    invited_count: number;
    rewarded_count: number;
    earned_amount: number;
  };
}

export interface Referral {
  id: string;
  status: ReferralStatus;
  /** Since audit wave 1: the status's name in the request's language. */
  status_label: string;
  referrer: { id: string; name: string; phone: string } | null;
  referee: { id: string; name: string; phone: string } | null;
  order_id: string | null;
  order_number: number | null;
  order_status: OrderStatus | null;
  /** What the friend got off their first order. */
  discount_amount: number;
  /** What the referrer gets (or got) once that order is delivered. */
  reward_amount: number;
  rewarded_at: string | null;
  created_at: string;
  /**
   * Since audit wave 2: every change, OLDEST first. event: created · rewarded · cancelled · voided · superseded · moved
   * (an exchange or a merge moved it); reason: order_placed · order_delivered · order_cancelled · order_returned ·
   * order_exchanged · self_referral · merged_duplicate · merged. Both with a label in the request's language.
   */
  history: (ChangeRecord<string | null> & { event_label: string; reason_label: string })[];
}

/** POST /admin/customers/{id}/credit */
export interface CreditAdjusted {
  credit_balance: number;
  /** Since November 20. */
  credit_debt: number;
  entry: CreditEntry;
}

/** POST /admin/customers/{id}/points */
export interface PointsAdjusted {
  points_balance: number;
  /** Since November 20. */
  points_debt: number;
  entry: PointEntry;
}

// ── Billing: plans, add-ons, entitlements ────────────────────────────────

/** Features are true/false. Limits are a number, or null for no ceiling. */
export interface Entitlements {
  coupons: boolean;
  customer_import: boolean;
  loyalty_points: boolean;
  referrals: boolean;
  phone_verification: boolean;
  /** Review photos, automatic "rate your order" reminders and points for a review. Writing, showing and moderating reviews is in every plan. */
  reviews_plus: boolean;
  remove_branding: boolean;
  max_products: number | null;
  /** Team members besides the owner. */
  max_staff: number | null;
  /** Per kind (product / order / customer). */
  max_custom_fields: number | null;
  /** Soft: orders are never refused; going over is billed. */
  max_orders_per_month: number | null;
  /**
   * Since wave 2: messages to shoppers per billing cycle (codes and review requests by WhatsApp). Seeded: free 0, basic 200,
   * growth 1000, pro 5000. Past it: billed at the plan's message_overage_amount, or refused when that is 0 (or on trial).
   */
  max_messages_per_month: number | null;
  /** Since phase 1a: marketing messages (abandoned checkout …) per cycle, counted apart. Seeded: free 0, basic 0, growth 200, pro 1000 (default 0). Past it: refused (402 message_allowance_reached). */
  max_marketing_messages_per_month: number | null;
  /**
   * Since November 20 (themes): themes in the store's library outside the archive, the published one included. Seeded: free 2,
   * basic 5, growth 10, pro 20 (default 2). Past it after a downgrade: the published theme and the most recently updated stay,
   * the rest are archived with archived_reason over_limit.
   */
  max_store_themes: number | null;
  /** Since themes phase B: alternate page templates (product, category, page). Seeded: free off, basic/growth/pro on. Off after a downgrade: they stay, and the storefront shows the default template (fallback_reason not_in_plan). */
  alternate_templates: boolean;
  /** Since themes phase B: free-form pages outside the archive. Seeded: free 5, basic 20, growth 50, pro 200 (default 5). Past it after a downgrade: the most recently updated stay, the rest are archived (over_limit) and come back with their status. */
  max_pages: number | null;
  /**
   * Since audit wave 2 (D-26): megabytes of uploads in the media library (archived ones count). Seeded: free 500, basic 5000,
   * growth 20000, pro 100000. Past it an upload answers 402 plan_limit_reached (StorageQuotaErrors); nothing is deleted or paused.
   */
  max_media_storage_mb: number | null;
}

export type EntitlementKey = keyof Entitlements;

/**
 * What happens once a store's orders this billing cycle reach its plan's max_orders_per_month.
 * Each plan chooses; the platform may set one for a single store.
 *   allow             orders keep coming; nothing extra is billed (the allowance is a guide)
 *   charge            orders keep coming; each extra order is billed overage_per_order_amount on the next invoice
 *   block_storefront  the storefront stops taking orders until the next cycle; orders the store enters by hand still go through
 *   block_all         no new orders at all until the next cycle (or a bigger plan)
 * Cancelled and returned orders do not count.
 */
export type OrderLimitPolicy = 'allow' | 'charge' | 'block_storefront' | 'block_all';

/** GET /admin/billing → order_limit */
export interface OrderLimitStatus {
  /** max_orders_per_month in force. null = no limit. */
  limit: number | null;
  /** Orders CONFIRMED this billing cycle (from subscription.period_start; since November 20), cancelled and returned ones left out. Pending orders never count. */
  used: number;
  /** What `used` counts (since November 20). */
  counting_rule: 'confirmed_in_cycle';
  /** The rule in words, to show under the gauge as it is. */
  counting_rule_text: { ar: string; en: string };
  /** The policy in force for this store (the trial plan's during a trial). */
  policy: OrderLimitPolicy;
  /** The platform's setting: the owner is emailed at this share of the allowance. 0 = no warning email. */
  warning_percent: number;
}

/** errors of 402 order_limit_reached on dashboard order entry (the storefront gets none). */
export interface OrderLimitReachedErrors {
  limit: number;
  used: number;
  policy: OrderLimitPolicy;
}

export interface Plan {
  id: string;
  key: string;
  name: Translations;
  name_text: string | null;
  description: Translations | null;
  description_text: string | null;
  /** Minor units, per interval. */
  price_amount: number;
  currency: string;
  interval: 'month' | 'year';
  /** Share of delivered sales in basis points (150 = 1.5 %), on top of the price. */
  commission_bps: number;
  commission_cap_amount: number | null;
  /** Per order above max_orders_per_month. Billed only when order_limit_policy is 'charge'. */
  overage_per_order_amount: number | null;
  /** What happens above max_orders_per_month. Plans only (not add-ons). */
  order_limit_policy: OrderLimitPolicy;
  /** Since wave 2, plans only: per message above max_messages_per_month (minor units). 0 = such messages are refused, never billed. */
  message_overage_amount: number;
  is_default: boolean;
  entitlements: Entitlements;
  is_public: boolean;
  is_active: boolean;
  position: number;
  /** Platform plan list and plan detail only. */
  stores_count?: number;
}

/** What it adds: true turns a feature on, a number is added to a limit (times the quantity). */
export interface Addon extends Omit<Plan, 'commission_bps' | 'commission_cap_amount' | 'overage_per_order_amount' | 'order_limit_policy' | 'message_overage_amount' | 'is_default' | 'entitlements' | 'stores_count'> {
  entitlements: Partial<Entitlements>;
}

/** active · expired (its end date passed) · ended (removed by hand, with who and why). Since 22 November. */
export type EntitlementRowState = 'active' | 'expired' | 'ended';

/** What a store pays and gets for an add-on, frozen when it was given (since 22 November); the add-on's own price may differ. */
export interface OwnedAddonTerms {
  price_amount: number;
  currency: string;
  interval: 'month' | 'year';
  entitlements: Partial<Entitlements>;
  /** Platform detail only: when the platform last moved this store to the add-on's current terms (null = as given). */
  refreshed_at?: string | null;
}

export interface OwnedAddon {
  id: string;
  quantity: number;
  /** false = a gift from the platform, never invoiced. */
  billable: boolean;
  ends_at: string | null;
  /** Since 22 November: show this price and these entitlements, not addon's. */
  terms: OwnedAddonTerms;
  /** Platform detail only. */
  is_current?: boolean;
  // ── Platform detail only, since 22 November: every add-on the store ever had, never deleted ──
  state?: EntitlementRowState;
  reason?: string;
  given_by?: { id: number | null; name: string };
  given_at?: string | null;
  ended_at?: string | null;
  ended_by?: { id: number | null; name: string };
  end_reason?: string;
  addon: Addon | null;
}

export interface Usage {
  max_products: number;
  max_staff: number;
  max_custom_fields: Record<CustomFieldEntity, number>;
  max_orders_per_month: number;
  /** Since wave 2: messages sent this cycle. (max_products counts only products not paused over the limit.) */
  max_messages_per_month: number;
  /** Since phase 1a: marketing messages sent this cycle. */
  max_marketing_messages_per_month: number;
  /** Since November 20: themes in the library outside the archive (the published one included). */
  max_store_themes: number;
  /** Since themes phase B: free-form pages outside the archive. */
  max_pages: number;
  /** Since audit wave 2: megabytes of the store's uploads (archived ones included), rounded up. */
  max_media_storage_mb: number;
}

/** GET /admin/billing → messages (since wave 2, always present). */
export interface MessageAllowance {
  /** Sent this cycle (failed ones do not count). */
  messages_used: number;
  /** null = no ceiling. */
  allowance: number | null;
  remaining: number | null;
  /** Per message above the allowance; 0 = those messages are refused. */
  price_per_extra_amount: number;
  currency: string;
  over_allowance_messages: number;
  /** Goes on the invoice when the cycle closes (a "messages" line). */
  over_allowance_amount: number;
  cycle_start: string;
  cycle_end: string;
  /** The owner is emailed once a cycle at this share (messaging.allowance_warning_percent), and on reaching it. */
  warning_percent: number;
  counting_rule: 'sent_in_cycle';
  /** Show under the gauge as it is. */
  counting_rule_text: { ar: string; en: string };
  blocked_reason: MessagingBlockedReason;
  blocked_reason_text: { ar: string; en: string };
  /** Since phase 1a: marketing messages sent this cycle, counted apart. */
  marketing_messages_used: number;
  /** Since phase 1a: max_marketing_messages_per_month; null = no ceiling. Above it they are refused. */
  marketing_allowance: number | null;
}

// ── Above the plan's limits (since wave 2) ──

/** store_themes since November 20: archived with archived_reason over_limit; the published theme always stays. pages since phase B: archived (over_limit), restored with the status they had. */
export type OverLimitKey = 'products' | 'staff' | 'custom_fields.product' | 'custom_fields.order' | 'custom_fields.customer' | 'store_themes' | 'pages';

/** One key of GET /admin/billing/over-limit → keys. */
export interface OverLimitKeyState {
  entitlement: 'max_products' | 'max_staff' | 'max_custom_fields' | 'max_store_themes' | 'max_pages';
  /** null = no ceiling. */
  limit: number | null;
  /** Active ones and those stopped for being above the limit. */
  in_play: number;
  active: number;
  over: number;
  /** none · grace (the deadline is coming) · applied (what is above the limit is stopped). */
  status: 'none' | 'grace' | 'applied';
  started_at: string | null;
  deadline_at: string | null;
  applied_at: string | null;
  /** What stays active: product uuids, staff ids (numbers), field ids. */
  keep_ids: (string | number)[];
  /** none · merchant (the store chose) · automatic (the most recently updated stayed). */
  keep_source: 'none' | 'merchant' | 'automatic';
  /** Products and staff only: the store may choose. */
  choosable: boolean;
  stopped_ids: (string | number)[];
}

/** One thing that happened above the limits (append-only). */
export interface OverLimitEvent {
  id: string;
  key: OverLimitKey;
  event: 'grace_started' | 'applied' | 'restored' | 'choice_made' | 'resolved';
  limit: number | null;
  in_play: number;
  over: number;
  stopped_ids: (string | number)[];
  restored_ids: (string | number)[];
  by: { type: 'system' | 'merchant'; id: number | null; name: string };
  note: string;
  at: string;
}

/** POST /admin/billing/over-limit/keep answers this; GET adds events. */
export interface OverLimitOverview {
  /** billing.over_limit_grace_days. */
  grace_days: number;
  keys: Record<OverLimitKey, OverLimitKeyState>;
}

/** GET /admin/billing/over-limit ("settings"). */
export interface OverLimitDetail extends OverLimitOverview {
  /** Newest first, up to pagination.detail_history_limit, default 200, since audit wave 1 (was 100). */
  events: OverLimitEvent[];
}

/** POST /admin/billing/over-limit/keep ("settings"): the ids that STAY active, at most the limit, per key sent. */
export interface OverLimitKeepInput {
  products?: string[];
  staff?: number[];
}

/** errors of 422 too_many_kept / unknown_items and 409 not_over_limit. */
export interface OverLimitErrors {
  key: 'products' | 'staff';
  limit?: number;
  ids?: (string | number)[];
}

/** GET /admin/billing */
export interface Billing {
  /** The plan whose terms apply now (the trial plan during a trial). */
  plan: Plan;
  on_trial: boolean;
  trial_ends_at: string | null;
  /** The plan the store is on once the trial is over. */
  own_plan: string;
  /** Final: plan + add-ons + any exception made by the platform. */
  entitlements: Entitlements;
  usage: Usage;
  /** The monthly order allowance: how close the store is, and what happens past it. For the whole team. */
  order_limit: OrderLimitStatus;
  /** Since wave 2: the cycle's messages against the plan's allowance. */
  messages: MessageAllowance;
  addons: OwnedAddon[];
  billing_status: BillingStatus;
  subscription: Subscription;
  /**
   * Since audit wave 1: whether the three money fields below are shown to this team member (they need the settings
   * permission). false → balance_due_amount, accrued and pay are null: hidden, not zero. Branch on this, not on the nulls.
   */
  money_visible: boolean;
  /** Every unpaid invoice, added up. null (with accrued and pay) when money_visible is false. */
  balance_due_amount: number | null;
  /** Run up in the open cycle; it goes on the invoice at subscription.period_end. */
  accrued: AccruedUsage | null;
  /** Where to transfer to (reference is null here; each invoice carries its own). */
  pay: PaymentInstructions | null;
}

export type CouponRefusal = 'unavailable' | 'not_found' | 'inactive' | 'not_started' | 'expired' | 'used_up' | 'below_minimum';

export type ReferralRefusal = 'unavailable' | 'not_found' | 'with_coupon' | 'below_minimum' | 'own_code' | 'not_first_order' | 'limit_reached';

/** One row of the platform's claims queue (GET /platform/stores?payment_claimed=1). */
export interface ClaimedInvoice {
  id: string;
  number: string;
  kind: 'cycle' | 'plan_change';
  /** Since November 20: open or partly_paid. */
  status: InvoiceStatus;
  total_amount: number;
  paid_amount: number;
  balance_amount: number;
  currency: string;
  claimed_at: string;
  reference: string;
  note: string | null;
  /** What the merchant says they sent (0 = not stated). */
  claimed_amount: number;
  /** Reports on this invoice that turned out to be wrong. From billing.claims_honoured (default 2), a report no longer stops the clock. */
  rejections: number;
}

export type BillingStatus = 'active' | 'past_due' | 'restricted';

/** The prices a store pays: its plan's, as they were when it took the plan. */
export interface SubscriptionTerms {
  price_amount: number;
  currency: string;
  interval: 'month' | 'year';
  commission_bps: number;
  commission_cap_amount: number | null;
  overage_per_order_amount: number | null;
  /** Frozen with the prices. Missing on terms frozen before 19 November: then 'charge' if overage_per_order_amount > 0, else 'allow'. */
  order_limit_policy?: OrderLimitPolicy;
}

export interface Subscription {
  plan_key: string;
  terms: SubscriptionTerms;
  /** The usage cycle (commission, overage, add-ons): always one month. */
  period_start: string;
  period_end: string;
  /** How far the fixed fee has been invoiced. */
  paid_through: string | null;
  /** A change that has not happened yet (see pending_invoice_id: set = an upgrade waiting to be paid). */
  pending_plan_key: string | null;
  pending_invoice_id: string | null;
  /** Since audit wave 1: where that change stands, by name. */
  pending_change_status: PendingChangeStatus;
  past_due_since: string | null;
  // ── Since audit wave 1, always present ──
  /** The clock of past_due_since stopped while a payment report waited for an answer (null: running). */
  past_due_paused_at: string | null;
  /** The invoice that paid for the time up to paid_through (null: none yet). */
  fee_invoice_id: string | null;
  /** Where the run of fee intervals started. */
  fee_anchor: string | null;
  /** Where the run of monthly usage cycles started. */
  cycle_anchor: string;
  /** held_for_upgrade: the renewal waits because the merchant reported paying an upgrade (since renewal_held_since). */
  renewal_status: RenewalStatus;
  renewal_held_since: string | null;
  /** remembered: the store was moved to the default plan for not paying, and lapsed_plan comes back if what it pays still covers time ahead. */
  lapsed_plan_status: LapsedPlanStatus;
  lapsed_plan: { plan_key: string; terms: SubscriptionTerms; pending_plan_key: string | null } | null;
  plan_changed_at: string | null;
  /** Every earlier plan of the cycles still being billed, oldest first ([] when none; at most billing.plan_history_kept). */
  plan_history: SubscriptionPlanHistoryEntry[];
  /** Commission refunds larger than the cycle's commission, carried to the next cycle (0 or less). */
  commission_carry_amount: number;
  /** The platform's own order-limit policy for this store: none (the plan's terms apply) · active · ended. */
  order_limit_override_status: OrderLimitOverrideStatus;
  order_limit_policy: OrderLimitPolicy | null;
  order_limit_policy_ends_at: string | null;
}

/** none · upgrade_awaiting_payment · upgrade_payment_reported (the merchant said they paid its invoice) · downgrade_scheduled (waits for paid_through). */
export type PendingChangeStatus = 'none' | 'upgrade_awaiting_payment' | 'upgrade_payment_reported' | 'downgrade_scheduled';
export type RenewalStatus = 'normal' | 'held_for_upgrade';
export type LapsedPlanStatus = 'none' | 'remembered';
export type OrderLimitOverrideStatus = 'none' | 'active' | 'ended';

/** One earlier plan in Subscription.plan_history: what the store was on until `until`. */
export interface SubscriptionPlanHistoryEntry {
  until: string;
  plan_key: string;
  terms: SubscriptionTerms;
  /** The plan's monthly order allowance then (null = no limit). */
  allowance: number | null;
  /** What the plan gave while the store was on it. */
  entitlements: Record<string, boolean | number | null>;
}

export interface AccruedUsage {
  commission_amount: number;
  orders: number;
  overage_orders: number;
  overage_amount: number;
}

export interface PaymentInstructions {
  method: 'manual_transfer' | string;
  /** Only the accounts the platform filled in. With none configured the API sends an empty array, not an object. */
  accounts: Partial<Record<'account_name' | 'bank_name' | 'account_number' | 'iban' | 'instapay' | 'wallet_number', string>> | [];
  /** What to write on the transfer: the invoice number. */
  reference: string | null;
  /** Set once an online gateway is connected: send the merchant there instead. */
  checkout_url: string | null;
}

/** 'messages' (since wave 2): messages above the plan's monthly allowance. 'theme_license' (since themes phase D): a paid template's licence. */
export type InvoiceLineType = 'plan_fee' | 'credit' | 'commission' | 'overage' | 'addon' | 'messages' | 'theme_license';

export interface InvoiceLine {
  type: InvoiceLineType;
  description: Translations;
  description_text: string;
  quantity: number;
  unit_amount: number;
  /** Negative for a credit. */
  amount: number;
  /** Details by type: CommissionLineMeta · OverageLineMeta · PlanFeeLineMeta · AddonLineMeta · MessagesLineMeta · ThemeLicenseLineMeta (credit: free-form). Narrow on `type`. */
  meta: CommissionLineMeta | OverageLineMeta | PlanFeeLineMeta | AddonLineMeta | MessagesLineMeta | ThemeLicenseLineMeta | Record<string, unknown>;
}

/** One plan the store was on in a commission line's cycle (since 22 November). */
export interface CommissionCapSegment {
  plan_key: string;
  /** When the store left the plan; null = the plan the cycle ended on. */
  until: string | null;
  uncapped_amount: number;
  capped_amount: number;
  /** null = no cap. */
  cap_amount: number | null;
}

/** meta of a "messages" line (since wave 2). quantity = messages above the allowance, unit_amount = the price of one. */
export interface MessagesLineMeta {
  from: string;
  to: string;
  messages_counted: number;
  messages_above_allowance: number;
  allowance: number | null;
  price_per_extra_amount: number;
  rule: 'sent_in_cycle';
}

/** meta of a "commission" line. All amounts in minor units. */
export interface CommissionLineMeta {
  /** What the rate was applied to: goods_amount + extra_shipping_amount (since November 20). */
  sales_amount: number;
  /** The goods (subtotal − discount). Missing on invoices issued before November 20. */
  goods_amount?: number;
  /** Delivery fees charged above the store's normal fee, which count toward the base (since November 20). */
  extra_shipping_amount?: number;
  orders: number;
  /** The rate the entries were earned at (since 22 November the lowest, when it changed in the cycle). */
  commission_bps: number;
  /** Since 22 November: every rate the cycle's entries were earned at. */
  commission_bps_list?: number[];
  /** Since 22 November: plan by plan (D-17), what was earned under each plan and the cap it was held to. */
  cap_segments?: CommissionCapSegment[];
  /** This cycle's own share, before the plan's cap. */
  uncapped_amount: number;
  /** The same after the cap. (Missing on invoices issued before November 20.) */
  capped_amount?: number;
  /** Returns of orders invoiced in earlier cycles (≤ 0), taken off after the cap. */
  earlier_returns_amount?: number;
  /** A remainder brought from the previous invoice (≤ 0). */
  carried_in_amount?: number;
  /** Left over for the next invoice (≤ 0) when returns exceeded this cycle's share. */
  carried_out_amount?: number;
}

/** meta of an "overage" line: one line per plan the store was on during the cycle. */
export interface OverageLineMeta {
  /** Orders counted in this part of the cycle (kept under this name for older invoices). */
  orders: number;
  /** The same count (since November 20), with the rule it was counted by. */
  counted_orders?: number;
  rule?: 'confirmed_in_cycle';
  rule_text?: { ar: string; en: string };
  /** The monthly allowance in force; null = unlimited. */
  allowance: number | null;
  /** The plan this part was charged under, and the part's dates (since November 20). */
  plan_key?: string;
  from?: string;
  to?: string;
}

/** meta of a "plan_fee" line: one line per paid period (several when runs were missed). */
export interface PlanFeeLineMeta {
  plan_key: string;
  interval: 'month' | 'year';
  from?: string;
  to?: string;
}

/** meta of an "addon" line. A yearly add-on billed monthly: `month` is which month of the year (the twelve add up to the full price). */
export interface AddonLineMeta {
  addon_key: string;
  tenant_addon_id?: string;
  month?: number;
  /** Since 22 November: the terms the store holds it at (frozen when given). */
  price_amount?: number;
  currency?: string;
  interval?: 'month' | 'year';
}

export interface Invoice {
  id: string;
  number: string;
  /**
   * cycle: the regular invoice. plan_change: an upgrade, which starts when this is paid. theme_license (since themes phase D):
   * a paid template's licence, which starts when this is paid in full.
   */
  kind: 'cycle' | 'plan_change' | 'theme_license';
  status: InvoiceStatus;
  is_overdue: boolean;
  currency: string;
  total_amount: number;
  /** Since November 20, always present: received less reversed. */
  paid_amount: number;
  /** Since November 20, always present: still owed (0 once paid in full or written off). */
  balance_amount: number;
  period_start: string | null;
  period_end: string | null;
  issued_at: string;
  due_at: string;
  paid_at: string | null;
  voided_at: string | null;
  /** Since audit wave 1, always present: why it was written off ("none" when it was not). */
  void_reason_code: InvoiceVoidReason;
  /** Since audit wave 1: the words the person who wrote it off gave ('' for the system's own reasons). */
  void_reason_note: string;
  /** Since audit wave 1: the reason in the request's language, then those words ('' when not written off). Show this. */
  void_reason_text: string;
  /** @deprecated Since audit wave 1 the same text as void_reason_text (null when not written off). Kept for one release. */
  void_reason: string | null;
  /**
   * Since audit wave 2, always present: who wrote it off. type none (not written off) · platform_admin · merchant (withdrew
   * or replaced a plan change, cancelled a licence request) · system (lapsed unpaid) · unrecorded (written off before this
   * was kept). id null for none, system and unrecorded.
   */
  voided_by: { type: 'none' | 'platform_admin' | 'merchant' | 'system' | 'unrecorded'; id: number | string | null; name: string };
  /** Since audit wave 2: the platform administrator who confirmed the payment that settled it ('' otherwise). */
  settled_by_name: string;
  /** Since audit wave 2: every "I transferred it" report on it and its outcome, oldest first (append-only). */
  claims: InvoiceClaimRecord[];
  plan_key: string | null;
  /** Since themes phase D: the template a theme_license invoice buys, and its licence (null on other kinds). */
  theme_key: string | null;
  theme_license_id: string | null;
  /**
   * Since themes phase D: true while what it is for (a template licence) waits for it to be paid in full. Not a debt (it
   * does not make the store overdue); unpaid past due_at it lapses (void, "Not paid in time.", and the request is
   * cancelled). false once the licence started (a payment reversed after that leaves an ordinary debt), and on other kinds.
   */
  purchase_pending: boolean;
  /** Since themes phase D: given back by the platform outside the system (a refunded template licence); the invoice stays paid. */
  refunded_amount: number;
  /** Since audit wave 1, always present: where the merchant's "I transferred it" stands. The objects below carry the details. */
  claim_status: InvoiceClaimStatus;
  /**
   * The merchant's "I transferred it", waiting to be confirmed. amount: what they say they sent (0 = not stated).
   * A partial payment confirmed by the platform answers it (claim becomes null).
   */
  claim: { claimed_at: string; reference: string; note: string | null; amount: number; amount_stated: boolean } | null;
  /** The platform could not find the reported transfer: show the reason and let them report again. */
  claim_rejection: { reason: string; reference: string | null; rejected_at: string } | null;
  /** Paid in full: how the last payment came. method "credit": an invoice whose total was 0, marked paid when issued (no email). */
  payment: { method: string; reference: string | null } | null;
  /** Since November 20, always present: every payment confirmed and every reversal (and since themes phase D every refund), oldest first (append-only). */
  payments: InvoicePayment[];
  /** Cycle invoices (since November 20): orders counted toward the monthly allowance, per plan in the cycle. [] otherwise. */
  allowance_usage: AllowanceUsage[];
  /** Since audit wave 1: it can be paid now (open or partly paid). */
  payable: boolean;
  /** How to pay it. Since audit wave 1 always present: null when payable is false (it used to be left out). */
  pay: PaymentInstructions | null;
  /** On single-invoice responses, not in lists. */
  lines?: InvoiceLine[];
}

/**
 * Invoice.void_reason_code (since audit wave 1): none (not written off) · lapsed_unpaid (an upgrade or a purchase not paid
 * in time) · period_ended_unpaid (an upgrade not paid before the paid period ended) · plan_change_withdrawn ·
 * licence_request_cancelled · paid_refunded_cancelled (… and what was paid given back) · written_off (by a platform admin).
 */
export type InvoiceVoidReason =
  | 'none'
  | 'lapsed_unpaid'
  | 'period_ended_unpaid'
  | 'plan_change_withdrawn'
  | 'licence_request_cancelled'
  | 'paid_refunded_cancelled'
  | 'written_off';

/**
 * Invoice.claim_status (since audit wave 1): none · reported (waiting for the platform) · rejected (not found; the invoice
 * is unpaid again, see claim_rejection) · answered (a payment was confirmed against it, or it was settled or voided while it waited).
 */
export type InvoiceClaimStatus = 'none' | 'reported' | 'rejected' | 'answered';

/** open: nothing paid · partly_paid: some paid, balance_amount still owed · paid: in full · void: written off. */
export type InvoiceStatus = 'open' | 'partly_paid' | 'paid' | 'void';

/** One payment confirmed on an invoice, the reversal of one, or (since themes phase D) a refund (append-only). */
export interface InvoicePayment {
  id: string;
  /**
   * refunded (since themes phase D): money the platform gave back outside the system on a paid template licence; the
   * invoice stays paid (see Invoice.refunded_amount), and its payments can no longer be reversed (payment_not_reversible).
   * Its method is "outside_system" and its reference ''.
   */
  kind: 'received' | 'reversed' | 'refunded';
  /** Always positive. */
  amount: number;
  /** + received, − reversed, 0 refunded. */
  effect_amount: number;
  method: string;
  /** '' when none. */
  reference: string;
  note: string;
  /** reversed: the payment it takes back, and why; refunded: why the money was given back ('' on a received payment). */
  reversed_payment_id: string | null;
  reason: string;
  /** received: whether it was reversed since, and by which entry. */
  is_reversed: boolean;
  reversed_by_payment_id: string | null;
  /** The reference was already on another payment and the administrator went ahead (confirm_duplicate). */
  duplicate_reference_confirmed: boolean;
  duplicate_of: DuplicatePaymentReferenceErrors['used_on'];
  recorded_by: { type: 'platform_admin' | 'system'; id: number | null; name: string };
  at: string;
}

/** One plan's part of a cycle, as counted toward the monthly allowance. */
export interface AllowanceUsage {
  plan_key: string;
  from: string;
  to: string;
  counted_orders: number;
  /** null = no ceiling. */
  allowance: number | null;
  orders_above_allowance: number;
  /** 0 when the policy was not "charge". */
  charged_per_order_amount: number;
  rule: 'confirmed_in_cycle';
  rule_text: { ar: string; en: string };
}

/**
 * POST /platform/stores/{id}/invoices/{invoiceId}/pay — the amount is required (since November 20).
 * Above balance_amount → 422 payment_exceeds_balance; less → partly_paid. Only paid in full settles it.
 */
export interface InvoicePaymentInput {
  /** Minor units, ≥ 1. */
  amount: number;
  method?: string;
  /** Not sent: the merchant's reported one, if any. */
  reference?: string | null;
  note?: string | null;
  /** The reference is already on another payment and this is a different transfer (409 duplicate_payment_reference otherwise). */
  confirm_duplicate?: boolean;
}

/** errors of 409 duplicate_payment_reference. */
export interface DuplicatePaymentReferenceErrors {
  reference: string;
  used_on: { store_id: string; invoice_id: string; invoice_number: string; payment_id: string }[];
}

export interface PlanChangeQuote {
  plan: string;
  direction: 'upgrade' | 'downgrade';
  price_amount: number;
  /** Upgrade: the value of the time left on the current plan, taken off. */
  credit_amount: number;
  due_amount: number;
  currency: string;
  /** null = at once (an upgrade: once its invoice is paid). */
  effective_at: string | null;
  /**
   * Upgrade: how far the new plan would be paid for (longer than one interval when the credit exceeds the price).
   * The credit is worked out again at payment: paid late, the first period is shorter. After payment read subscription.paid_through.
   */
  covers_until: string | null;
}

export interface PlanChangeResult {
  /** invoiced: pay the invoice · scheduled: happens at quote.effective_at · switched: done */
  outcome: 'invoiced' | 'scheduled' | 'switched';
  quote: PlanChangeQuote;
  invoice: Invoice | null;
  subscription: Subscription;
}

/** GET /platform/stores/{id}/billing */
export interface PlatformStoreBilling {
  billing_status: BillingStatus;
  payment_claimed_at: string | null;
  subscription: Subscription;
  balance_due_amount: number;
  accrued: AccruedUsage;
  /** Newest first, up to pagination.detail_history_limit, default 200, since audit wave 1 (was 100). */
  invoices: Invoice[];
}

/** GET /platform/settings */
export interface BillingSettings {
  /** Days an invoice has before it is overdue. */
  due_days: number;
  /** Days after that before the store is moved to the default plan. */
  grace_days: number;
  /** "I transferred" reports on one invoice that stop the overdue clock. Default 2 · 0–10 · 0 = none do. */
  claims_honoured: number;
  /** Orders left at "shipped". The platform's to set: its share waits for delivery. */
  shipped_orders: {
    /** Days at "shipped" before the order is flagged (needs_closing). Default 14 · 0–365 · 0 = no alert. */
    alert_after_days: number;
    /**
     * Days at "shipped" before it is marked delivered automatically. Default 30 · 0–365 · 0 = never.
     * Below alert_after_days (both above 0) → 422 on billing.shipped_orders.auto_deliver_after_days.
     */
    auto_deliver_after_days: number;
  };
  auto_suspend: {
    /** Since wave 2 default true. false: a store that still does not pay is only ever wound down or suspended by hand. */
    enabled: boolean;
    /** Days after the move to the default plan before the store winds down. Default 14 · 0–365. */
    after_days: number;
    /** Since wave 2: days it winds down (no new orders) before it is suspended. Default 14 · 0–90 · 0 = suspended at once. */
    wind_down_days: number;
    /** Reopen it by itself once nothing is overdue. */
    reactivate_on_payment: boolean;
  };
  /** requires_verified_phone (since wave 2, default true): the trial starts once the owner's phone is confirmed; one trial per phone. */
  trial: { plan: string; days: number; requires_verified_phone: boolean };
  /** Since wave 2: days a store keeps what is above its plan's limits before it stops being active. Default 7 · 0–60. */
  over_limit_grace_days: number;
  /** Shown on every unpaid invoice. */
  manual_transfer: Record<'account_name' | 'bank_name' | 'account_number' | 'iban' | 'instapay' | 'wallet_number', string | null>;
  /** The owner is emailed (once per cycle) when orders reach this share of the plan's monthly allowance. Default 80 · 0–100 · 0 = no warning email. */
  order_limit_warning_percent: number;
  /**
   * The fixed fee's next period follows on from the end of the paid time, unless that ran out more than this many
   * days ago (the billing run did not happen): then it starts on the day it is invoiced. Default 3 · 1–60.
   */
  renewal_restart_after_days: number;
  /**
   * A delivered order can be marked returned for this many days after delivered_at (since November 20);
   * after it → 409 return_window_passed. Default 30 · 1–365.
   */
  return_window_days: number;
  /** Since audit wave 1: the most fixed-fee intervals one billing run invoices for one store (a long gap is billed over several runs). Default 36 · 1–120. */
  max_fee_intervals: number;
  /** Since audit wave 1: earlier plans kept in subscription.plan_history. Default 50 · 10–500. */
  plan_history_kept: number;
  /** Since audit wave 1: seconds a store's resolved entitlements are cached (changes made through the platform API apply at once anyway). Default 300 · 0–3600. */
  cache_seconds: number;
  /**
   * Since audit wave 2 (D-22): days an unanswered "I transferred it" report keeps the overdue clock stopped; after that it no
   * longer pauses it and the billing administrators are emailed once. Default 14 · 1–90.
   */
  claim_max_pause_days: number;
}

/** PATCH /platform/settings — partial at every level. */
export interface BillingSettingsInput {
  due_days?: number;
  grace_days?: number;
  claims_honoured?: number;
  shipped_orders?: Partial<BillingSettings['shipped_orders']>;
  auto_suspend?: Partial<BillingSettings['auto_suspend']>;
  trial?: Partial<BillingSettings['trial']>;
  manual_transfer?: Partial<BillingSettings['manual_transfer']>;
  order_limit_warning_percent?: number;
  renewal_restart_after_days?: number;
  return_window_days?: number;
  over_limit_grace_days?: number;
  max_fee_intervals?: number;
  plan_history_kept?: number;
  cache_seconds?: number;
  /** Since audit wave 2. */
  claim_max_pause_days?: number;
}

/** The platform's side of the review rules. Only a platform admin changes these, at any time. */
export interface ReviewsPlatformSettings {
  /** Reviews one customer may write in 24 hours, in one store. Default 10 · 0–1000 · 0 = no ceiling. */
  max_per_customer_per_day: number;
  /** Largest photo a shopper may attach, in kilobytes. Default 4096 · 256–10240, never above what the server's PHP accepts (422 states the real limit). */
  photo_max_kb: number;
  /** An uploaded photo never attached to a review is deleted after this many hours. Default 24 · 1–720. */
  unattached_photo_hours: number;
  /**
   * A reminder is only sent for orders delivered at most this many days before it was due:
   * switching reminders on does not dig up old orders. Default 7 · 1–60.
   */
  request_lookback_days: number;
}

/** One ready-made role a NEW store starts with (named in the store's language at sign-up). */
export interface StoreRolePreset {
  /** alpha_dash, up to 40 chars, distinct in the list. Ends up as the role's preset_key. */
  key: string;
  /** Both required, 2–60 chars each. */
  name: { ar: string; en: string };
  /** From the 11 store permissions; may be []. */
  permissions: Permission[];
}

/** The "roles" group of the platform settings. */
export interface RolesPlatformSettings {
  /** Up to 20. A new list replaces the old one whole. Existing stores keep the roles they have. */
  store_presets: StoreRolePreset[];
}

/** Sign-in and sessions (merchants, shoppers and platform admins). */
export interface AccountsPlatformSettings {
  login: {
    /** Failed sign-ins per email + address before a lockout. Default 5 · 1–20. */
    max_attempts: number;
    /** Length of that lockout. Default 900 · 60–86400. */
    lockout_seconds: number;
    /** Failed sign-ins on one account from ANY address before it is locked. Default 20 · 3–1000. */
    max_attempts_per_account: number;
    /** Length of that account lockout. Default 900 · 60–86400. */
    account_lockout_seconds: number;
    /** Since audit wave 1: refused sign-ins written to an account's audit log (auth.login_failed) per hour at most. Default 10 · 1–100. */
    failed_audit_per_hour: number;
  };
  sessions: {
    /**
     * A merchant or team member stays signed in this long. Default 30 · 0–365 · 0 = until they sign out (expires_at null).
     * Each token keeps the expiry it got: a change applies to new sign-ins only.
     */
    merchant_days: number;
    /** A platform admin's session. Default 12 · 1–72. */
    platform_hours: number;
  };
  passwords: {
    /** How long a merchant's reset link works. Default 60 · 10–1440. */
    merchant_reset_minutes: number;
    /** How recently a shopper must have confirmed their number to set a new password. Default 15 · 5–120. */
    shopper_reset_window_minutes: number;
    /** How long the link in a merchant's "verify your email" message works. Default 60 · 10–10080. */
    email_verification_minutes: number;
    /** Since audit wave 1: the shortest password of a merchant or team member. Default 8 · 8–64. */
    merchant_min_length: number;
    /** Since audit wave 1: the shortest platform administrator password. Default 12 · 12–64. */
    platform_min_length: number;
    /** Since audit wave 1: the shortest shopper password. Default 8 · 8–64. */
    shopper_min_length: number;
    /** Since audit wave 1: seconds before one merchant account can be sent another reset email. Default 60 · 0–3600. */
    reset_throttle_seconds: number;
    /** Since audit wave 2: how long the "set your password" link of a new account made owner works. Default 4320 · 60–20160. */
    new_owner_invite_minutes: number;
  };
  /** Since audit wave 2. */
  ownership: {
    /** Hours a new account made owner waits before it can sign in (403 account_not_yet_active). Default 24 · 0–168. */
    new_owner_delay_hours: number;
  };
  /** Since November 20: platform administrators must use two-step sign-in. Default true (env PLATFORM_TWO_FACTOR_REQUIRED). */
  platform_two_factor_required: boolean;
  /** Minutes between the right password and the code. Default 5 · 1–30. */
  two_factor_challenge_minutes: number;
  /** Since 22 November: wrong codes one challenge takes before it is closed (back to the password; the account's code lockout keeps counting). Default 3 · 1–10. */
  two_factor_challenge_max_attempts: number;
  /** Recovery codes handed out when it is turned on. Default 8 · 4–20. */
  two_factor_recovery_codes: number;
  /** 30-second steps either side of now a code is still accepted (clock drift). Default 1 · 0–3. */
  two_factor_drift_steps: number;
}

/** Verification codes and shopper sessions. */
export interface MessagingPlatformSettings {
  otp: {
    /** Digits in a code. Default 6 · 4–8. */
    length: number;
    /** A code is good for this long. Default 300 · 60–1800. */
    ttl_seconds: number;
    /** Wait between two codes to one number. Default 60 · 0–600. */
    resend_after_seconds: number;
    /** Codes to one number per hour, per store. Default 5 · 1–20. */
    max_per_hour: number;
    /** Codes to one number per hour across ALL stores together (→ 429 otp_limit_reached). Default 10 · 1–100. */
    max_per_phone_platform_per_hour: number;
    /** Wrong guesses before a code is dead. Default 5 · 1–10. */
    max_attempts: number;
    /** A confirmed number stays confirmed on that device. Default 30 · 1–365 (0 is no longer accepted). */
    verified_for_days: number;
  };
  /** How long a shopper stays signed in. Default 90 · 1–365. */
  customer_session_days: number;
  /** Seconds to wait for the mail server before giving up. Default 10 · 1–120. */
  mail_timeout_seconds: number;
  /** Since wave 2: the owner is emailed once a cycle at this share of the plan's message allowance. Default 80 · 0–100 · 0 = no warning. */
  allowance_warning_percent: number;
  /** Since wave 2: every store together above this many messages in a day → the super administrators are emailed, once that day. Default 2000 · 1–10,000,000. */
  daily_alert_threshold: number;
  /** Since audit wave 2: minutes a message may stay "sending" before it is marked failed (sending_timed_out). Default 60 · 5–1440. */
  sending_timeout_minutes: number;
  /** Since phase 1a: hours a message's signed reference stays good for status updates and button replies. Default 168 · 24–720. */
  webhook_signed_ref_hours: number;
  /** Since phase 1a: messages one store may send in a day (verification codes not counted). Default 1000 · 10–100000. */
  per_store_daily_cap: number;
  /** Since phase 1a: one automatic bilingual answer a day to a shopper's free text. Default true. */
  free_text_auto_reply: boolean;
  /** Since phase 1a: each purpose's template name at Meta (lower-case letters, digits, "_"; 1–512). */
  templates: Record<'otp' | 'review_request' | 'order_confirmation' | 'order_confirmation_reminder' | 'order_update' | 'abandoned_checkout', { name: string }>;
}

/** Since wave 2: the platform's terms for merchants. Raising the version asks every owner to accept again. */
export interface TermsPlatformSettings {
  /** Any text, 1–40 characters ("1", "2026-11"). Default "1". */
  version: string;
  /** Where the terms are published: an http(s) address up to 500 characters, or null. */
  url: string | null;
}

/**
 * Requests allowed per minute (unless the key says otherwise). Storefront limits are counted per store;
 * since November 20 orders, codes, shopper sign-in and reviews per device (X-Device-Id, else the address)
 * and per phone number, with the address as a wide outer bound (_per_ip); the rest per address.
 * Dashboard, sign-in and platform ones per account when signed in, otherwise per address.
 */
export interface LimitsPlatformSettings {
  /** Per device. Default 20 · 1–1000. */ storefront_orders: number;
  /** Per phone number. Default 10 · 1–1000. */ storefront_orders_per_phone: number;
  /** Per address (outer bound). Default 100 · 1–10000. */ storefront_orders_per_ip: number;
  /** For a whole store. Default 300 · 1–100000. */ storefront_orders_per_store: number;
  /** Default 60 · 1–1000. */ storefront_quotes: number;
  /** Default 15 · 1–1000. */ storefront_tracking: number;
  /** Order number + phone. Default 5 · 1–100. */ storefront_lookup: number;
  /** Verification codes, per device. Default 3 · 1–60. */ storefront_otp: number;
  /** Per phone number. Default 3 · 1–60. */ storefront_otp_per_phone: number;
  /** Per address. Default 15 · 1–1000. */ storefront_otp_per_ip: number;
  /** Per HOUR, for a whole store. Default 200 · 1–100000. */ storefront_otp_per_store_per_hour: number;
  /** Shopper sign-up, sign-in, code checks, passwords, redeeming; per device. Default 20 · 1–1000. */ storefront_auth: number;
  /** Per phone number. Default 10 · 1–1000. */ storefront_auth_per_phone: number;
  /** Per address. Default 100 · 1–10000. */ storefront_auth_per_ip: number;
  /** Per device. Default 30 · 1–1000. */ storefront_reviews: number;
  /** Per address. Default 150 · 1–10000. */ storefront_reviews_per_ip: number;
  /** Default 10 · 1–1000. */ register: number;
  /** Default 20 · 1–1000. */ login: number;
  /** Default 5 · 1–100. */ forgot_password: number;
  /** Default 10 · 1–100. */ reset_password: number;
  /** Default 10 · 1–100. */ verify_email: number;
  /** Default 10 · 1–100. */ change_password: number;
  /** Default 3 · 1–100. */ resend_verification: number;
  /** Default 60 · 1–1000. */ slug_check: number;
  /** Default 60 · 1–1000. */ plans_catalog: number;
  /** Default 20 · 1–1000. */ staff_create: number;
  /** Default 60 · 1–1000. */ media_upload: number;
  /** Default 10 · 1–100. */ customer_import: number;
  /** CSV exports, per account (since wave 2). Default 5 · 1–60. */ exports: number;
  /** Default 10 · 1–100. */ platform_login: number;
  /** Default 10 · 1–100. */ platform_change_password: number;
  /** Default 20 · 1–1000. */ platform_admin_create: number;
  /** Since audit wave 3: GET /health per address per minute. Default 60 · 1–10000. */ health: number;
  /** Since phase 1a: GET and POST /webhooks/whatsapp per address per minute. Default 600 · 60–100000. */ messaging_webhook: number;
}

/** Products, images and custom fields. */
export interface CatalogPlatformSettings {
  /** Default 12 · 1–50. */
  max_product_images: number;
  /** Variants (sizes, colours…) on one product. Default 100 · 1–1000. */
  max_variants: number;
  /** Minutes the storefront's filter counts are kept (any product/category/field change refreshes them). Default 10 · 0–1440 · 0 = no cache. */
  filters_cache_minutes: number;
  images: {
    /** Largest upload, in kilobytes. Default 4096 · 256–20480, and never above what the server's PHP accepts (422 states the real limit). */
    max_upload_kb: number;
    /** Longest side, in pixels. Default 6000 · 500–12000. */
    max_dimension: number;
    /** Width × height. Default 16000000 · 1000000–50000000, and never above what the server's memory decodes (~20 MP at 256 MB). */
    max_pixels: number;
  };
  custom_fields: {
    /** Technical ceiling per kind (product / order / customer); a plan may allow fewer. Default 50 · 1–200. */
    max_per_entity: number;
    /** Options in one choice field. Default 100 · 2–500. Since audit wave 3 also the most values one storefront filter key takes (422 fields.too_many_filter_values). */
    max_options: number;
  };
  /** Since audit wave 3: tries of the per-store job that registers product images in the media library. Default 3 · 1–10. */
  media_register_tries: number;
  /** Since audit wave 3: seconds between those tries. Default 60 · 1–3600. */
  media_register_backoff_seconds: number;
}

/** Imports and how long passing records are kept. */
export interface DataPlatformSettings {
  /** Rows in one customer import. Default 5000 · 100–10000. */
  import_max_rows: number;
  /** Largest customer import file, in kilobytes. Default 2048 · 64–10240. */
  import_max_kb: number;
  retention: {
    /** Default 2 · 1–30. */
    otp_days: number;
    /** Default 180 · 30–3650. */
    message_log_days: number;
    /** Since audit wave 1: hours a request repeated with the same Idempotency-Key gets the first answer back. Default 24 · 1–720. */
    idempotency_hours: number;
    /** Since audit wave 2: days used password-reset tokens are kept. Default 2 · 1–30. */
    password_reset_days: number;
    /** Since audit wave 2: days failed background jobs are kept. Default 30 · 1–365. */
    failed_jobs_days: number;
    /** Since audit wave 2: days expired preview tokens are kept. Default 90 · 7–3650. */
    preview_token_days: number;
    /** Since audit wave 3: days scheduled-job runs and their alert records are kept. Default 90 · 7–3650. */
    job_runs_days: number;
  };
}

/** The size of one order (storefront, quote and dashboard "new order"). Past them → 422 on items / items.N.quantity. */
export interface OrdersPlatformSettings {
  /** Lines (different products or options) in one order or cart. Default 100 · 1–500. */
  max_lines: number;
  /** Pieces of one product or option on one line. Default 1000 · 1–100000. */
  max_line_quantity: number;
  /** Since audit wave 2: the longest holiday a store may set (D-21). */
  holiday: {
    /** Default 90 · 1–365. */
    max_days: number;
  };
}

/** 24-hour "HH:MM" in the zone JobsPlatformSettings.timezone (anything else → 422). */
export type JobTime = string;

/** When the scheduled jobs run. Use a time picker for the *_at keys. */
export interface JobsPlatformSettings {
  /** The zone the times are read in: any time-zone name ("Africa/Cairo"). Default "UTC". A time-zone picker; unknown → 422. */
  timezone: string;
  /** Default "02:00". */ billing_run_at: JobTime;
  /** Default "03:00". */ expire_points_at: JobTime;
  /** Default "04:00". */ prune_at: JobTime;
  /** Default "05:00". */ close_shipped_at: JobTime;
  /** Default "10:00". */ review_requests_at: JobTime;
  /** Since themes phase D: switching stores whose template licence ended to the default template (themes:apply-license-fallbacks). Default "04:30". */ theme_license_fallbacks_at: JobTime;
  /** How often unconfirmed storefront orders are looked at. Default 60. A choice list, nothing else is accepted. */
  expire_pending_every_minutes: 5 | 10 | 15 | 20 | 30 | 60;
  /** Since phase 1a (F-3): how often orders:confirmations sends the WhatsApp confirmations a queued job missed. Default 5. */
  order_confirmations_every_minutes: 1 | 2 | 5 | 10 | 15;
  /** Since audit wave 1: minutes a daily job's run is taken to be still going, so a second one does not start meanwhile. Default 120 · 30–1440. */
  daily_overlap_minutes: number;
  /** Since audit wave 1: the same for the look at unconfirmed orders. Default 50 · 5–1440. */
  frequent_overlap_minutes: number;
  /** Since audit wave 2: the store health figures are worked out daily (platform:store-health). Default "01:30". */
  store_health_at: JobTime;
  /** Since audit wave 2: how often over-limit grace is synced with the plans (billing:sync-over-limits). Default 60. A choice list. */
  over_limit_sync_every_minutes: 15 | 20 | 30 | 60;
  /** Since audit wave 3: minutes after it was due that a job that has not started counts as overdue (and is emailed about once). Default 30 · 1–1440. */
  overdue_grace_minutes: number;
  /** Since audit wave 3: how often overdue jobs are looked for (souqly:jobs-status --notify). Default 5. A choice list. */
  watch_every_minutes: 5 | 10 | 15 | 30 | 60;
}

/**
 * Since audit wave 1: the page sizes of every paged list (the themes lists keep their own in ThemesPlatformSettings).
 * A default may not be above its maximum (422 on the default, "… cannot be above …").
 */
export interface PaginationPlatformSettings {
  /** Dashboard and platform lists. Default 20 · 1–100. */
  default_per_page: number;
  /** The largest per_page those lists accept (above it: 422). Default 100 · 10–500. */
  max_per_page: number;
  /** Audit logs and the settings history. Default 30 · 1–100. */
  audit_per_page: number;
  /** The media library. Default 30 · 1–100. */
  media_per_page: number;
  /** Storefront product lists. Default 24 · 1–100. */
  storefront_products_per_page: number;
  /** Every other storefront list (reviews, account orders, statements, my reviews, reviewable). Default 10 · 1–100. */
  storefront_per_page: number;
  /** The largest per_page a storefront list accepts. Default 60 · 10–200. */
  storefront_max_per_page: number;
  /** Rows of each history on a detail screen (status, ownership, terms, billing changes, invoices, over-limit events). Default 200 · 10–1000. */
  detail_history_limit: number;
  /** The dashboard home's low-stock list. Default 10 · 1–50. */
  dashboard_low_stock_limit: number;
  /** The dashboard home's recent orders. Default 5 · 1–50. */
  dashboard_recent_orders_limit: number;
}

/**
 * meta.bounds of GET and PATCH /platform/settings (since audit wave 1): every setting's type and limits, per group and
 * key ("login.max_attempts" — the key as a dotted path inside its group). Build the form's min / max / options from it
 * instead of hard-coding them.
 */
export type SettingBound =
  | { type: 'int'; min: number; max: number }
  | { type: 'string' | 'text' | 'list'; min: number; max: number }
  /** Since phase 1a: a WhatsApp template's name, min–max lower-case letters, digits and "_". */
  | { type: 'name'; min: number; max: number }
  /** Since deployment phase 0: a list of IPv4 / IPv6 addresses or CIDR ranges (security.platform_allowed_cidrs), min–max entries. */
  | { type: 'cidr_list'; min: number; max: number }
  | { type: 'choice'; options: (string | number)[] }
  | { type: 'locale'; options: Locale[] }
  | { type: 'bool' | 'time' | 'timezone' | 'url' | 'plan' };

export type PlatformSettingsBounds = Record<string, Record<string, SettingBound>>;

/** GET /platform/settings with its meta (createPlatformApi().settings.getWithBounds). */
export interface PlatformSettingsWithBounds {
  settings: PlatformSettings;
  bounds: PlatformSettingsBounds;
}

/** Makes every key optional, at every level. */
export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

/** GET /platform/settings, and the answer of PATCH /platform/settings: always every group. */
export interface PlatformSettings {
  billing: BillingSettings;
  reviews: ReviewsPlatformSettings;
  roles: RolesPlatformSettings;
  accounts: AccountsPlatformSettings;
  messaging: MessagingPlatformSettings;
  limits: LimitsPlatformSettings;
  catalog: CatalogPlatformSettings;
  data: DataPlatformSettings;
  orders: OrdersPlatformSettings;
  jobs: JobsPlatformSettings;
  /** Since November 20: the store health report's bounds. */
  store_health: StoreHealthPlatformSettings;
  /** Since wave 2: the platform's terms (twelve groups). */
  terms: TermsPlatformSettings;
  /** Since November 20: themes and templates (eighteen keys since phase D). */
  themes: ThemesPlatformSettings;
  /** Since audit wave 1: page sizes (fourteen groups). */
  pagination: PaginationPlatformSettings;
  /** Since deployment phase 0 (25 November 2026): the platform console's allow-list and signed links to private files. */
  security: SecurityPlatformSettings;
  /** Since phase 1a: blueprint changes and capability switches. */
  blueprints: BlueprintsPlatformSettings;
}

/** Since deployment phase 0. Starting values from config/security.php; bounds in Settings.php. */
export interface SecurityPlatformSettings {
  /**
   * Where the platform API may be called from: IPv4 / IPv6 addresses or CIDR ranges, 0–50 entries; [] = anywhere.
   * Replaced whole when sent. Changed only by a super administrator (403 forbidden, forbidden.platform_allow_list_super_only),
   * with a reason (3–300); a list leaving out the caller's own address needs confirm_own_ip_excluded: true (422 otherwise).
   * The sign-up page's public reads (plans, blueprints, terms, slug-availability) are never restricted.
   */
  platform_allowed_cidrs: string[];
  /** Minutes a signed link to a private file (a kept customer import file, an export) works. Default 15 · 1–120. */
  signed_url_minutes: number;
  /** Seconds between two server log lines for refused platform requests from one address. Default 60 · 1–3600. */
  allow_list_refusal_log_seconds: number;
}

/**
 * Themes and templates (since November 20). Starting values from config/themes.php; bounds in Settings.php.
 * The revalidation secret is not here: it lives in the backend's environment only (STOREFRONT_REVALIDATE_SECRET).
 */
export interface ThemesPlatformSettings {
  /** Most sections one page template (or the header / footer group) may hold. Default 25 · 5–100. */
  max_sections_per_template: number;
  /** Most blocks one section may hold. Default 50 · 5–200. */
  max_blocks_per_section: number;
  /** Largest theme document (settings or one page template), KB. Default 256 · 32–2048. */
  max_document_kb: number;
  /** Largest version manifest an admin may upload, KB. Default 512 · 64–4096. */
  max_manifest_kb: number;
  /** Preview token lifetime (phase B), minutes. Default 60 · 5–1440. */
  preview_token_minutes: number;
  /** Revisions kept per target before older ones are archived (phase B). Default 50 · 10–500. */
  revisions_kept: number;
  /** Days a paid template's licence may still be refunded (phase D). Default 14 · 0–90. */
  refund_window_days: number;
  /** Days after a refund or revocation before the store falls back to the default template (phase D). Default 7 · 0–60. */
  license_fallback_days: number;
  /**
   * Paths a free-form page may not take (shared with the storefront); any path starting with "_" is reserved too.
   * A list (0–100 names of lower-case letters, digits, "-" and "_"), replaced whole when sent.
   */
  reserved_paths: string[];
  /**
   * Where the deployed storefront lists the sections it supports ({ sections: [{ type, version }] }). null = not set: releasing needs confirm_unchecked + reason.
   * Since audit wave 2 (this and storefront_revalidate_url): https only, no user:password, public addresses only (checked again
   * before every call, no redirects); changing either needs a super administrator (403 forbidden, errors.fields) and a
   * top-level `reason` of 3–300 characters in the PATCH (kept in the history).
   */
  storefront_capabilities_url: string | null;
  /** Default 5 · 1–30. */
  capabilities_timeout_seconds: number;
  /** The storefront's POST /api/revalidate. null = not set: every notification is recorded as skipped_not_configured. */
  storefront_revalidate_url: string | null;
  /** Default 5 · 1–30. */
  revalidate_timeout_seconds: number;
  /** Attempts per notification before it is recorded as failed. Default 5 · 1–10. */
  revalidate_max_attempts: number;
  /** Since phase B: the longest free-form page body, characters per language. Default 50000 · 1000–200000. */
  page_body_max_chars: number;
  /** Since phase D: the merchants' catalogue page size (GET /admin/theme-catalog). Default 24 · 1–100. */
  catalog_per_page: number;
  /** Since phase D: the page size of every other themes list (free-form pages, revisions, notifications, preview tokens, licences, platform templates and images). Default 30 · 1–100. */
  list_per_page: number;
  /** Since phase D: the largest per_page a themes list accepts (above it: 422). Default 100 · 10–500. */
  max_per_page: number;
  /** Since phase E: most steps one migration of a version manifest may hold. Default 200 · 10–1000. */
  max_migration_steps: number;
  /** Since phase E: most versions one update may pass through (1.0.0 → 1.1.0 → 1.2.0 is two). Default 10 · 1–50. */
  max_migration_chain: number;
  /** Since audit wave 1: the wait before a failed storefront notification is tried again is base × 3^(attempt − 1) seconds. Default 10 · 1–600 · not above revalidate_backoff_max_seconds. */
  revalidate_backoff_base_seconds: number;
  /** Since audit wave 1: the longest wait between retries, seconds. Default 900 · 10–86400. */
  revalidate_backoff_max_seconds: number;
  /** Since audit wave 1: products a productGrid section shows when its limit is not set. Default 8 · 1–200 · not above grid_max_limit. */
  grid_default_limit: number;
  /** Since audit wave 1: the most a productGrid section may show. Default 48 · 4–200. */
  grid_max_limit: number;
  /** Since audit wave 1: the longest text value where the manifest's field names no maximum of its own, characters. Default 1000 · 100–10000. */
  text_max_chars: number;
  /** Since audit wave 1: the same for rich text. Default 20000 · 1000–200000. */
  richtext_max_chars: number;
  /** Since audit wave 1: the longest link, characters. Default 2000 · 200–8000. */
  link_max_chars: number;
}

/** GET /platform/reports/stores bounds. */
export interface StoreHealthPlatformSettings {
  /** A rate is flagged above the platform average × this, in percent (200 = double). Default 200 · 110–1000. */
  anomaly_factor_percent: number;
  /** Fewer orders than this in the range: shown, never flagged. Default 20 · 1–100000. */
  min_orders: number;
  /** The longest range one report covers, in days. Default 366 · 7–1830. */
  max_range_days: number;
  /** Since audit wave 2: the last days worked out again every day (later changes to orders reach them); older days are final. Default 60 · 7–365. */
  settle_days: number;
}

/** One setting that differs: group + dotted key. */
export interface SettingsChange {
  group: keyof PlatformSettings;
  /** e.g. "shipped_orders.auto_deliver_after_days". */
  key: string;
  old: unknown;
  new: unknown;
}

/** What a settings change would do at the next scheduled runs. Every part is always there; evaluated = the change touched it. */
export interface SettingsImpact {
  shipped_orders: {
    evaluated: boolean;
    next_run_at: string;
    auto_deliver: { old_days: number; new_days: number; orders_old: number; orders_new: number; stores_old: number; stores_new: number };
    alert: { old_days: number; new_days: number; orders_old: number; orders_new: number; stores_old: number; stores_new: number };
  };
  billing_standing: {
    evaluated: boolean;
    next_run_at: string;
    restricted: SettingsImpactStores;
    /** Since wave 2: stores that would start winding down. */
    winding_down: SettingsImpactStores;
    suspended: SettingsImpactStores;
  };
  trial: {
    evaluated: boolean;
    stores_on_trial: number;
    plan: { old: string | null; new: string | null };
    days: { old: number; new: number };
    /** Stores whose entitlements change the moment it is saved (the trial plan changed). */
    stores_affected_now: number;
    /** Only the number of days changed: it reaches stores registered afterwards. */
    applies_to_new_stores_only: boolean;
  };
  manual_transfer: { evaluated: boolean; changes: SettingsChange[] };
}

export interface SettingsImpactStores {
  old: number;
  new: number;
  stores_newly_affected: { id: string; slug: string; name: string }[];
  stores_no_longer_affected: { id: string; slug: string; name: string }[];
}

/** PATCH /platform/settings with dry_run: true — nothing is saved. */
export interface SettingsDryRun {
  dry_run: true;
  changes: SettingsChange[];
  impact: SettingsImpact;
}

/** GET /platform/settings/history — one row per setting changed, newest first. */
export interface SettingsHistoryEntry {
  id: number;
  group: keyof PlatformSettings;
  key: string;
  old_value: unknown;
  new_value: unknown;
  admin_id: number | null;
  admin_name: string | null;
  changed_at: string;
  /** Since audit wave 2: the reason given with the change ('' when none was asked for: only the storefront addresses need one). */
  reason: string;
  /** Since deployment phase 0: where the change was made, and more for the allow-list; {} on rows from before. */
  details: SettingsChangeDetails;
}

/**
 * Since deployment phase 0: platform_settings_changes.details. source "api" (the console) or "cli" (on the server:
 * php artisan souqly:platform-allow-list, admin_name "system/cli"). For security.platform_allowed_cidrs saved from the API:
 * confirm_own_ip_excluded, saved_from_ip, saved_from_ip_in_list; from the CLI: command, os_user, host ("none" when unknown).
 * Rows from before it was recorded read {}.
 */
export type SettingsChangeDetails =
  | Record<string, never>
  | {
      source: 'api' | 'cli';
      confirm_own_ip_excluded?: boolean;
      saved_from_ip?: string;
      saved_from_ip_in_list?: boolean;
      command?: 'set' | 'clear';
      os_user?: string;
      host?: string;
    };

export interface SettingsHistoryQuery {
  group?: keyof PlatformSettings;
  key?: string;
  admin_id?: number;
  page?: number;
  /** 1–100, default 30. */
  per_page?: number;
}

/** PATCH /platform/settings — every group is optional, and partial at every level (except store_presets: a list, replaced whole). */
export interface PlatformSettingsInput {
  billing?: BillingSettingsInput;
  reviews?: Partial<ReviewsPlatformSettings>;
  roles?: Partial<RolesPlatformSettings>;
  accounts?: DeepPartial<AccountsPlatformSettings>;
  messaging?: DeepPartial<MessagingPlatformSettings>;
  limits?: Partial<LimitsPlatformSettings>;
  catalog?: DeepPartial<CatalogPlatformSettings>;
  data?: DeepPartial<DataPlatformSettings>;
  orders?: DeepPartial<OrdersPlatformSettings>;
  jobs?: Partial<JobsPlatformSettings>;
  store_health?: Partial<StoreHealthPlatformSettings>;
  terms?: Partial<TermsPlatformSettings>;
  /** reserved_paths, when sent, replaces the list whole. */
  themes?: Partial<ThemesPlatformSettings>;
  pagination?: Partial<PaginationPlatformSettings>;
  /** Since deployment phase 0: platform_allowed_cidrs, when sent, replaces the list whole (super administrator only, with a reason). */
  security?: Partial<SecurityPlatformSettings>;
  /**
   * Since deployment phase 0: true to save a security.platform_allowed_cidrs list that leaves out the address you are using
   * now (otherwise 422 on security.platform_allowed_cidrs, the message naming your address). Recorded in the history's details.
   */
  confirm_own_ip_excluded?: boolean;
  /**
   * Since audit wave 2: required (3–300 characters) when themes.storefront_capabilities_url or storefront_revalidate_url changes;
   * kept in the history. Since audit wave 3 (D-28) also required when any billing or terms setting really changes (422
   * fields.settings_reason_required on reason); a value sent unchanged, other groups and dry runs need none.
   */
  reason?: string;
}

/**
 * GET /health (public). Since audit wave 3 every field is always there: without the monitoring header X-Health-Token (the
 * server's HEALTH_TOKEN) scheduler and problems read "hidden"; with it, the scheduler's runs and problems [] (the list is on
 * the 503 misconfigured answer). The panel's scheduler card should use GET /platform/system/jobs instead.
 */
export interface HealthStatus {
  status: 'ok';
  time: string;
  scheduler: SchedulerSummary | 'hidden';
  problems: ProductionProblem[] | 'hidden';
}

/** Since audit wave 3: GET /platform/system/jobs — a job's last state. */
export type ScheduledJobStatus = 'never_ran' | 'running' | 'succeeded' | 'failed';

/** Since audit wave 3: one job's runs: running · succeeded · failed. */
export type ScheduledJobRunStatus = 'running' | 'succeeded' | 'failed';

/**
 * Since audit wave 3: GET /platform/system/jobs ("system.view"), every job the scheduler runs, by key. Not paged.
 * overdue: due (its cron, in its time zone) more than jobs.overdue_grace_minutes ago and not started since; a running job is
 * never overdue. Administrators holding system.view get an email when a job fails after a run that did not, and once when it
 * becomes overdue.
 */
export interface ScheduledJob {
  /** The command, e.g. "billing:run" (send it URL-encoded in …/jobs/{key}/runs). */
  key: string;
  description: string;
  schedule: {
    cron: string;
    timezone: string;
    /** The cron read out: every N minutes, or daily at "HH:MM"; null when it is neither. */
    every_minutes: number | null;
    daily_at: string | null;
  };
  last_started_at: string | null;
  last_finished_at: string | null;
  last_status: ScheduledJobStatus;
  /** last_status in the request's language. */
  status_label: string;
  /** Short, secrets removed; '' unless last_status is failed. */
  last_error: string;
  duration_ms: number | null;
  next_due_at: string | null;
  /** When it was last due. */
  due_at: string | null;
  overdue: boolean;
}

/** Since audit wave 3: GET /platform/system/jobs/{key}/runs ("system.view"), newest first, paged. Unknown key → 404. */
export interface ScheduledJobRun {
  run_id: string;
  status: ScheduledJobRunStatus;
  status_label: string;
  started_at: string | null;
  finished_at: string | null;
  duration_ms: number | null;
  exit_code: number | null;
  /** '' when none. */
  error: string;
}

/** When the scheduled jobs last ran. Does not change the HTTP status (the API itself is fine). */
export interface SchedulerSummary {
  /** The latest run of any scheduled job; null = none recorded (the scheduler is not running). */
  last_run_at: string | null;
  /** Jobs whose last run ended in failure (exit_code ≠ 0; null = no exit code). */
  failed: { command: string; at: string; exit_code: number | null }[];
}

export interface InvoiceSettled {
  invoice: Invoice;
  billing_status: BillingStatus;
  plan: string;
}

/** GET /platform/plans — the public pricing page. */
export interface PlanCatalog {
  plans: Plan[];
  addons: Addon[];
  entitlements: { key: EntitlementKey; type: 'feature' | 'limit'; label: Translations; label_text: string }[];
  trial_days: number;
}

// ── Platform (the operator's panel) ──────────────────────────────────────

/**
 * The areas of the platform panel. A super administrator holds all of them.
 * stores.view: stores, their details, invoices, usage and the store health report · stores.manage: PATCH a store (status, exemptions, order-limit policy;
 * plan, trial, paid-through and refresh_terms need billing too since November 20)
 * stores.entitlements: one store's overrides and add-ons · billing: run billing, confirm a payment, reverse a payment, void, refuse a reported transfer
 * catalog: create / change / delete plans and add-ons · settings: platform settings · audit: platform audit log · admins: administrators and roles
 * themes.manage (since November 20): the template catalogue — templates, their versions, releasing and withdrawing them
 */
export type PlatformPermission =
  | 'stores.view'
  | 'stores.manage'
  | 'stores.entitlements'
  | 'billing'
  | 'catalog'
  | 'themes.manage'
  | 'settings'
  | 'audit'
  | 'admins'
  /** Since audit wave 3: the scheduled jobs (GET /platform/system/jobs and their runs) and the emails when one fails or is overdue. In the support and operations presets of new installs. */
  | 'system.view';

export type PlatformAdminStatus = 'active' | 'disabled';

/** Since audit wave 3: chosen (the administrator chose it) · must_change (a super administrator set it: changed at the next sign-in). */
export type PlatformAdminPasswordStatus = 'chosen' | 'must_change';

/** Login, GET /platform/auth/me, and every /platform/admins answer. */
export interface PlatformAdmin {
  id: number;
  name: string;
  email: string;
  /** Holds everything and cannot be locked out. Only a super administrator makes or changes one. */
  is_super: boolean;
  /** disabled: cannot sign in; every session ended when it was disabled. Since audit wave 1 stored as such (disabled_at says since when). */
  status: PlatformAdminStatus;
  /** Since audit wave 1: the status's name in the request's language. */
  status_label: string;
  /** Since audit wave 3. */
  password_status: PlatformAdminPasswordStatus;
  /**
   * Since November 20, always present: the language of this administrator's emails, and of the API's messages when the
   * panel sends no Accept-Language. A new administrator starts in accounts.default_locale. Changed with PATCH /platform/auth/me.
   */
  locale: Locale;
  roles: RoleRef[];
  /** Given directly, on top of the roles. */
  direct_permissions: PlatformPermission[];
  /** EFFECTIVE: everything they may do (all 8 for a super administrator). Show and hide the panel by this. */
  permissions: PlatformPermission[];
  /** Since November 20, always present. */
  two_factor: TwoFactorSummary;
  last_login_at: string | null;
  disabled_at: string | null;
  created_at: string;
}

/** POST /platform/admins */
export interface PlatformAdminInput {
  name: string;
  email: string;
  /** At least accounts.passwords.platform_min_length (default 12, since audit wave 1 a setting). A taken email → 422 on email, even when two requests race. */
  password: string;
  /** Only a super administrator may send true. */
  is_super?: boolean;
  role_ids?: string[];
  permissions?: PlatformPermission[];
}

/**
 * PATCH /platform/auth/me (since November 20): the administrator's own settings. Answers the PlatformAdmin with the
 * message "Your settings are saved."; reachable while required two-step sign-in is still being set up.
 */
export interface PlatformProfileUpdateInput {
  locale: Locale;
}

/** PATCH /platform/admins/{id}. role_ids and permissions replace their list when sent. */
export interface PlatformAdminUpdateInput {
  name?: string;
  /**
   * A new password (≥ 12) ends every session of that administrator. Since audit wave 3 super administrators only (403 forbidden,
   * forbidden.admin_set_password), with password_reason; that administrator must change it at the next sign-in, gets an email,
   * and the log records admin.password_set.
   */
  password?: string;
  /** Since audit wave 3: required with password, 3–500 characters. */
  password_reason?: string;
  /** Super administrators only, and never on yourself. */
  is_super?: boolean;
  role_ids?: string[];
  permissions?: PlatformPermission[];
  /** Never on yourself. disabled ends every session at once. */
  status?: 'active' | 'disabled';
}

/** GET /platform/roles */
export interface PlatformRole {
  id: string;
  /** 2–60 chars, unique. */
  name: string;
  description: string | null;
  permissions: PlatformPermission[];
  /** Administrators holding it. */
  admins_count: number;
  created_at: string;
  updated_at: string;
}

/** POST /platform/roles (name and permissions required) · PATCH /platform/roles/{id} (all optional). */
export interface PlatformRoleInput {
  name: string;
  description?: string | null;
  permissions: PlatformPermission[];
}

/** errors of 409 role_in_use on DELETE /platform/roles/{id}. */
export interface PlatformRoleInUseErrors {
  admins: RoleRef[];
}

/** errors of 403 forbidden when a platform area needs a permission you lack: any one of these is enough. */
export interface PlatformForbiddenErrors {
  requires: PlatformPermission[];
}

/** POST /platform/auth/change-password */
export interface PlatformChangePasswordInput {
  current_password: string;
  /** At least 12 chars, different from the current one. */
  password: string;
  password_confirmation: string;
}

export interface PlatformSession {
  two_factor_required: false;
  /**
   * true: the platform requires two-step sign-in and this administrator has not set it up. This token then reaches
   * only auth/me, auth/logout, auth/2fa/setup and auth/2fa/confirm (others: 403 two_factor_setup_required).
   */
  two_factor_setup_required: boolean;
  /**
   * Since audit wave 3: true when a super administrator set this password. The token then reaches only auth/me, auth/logout and
   * auth/change-password (others: 403 password_change_required): open the change-password screen first.
   */
  password_change_required: boolean;
  token: string;
  token_type: 'Bearer';
  /** 12 hours after sign-in. There is no refresh: sign in again. */
  expires_at: string;
  admin: PlatformAdmin;
}

/** POST /platform/auth/login for an administrator with two-step sign-in on: no token yet. */
export interface PlatformTwoFactorChallenge extends TwoFactorChallenge {
  two_factor_setup_required: false;
  /** Since audit wave 3: already known before the code: true → after the code, the session must change its password first. */
  password_change_required: boolean;
}

/** What POST /platform/auth/login answers: check two_factor_required first. */
export type PlatformLoginResult = PlatformSession | PlatformTwoFactorChallenge;

export interface PlatformStore {
  id: string;
  name: string;
  slug: string;
  domain: string;
  status: TenantStatus;
  /** The store's own plan key. During a trial the trial plan applies instead. */
  plan: string;
  on_trial: boolean;
  trial_ends_at: string | null;
  billing_status: BillingStatus;
  /** Since when a reported transfer has been waiting to be confirmed. */
  payment_claimed_at: string | null;
  /** Set when the billing run wound it down or suspended it (it reopens once it pays); null when a person did. */
  suspended_for_billing_at: string | null;
  auto_suspend_exempt: boolean;
  // ── Since wave 2: every field always present ──
  status_reason: StoreStatusReason;
  status_changed_at: string | null;
  /** Wound down for unpaid invoices: when it becomes suspended; null otherwise. */
  wind_down_ends_at: string | null;
  trial_status: TrialStatus;
  owner_phone: string | null;
  owner_phone_verified_at: string | null;
  terms_accepted_version: string;
  terms_accepted_at: string | null;
  terms_accepted_by: { id: number | null; name: string };
  terms_pending: boolean;
  /** Only when the list was asked for with payment_claimed. */
  claimed_invoices?: ClaimedInvoice[];
  /** Past the monthly order allowance (in the list and the detail). */
  order_limit: StoreOrderLimit;
  blueprint: BlueprintKey;
  country: string;
  currency: string;
  owner: { name: string; email: string; phone: string | null; email_verified: boolean } | null;
  created_at: string;
}

/** One override row. Since 22 November never overwritten or deleted: setting a key again ends the one in force and adds a new row. */
export interface EntitlementOverride {
  id: string;
  key: EntitlementKey;
  value: boolean | number | null;
  reason: string;
  /** Since 22 November. */
  state: EntitlementRowState;
  starts_at: string | null;
  expires_at: string | null;
  /** state === 'active'. */
  is_current: boolean;
  created_by: { id: number | null; name: string };
  /** Ended by hand (removed or replaced), with who and why; null otherwise. */
  ended_at: string | null;
  ended_by: { id: number | null; name: string };
  end_reason: string;
  created_at: string;
}

export interface PlatformStoreDetail extends PlatformStore {
  effective_plan: Plan;
  entitlements: Entitlements;
  usage: Usage;
  overrides: EntitlementOverride[];
  addons: OwnedAddon[];
  /** Since November 20: the platform's billing decisions for it, newest first (up to pagination.detail_history_limit, default 200, since audit wave 1). Since 22 November also the order-limit policy, the exemption, add-ons and overrides on billed keys. */
  billing_changes: StoreBillingChange[];
  // ── Since wave 2 ──
  /** Every change of its status, newest first (up to pagination.detail_history_limit, default 200, since audit wave 1). */
  status_history: StoreStatusChange[];
  /** Above its plan's limits: what is over, until when. */
  over_limit: OverLimitOverview;
  /** The owner's latest request to close the store (any status), or null. */
  close_request: StoreCloseRequest | null;
  /** What the store owes now. */
  obligations: StoreObligations;
  /** Newest first, up to pagination.detail_history_limit, default 200, since audit wave 1 (was 50). */
  ownership_changes: StoreOwnershipChange[];
  /** Newest first, up to pagination.detail_history_limit, default 200, since audit wave 1 (was 50). */
  terms_acceptances: TermsAcceptance[];
}

/** One change of a store's status (append-only). */
export interface StoreStatusChange {
  id: string;
  /** Since audit wave 3 "none" on the store's first row (created). */
  from: TenantStatus | 'none' | null;
  to: TenantStatus;
  /**
   * billing (unpaid) · platform (an admin) · owner_request (closed at the owner's request) · payment (reopened once paid) ·
   * wind_down_ended · reopened (a super administrator reopened a closed store, since 22 November) · created (since audit wave 3:
   * every store's first row, none → active, «أُنشئ المتجر.» / "The store was created."; existing stores were given one too).
   */
  reason_code: 'billing' | 'platform' | 'owner_request' | 'payment' | 'wind_down_ended' | 'reopened' | 'created';
  /** Since audit wave 1: the code's name in the request's language ("Unpaid invoices" / «فواتير غير مدفوعة»). */
  reason_label: string;
  /** Since audit wave 1: why, in the request's language — the system's own reason from its code, or the person's words. Show this. */
  reason_text: string;
  /** @deprecated As written at the time (the system's reasons in English). Use reason_text; kept for one release. */
  reason: string;
  by: { type: 'system' | 'platform_admin' | 'merchant'; id: number | null; name: string };
  at: string;
}

/** One ownership transfer (append-only). */
export interface StoreOwnershipChange {
  id: string;
  from: { id: number | null; name: string };
  to: { id: number; name: string; email: string };
  method: 'existing_staff' | 'new_account';
  reason: string;
  admin: { id: number; name: string };
  at: string;
}

/**
 * POST /platform/stores/{id}/owner ("stores.manage"). email: one of the store's team, or a new account (then name is
 * required, and the account gets a link to set its password). The old owner stays as a team member with no permissions.
 * 409 email_taken (another store's account) · 409 already_owner.
 */
export interface OwnershipTransferInput {
  email: string;
  /** 2–120 characters; required for a new account. */
  name?: string | null;
  /** 3–500 characters. */
  reason: string;
}

/** POST /platform/stores/{id}/users/{userId}/2fa/reset ("stores.manage"): two-step sign-in off, every session ended. */
export interface MerchantTwoFactorReset {
  user_id: number;
  two_factor: TwoFactorSummary;
}

/** Past the monthly order allowance: the policy in force and where it comes from. */
export interface StoreOrderLimit {
  /** The policy in force for this store. */
  policy: OrderLimitPolicy;
  /** Set by the platform for this one store (PATCH order_limit_policy) and still in force; null = its subscription terms decide. */
  store_override: OrderLimitPolicy | null;
  /** When the store's own policy stops applying; null = no end date (or no policy of its own). Since November 20. */
  ends_at: string | null;
  /** A policy of its own with no end date. */
  open_ended: boolean;
  /** It had a policy of its own and the end date passed: its terms apply again. */
  store_override_expired: boolean;
  expired_override: { policy: OrderLimitPolicy; ended_at: string | null } | null;
}

/** One change the platform made to what a store pays for (append-only). */
/** What a billing change is about. The fields after trial_ends_at since 22 November. */
export type StoreBillingChangeField =
  | 'plan' | 'terms' | 'paid_through' | 'trial_ends_at'
  | 'order_limit_policy' | 'order_limit_policy_ends_at' | 'auto_suspend_exempt'
  | 'addon_given' | 'addon_gift' | 'addon_removed' | 'addon_terms_refreshed'
  | 'override_set' | 'override_removed';

export interface StoreBillingChange {
  id: string;
  field: StoreBillingChangeField;
  /**
   * A plan key, an ISO date, or for terms "as_taken" → "as_priced_today"; null = not set. Since 22 November also a policy
   * (null = the plan's), "true"/"false", or for add-ons and overrides a short description ("extra_seats x1 5000 EGP/month").
   */
  from: string | null;
  to: string | null;
  reason: string;
  admin: { id: number | null; name: string | null };
  at: string;
}

/**
 * PATCH /platform/stores/{id}. Changing plan, paid_through, trial_ends_at or sending refresh_terms: true needs the
 * "billing" permission (403 forbidden, errors: { requires: ['billing'], fields }) and a reason (422 without). A value
 * sent as it already is needs neither. Since 22 November order_limit_policy, order_limit_policy_ends_at and
 * auto_suspend_exempt too; a status change needs a reason, and a closed store's status cannot change (409 store_closed).
 */
export interface PlatformStoreUpdateInput {
  plan?: string;
  /** Since wave 2 also winding_down. 'closed' is refused (422): closing goes through POST /platform/stores/{id}/close. */
  status?: Exclude<TenantStatus, 'closed'>;
  /** null ends the trial now. */
  trial_ends_at?: string | null;
  /** Free time until then. */
  paid_through?: string | null;
  /** Move the store to its plan's prices (and order-limit policy) as they are today. */
  refresh_terms?: boolean;
  auto_suspend_exempt?: boolean;
  /** This one store's policy past its monthly order allowance; null = back to its terms. */
  order_limit_policy?: OrderLimitPolicy | null;
  /** A future date; null = no end. Alone only when the store has a policy of its own (422 otherwise). */
  order_limit_policy_ends_at?: string | null;
  /** 3–300 characters. Required when the plan, prices, paid time or trial change, and (since 22 November) the status, the order-limit policy or its end date, or the exemption. */
  reason?: string;
}

export interface EntitlementDefinition {
  key: EntitlementKey;
  type: 'feature' | 'limit';
  label: Translations;
  default: boolean | number | null;
  /** Measured, not a hard ceiling: for max_orders_per_month the plan's order_limit_policy decides what happens past it. */
  soft: boolean;
}

export interface PlanInput {
  /** Fixed once created. */
  key: string;
  name: Translations;
  description?: Translations | null;
  price_amount: number;
  currency?: string;
  interval?: 'month' | 'year';
  commission_bps?: number;
  commission_cap_amount?: number | null;
  overage_per_order_amount?: number | null;
  /**
   * Omitted on create: 'charge' if overage_per_order_amount > 0, otherwise 'allow'.
   * 'charge' without a price per extra order → 422 on order_limit_policy.
   * Like prices, it reaches a store already on the plan only when its terms are refreshed.
   */
  order_limit_policy?: OrderLimitPolicy;
  /** Since wave 2: per message above max_messages_per_month. 0–100,000,000; 0 = extra messages refused. */
  message_overage_amount?: number;
  entitlements: Partial<Entitlements>;
  is_public?: boolean;
  is_active?: boolean;
  is_default?: boolean;
  position?: number;
}

/** An add-on only adds: a feature must be `true`, a limit an integer ≥ 1 (or null to lift the ceiling), and at least one key is required. */
export type AddonInput = Omit<PlanInput, 'commission_bps' | 'commission_cap_amount' | 'overage_per_order_amount' | 'order_limit_policy' | 'message_overage_amount' | 'is_default' | 'entitlements'> & {
  entitlements: Partial<Record<EntitlementKey, true | number | null>>;
};

/** One key a plan change would reduce. */
export interface PlanImpactChange {
  key: EntitlementKey;
  type: 'feature' | 'limit';
  change: 'feature_off' | 'limit_lowered';
  from: boolean | number | null;
  to: boolean | number | null;
  measure: 'above_new_limit' | 'using_feature';
  /** limit: stores already above the new limit (0 for a feature). */
  stores_above_new_limit: number;
  /** feature: stores using it (0 for a limit). */
  stores_using_feature: number;
  /** How "using" is told: setting (turned on in its settings) · records (has data depending on it) · has_feature (every store that has it) · '' for a limit. */
  usage_rule: 'setting' | 'records' | 'has_feature' | '';
  /** Stores an add-on or an override of their own keeps where they are. */
  stores_kept_by_addon_or_override: number;
}

/** What a plan's new entitlements would do to the stores on it (and on trial of it). */
export interface PlanImpact {
  plan_key: string;
  stores_on_plan: number;
  is_trial_plan: boolean;
  stores_on_trial_of_plan: number;
  stores_affected: number;
  /** true: the PATCH is refused with 409 confirmation_required until sent with confirm: true. */
  requires_confirmation: boolean;
  changes: PlanImpactChange[];
  /**
   * Since audit wave 2 the per-store counts are worked out in a queued job: status queued · running · completed · failed.
   * counts_ready false: the counts are 0 for now — poll platform.plans.impactRun(planId, run.id) until completed.
   */
  status: PlanImpactRunStatus;
  counts_ready: boolean;
  run: PlanImpactRunInfo;
}

/** Since audit wave 2. */
export type PlanImpactRunStatus = 'queued' | 'running' | 'completed' | 'failed';

/** Since audit wave 2: the queued working-out of a plan change's impact. */
export interface PlanImpactRunInfo {
  id: string;
  status: PlanImpactRunStatus;
  stores_total: number;
  stores_done: number;
  /** '' unless failed. */
  error: string;
  requested_by: { id: number | null; name: string };
  created_at: string | null;
  started_at: string | null;
  finished_at: string | null;
}

/** PATCH /platform/admin/plans/{id} with dry_run: true — nothing is saved. */
export interface PlanDryRun {
  dry_run: true;
  saved: false;
  impact: PlanImpact;
}

/** One key an add-on change (or a refresh of its holders) would reduce (since 22 November). */
export interface AddonImpactChange {
  key: EntitlementKey;
  type: 'feature' | 'limit';
  change: 'feature_off' | 'limit_lowered';
  from: boolean | number | null;
  /** A limit: the room it would add (0 = none). */
  to: boolean | number | null;
  /** Stores holding it that would lose it (their plan or an override does not give it anyway). */
  stores_losing_it: number;
  stores_above_new_limit: number;
  stores_using_feature: number;
}

/** What changing an add-on would do (since 22 November). Holders keep their frozen terms until refreshed. */
export interface AddonImpact {
  addon_key: string;
  stores_holding: number;
  holders_keep_their_terms: true;
  price: { from: number; to: number; currency_from: string; currency_to: string; interval_from: string; interval_to: string };
  changes: AddonImpactChange[];
  requires_confirmation: boolean;
}

/** PATCH /platform/admin/addons/{id} or …/refresh-holders with dry_run: true — nothing is saved. */
export interface AddonDryRun {
  dry_run: true;
  saved: false;
  impact: AddonImpact;
}

/** PATCH /platform/admin/addons/{id} (since 22 November with confirm and dry_run). */
export type AddonUpdateInput = Partial<Omit<AddonInput, 'key'>> & {
  /** Required (409 confirmation_required otherwise) when it takes something away while stores hold it. */
  confirm?: boolean;
};

/** POST /platform/admin/addons/{id}/refresh-holders (needs "billing" too). */
export interface AddonRefreshHoldersInput {
  /** 3–300 characters. */
  reason: string;
  confirm?: boolean;
  dry_run?: boolean;
}

export interface AddonHoldersRefreshed {
  stores_refreshed: number;
  addons_refreshed: number;
  impact: AddonImpact;
}

/** errors of 409 confirmation_required: a plan's impact, or (since 22 November) an add-on's. */
export interface ConfirmationRequiredErrors {
  impact: PlanImpact | AddonImpact;
}

// ── Store health report (GET /platform/reports/stores, stores.view) ──────

/**
 * Since audit wave 2 also returned_goods_rate (value of goods sent back over goods sold, within one currency), and
 * expired_rate / exchanged_rate (shown, never flagged: flaggable false).
 */
export type StoreHealthRateKey =
  | 'cancelled_rate' | 'returned_rate' | 'returned_after_delivery_rate' | 'shipping_override_rate'
  | 'returned_goods_rate' | 'expired_rate' | 'exchanged_rate';

export interface StoreHealthQuery {
  /** Dates, both required, as days in jobs.timezone (meta.timezone); the range is at most store_health.max_range_days (422 on "to" otherwise). */
  from: string;
  to: string;
  sort?: StoreHealthRateKey | 'orders' | 'commission_earned_amount' | 'commission_reversed_amount' | 'name';
  direction?: 'asc' | 'desc';
  /** Only stores with at least one rate flagged. */
  flagged_only?: boolean;
  /** Since audit wave 2: what order rates are a share of. placed (default) · closed (orders that have ended). */
  base?: 'placed' | 'closed';
  /** Since audit wave 2: store states, comma separated ("active,winding_down"); an unknown state → 422. */
  status?: string;
  /** Since audit wave 2: a plan key. */
  plan?: string;
  /** Since audit wave 2: ISO currency ("EGP"). */
  currency?: string;
  /** Since audit wave 2: in the store's name or slug. */
  search?: string;
  page?: number;
  /** 1–100, default 20. */
  per_page?: number;
}

/** One rate, as a share (%) against the other operating stores (this one left out). */
export interface StoreHealthRate {
  percent: number;
  /** The other operating stores together (this store left out); in its own currency for returned_goods_rate. */
  platform_average_percent: number;
  /** Since audit wave 2: the median of the operating stores that count toward flags. */
  median_percent: number;
  /** Above this the rate is flagged: the average × store_health.anomaly_factor_percent / 100 (compared unrounded). */
  threshold_percent: number;
  /** How many times the average (0 when the average is 0). */
  times_average: number;
  /** Since audit wave 2: false for expired_rate and exchanged_rate (never flagged). */
  flaggable: boolean;
  flagged: boolean;
}

export interface StoreHealthRow {
  store: { id: string; name: string; slug: string; status: TenantStatus; plan: string; currency: string };
  /** Placed in the range (since audit wave 2 those an exchange created are left out). */
  orders: number;
  /** Since audit wave 2: not ended yet (pending … shipped), and ended. */
  open_orders: number;
  closed_orders: number;
  /** Since audit wave 2: created by an exchange: not a new sale, in no rate. */
  exchange_created_orders: number;
  /** Reached the customer (including those sent back afterwards). */
  delivered_orders: number;
  /** Cancelled by someone (since audit wave 2 expiry apart). */
  cancelled_orders: number;
  /** Since audit wave 2: left unconfirmed until they expired. */
  expired_orders: number;
  /** Sent back (since audit wave 2 whole exchanges apart). */
  returned_orders: number;
  returned_after_delivery_orders: number;
  /** Since audit wave 2. */
  exchanged_orders: number;
  /** Since audit wave 2: delivered with some pieces sent back. */
  partial_return_orders: number;
  /** Since audit wave 2: goods (after discounts) of the orders, and what of them came back; minor units, the store's currency. */
  goods_amount: number;
  returned_goods_amount: number;
  /** A delivery fee above the store's normal fee kept on the order when it was placed (since audit wave 2; before: as its settings are today). */
  shipping_override_orders: number;
  /** Recorded in the range (on delivery) and given back in it (a return after delivery). */
  commission: { currency: string; earned_amount: number; reversed_amount: number; net_amount: number };
  rates: Record<StoreHealthRateKey, StoreHealthRate>;
  flagged: boolean;
  flags: StoreHealthRateKey[];
  /** false: fewer than store_health.min_orders orders — shown, never flagged. */
  counts_toward_flags: boolean;
  /** Since audit wave 2: operating stores (active, winding down) are compared; the others are shown and in nobody's average. */
  in_comparison: boolean;
  /** Since audit wave 2: when its figures were last worked out (null = never). */
  computed_at: string | null;
}

/** meta of the report: the paging plus what it was worked out with. */
export interface StoreHealthMeta extends PageMeta {
  from: string;
  to: string;
  /** Since audit wave 2: the zone the dates are days of (jobs.timezone). */
  timezone: string;
  sort: string;
  direction: 'asc' | 'desc';
  /** Since audit wave 2: commission sorts compare amounts within one currency (by currency, then amount). */
  commission_sort: 'per_currency';
  rate_base: 'orders_placed_in_range' | 'orders_closed_in_range';
  /** Since audit wave 2: the filters applied to the listing (the comparison is always the whole platform's). */
  filters: { status: TenantStatus[]; plan: string | null; currency: string | null; search: string | null; flagged_only: boolean };
  /** Since audit wave 2: the newest figures, and the newest day that is final (a range up to it never changes). */
  computed_at: string | null;
  settled_through: string;
  /** average_percent: returned_goods_rate is null when the stores use more than one currency. median_percent since audit wave 2. */
  platform: {
    stores: number;
    orders: number;
    average_percent: Record<StoreHealthRateKey, number | null>;
    median_percent: Record<StoreHealthRateKey, number>;
  };
  settings: StoreHealthPlatformSettings;
}

/** GET /platform/audit-log. Since audit wave 3 the same shape as the store's log (AuditLogEntry). */
export interface PlatformAuditEntry {
  id: number;
  /** e.g. "PATCH platform/stores/{id}", "auth.login" or (since audit wave 3) "admin.password_set". */
  action: string;
  subject_id: string | null;
  /** Since audit wave 3: who did it (platform_admin or system). */
  actor: AuditActor;
  /** Since audit wave 3 always an object ({} when nothing was sent), kept whole (no 4000-byte cut any more). */
  details: Record<string, unknown>;
  ip: string | null;
  /** Since audit wave 3: when. */
  at: string;
  /** @deprecated Since audit wave 3: use actor.id. Kept for one release. */
  admin_id: number | null;
  /** @deprecated Since audit wave 3: use actor.name. Kept for one release. */
  admin_name: string | null;
  /** @deprecated Since audit wave 3: use at. Kept for one release. */
  created_at: string;
}

/** GET /platform/audit-log query. action, from and to since audit wave 3. */
export interface PlatformAuditQuery {
  /** A store, plan or add-on id: everything that was done to it. */
  subject_id?: string;
  admin_id?: number;
  /** Entries whose action contains this text as typed ("%" and "_" are plain characters). Up to 160 characters. */
  action?: string;
  /** Dates "YYYY-MM-DD", inclusive. */
  from?: string;
  to?: string;
  page?: number;
  per_page?: number;
}

// ── Product reviews ──────────────────────────────────────────────────────

/**
 * pending: waiting for the store, not shown · published: shown ·
 * rejected: refused before it was ever shown · hidden: taken down after it had been shown.
 * pending → published | rejected · published → hidden · rejected | hidden → published.
 */
export type ReviewStatus = 'pending' | 'published' | 'rejected' | 'hidden';

/**
 * Why a review is pending (null in every other status):
 * approval: the store reads every review first · contact_details: it contains a link, an @handle
 * or a phone number · reported: enough trusted reports (signed-in shoppers or order-link holders) since its last edit
 * · resubmitted: the customer edited it after the store rejected or hid it; only the store lets it out again.
 * Merchant label for resubmitted: "اتعدّل بعد الرفض أو الإخفاء — راجعه" (edited after being rejected or hidden — review it).
 */
export type HeldReason = 'none' | 'approval' | 'contact_details' | 'reported' | 'resubmitted';

/** AdminReview.reply_status (since audit wave 1): none · replied (then reply holds the store's answer). */
export type ReviewReplyStatus = 'none' | 'replied';

export type ReportReason = 'spam' | 'offensive' | 'fake' | 'other';

export type ReviewSource = 'customer' | 'merchant';

/** From published reviews only. */
export interface ProductRating {
  /** 0–5 with two decimals (4.37). 0 when count is 0: show "no reviews yet" then, not zero stars. */
  average: number;
  count: number;
  /** How many reviews gave each number of stars. All five keys are always present. */
  breakdown: Record<'1' | '2' | '3' | '4' | '5', number>;
}

/** settings.reviews on the store (GET / PATCH /admin/store). Every value is the merchant's to change at any time. */
export interface ReviewSettings {
  /** Off: no stars, no list, no form anywhere in the storefront. Default true. */
  enabled: boolean;
  /** The store reads every review before shoppers see it. Default true. */
  require_approval: boolean;
  /** Only someone the product was delivered to may review it. Default true. */
  verified_only: boolean;
  /** Since audit wave 1: reviewable for `days` after delivery (default 90 · 1–3650), or always. */
  window: ReviewWindowSetting;
  /**
   * @deprecated Since audit wave 1: worked out from window (null = always). Still shown and accepted on PATCH
   * (null → mode always) for one release. A window too short for request_after_days → 422 on settings.reviews.window.days
   * (or on settings.reviews.window_days when the old key was sent).
   */
  window_days: number | null;
  /** Days after writing during which the customer may change the review. Default 30 · 0–3650 · 0 = never. */
  edit_days: number;
  /** Default true. Has no effect unless the plan includes reviews_plus. */
  photos_enabled: boolean;
  /** Default 3 · 1–8. */
  max_photos: number;
  /** Default 2000 · 100–5000. */
  max_body_chars: number;
  /** Ask for a review this many days after delivery. Default 3 · 0–60 · 0 = do not ask. Needs reviews_plus to do anything. */
  request_after_days: number;
  /** Default 'email'. 'whatsapp' is a paid message each time and needs reviews_plus (402 without it). */
  request_channel: 'email' | 'whatsapp';
  /** Points for a review once it is published. Default 0 · 0–100000. Above 0 needs reviews_plus and loyalty_points (402 without). */
  reward_points: number;
  /** Reports that take a review down until the store has looked. Default 3 · 0–100 · 0 = never automatically. */
  reports_to_hide: number;
  /**
   * Since audit wave 2: whose reports count toward reports_to_hide. delivered_customers (default: shoppers the order was
   * delivered to) · verified_customers (only those whose phone is proven).
   */
  reports_count_from: 'delivered_customers' | 'verified_customers';
  /**
   * The order went back after delivery and the customer has no other delivered purchase of the product:
   * keep_unverified (default): the review stays, without the verified mark · keep: nothing changes ·
   * hide: a published review is hidden.
   */
  on_return: 'keep_unverified' | 'keep' | 'hide';
}

/** store.reviews in GET /storefront/store (and "settings" in reviews.reviewable): the effective values, after the plan. */
export interface StorefrontReviewsConfig {
  /** false: draw nothing about reviews. */
  enabled: boolean;
  verified_only: boolean;
  /** true: tell the shopper their review appears once the store has read it. */
  requires_approval: boolean;
  /** 0 = no photos (switched off, or not in the store's plan): hide the photo picker. */
  max_photos: number;
  /** Largest photo in kilobytes: check file.size before uploading. */
  photo_max_kb: number;
  max_body_chars: number;
  /** 0 = a review cannot be changed once written. */
  edit_days: number;
  /** Above 0: "Earn N points for your review". */
  reward_points: number;
}

/** What shoppers see. Never who wrote it beyond "Ahmed A.". */
export interface PublicReview {
  id: string;
  /** 1–5. */
  rating: number;
  title: string | null;
  body: string | null;
  /** Already shortened ("Ahmed A."). */
  author_name: string;
  /** Tied to a delivered order of this product: badge "verified buyer". */
  verified_purchase: boolean;
  /** Entered by the store's team (a review it received elsewhere): badge "added by the store". Never verified. */
  from_store: boolean;
  /** What they bought, e.g. { "Size": "M" }. Empty object when nothing. */
  options: Record<string, string>;
  /** Photo URLs, in order. */
  photos: string[];
  helpful_count: number;
  /** Whether this visitor already said it helped. Only meaningful in the product's review list. */
  helpful_by_me: boolean;
  /** The store's one public answer. */
  reply: { body: string; at: string | null } | null;
  /** The customer changed it after writing. */
  edited: boolean;
  created_at: string;
}

/** meta of GET /storefront/products/{slug}/reviews: the usual page numbers plus the product's numbers. */
export interface ReviewListMeta extends PageMeta {
  /** null when the store does not take reviews (the list is then empty too). */
  rating: ProductRating | null;
}

/** The shopper's own review: what the public sees, plus where it stands. */
export interface OwnReview extends PublicReview {
  status: ReviewStatus;
  product_id: string;
  /** Ids of the attached photos, in the same order as "photos". Send the ones to keep in media_ids when editing. */
  photo_ids: string[];
  /** false: hide the edit button (deleting is always possible). */
  can_edit: boolean;
  /** null = the store allows no edits. */
  editable_until: string | null;
  /** Points this review earned (0 until it is published, or when rewards are off). */
  points_awarded: number;
}

/** One row of GET /storefront/reviews/reviewable: something delivered to the shopper, and what they wrote about it. */
export interface ReviewableItem {
  product: { id: string; slug: string; name: string; image: string | null };
  /** The variant they bought. */
  options: Record<string, string>;
  /** null = not reviewed yet: show "Rate it". */
  review: OwnReview | null;
}

/**
 * Which rows GET /storefront/reviews/reviewable returns.
 * pending (the default): not reviewed yet · reviewed: already written (any status) · all: both.
 * A product leaves the default list once the shopper has written about it: ask for "all" or "reviewed" to show written reviews.
 */
export type ReviewableStatus = 'pending' | 'reviewed' | 'all';

/** Query of GET /storefront/reviews/reviewable. Anything else → ApiError "validation_failed". */
export interface ReviewableQuery {
  /** A guest: the tracking token of the order to review. A signed-in shopper leaves it out. */
  tracking_token?: string;
  /** Default "pending". */
  status?: ReviewableStatus;
  /** Since audit wave 1: 1–pagination.storefront_max_per_page (60), default pagination.storefront_per_page (10); was 1–50, default 20. */
  per_page?: number;
  /** From 1. */
  page?: number;
}

export interface Reviewable {
  settings: StorefrontReviewsConfig;
  /**
   * One row per product on sale, most recently delivered first, one page of them.
   * Empty when the store has reviews switched off (meta.total is then 0).
   */
  items: ReviewableItem[];
}

/** GET /storefront/reviews/reviewable: data (settings + items) and the page numbers from the envelope's meta. */
export interface ReviewablePage extends Reviewable {
  meta: PageMeta;
}

/** POST /storefront/reviews. A guest adds tracking_token; a signed-in shopper leaves it out. */
export interface ReviewInput {
  product_id: string;
  /** The tracking token of the guest's order: they may review what was in that order. */
  tracking_token?: string;
  /** 1–5. The only required answer: stars alone are a review. */
  rating: number;
  /** Up to 150 characters. */
  title?: string | null;
  /** Up to store.reviews.max_body_chars. */
  body?: string | null;
  /** Ids returned by the photo upload, in display order. At most store.reviews.max_photos. */
  media_ids?: string[];
}

/**
 * PATCH /storefront/reviews/{id}: send what changes. media_ids, when sent, replaces the photos (left-out ones are deleted).
 * A rejected or hidden review goes back to "pending"; one taken down by reports stays "pending".
 */
export type ReviewUpdateInput = Partial<Omit<ReviewInput, 'product_id'>>;

/** POST /storefront/reviews/media */
export interface ReviewPhotoUpload {
  /** Goes into media_ids. */
  id: string;
  url: string;
}

export interface ReviewVoteResult {
  helpful_count: number;
  helpful_by_me: boolean;
}

export interface ReviewReportInput {
  reason: ReportReason;
  /** Up to 300 characters. */
  note?: string | null;
  /** A guest's order link: makes the report trusted (it then counts toward hiding the review automatically). */
  tracking_token?: string | null;
}

/** One report on a review, in the single-review dashboard response. */
export interface AdminReviewReport {
  reason: ReportReason;
  note: string | null;
  /** true: a signed-in shopper or an order-link holder (counts toward hiding). false: anonymous, recorded only. */
  trusted: boolean;
  at: string | null;
}

/** The dashboard's view: who really wrote it, and everything the store did with it. */
export interface AdminReview {
  id: string;
  status: ReviewStatus;
  /** Since audit wave 1 "none" when it is not waiting (it was null — a value that changed in place). */
  held_reason: HeldReason;
  /** Since audit wave 2 (D-06): none · archived (deleted by the customer or the store, or a duplicate dropped in a merge). In no list or rating. */
  archive_status: 'none' | 'archived';
  /** Since audit wave 2, always present (reason none, at null, by.type none while not archived). */
  archive: { reason: ReviewArchiveReason; reason_label: string; at: string | null; by: ChangeActor };
  /** merchant = entered by the team: the only kind the team can edit or delete. */
  source: ReviewSource;
  verified_purchase: boolean;
  rating: number;
  title: string | null;
  body: string | null;
  /** The public name ("Ahmed A."), or what the team typed for a review it entered. */
  author_name: string;
  options: Record<string, string>;
  /** path is what a merchant-entered review sends back in "photos" when editing. */
  photos: { id: string; url: string; path: string }[];
  /**
   * Since audit wave 2: product_status (draft · active · archived) and product_archived (products are archived, never deleted).
   * @deprecated deleted: the same as product_archived, kept for one release.
   */
  product: { id: string; name: Translations; slug: string; image: string | null; product_status: ProductStatus; product_archived: boolean; deleted: boolean } | null;
  /** null for a review the store entered. */
  customer: { id: string; name: string; phone: string; status: CustomerStatus } | null;
  order: { id: string; number: number; status: OrderStatus } | null;
  /** Since audit wave 1, always present. */
  reply_status: ReviewReplyStatus;
  /** null when reply_status is "none". */
  reply: { body: string; at: string | null; by: string | null } | null;
  helpful_count: number;
  reports_count: number;
  /** The store republished it after reports: later reports are recorded but no longer take it down. */
  reports_dismissed: boolean;
  /** Only in the single-review answers (get and every action), not in the list. Who reported is never exposed. */
  reports?: AdminReviewReport[];
  /** Why the store refused or hid it. Never shown to shoppers. "The order was returned." when the system hid it. */
  moderation_note: string | null;
  /** null when the system did it (returned order). */
  moderated_by: string | null;
  moderated_at: string | null;
  points_awarded: number;
  edited_at: string | null;
  published_at: string | null;
  created_at: string;
  /** Since audit wave 2, detail answers only: every status change, reply, return and archive, oldest first, with who and why. */
  history?: ChangeRecord<string | null>[];
}

/** Since audit wave 2: why a review is archived (labels: «اتمسح من العميل» / «مكرر في دمج» / «اتمسح من المتجر»). */
export type ReviewArchiveReason = 'none' | 'withdrawn_by_customer' | 'merged_duplicate' | 'discarded_by_store';

/** POST /admin/reviews: a review the store received elsewhere (a message, a comment). Published at once. */
export interface AdminReviewInput {
  product_id: string;
  rating: number;
  /** 2–80 characters. Shown as typed (not shortened). */
  author_name: string;
  /** Up to 150 characters. */
  title?: string | null;
  /** Up to 5000 characters. */
  body?: string | null;
  /**
   * Up to 8 "path" values returned by POST /admin/media (not the url). A path from another store, or the
   * path of a customer's review photo (stores/{id}/reviews/...), is refused (422 on "photos").
   */
  photos?: string[];
}

/** PATCH /admin/reviews/{id}: only for source "merchant". photos, when sent, replaces the list. */
export type AdminReviewUpdateInput = Partial<Omit<AdminReviewInput, 'product_id'>>;

export type AdminReviewFilters = {
  status?: ReviewStatus;
  held_reason?: HeldReason;
  rating?: number;
  product_id?: string;
  customer_id?: string;
  source?: ReviewSource;
  /** true: has at least one report · false: has none. */
  reported?: boolean;
  /** true: the store replied · false: not yet. */
  answered?: boolean;
  with_photos?: boolean;
  /** Matches the title, the text and the author's name. */
  search?: string;
  /** Since audit wave 2: exclude (default) · only · include archived reviews. */
  archived?: ArchivedFilter;
  page?: number;
  /** Up to 100. Default 20. */
  per_page?: number;
};

// ── Audit wave 2 (23 November): nothing deleted, every change recorded ──────────

/**
 * Who did something, in every *_changes / *_events record and archived_by field. type none = nobody (not archived);
 * system = a scheduled job or the plan's limit; id null for none and system; name as it was at the time.
 */
export interface ChangeActor {
  type: 'none' | 'system' | 'merchant' | 'platform_admin' | 'customer';
  id: number | string | null;
  name: string;
}

/**
 * One change record (append-only), the same shape everywhere since audit wave 2: product, category, custom field and customer
 * history, stock movements, order corrections, review history, referral history, close-request events, plan and add-on changes.
 * Every field always present: from null on a creation, reason '' where none is asked for, details {} by default.
 */
export interface ChangeRecord<V = unknown> {
  id: string;
  event: string;
  from: V;
  to: V;
  by: ChangeActor;
  reason: string;
  details: Record<string, unknown>;
  at: string | null;
}

/**
 * GET /admin/products/{id}/history (products.view), newest first, paged. event: created · status_changed · archived ·
 * restored · variant_archived · variant_restored; from / to are product statuses (details.variant_id on variant events).
 * Since audit wave 3 with event_label in the request's language (no local labels needed).
 */
export type ProductHistoryEntry = ChangeRecord<ProductStatus | string | null> & { event_label: string };

/** Since audit wave 2: why the stock moved. */
export type StockMovementEvent = 'opening_balance' | 'count' | 'manual_adjustment' | 'order_placed' | 'order_cancelled' | 'order_returned';

/**
 * GET /admin/products/{id}/stock-movements[?variant_id] (products.view), newest first, paged. For the product and for each
 * variant the deltas add up to the stock as it is now. quantity_* null = not tracked at that moment. reason: the
 * stock_reason given with a manual change ('' otherwise).
 */
export interface StockMovement extends ChangeRecord<number | null> {
  event: StockMovementEvent;
  product_id: string;
  variant_id: string | null;
  order_id: string | null;
  delta: number;
  quantity_before: number | null;
  quantity_after: number | null;
  stock_tracking_before: VariantStockTracking;
  stock_tracking_after: VariantStockTracking;
  /** Since audit wave 3: event in the request's language. */
  event_label: string;
}

/**
 * GET /admin/categories/{id}/history ("products"), newest first, paged. event: created · moved (from / to: parent ids) · archived · restored.
 * Since audit wave 3 with event_label.
 */
export type CategoryHistoryEntry = ChangeRecord<string | null> & { event_label: string };

/**
 * Since audit wave 3: GET /admin/store/settings-history ("settings"), newest first, paged. One row per setting changed by
 * PATCH /admin/store: key is a dotted path ("name", "default_locale", "settings.timezone", "settings.orders.pending_expiry.hours");
 * a list (settings.otp.allowed_countries) is one key, whole. event is always "changed"; from null when there was none.
 */
export interface StoreSettingsChangeEntry extends ChangeRecord<unknown> {
  key: string;
  event: 'changed';
}

/** Since audit wave 3: GET /admin/store/settings-history query. key: exact, for one setting's history. */
export interface StoreSettingsHistoryQuery {
  key?: string;
  page?: number;
  /** 1–100, default pagination.audit_per_page (30). */
  per_page?: number;
}

/**
 * GET /admin/custom-fields/{id}/history ("custom_fields"), newest first, paged. event: created · updated (from / to: the
 * attributes changed) · archived · restored. by.type system for the plan's limit (over_limit). A save or restore confirmed
 * over existing violations keeps the counts in details.confirmed_existing_violations.
 */
export type CustomFieldHistoryEntry = ChangeRecord<unknown>;

/**
 * Since audit wave 2: errors of 409 rules_violated_by_existing (custom-field PATCH or restore). Since audit wave 3 violations
 * ALWAYS holds both counts (0 when a cause has no rows; it left keys out before): rules = rows whose stored value breaks the
 * field's rules · required_missing = rows (in the field's categories) with no value where the field is required. The same in
 * a confirmed save's details.confirmed_existing_violations. missing_filter (product fields only, else null): the product list
 * that finds the rows with no value ("/api/v1/admin/products?missing_field={key}").
 */
export interface RulesViolatedErrors {
  violations: { rules: number; required_missing: number };
  missing_filter: string | null;
}

/** POST /admin/custom-fields/{id}/restore body (since audit wave 2). */
export interface CustomFieldRestoreInput {
  /** Up to 500 characters, kept in its history. */
  reason?: string;
  /** true: restore even though stored values break its rules or, for a required field, rows have no value. */
  confirm_existing_violations?: boolean;
}

/** GET /admin/products query (since audit wave 2: include_archived, missing_field). */
export interface ProductListQuery {
  search?: string;
  /** status=archived lists archived products; any other status, or none, leaves them out unless include_archived. */
  status?: ProductStatus;
  type?: ProductType;
  category_id?: string;
  fields?: CustomFieldFilters;
  sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc';
  /** Since audit wave 2: list archived products too (when no status is given). */
  include_archived?: boolean;
  /**
   * Since audit wave 2: a product field's key — the products it applies to (its categories) that hold no value for it.
   * Unknown key → 422 on missing_field. The link in RulesViolatedErrors.missing_filter.
   */
  missing_field?: string;
  page?: number;
  per_page?: number;
}

/** Since audit wave 2: customer_status_changes events. */
export type CustomerChangeEvent =
  | 'status_changed' | 'trust_changed' | 'archived' | 'unarchived' | 'unarchived_by_order' | 'unarchived_by_sign_in'
  | 'merged' | 'details_changed' | 'marketing_consent_locked';

/** GET /admin/customers/{id}/history ("customers"), newest first, paged, with event_label in the request's language. */
export interface CustomerHistoryEntry extends ChangeRecord<unknown> {
  event: CustomerChangeEvent;
  event_label: string;
}

/** Customer.marketing_consent_lock (since audit wave 2, D-30). */
export type MarketingConsentLock = 'none' | 'erase_request';

/** OrderPayment.reason_code (since audit wave 2). */
export type OrderPaymentReasonCode = 'none' | 'data_repair';

/** 200 of POST /admin/orders/{id}/returns/{returnId}/restock (since audit wave 2). */
export type OrderReturnRestocked = OrderReturnRecorded;

/** Since audit wave 2: errors of 402 plan_limit_reached on an upload past the media storage quota. */
export interface StorageQuotaErrors {
  entitlement: 'max_media_storage_mb';
  /** Megabytes. */
  limit: number;
  used: number;
  used_bytes: number;
  upload_bytes: number;
  plan: string;
}

/** Since audit wave 2: one "I transferred it" report on an invoice and its outcome (Invoice.claims). */
export interface InvoiceClaimRecord {
  id: string;
  reference: string;
  /** What they say they sent (0 = not stated). */
  amount: number;
  note: string;
  reported_by: ChangeActor;
  reported_at: string | null;
  /** open (waiting for an answer) · superseded (a newer report replaced it) · rejected · answered · paid · voided. */
  outcome: 'open' | 'superseded' | 'rejected' | 'answered' | 'paid' | 'voided';
  /** type none while open. */
  answered_by: ChangeActor;
  answer_reason: string;
  answered_at: string | null;
  /** Left unanswered past billing.claim_max_pause_days: it no longer stops the overdue clock (D-22). */
  escalated: boolean;
  escalated_at: string | null;
}

/** Since audit wave 2: one change to a plan or an add-on (GET /platform/admin/plans/{id}/changes, …/addons/{id}/changes), newest first, paged. */
export interface CatalogChangeRecord extends ChangeRecord<unknown> {
  /** created · updated · retired (is_active → false) · reactivated. */
  event: 'created' | 'updated' | 'retired' | 'reactivated';
  subject_type: 'plan' | 'addon';
  subject_id: string;
  subject_key: string;
  /** The field changed ("price_amount", "entitlements" …). */
  field: string;
}

/** GET /platform/admin/plans/{id}/impact-runs/{runId} (since audit wave 2): the impact, with where its working-out stands. */
export type PlanImpactRun = PlanImpact;

/** POST /platform/stores/{id}/billing/run body (since audit wave 2). */
export interface BillingRunInput {
  /** Bill a suspended store anyway (409 store_not_operating otherwise). Needs reason. */
  force?: boolean;
  /** 3–300 characters, with force; kept in the store's billing changes as billing_run_forced. */
  reason?: string;
}

/** 200 of POST /platform/stores/{id}/billing/run (since audit wave 2). */
export interface BillingRunResult {
  /** Every invoice this run issued, oldest cycle first. */
  invoices: Invoice[];
  invoices_count: number;
  /** @deprecated The last of them (null when nothing was due), kept one release. */
  invoice: Invoice | null;
  billing_status: BillingStatus;
  store_status: TenantStatus;
  /** true: a suspended store billed on purpose. */
  forced: boolean;
}

/** POST /platform/stores/{id}/close body (since audit wave 2, D-04). */
export interface StoreCloseInput {
  /** 3–300 characters. */
  reason: string;
  /**
   * owner_request (default): only after the owner asked and acknowledged · platform: the platform closes it on its own, in
   * any status but closed (an abandoned or suspended store); an open request of the owner is confirmed with it.
   */
  basis?: 'owner_request' | 'platform';
}

/** Since audit wave 2: errors.problems of 503 misconfigured on GET /health (a production install only). */
export type ProductionProblem =
  | 'app_debug_on' | 'mail_mailer_log' | 'messaging_driver_log' | 'dashboard_origins_empty' | 'platform_origins_empty'
  | 'trusted_proxies_missing' | 'queue_retry_after_short'
  /** Since deployment phase 0: the app's database role is a superuser, has BYPASSRLS or owns the tables (PostgreSQL). */
  | 'db_role_bypasses_rls'
  /** Since deployment phase 0: MEDIA_DISK_DRIVER=s3 with MEDIA_URL empty. */
  | 'media_url_missing';

/**
 * Since audit wave 2 (D-11): the cache tags the storefront's revalidation (POST {storefront_revalidate_url}) receives, and
 * RenderData lists for each page. store:{id} only for whole-store events (a theme, its settings or the header / footer
 * published, branding); a product → grid:store and grid:category:{id} for its category and every ancestor; a category →
 * categories:top; a move also sends the previous category or parent.
 */
export type StorefrontCacheTag = `store:${string}` | `product:${string}` | `category:${string}` | 'grid:store' | `grid:category:${string}` | 'categories:top' | (string & {});

// ── Capabilities and blueprint changes (since phase 1a, business types plan F-1) ──

/** config/capabilities.php: what a store's business uses. Country-neutral; a country's own way is a driver inside one. */
export type CapabilityKey =
  | 'variants' | 'coupons' | 'offers' | 'shipping_zones' | 'courier' | 'online_payments' | 'deposits' | 'manual_payments'
  | 'abandoned_checkout' | 'ads' | 'size_charts' | 'exchange_requests' | 'batches' | 'influencer_codes' | 'digital_delivery'
  | 'serials' | 'made_to_order' | 'local_delivery' | 'daily_menu' | 'bookings' | 'price_lists' | 'trade_credit' | 'e_invoice';
export type CapabilityState = 'on' | 'off';
/** Who switched it last: the blueprint's preset, the owner, a team member, a platform administrator, or the move of existing stores. */
export type CapabilitySource = 'blueprint' | 'owner' | 'staff' | 'platform' | 'migration';

/** One capability as GET /admin/store/capabilities and GET /platform/stores/{id}/capabilities list it; every field always present. */
export interface StoreCapabilityEntry {
  key: CapabilityKey;
  label: { ar: string; en: string };
  state: CapabilityState;
  source: CapabilitySource;
  /** Whether the store's blueprint preset has it on. */
  in_blueprint: boolean;
  /** enforced: the server refuses its routes and fields when off · state_only: not built yet, kept but gating nothing. */
  enforcement: 'enforced' | 'state_only';
  /** The plan's entitlement that gates it too, or 'none'. */
  entitlement: EntitlementKey | 'none';
  entitlement_state: 'not_required' | 'included' | 'not_in_plan';
  requires: CapabilityKey[];
  /** Why it does not work now: none · capability (it is off) · requirement (one it needs is off) · plan (not in the plan). */
  blocked_by: 'none' | 'capability' | 'requirement' | 'plan';
  missing_requirements: CapabilityKey[];
  changed_by: ChangeActor;
  changed_at: string | null;
  reason: string;
}

/** The team's switches in the last 24 hours against blueprints.capability_toggle_per_day. */
export interface CapabilityToggles {
  used: number;
  limit: number;
}

/** When the blueprint may change again (blueprints.change_cooldown_days). available_at is null while state is clear. */
export interface BlueprintCooldown {
  cooldown_days: number;
  last_changed_at: string | null;
  available_at: string | null;
  state: 'clear' | 'waiting';
}

/** GET /admin/store/capabilities (any team member). */
export interface StoreCapabilities {
  blueprint: BlueprintKey;
  capabilities: StoreCapabilityEntry[];
  toggles: CapabilityToggles;
  blueprint_change: BlueprintCooldown;
}

/** What one switch changed (a key already so is not listed). */
export interface CapabilityChange {
  capability: CapabilityKey;
  from: CapabilityState;
  to: CapabilityState;
}

/** PATCH /admin/store/capabilities and PATCH /platform/stores/{id}/capabilities. reason 3–300. */
export interface CapabilitiesUpdateInput {
  capabilities: Partial<Record<CapabilityKey, CapabilityState>>;
  reason: string;
}

/** PATCH /admin/store/capabilities ("settings"; message capabilities_updated). */
export interface StoreCapabilitiesUpdated extends StoreCapabilities {
  changes: CapabilityChange[];
}

/** GET /platform/stores/{id}/capabilities ("stores.view"). */
export interface PlatformStoreCapabilities {
  blueprint: BlueprintKey;
  capabilities: StoreCapabilityEntry[];
}

/** PATCH /platform/stores/{id}/capabilities ("stores.manage"; source platform, not counted in the store's toggles). */
export interface PlatformStoreCapabilitiesUpdated extends PlatformStoreCapabilities {
  changes: CapabilityChange[];
}

/** GET /admin/store/capabilities/history, newest first, paged. kind capability (default) or blueprint. */
export interface CapabilityHistoryQuery {
  kind?: 'capability' | 'blueprint';
  capability?: CapabilityKey;
  page?: number;
  per_page?: number;
}

/** kind=capability: event initial · switched_on · switched_off. */
export type CapabilityHistoryEntry = ChangeRecord<CapabilityState | null> & { capability: CapabilityKey; source: CapabilitySource };

/** kind=blueprint: event changed; details { kept_on, keep_in_use, starter_fields_skipped, paused_from_view }. */
export type BlueprintHistoryEntry = ChangeRecord<BlueprintKey | null> & {
  from_blueprint: BlueprintKey;
  to_blueprint: BlueprintKey;
  capabilities_on: CapabilityKey[];
  capabilities_off: CapabilityKey[];
  starter_fields_added: { entity: CustomFieldEntity; key: string }[];
};

/** POST /admin/store/blueprint (the owner's alone: 403 forbidden.blueprint_owner_only). keep_in_use default true. */
export interface BlueprintChangeInput {
  blueprint: BlueprintKey;
  reason: string;
  keep_in_use?: boolean;
  dry_run?: boolean;
}

/** What a blueprint change does: the preview (dry_run, nothing saved) and the change made share it. */
export interface BlueprintChangePlan {
  from_blueprint: BlueprintKey;
  to_blueprint: BlueprintKey;
  default_product_type: { from: ProductType; to: ProductType };
  capabilities_on: CapabilityKey[];
  capabilities_off: CapabilityKey[];
  /** Left on although the new preset lacks them: in use, or needed by one that stays on. */
  kept_on: CapabilityKey[];
  /** Data kept but out of the dashboard's view while its capability is off. */
  paused_from_view: { capability: CapabilityKey; records: number }[];
  starter_fields_to_add: { entity: CustomFieldEntity; key: string; label: { ar: string; en: string } }[];
  starter_fields_skipped: { entity: CustomFieldEntity; key: string; reason: 'exists' | 'plan_limit' }[];
  keep_in_use: boolean;
  cooldown: BlueprintCooldown;
}

/** dry_run true (message blueprint_change_preview). */
export interface BlueprintChangePreview extends BlueprintChangePlan {
  dry_run: true;
}

/** dry_run false (message blueprint_changed). */
export interface BlueprintChangeApplied extends BlueprintChangePlan {
  dry_run: false;
  blueprint_change_id: string;
  starter_fields_added: { entity: CustomFieldEntity; key: string }[];
  overview: StoreCapabilities;
}

/** Since phase 1a: platform settings group "blueprints" (config/blueprints.php). */
export interface BlueprintsPlatformSettings {
  /** Days between two blueprint changes of one store. Default 7 · 0–90 · 0 = no wait. */
  change_cooldown_days: number;
  /** Capabilities a store's team may switch in the last 24 hours. Default 20 · 1–200. */
  capability_toggle_per_day: number;
}

// ── Shipping zones and the platform's regions (since 26 November, phase 1a, F-4) ──

/**
 * flat (the store's one fee; flat mode never refuses for a region: one it cannot use is kept as unknown) · zone ·
 * unlisted_flat_rate (zones mode, a region in no zone) · team_flat_rate (zones mode, an order the team enters, or an
 * exchange of an order kept as unknown, with no region) · not_applicable (nothing shipped) · not_recorded (orders before zones).
 */
export type ShippingFeeBasis = 'flat' | 'zone' | 'unlisted_flat_rate' | 'team_flat_rate' | 'not_applicable' | 'not_recorded';

export interface ShippingZoneRef {
  /** null when the fee came from no zone. */
  id: string | null;
  name: Translations | null;
  name_text: string | null;
}

export interface ShippingEta {
  /** none: no delivery time is named (flat fee). */
  mode: 'days' | 'minutes' | 'none';
  min: number;
  max: number;
}

export interface QuoteShipping {
  /** region_required: zones mode and no region sent yet — the fee is not in total_amount; placing the order needs one. */
  basis: Exclude<ShippingFeeBasis, 'not_recorded'> | 'region_required';
  region: string | 'unknown';
  zone: ShippingZoneRef;
  /**
   * not_allowed: the store's checkout.cod_enabled is off, or the zone takes no cash at the door. A storefront order paid on
   * delivery is then refused (payment_method_unavailable or payment_method_unavailable_in_zone); orders the team enters are
   * never refused for it (cash on delivery is the only method today).
   */
  cod: 'allowed' | 'not_allowed';
  eta: ShippingEta;
}

/** GET /storefront/shipping/regions: each active region of the store's country with what shipping there costs. */
export interface ShippingRegions {
  country: string;
  /** The mode in force: zones needs the store's shipping_zones capability on. */
  mode: 'flat' | 'zones';
  regions: ShippingRegionOption[];
}

export interface ShippingRegionOption {
  code: string;
  name: Translations;
  name_text: string;
  served: 'flat' | 'zone' | 'unlisted_flat_rate' | 'not_served';
  fee_amount: number;
  free_shipping: { mode: 'none' | 'over_amount'; over_amount: number };
  eta: ShippingEta;
  cod: 'allowed' | 'not_allowed' | 'not_applicable';
  zone: ShippingZoneRef;
}

export interface ShippingZone {
  id: string;
  name: Translations;
  name_text: string | null;
  /** status archived: the platform archived the region; kept here, no longer offered to shoppers. */
  regions: { code: string; name: Translations | null; name_text: string; status: 'active' | 'archived' }[];
  fee_amount: number;
  free_shipping: { mode: 'none' | 'over_amount'; over_amount: number };
  cod: 'allowed' | 'not_allowed';
  eta: { mode: 'days' | 'minutes'; min: number; max: number };
  status: 'active' | 'archived';
  position: number;
  archived_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

/** GET /admin/shipping/zones (permission "shipping", capability shipping_zones). */
export interface ShippingZoneList {
  country: string;
  mode: 'flat' | 'zones';
  unlisted_region: 'flat_rate' | 'refuse';
  zones: ShippingZone[];
  /** The store country's active regions, each with the active zone holding it (null: in none). */
  regions: { code: string; name: Translations; name_text: string; zone_id: string | null }[];
  /** used against limits.max_shipping_zones (default 30, 1–100). */
  limit: { used: number; max: number };
}

export interface ShippingZoneInput {
  name?: Translations;
  regions?: string[];
  fee_amount?: number;
  free_shipping?: { mode: 'none' | 'over_amount'; over_amount?: number };
  cod?: 'allowed' | 'not_allowed';
  eta?: { mode: 'days' | 'minutes'; min: number; max: number };
  position?: number | null;
  /** PATCH only, optional: kept with the change. */
  reason?: string;
}

/** The platform's regions ("geo" permission). */
export interface GeoRegion {
  id: string;
  /** ISO 3166-1 alpha-2. */
  country: string;
  /** ISO 3166-2, e.g. EG-C. Never changes. */
  code: string;
  level: 'region';
  parent_code: string | 'none';
  name: Translations;
  name_text: string | null;
  status: 'active' | 'archived';
  position: number;
  archived_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface GeoRegionChange {
  subject_type: 'region' | 'courier_code';
  subject_id: string;
  region_code: string;
  id: string;
  event: 'created' | 'updated' | 'archived' | 'restored' | 'suggested' | 'confirmed' | 'rejected';
  from: unknown;
  to: unknown;
  by: { type: string; id: string | null; name: string };
  reason: string;
  details: Record<string, unknown>;
  at: string | null;
}

export interface GeoRegionList {
  regions: GeoRegion[];
  /** Countries with a data file for php artisan geo:seed. */
  seedable_countries: string[];
  /** With ?code: that region's changes, newest first (at most pagination.detail_history_limit). */
  history: GeoRegionChange[];
}
// GET /platform/geo/regions is paged (?page, ?per_page): the envelope's meta { current_page, per_page, total, last_page }.

export interface CourierRegionCode {
  id: string;
  courier: string;
  region_code: string;
  courier_ref: string;
  courier_ref_name: string;
  status: 'suggested' | 'confirmed' | 'rejected';
  source: 'suggested' | 'platform';
  decided_by: { id: string | null; name: string };
  decided_at: string | null;
  reason: string;
  created_at: string | null;
  updated_at: string | null;
}
