/**
 * Souqly API v1 — reference client.
 *
 * Framework-free (fetch only): copy it into the dashboard and storefront
 * apps as-is, or use it as the spec for your own data layer.
 *
 *   const admin = createAdminApi({ baseUrl, getToken: () => localStorage.getItem('token') });
 *   const shop  = createStorefrontApi({ baseUrl, store: 'demo', locale: 'ar' });
 *
 * Language (since November 20): every request carries Accept-Language with the UI's language (`locale`, "ar" when
 * none is given), so every message (success, error, validation) comes back in the language on screen; the answer's
 * Content-Language says which one was used. Pass a function (`locale: () => ui.lang`) so a switch applies at once.
 * Show the server's `message` as it is; branch on `code` / `errors.reason`, never on the text.
 *
 * Idempotency-Key (since audit wave 1): the dashboard's money and status writes (order status, returns, exchange,
 * payments and their reversal, creating a product) take an optional key. Make ONE key per user action and reuse it on
 * every retry of that action (withIdempotencyKey does both): a repeat gets the first answer back (header
 * Idempotent-Replayed: true, onIdempotentReplay) and the action is not done twice.
 *
 * Audit wave 2 (23 November): nothing is deleted any more. DELETE archives products, categories, coupons, reviews, plans and
 * add-ons (and answers with the archived record where the API sends it); restore() brings them back and history() lists every
 * change. Restoring a product and putting a return's pieces back in stock take an Idempotency-Key too.
 *
 * Audit wave 3 (24 November): an order's notes are customer_notes (the shopper's) and internal_notes (the team's; the only one
 * PATCH changes); a slug the merchant sends is kept or refused (409 product_slug_taken / category_slug_taken); both audit logs
 * share one shape (actor, details, at); new: the store's settings history and the platform's scheduled jobs.
 */

import type {
  BlueprintChangeApplied, BlueprintChangeInput, BlueprintChangePreview, BlueprintHistoryEntry, CapabilitiesUpdateInput, CapabilityHistoryEntry,
  CapabilityHistoryQuery, PlatformStoreCapabilities, PlatformStoreCapabilitiesUpdated, StoreCapabilities, StoreCapabilitiesUpdated,
  PlatformAuditQuery, ScheduledJob, ScheduledJobRun, StoreSettingsChangeEntry, StoreSettingsHistoryQuery,
  Addon, AddonDryRun, AddonHoldersRefreshed, AddonInput, AddonRefreshHoldersInput, AddonUpdateInput, Billing, EntitlementDefinition, EntitlementKey, Plan, PlanCatalog, PlanInput,
  BillingSettings, BillingSettingsInput, BillingStatus, Invoice, InvoiceSettled, PlanChangeQuote, PlanChangeResult, PlatformStoreBilling,
  PlatformAdmin, PlatformAuditEntry, PlatformSession, PlatformStore, PlatformStoreDetail,
  CreditAdjusted, CreditEntry, LoyaltySummary, PointEntry, PointsAdjusted, Referral, ReferralStatus,
  AdminOrder, AdminOrderInput, AdminProduct, ApiFailure, ApiSuccess, AuditLogEntry, Blueprint, CartLine, Category, Coupon,
  CloseReason, OrderUpdateInput, ConfirmationAnswerResult, ConfirmationStatus,
  Account, CodRisk, Customer, CustomerAddress, CustomerImportFile, CustomerImportReport, PrivateFileLink, CustomerInput, CustomerSession, CustomerStatus, CustomerUpdateInput,
  OtpSent, PhoneProof, ReorderResult,
  CustomField, CustomFieldEntity, CustomFieldFilters, CustomFieldInput, CustomFieldValues, Dashboard, DashboardQuery,
  ChoosableCloseReason, PlatformSettingsBounds, PlatformSettingsWithBounds,
  ErrorCode, Locale, MediaUpload, OrderSource, OrderStatus, PageMeta, PaymentStatus, Permission, PlaceOrderInput,
  ProductInput, ProductStatus, ProductType, PublicOrder, PublicStore, Quote, RegisterInput, Session,
  SlugAvailability, StaffInput, Store, StorefrontFilter, StorefrontProduct, StoreSettings, Translations, User,
  AdminReview, AdminReviewFilters, AdminReviewInput, AdminReviewUpdateInput, OwnReview, PlatformSettings, PlatformSettingsInput,
  PublicReview, Reviewable, ReviewablePage, ReviewableQuery, ReviewInput, ReviewListMeta, ReviewPhotoUpload, ReviewReportInput, ReviewUpdateInput, ReviewVoteResult,
  PermissionDefinition, StaffUpdateInput, StoreRole, StoreRoleInput,
  PlatformAdminInput, PlatformAdminUpdateInput, PlatformProfileUpdateInput, ProfileUpdateInput, PlatformChangePasswordInput, PlatformPermission, PlatformRole, PlatformRoleInput, RolesPlatformSettings,
  HealthStatus,
  AuthMe, LoginResult, OrderMoney, OrderPaymentInput, OrderPaymentRecorded, RefundStatus,
  TwoFactorCodeInput, TwoFactorRecoveryCodes, TwoFactorSetup, TwoFactorSummary,
  InvoicePaymentInput, InvoiceStatus, PlanDryRun, PlatformLoginResult, PlatformStoreUpdateInput,
  SettingsDryRun, SettingsHistoryEntry, SettingsHistoryQuery, StoreHealthMeta, StoreHealthQuery, StoreHealthRow,
  ArchivedFilter, CloseRequestOverview, ConsentChange, CouponInput, CustomerExportQuery, CustomerPrivacyExport, FileDownload,
  MerchantTwoFactorReset, OrderExchangeInput, OrderExchangeRecorded, OrderExportQuery, OrderReturnInput, OrderReturnRecorded,
  OverLimitDetail, OverLimitKeepInput, OverLimitOverview, OwnerPhoneCodeSent, OwnerPhoneVerified, OwnershipTransferInput,
  PlatformTerms, PrivacyRequest, PrivacyRequestInput, PrivacyRequestStatus, PrivacyRequestType, ProductExportQuery,
  ReturnStatus, StoreCloseRequest, TenantStatus, TermsAccepted, UnsubscribeState,
  MediaAltInput, MediaAsset, MediaAssetDetail, MediaQuery, PlatformTheme, PlatformThemeDetail, PlatformThemeInput, PlatformThemeUpdateInput,
  StoreTheme, StoreThemeDetail, StoreThemeListMeta, StoreThemeQuery, StorefrontTheme, ThemeCatalogDetail, ThemeCatalogEntry,
  ThemeReleaseInput, ThemeSettingsInput, ThemeSettingsScreen, ThemeStatus, ThemeVersion, ThemeVersionInput,
  PreviewToken, StorefrontNotification, StorefrontNotificationListMeta, StorefrontNotificationQuery, StorefrontPage, StorefrontRender,
  StorePage, StorePageDetail, StorePageInput, StorePageListMeta, StorePageQuery, ThemeRevision, ThemeRevisionListMeta, ThemeRevisionQuery,
  ThemeTemplateArchived, ThemeTemplateDetail, ThemeTemplateInput, ThemeTemplateListMeta, ThemeTemplateSaveInput, ThemeTemplateStatus,
  ThemeTemplateSummary,
  CatalogPreviewToken, CatalogPreviewTokenInput, PlatformMediaAsset, PlatformMediaAssetDetail, PlatformThemeListItem, PlatformThemeQuery,
  PreviewTokenListMeta, PreviewTokenQuery, PreviewTokenRecord, StoreThemePublishInput, ThemeCatalogListMeta, ThemeCatalogQuery,
  ThemeStoreUsageListMeta, ThemeStoreUsageQuery, ThemeStoreUsageRow,
  PlatformMediaAltInput, PlatformMediaQuery, PlatformPreviewTokenQuery, PlatformThemeLicenseDetail, PlatformThemeLicenseQuery, PlatformThemeLicenseRow,
  StoreThemeLicensesMeta, ThemeLicense, ThemeLicenseDetail, ThemeLicenseGrantInput, ThemeLicenseQuery, ThemeLicenseRefundInput,
  ThemeLicenseTransferInput, ThemeLicenseTransferResult, ThemeReportMeta, ThemeReportQuery, ThemeReportRow,
  ThemeUpdateInput, ThemeUpdateReport, ThemeUpdateResult, ThemeUpdates,
  BillingRunInput, BillingRunResult, CatalogChangeRecord, CategoryHistoryEntry, CustomerHistoryEntry, CustomFieldHistoryEntry,
  CustomFieldRestoreInput, OrderReturnRestocked, PlanImpactRun, ProductHistoryEntry, ProductListQuery, StockMovement, StoreCloseInput,
  CourierRegionCode, GeoRegion, GeoRegionList, ShippingRegions, ShippingZone, ShippingZoneInput, ShippingZoneList,
} from './types';

// ── Core ────────────────────────────────────────────────────────────────

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly errors: Record<string, unknown> | null,
  ) {
    super(message);
  }

  /** For validation_failed: the first message of each field, keyed by field path ("customer.phone"). */
  get fieldErrors(): Record<string, string> {
    if (this.code !== 'validation_failed' || !this.errors) return {};

    return Object.fromEntries(
      Object.entries(this.errors).map(([field, messages]) => [field, String((messages as string[])[0])]),
    );
  }
}

export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

interface ClientOptions {
  /** e.g. "https://api.souqly.com/api/v1" */
  baseUrl: string;
  /**
   * The UI's language, sent as Accept-Language on every request ("ar" when left out). A function is read on each
   * request, so switching language in the UI needs no new client.
   */
  locale?: Locale | (() => Locale);
  headers?: () => Record<string, string | undefined | null>;
  /**
   * Since audit wave 1: called when an answer is a replay of an earlier one (header Idempotent-Replayed: true): the
   * action had already been done, this is its first answer (in the first request's language). Optional: a replay is
   * handled like any success.
   */
  onIdempotentReplay?: (method: string, path: string) => void;
}

type Query = Record<string, string | number | boolean | undefined | null | CustomFieldFilters>;

function createClient({ baseUrl, locale, headers, onIdempotentReplay }: ClientOptions) {
  async function send(method: string, path: string, options: { query?: Query; body?: unknown; headers?: Record<string, string> } = {}): Promise<Response> {
    const url = new URL(baseUrl.replace(/\/$/, '') + path);

    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined || value === null || value === '') continue;

      if (typeof value !== 'object') {
        // Laravel's boolean rule takes 1/0, not "true"/"false".
        url.searchParams.set(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
        continue;
      }

      // Custom field filters: fields[material]=cotton, fields[tags][]=new&fields[tags][]=sale
      for (const [field, selected] of Object.entries(value)) {
        if (Array.isArray(selected)) selected.forEach((one) => url.searchParams.append(`${key}[${field}][]`, one));
        else url.searchParams.set(`${key}[${field}]`, String(selected));
      }
    }

    const isForm = options.body instanceof FormData;
    // Always sent: without it the account's saved locale, then the store's default_locale, would decide the language.
    const resolvedLocale: Locale = (typeof locale === 'function' ? locale() : locale) ?? 'ar';

    return fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(isForm || options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        'Accept-Language': resolvedLocale,
        ...Object.fromEntries(Object.entries(headers?.() ?? {}).filter(([, value]) => value)),
        ...options.headers,
      } as HeadersInit,
      body: options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
    });
  }

  async function fail(response: Response): Promise<never> {
    const failure = (await response.json().catch(() => null)) as ApiFailure | null;
    throw new ApiError(response.status, failure?.code ?? 'server_error', failure?.message ?? response.statusText, failure?.errors ?? null);
  }

  async function request<T>(method: string, path: string, options: { query?: Query; body?: unknown; headers?: Record<string, string> } = {}): Promise<ApiSuccess<T>> {
    const response = await send(method, path, options);
    const payload = (await response.clone().json().catch(() => null)) as ApiSuccess<T> | ApiFailure | null;

    if (!response.ok || !payload || payload.success === false) return fail(response);

    if (response.headers.get(IDEMPOTENT_REPLAYED_HEADER) === 'true') onIdempotentReplay?.(method, path);

    return payload;
  }

  return {
    get: async <T>(path: string, query?: Query) => (await request<T>('GET', path, { query })).data,
    /** A GET whose envelope meta is not page numbers (e.g. GET /platform/settings → meta.bounds, since audit wave 1). */
    getWithMeta: async <T, M>(path: string, query?: Query): Promise<{ data: T; meta: M }> => {
      const result = await request<T>('GET', path, { query });
      return { data: result.data, meta: result.meta as unknown as M };
    },
    list: async <T>(path: string, query?: Query): Promise<Page<T>> => {
      const result = await request<T[]>('GET', path, { query });
      return { items: result.data, meta: result.meta! };
    },
    /** A list whose meta carries more than the page numbers (e.g. the store health report). */
    listWithMeta: async <T, M extends PageMeta>(path: string, query?: Query): Promise<{ items: T[]; meta: M }> => {
      const result = await request<T[]>('GET', path, { query });
      return { items: result.data, meta: result.meta as M };
    },
    /** A list that is not paginated but whose meta says something else (e.g. the theme library: { limit, used }). */
    listWithInfo: async <T, M>(path: string, query?: Query): Promise<{ items: T[]; meta: M }> => {
      const result = await request<T[]>('GET', path, { query });
      return { items: result.data, meta: result.meta as unknown as M };
    },
    /**
     * A GET whose error statuses in `accept` still carry a success body (GET /storefront/render answers 404 with the
     * not_found template): returns the data with the HTTP status instead of throwing.
     */
    getWithStatus: async <T>(path: string, query: Query | undefined, accept: number[]): Promise<{ status: number; data: T }> => {
      const response = await send('GET', path, { query });
      const payload = (await response.clone().json().catch(() => null)) as ApiSuccess<T> | ApiFailure | null;
      if (!payload || payload.success === false || (!response.ok && !accept.includes(response.status))) return fail(response);
      return { status: response.status, data: payload.data };
    },
    /** A GET whose data is an object (not a list) and whose envelope also carries page numbers in meta. */
    getPaged: async <T extends object>(path: string, query?: Query): Promise<T & { meta: PageMeta }> => {
      const result = await request<T>('GET', path, { query });
      return { ...result.data, meta: result.meta! };
    },
    post: async <T>(path: string, body?: unknown, extraHeaders?: Record<string, string>) =>
      (await request<T>('POST', path, { body: body ?? {}, headers: extraHeaders })).data,
    patch: async <T>(path: string, body: unknown) => (await request<T>('PATCH', path, { body })).data,
    put: async <T>(path: string, body: unknown) => (await request<T>('PUT', path, { body })).data,
    delete: async (path: string, query?: Query) => void (await request<null>('DELETE', path, { query })),
    /** A DELETE whose answer matters (the API sends the updated record back). */
    deleteFor: async <T>(path: string, query?: Query) => (await request<T>('DELETE', path, { query })).data,
    /**
     * A file (the CSV exports): fetched with the same headers (Authorization), so a plain link would not do.
     * Errors (422, 403, 429…) still come as JSON and throw ApiError. Save it with URL.createObjectURL(blob).
     */
    download: async (path: string, query?: Query): Promise<FileDownload> => {
      const response = await send('GET', path, { query });
      if (!response.ok) return fail(response);
      const disposition = response.headers.get('Content-Disposition') ?? '';
      const filename = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1] ?? 'export.csv';
      return { blob: await response.blob(), filename: decodeURIComponent(filename) };
    },
  };
}

/** One key per checkout attempt: generate when the shopper presses "Place order", reuse on retry. */
export const newIdempotencyKey = () => crypto.randomUUID();

/** The answer header that marks a replay (since audit wave 1). */
export const IDEMPOTENT_REPLAYED_HEADER = 'Idempotent-Replayed';

/** The header as the dashboard's idempotent writes send it; nothing when no key is given (the API then behaves as before). */
const idempotencyHeader = (key?: string): Record<string, string> | undefined => (key ? { 'Idempotency-Key': key } : undefined);

/**
 * Since audit wave 1: run one user action with ONE Idempotency-Key, retrying it with the SAME key when the answer was
 * lost (a network error), the first request is still running (409 idempotency_key_in_progress) or the server was
 * briefly unavailable (502 / 503 / 504). A repeat of a request that already succeeded gets its first answer back and
 * does nothing again. Every other error is thrown as it is (a 422 is not stored: fix it and call again, the same key
 * works). Call it once per click — a new click is a new action and gets a new key.
 *
 *   const order = await withIdempotencyKey((key) => admin.orders.setStatus(id, 'shipped', undefined, undefined, key));
 *   const line  = await withIdempotencyKey((key) => admin.orders.recordPayment(id, input, key));
 *
 * The key is 8–100 letters, digits, "_", "-", ":" or "." (a UUID fits); any other → 422 validation_failed on
 * "Idempotency-Key". The same key with a different body or another order → 409 idempotency_key_conflict: a bug in the
 * caller (a key reused for a new action), not something to retry. Keys are remembered for data.retention.idempotency_hours
 * (24 by default).
 */
export async function withIdempotencyKey<T>(
  run: (key: string) => Promise<T>,
  options: { key?: string; attempts?: number; delayMs?: number } = {},
): Promise<T> {
  const key = options.key ?? newIdempotencyKey();
  const attempts = Math.max(1, options.attempts ?? 3);
  const delayMs = Math.max(0, options.delayMs ?? 800);

  for (let attempt = 1; ; attempt++) {
    try {
      return await run(key);
    } catch (error) {
      const lostAnswer = error instanceof TypeError; // fetch failed: the first request may or may not have been done
      const retryable =
        lostAnswer ||
        (error instanceof ApiError && (error.code === 'idempotency_key_in_progress' || [502, 503, 504].includes(error.status)));

      if (!retryable || attempt >= attempts) throw error;

      await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
    }
  }
}

/** A new device id: 36 characters of letters, digits and "-" (the API takes 16–128 of letters, digits, "-" and "_"). */
export const newDeviceId = () => crypto.randomUUID();

/**
 * The storefront's X-Device-Id: made once per device and kept in localStorage, so the limits count this device
 * rather than everyone behind the same mobile IP. Without storage (private mode) it returns null: no header is sent
 * and the limits fall back to the IP address.
 */
export function getOrCreateDeviceId(key = 'souqly_device_id'): string | null {
  try {
    const kept = localStorage.getItem(key);
    if (kept && /^[A-Za-z0-9_-]{16,128}$/.test(kept)) return kept;
    const made = newDeviceId();
    localStorage.setItem(key, made);
    return made;
  } catch {
    return null;
  }
}

// ── Public: the pricing page ────────────────────────────────────────────

/** Plans and add-ons on offer. No store and no sign-in. */
export function createPricingApi(options: { baseUrl: string; locale?: ClientOptions['locale'] }) {
  const http = createClient(options);

  return { plans: () => http.get<PlanCatalog>('/platform/plans') };
}

// ── Platform: the operator's panel ──────────────────────────────────────

/**
 * For the people who run the platform. A separate app with its own accounts:
 * a merchant's token is refused here, and this token is refused on /admin.
 */
export function createPlatformApi(options: { baseUrl: string; getToken: () => string | null; locale?: ClientOptions['locale'] }) {
  const http = createClient({
    ...options,
    headers: () => ({ Authorization: options.getToken() ? `Bearer ${options.getToken()}` : null }),
  });

  type Paging = { page?: number; per_page?: number };

  return {
    auth: {
      /**
       * The session lasts 12 hours and cannot be refreshed. Since November 20: with two-step sign-in on, the answer is a
       * challenge (two_factor_required: true, no token): finish with verifyTwoFactor. A session with
       * two_factor_setup_required: true reaches only me, logout and twoFactor.setup / confirm until it is set up.
       */
      login: (email: string, password: string) => http.post<PlatformLoginResult>('/platform/auth/login', { email, password }),
      /** The second step: the challenge from login + a code (or a recovery code). Wrong code: 401 invalid_two_factor_code; expired: 401 two_factor_challenge_expired. */
      verifyTwoFactor: (challenge: string, input: TwoFactorCodeInput) =>
        http.post<PlatformSession>('/platform/auth/2fa/verify', { challenge, ...input }),
      /** is_super, roles, the effective permissions and two_factor: show and hide every area of the panel by `permissions`. */
      me: () => http.get<PlatformAdmin>('/platform/auth/me'),
      /**
       * Since November 20: the administrator's own language (ar | en) for their emails, and for messages when no
       * Accept-Language is sent. Call it when they switch the panel's language. Reachable during required 2FA setup.
       */
      updateProfile: (input: PlatformProfileUpdateInput) => http.patch<PlatformAdmin>('/platform/auth/me', input),
      logout: () => http.post<null>('/platform/auth/logout'),
      /**
       * Every administrator. Keeps this session, ends the others. Wrong current password: 422 invalid_credentials on current_password.
       * Since audit wave 3 the way out of password_change_required (a password a super administrator set): reachable with it.
       */
      changePassword: (input: PlatformChangePasswordInput) => http.post<null>('/platform/auth/change-password', input),
      /** The administrator's own two-step sign-in. */
      twoFactor: {
        /** A new secret (not on yet): show a QR of otpauth_uri. 409 two_factor_already_enabled while on. */
        setup: () => http.post<TwoFactorSetup>('/platform/auth/2fa/setup'),
        /** The first code turns it on; the recovery codes are shown this once. */
        confirm: (code: string) => http.post<TwoFactorRecoveryCodes>('/platform/auth/2fa/confirm', { code }),
        /** 409 two_factor_required_by_platform while the platform requires it (a super administrator resets it instead). */
        disable: (password: string, input: TwoFactorCodeInput) =>
          http.post<{ two_factor: TwoFactorSummary }>('/platform/auth/2fa/disable', { password, ...input }),
        /** New recovery codes; the old ones stop working. */
        regenerateRecoveryCodes: (password: string, input: TwoFactorCodeInput) =>
          http.post<TwoFactorRecoveryCodes>('/platform/auth/2fa/recovery-codes', { password, ...input }),
      },
    },

    /** The 10 platform permissions with Arabic and English names (themes.manage since November 20, system.view since audit wave 3). Needs "admins". */
    permissions: () => http.get<PermissionDefinition<PlatformPermission>[]>('/platform/permissions'),

    /** The 12 STORE permissions with names, for the ready-made store roles screen. Needs "settings". */
    storePermissions: () => http.get<PermissionDefinition<Permission>[]>('/platform/store-permissions'),

    /** Needs "admins". Nobody builds or changes a role with more than they hold (403 forbidden, errors.permissions). */
    roles: {
      list: () => http.get<PlatformRole[]>('/platform/roles'),
      create: (input: PlatformRoleInput) => http.post<PlatformRole>('/platform/roles', input),
      update: (id: string, input: Partial<PlatformRoleInput>) => http.patch<PlatformRole>(`/platform/roles/${id}`, input),
      /** 409 role_in_use with errors.admins while anyone holds it. */
      delete: (id: string) => http.delete(`/platform/roles/${id}`),
    },

    /** Needs "admins". There is no delete: disable instead (status: 'disabled'). */
    admins: {
      /** Super administrators first, then by name. Not paged. */
      list: () => http.get<PlatformAdmin[]>('/platform/admins'),
      get: (id: number) => http.get<PlatformAdmin>(`/platform/admins/${id}`),
      create: (input: PlatformAdminInput) => http.post<PlatformAdmin>('/platform/admins', input),
      /** 409 last_super_admin when disabling or demoting the last active super administrator. */
      update: (id: number, input: PlatformAdminUpdateInput) => http.patch<PlatformAdmin>(`/platform/admins/${id}`, input),
      disable: (id: number) => http.patch<PlatformAdmin>(`/platform/admins/${id}`, { status: 'disabled' }),
      enable: (id: number) => http.patch<PlatformAdmin>(`/platform/admins/${id}`, { status: 'active' }),
      /**
       * Ends every session of that administrator. Not for yourself (403): use auth.changePassword. Since audit wave 3 super
       * administrators only (ApiError "forbidden", 403) and reason (3–500) is required: they must change it at their next sign-in
       * (password_status must_change, 403 password_change_required elsewhere), get an email, and the log records admin.password_set.
       */
      resetPassword: (id: number, password: string, reason: string) =>
        http.patch<PlatformAdmin>(`/platform/admins/${id}`, { password, password_reason: reason }),
      /**
       * Super administrators only, never on yourself (403 forbidden): clears another administrator's two-step sign-in
       * (a lost phone) and ends their sessions. reason: 3–500 characters, kept in the audit log.
       */
      resetTwoFactor: (id: number, reason: string) => http.post<PlatformAdmin>(`/platform/admins/${id}/2fa/reset`, { reason }),
    },

    /** Since phase 1a (F-4), permission "geo": the regions of every country and the couriers' codes for them. */
    geo: {
      regions: (query?: { country?: string; status?: 'active' | 'archived' | 'all'; code?: string }) => http.get<GeoRegionList>('/platform/geo/regions', query),
      createRegion: (input: { country: string; code: string; name: Translations; position?: number; reason: string }) => http.post<GeoRegion>('/platform/geo/regions', input),
      updateRegion: (code: string, input: { name?: Translations; position?: number; reason: string }) => http.patch<GeoRegion>(`/platform/geo/regions/${code}`, input),
      archiveRegion: (code: string, reason: string) => http.post<GeoRegion>(`/platform/geo/regions/${code}/archive`, { reason }),
      restoreRegion: (code: string, reason: string) => http.post<GeoRegion>(`/platform/geo/regions/${code}/restore`, { reason }),
      courierCodes: (query?: Paging & { courier?: string; region_code?: string; status?: 'suggested' | 'confirmed' | 'rejected' }) =>
        http.list<CourierRegionCode>('/platform/geo/courier-codes', query),
      /** status confirmed or rejected, reason 3–300. ApiError "geo_region_not_found" (422). */
      decideCourierCode: (input: { courier: string; region_code: string; courier_ref: string; courier_ref_name?: string; status: 'confirmed' | 'rejected'; reason: string }) =>
        http.post<CourierRegionCode>('/platform/geo/courier-codes', input),
    },

    stores: {
      /** search matches the store name, its slug, or the owner's email. */
      list: (query?: Paging & { search?: string; status?: TenantStatus; plan?: string; on_trial?: boolean; billing_status?: BillingStatus; payment_claimed?: boolean }) =>
        http.list<PlatformStore>('/platform/stores', query),
      get: (id: string) => http.get<PlatformStoreDetail>(`/platform/stores/${id}`),
      /**
       * trial_ends_at: null ends the trial now. paid_through: free time until then.
       * refresh_terms: move the store to its plan's prices (and order-limit policy) as they are today.
       * order_limit_policy: this one store's policy past its monthly order allowance; null = back to its terms;
       * order_limit_policy_ends_at: until when. Changing plan, paid_through, trial_ends_at or refresh_terms needs the
       * "billing" permission and a reason (since November 20); every such change lands in billing_changes.
       * status (since wave 2): active · winding_down · suspended (closed only through close()); it lands in status_history with the reason.
       * Since 22 November: a status change needs a reason (422), a closed store's status cannot change (ApiError "store_closed",
       * 409: use reopen()), and order_limit_policy, its end date and auto_suspend_exempt need "billing" and a reason too.
       */
      update: (id: string, input: PlatformStoreUpdateInput) =>
        http.patch<PlatformStoreDetail>(`/platform/stores/${id}`, input),
      /**
       * Since wave 2 ("stores.manage"): move the store's ownership to a team member or a new account (name required; it gets a
       * password link). The old owner stays as staff with no permissions. ApiError "email_taken" / "already_owner" (409).
       */
      transferOwner: (id: string, input: OwnershipTransferInput) =>
        http.post<PlatformStoreDetail>(`/platform/stores/${id}/owner`, input),
      /**
       * Since wave 2 ("stores.manage"): close the store the owner asked to close and acknowledged (reason 3–300). Nothing is deleted.
       * ApiError "close_not_requested" / "close_not_acknowledged" / "close_obligations_changed" (errors.obligations) / "store_closed" (409).
       * Since audit wave 2: basis "platform" closes it without the owner's request, in any status but closed (D-04); what the
       * store ran up and is not invoiced yet goes on a last invoice first.
       */
      close: (id: string, reason: string, basis: StoreCloseInput['basis'] = 'owner_request') =>
        http.post<PlatformStoreDetail>(`/platform/stores/${id}/close`, { reason, basis } satisfies StoreCloseInput),
      /** Since wave 2 ("stores.manage"): a merchant or team member lost their phone and recovery codes. Two-step off, signed out everywhere, audited. */
      /** Since phase 1a ("stores.view"): the store's capabilities. */
      capabilities: (id: string) => http.get<PlatformStoreCapabilities>(`/platform/stores/${id}/capabilities`),
      /** Since phase 1a ("stores.manage"): switch a store's capabilities with a reason; not counted in its toggles. */
      updateCapabilities: (id: string, input: CapabilitiesUpdateInput) =>
        http.patch<PlatformStoreCapabilitiesUpdated>(`/platform/stores/${id}/capabilities`, input),
      resetUserTwoFactor: (id: string, userId: number, reason: string) =>
        http.post<MerchantTwoFactorReset>(`/platform/stores/${id}/users/${userId}/2fa/reset`, { reason }),
      /**
       * One store's exception to its plan (reason 3–300). One in force per key: since 22 November sending it again ends the
       * one in force (kept, with who and why) and adds a new row. On max_orders_per_month / max_messages_per_month it is a
       * billing decision: "billing" needed (403 forbidden, errors: { requires, fields }) and it lands in billing_changes.
       */
      setOverride: (id: string, input: { key: EntitlementKey; value: boolean | number | null; reason: string; expires_at?: string | null }) =>
        http.post<PlatformStoreDetail>(`/platform/stores/${id}/overrides`, input),
      /**
       * Since 22 November a reason (3–300, sent as ?reason=) is required: the override ends now and its row is kept.
       * Already ended: ApiError "entitlement_ended" (409). Answers with the store detail.
       */
      removeOverride: (id: string, overrideId: string, reason: string) =>
        http.deleteFor<PlatformStoreDetail>(`/platform/stores/${id}/overrides/${overrideId}`, { reason }),
      /**
       * billable: false = a gift, never invoiced. Since 22 November a billing decision, gift or not: "billing" and a reason
       * (3–300) are required, and the add-on's price, currency, interval and entitlements are frozen on the store's copy (terms).
       */
      addAddon: (id: string, input: { addon_id: string; quantity?: number; ends_at?: string | null; billable?: boolean; reason: string }) =>
        http.post<PlatformStoreDetail>(`/platform/stores/${id}/addons`, input),
      /**
       * Since 22 November "billing" and a reason (3–300, sent as ?reason=) are required: the add-on ends now and its row is kept.
       * Already ended: ApiError "entitlement_ended" (409). Answers with the store detail.
       */
      removeAddon: (id: string, ownedAddonId: string, reason: string) =>
        http.deleteFor<PlatformStoreDetail>(`/platform/stores/${id}/addons/${ownedAddonId}`, { reason }),
      /**
       * Since 22 November: reopen a closed store (reason 3–300). Super administrators only (ApiError "forbidden", 403); not
       * closed: "store_not_closed" (409). It becomes active, the close request becomes "reopened", billing restarts today.
       */
      reopen: (id: string, reason: string) => http.post<PlatformStoreDetail>(`/platform/stores/${id}/reopen`, { reason }),

      /** The store's subscription and its latest invoices. */
      billing: (id: string, query?: { status?: InvoiceStatus }) => http.get<PlatformStoreBilling>(`/platform/stores/${id}/billing`, query),
      /**
       * Confirm a payment that arrived, with its amount (required since November 20). Less than the balance leaves the
       * invoice partly_paid; only paid in full settles it (and switches the plan of a plan_change invoice).
       * ApiError "payment_exceeds_balance" (422), "duplicate_payment_reference" (409: send confirm_duplicate: true to go ahead).
       */
      payInvoice: (id: string, invoiceId: string, input: InvoicePaymentInput) =>
        http.post<InvoiceSettled>(`/platform/stores/${id}/invoices/${invoiceId}/pay`, input),
      /** Take back a payment confirmed by mistake (reason 3–500). A paid upgrade keeps its plan; the invoice is owed again. */
      reverseInvoicePayment: (id: string, invoiceId: string, paymentId: string, reason: string) =>
        http.post<InvoiceSettled>(`/platform/stores/${id}/invoices/${invoiceId}/payments/${paymentId}/reverse`, { reason }),
      /** Write it off: it will not be collected or invoiced again. Money received on it → ApiError "invoice_has_payments". */
      voidInvoice: (id: string, invoiceId: string, reason: string) =>
        http.post<InvoiceSettled>(`/platform/stores/${id}/invoices/${invoiceId}/void`, { reason }),
      /** The reported transfer could not be found: the invoice is unpaid again and the merchant sees why. */
      rejectClaim: (id: string, invoiceId: string, reason: string) =>
        http.post<InvoiceSettled>(`/platform/stores/${id}/invoices/${invoiceId}/reject-claim`, { reason }),
      /**
       * Run this store's billing now, exactly as the nightly run does. Since audit wave 2 it answers every invoice issued
       * (invoices, oldest cycle first; invoice is the last one, kept one release) and store_status. A closed store → ApiError
       * "store_not_operating" (409, can_force false); a suspended one → the same with can_force true: send { force: true, reason }.
       */
      runBilling: (id: string, input: BillingRunInput = {}) =>
        http.post<BillingRunResult>(`/platform/stores/${id}/billing/run`, input),
    },

    reports: {
      /**
       * Every store's cancellation, return and delivery-fee rates over a date range, against the platform's average
       * (needs "stores.view"). meta carries the averages and the store_health settings used.
       */
      stores: (query: StoreHealthQuery) => http.listWithMeta<StoreHealthRow, StoreHealthMeta>('/platform/reports/stores', { ...query }),
      /**
       * Since themes phase D ("themes.manage"): one row per template (the default first, then by key). Licences that started
       * (activated, purchased, granted, transferred_in) or ended (refunded, revoked, transferred_out, cancelled) between from and
       * to; active_now, pending_now and stores as of now; revenue per currency = purchases activated less refunds. Not paged;
       * meta { from, to, totals }.
       */
      themes: (query: ThemeReportQuery = {}) => http.listWithInfo<ThemeReportRow, ThemeReportMeta>('/platform/reports/themes', { ...query }),
    },

    /**
     * The platform's own rules, in twelve groups: billing, reviews, roles, accounts (sign-in, sessions, two-step sign-in),
     * messaging (verification codes, mail timeout, message allowance alerts), limits (requests per minute), catalog (images, variants,
     * filter cache, custom fields), data (imports, retention), orders (lines and quantities per order),
     * jobs (time zone, when scheduled jobs run), store_health (the store health report) and terms (since wave 2). Every number has bounds
     * (422 outside); image sizes are also capped by the server's PHP, and auto_deliver_after_days may not be below alert_after_days.
     */
    settings: {
      get: () => http.get<PlatformSettings>('/platform/settings'),
      /**
       * Since audit wave 1: the settings with meta.bounds — every key's type and min / max (or options). Build the form's
       * limits from it. PATCH answers carry the same meta. A saved change also restarts the queue workers.
       */
      getWithBounds: async (): Promise<PlatformSettingsWithBounds> => {
        const result = await http.getWithMeta<PlatformSettings, { bounds: PlatformSettingsBounds }>('/platform/settings');
        return { settings: result.data, bounds: result.meta.bounds };
      },
      /**
       * Partial: send any groups, any keys; what is not sent stays as it is. Effective at once. Answers with every group.
       * Every change is recorded (history); a change to the billing group emails every active super administrator.
       * Since audit wave 3 (D-28) input.reason (3–300) is required when a billing or terms value really changes (422
       * fields.settings_reason_required); two saves at once are recorded one after the other.
       */
      update: (input: PlatformSettingsInput) => http.patch<PlatformSettings>('/platform/settings', input),
      /** The same body with dry_run: what would change and what that would do at the next runs. Nothing is saved. */
      preview: (input: PlatformSettingsInput) => http.patch<SettingsDryRun>('/platform/settings', { ...input, dry_run: true }),
      /** Every change ever made, newest first: group, key, old → new, who, when. */
      history: (query?: SettingsHistoryQuery) => http.list<SettingsHistoryEntry>('/platform/settings/history', { ...query }),
      /** Shorthand for update({ billing, reason }). Since audit wave 3 the reason (3–300) is required for a real change. */
      updateBilling: (billing: BillingSettingsInput, reason: string) => http.patch<PlatformSettings>('/platform/settings', { billing, reason }),
      /** The ready-made roles NEW stores start with. The list sent replaces the old one whole; existing stores keep theirs. */
      updateStorePresets: (storePresets: RolesPlatformSettings['store_presets']) =>
        http.patch<PlatformSettings>('/platform/settings', { roles: { store_presets: storePresets } }),
    },

    /** The keys a plan can set, for building the plan form. */
    entitlements: () => http.get<EntitlementDefinition[]>('/platform/entitlements'),

    plans: {
      list: () => http.get<Plan[]>('/platform/admin/plans'),
      get: (id: string) => http.get<Plan>(`/platform/admin/plans/${id}`),
      create: (input: PlanInput) => http.post<Plan>('/platform/admin/plans', input),
      /**
       * entitlements: the keys sent replace, the rest are kept. Applies to the stores on the plan at once.
       * Since November 20: lowering a limit or turning a feature off for a plan with stores on it answers ApiError
       * "confirmation_required" (409, errors.impact: PlanImpact) until sent again with confirm = true.
       */
      update: (id: string, input: Partial<Omit<PlanInput, 'key'>>, confirm = false) =>
        http.patch<Plan>(`/platform/admin/plans/${id}`, confirm ? { ...input, confirm: true } : input),
      /** The same change with dry_run: its impact on the stores, without saving anything. */
      previewUpdate: (id: string, input: Partial<Omit<PlanInput, 'key'>>) =>
        http.patch<PlanDryRun>(`/platform/admin/plans/${id}`, { ...input, dry_run: true }),
      /**
       * Since audit wave 2 it RETIRES the plan (is_active and is_public false; the row and its key stay for ever) and answers
       * with it (stores_count 0). 409 plan_in_use while a store is on it or a subscription points at it (errors:
       * { stores_count, subscriptions_referencing, is_trial_plan }); 409 default_plan_required for the default plan.
       */
      delete: (id: string, reason?: string) =>
        http.deleteFor<Plan & { stores_count: number }>(`/platform/admin/plans/${id}`, { reason }),
      /** Since audit wave 2: every field changed, newest first, with who and why (a reason of 3+ is required for money and policy fields). */
      changes: (id: string, query?: Paging) => http.list<CatalogChangeRecord>(`/platform/admin/plans/${id}/changes`, query),
      /**
       * Since audit wave 2: the impact of a plan change is worked out in a queued job. dry_run / confirmation_required answer
       * with impact.run.id and counts_ready false: poll this until status is completed (or failed).
       */
      impactRun: (id: string, runId: string) => http.get<PlanImpactRun>(`/platform/admin/plans/${id}/impact-runs/${runId}`),
    },

    addons: {
      list: () => http.get<Addon[]>('/platform/admin/addons'),
      create: (input: AddonInput) => http.post<Addon>('/platform/admin/addons', input),
      /**
       * entitlements is replaced whole. Since 22 November stores that have the add-on keep the terms frozen on their copy (see
       * refreshHolders). Taking something out of what it gives while stores hold it answers ApiError "confirmation_required"
       * (409, errors.impact: AddonImpact) until sent again with confirm = true.
       */
      update: (id: string, input: Partial<Omit<AddonInput, 'key'>>, confirm = false) => {
        const body: AddonUpdateInput = confirm ? { ...input, confirm: true } : input;
        return http.patch<Addon>(`/platform/admin/addons/${id}`, body);
      },
      /** Since 22 November: the same change with dry_run, its impact without saving anything. */
      dryRun: (id: string, input: Partial<Omit<AddonInput, 'key'>>) =>
        http.patch<AddonDryRun>(`/platform/admin/addons/${id}`, { ...input, dry_run: true }),
      /**
       * Since 22 November ("billing" too): move every store that has the add-on to its price and entitlements as they are today.
       * With dry_run: true only the impact (AddonDryRun). If it takes something from any store: "confirmation_required" (409)
       * until confirm: true. Each store's change lands in its billing_changes (addon_terms_refreshed).
       */
      refreshHolders: (id: string, input: AddonRefreshHoldersInput) =>
        http.post<AddonHoldersRefreshed | AddonDryRun>(`/platform/admin/addons/${id}/refresh-holders`, input),
      /** Since audit wave 2 it RETIRES the add-on (is_active and is_public false) and answers with it. 409 addon_in_use while stores hold it. */
      delete: (id: string, reason?: string) => http.deleteFor<Addon>(`/platform/admin/addons/${id}`, { reason }),
      /** Since audit wave 2: every field changed, newest first, with who and why. */
      changes: (id: string, query?: Paging) => http.list<CatalogChangeRecord>(`/platform/admin/addons/${id}/changes`, query),
    },

    /**
     * The template catalogue (since November 20). Needs "themes.manage". A change of price, state or default needs a reason
     * (3+ characters); every one is recorded in history. The default template is free and published, and there is always one.
     */
    themes: {
      /**
       * Since phase C: filtered (status, pricing, tag, search in the name or key) and paged (themes.list_per_page, 30, by default; up to themes.max_per_page, 100); the
       * default template first, then by key. Each with versions_count, released_versions_count, stores { published,
       * in_library, ever } and history (oldest first).
       */
      list: (query?: PlatformThemeQuery) => http.listWithMeta<PlatformThemeListItem, PageMeta>('/platform/themes', query),
      /** With every version (newest first), the version counts, the stores using it and the history of its state, price, default and images. */
      get: (id: string) => http.get<PlatformThemeDetail>(`/platform/themes/${id}`),
      /**
       * The stores using a template (since phase C), most recently changed first. usage: in_library (the default) | published |
       * any (archived ones too). Read from a counter table kept with every library change.
       */
      stores: (id: string, query?: ThemeStoreUsageQuery) =>
        http.listWithMeta<ThemeStoreUsageRow, ThemeStoreUsageListMeta>(`/platform/themes/${id}/stores`, query),
      /**
       * Starts as a draft. Paid: price_amount in minor units in one of the billing currencies (one price per template, like plans).
       * preview_images: platform image ids (platform.media.upload) since phase C.
       */
      create: (input: PlatformThemeInput) => http.post<PlatformThemeDetail>('/platform/themes', input),
      /** 409 invalid_theme_status_transition / theme_not_available (no released version) / theme_default_required. */
      update: (id: string, input: PlatformThemeUpdateInput) => http.patch<PlatformThemeDetail>(`/platform/themes/${id}`, input),
      versions: {
        /** Kept as a draft. 422 theme_document_invalid (problems by path); 409 theme_version_exists. */
        upload: (themeId: string, input: ThemeVersionInput) => http.post<ThemeVersion>(`/platform/themes/${themeId}/versions`, input),
        /** With its full manifest. */
        get: (themeId: string, versionId: string) => http.get<ThemeVersion>(`/platform/themes/${themeId}/versions/${versionId}`),
        /**
         * With themes.storefront_capabilities_url set the storefront is checked (409 theme_version_unsupported_sections,
         * 502 storefront_capabilities_unavailable). Without it: 409 theme_compatibility_unchecked until sent with
         * confirm_unchecked: true and a reason; recorded as unchecked_confirmed.
         */
        release: (themeId: string, versionId: string, input: ThemeReleaseInput = {}) =>
          http.post<ThemeVersion>(`/platform/themes/${themeId}/versions/${versionId}/release`, input),
        /** A reason (3–500) is required; 409 theme_version_in_use once a store has a theme on it. */
        withdraw: (themeId: string, versionId: string, reason: string) =>
          http.post<ThemeVersion>(`/platform/themes/${themeId}/versions/${versionId}/withdraw`, { reason }),
      },
    },

    /**
     * The platform's own images (since themes phase C): the catalogue's preview images, which belong to no store. Needs
     * "themes.manage". Never deleted. Put the returned id in a template's preview_images.
     */
    media: {
      /**
       * One image (jpg, png or webp, up to the media max_upload_kb setting), with its alt text in both languages. It is
       * decoded and re-encoded (no metadata) and stored under a name the platform chooses.
       */
      upload: (file: File, alt?: { ar?: string; en?: string }) => {
        const form = new FormData();
        form.append('file', file);
        if (alt?.ar) form.append('alt[ar]', alt.ar);
        if (alt?.en) form.append('alt[en]', alt.en);
        return http.post<PlatformMediaAsset>('/platform/media', form);
      },
      /** Newest first; since phase D status filters (active | archived; both when left out); paged (themes.list_per_page by default). */
      list: (query?: PlatformMediaQuery) => http.list<PlatformMediaAsset>('/platform/media', query),
      /** With used_by (the template keys showing it, since phase D) and its history (uploaded, migrated, alt_changed, archived, restored). */
      get: (id: string) => http.get<PlatformMediaAssetDetail>(`/platform/media/${id}`),
      /** Since phase D: the alt text (a language left out keeps its text); the templates showing it get the new text in their preview_images too. */
      updateAlt: (id: string, alt: PlatformMediaAltInput['alt']) => http.patch<PlatformMediaAssetDetail>(`/platform/media/${id}`, { alt }),
      /**
       * Since phase D: no longer offered for a template's preview_images; templates already showing it keep it (the event lists
       * them in still_shown_by). Archived already: ApiError "media_state" (409).
       */
      archive: (id: string, reason?: string) => http.post<PlatformMediaAssetDetail>(`/platform/media/${id}/archive`, { reason }),
      /** Since phase D: active again. Not archived: ApiError "media_state" (409). */
      restore: (id: string, reason?: string) => http.post<PlatformMediaAssetDetail>(`/platform/media/${id}/restore`, { reason }),
    },

    /**
     * Template licences across stores (since themes phase D). Needs "themes.manage". Every action takes a written reason
     * (3–500) and is recorded on the licence's history; money never moves through the system. Since phase E refund, revoke
     * and refundAndCancel need the "billing" permission as well (403 forbidden with errors.requires).
     */
    themeLicenses: {
      /** From the platform's copy of every store's licences, newest first; paged. No history here: open one with get(id). */
      list: (query?: PlatformThemeLicenseQuery) => http.list<PlatformThemeLicenseRow>('/platform/theme-licenses', query),
      /** With its store, its full history and, for a purchase, its invoice. */
      get: (id: string) => http.get<PlatformThemeLicenseDetail>(`/platform/theme-licenses/${id}`),
      /**
       * A purchase only, within themes.refund_window_days of activation (license.refundable_until): recorded on its invoice as
       * a "refunded" entry (the money is returned outside the system; the invoice stays paid). The licence becomes refunded,
       * the store's themes on the template trials, and the switch to the default template is scheduled (license.fallback_at).
       * ApiError "refund_window_passed", "license_not_refundable", "invoice_not_paid" (409), "refund_exceeds_paid" (422).
       */
      refund: (id: string, input: ThemeLicenseRefundInput) => http.post<PlatformThemeLicenseDetail>(`/platform/theme-licenses/${id}/refund`, input),
      /** An active licence taken away (fraud, a dispute); nothing is given back; the switch is scheduled. 409 license_not_active. */
      revoke: (id: string, reason: string) => http.post<PlatformThemeLicenseDetail>(`/platform/theme-licenses/${id}/revoke`, { reason }),
      /**
       * Ends here (transferred, the switch scheduled) and starts active in to_store_id (source transfer). Both licences come
       * back. 422 license_transfer_same_store; 409 license_not_active, license_already_active, license_request_open (in the target).
       */
      /**
       * Since phase E (needs "billing" too): a request waiting for payment with part of its invoice paid (usually
       * payment_state overdue_partly_paid). Every amount paid and not given back is recorded on the invoice as "refunded"
       * (returned outside the system), the invoice is written off and the licence cancelled (end_reason_code
       * paid_refunded_cancelled, refunded_amount). 409 license_not_pending, invoice_nothing_paid (use cancel), invoice_not_open.
       */
      refundAndCancel: (id: string, reason: string) =>
        http.post<PlatformThemeLicenseDetail>(`/platform/theme-licenses/${id}/refund-and-cancel`, { reason }),
      transfer: (id: string, input: ThemeLicenseTransferInput) =>
        http.post<ThemeLicenseTransferResult>(`/platform/theme-licenses/${id}/transfer`, input),
      /**
       * A request still waiting for payment: cancelled, its invoice voided. 409 license_not_pending; 409 invoice_has_payments
       * once part of it was paid (reverse the payments first).
       */
      cancel: (id: string, reason: string) => http.post<PlatformThemeLicenseDetail>(`/platform/theme-licenses/${id}/cancel`, { reason }),
      /** Every licence of one store, newest first, each with its history. Not paged; meta.store. */
      forStore: (storeId: string) => http.listWithInfo<ThemeLicense, StoreThemeLicensesMeta>(`/platform/stores/${storeId}/theme-licenses`),
      /**
       * A paid template's licence given to the store (source grant), active at once: its trial themes become licensed.
       * 409 license_already_active, license_request_open (cancel it first), theme_not_purchasable, theme_not_available.
       */
      grant: (storeId: string, input: ThemeLicenseGrantInput) =>
        http.post<PlatformThemeLicenseDetail>(`/platform/stores/${storeId}/theme-licenses`, input),
    },

    /**
     * One store's preview tokens (since themes phase D), for support. Needs "themes.manage". revoke: it stops at once
     * (401 reason revoked), recorded once with by.type platform_admin; a second time 409 preview_token_already_revoked.
     */
    previewTokens: {
      list: (storeId: string, query?: PlatformPreviewTokenQuery) =>
        http.listWithMeta<PreviewTokenRecord, PreviewTokenListMeta>(`/platform/stores/${storeId}/theme-preview-tokens`, query),
      revoke: (storeId: string, tokenId: string, reason: string) =>
        http.post<PreviewTokenRecord>(`/platform/stores/${storeId}/theme-preview-tokens/${tokenId}/revoke`, { reason }),
    },

    /**
     * One store's cache-refresh notifications to its storefront (since themes phase B), for support: why a storefront shows
     * something stale. Needs "themes.manage". retry: only a failed one (ApiError "notification_not_failed", 409); the resend
     * is recorded with the administrator who asked.
     */
    storefrontNotifications: {
      list: (storeId: string, query?: StorefrontNotificationQuery) =>
        http.listWithMeta<StorefrontNotification, StorefrontNotificationListMeta>(`/platform/stores/${storeId}/storefront-notifications`, query),
      retry: (storeId: string, notificationId: string) =>
        http.post<StorefrontNotification>(`/platform/stores/${storeId}/storefront-notifications/${notificationId}/retry`),
    },

    /** Needs "audit". Since audit wave 3 also action (contains, as typed), from and to (dates, inclusive); entries carry actor and at. */
    auditLog: (query?: PlatformAuditQuery) =>
      http.list<PlatformAuditEntry>('/platform/audit-log', { ...query }),

    /**
     * Since audit wave 3 ("system.view"): the scheduled jobs and their runs, for the panel's "System → Jobs" screen.
     * Flag overdue and last_status failed; the runs list is newest first and paged (unknown key → 404).
     */
    system: {
      jobs: () => http.get<ScheduledJob[]>('/platform/system/jobs'),
      jobRuns: (key: string, query?: { page?: number; per_page?: number }) =>
        http.list<ScheduledJobRun>(`/platform/system/jobs/${encodeURIComponent(key)}/runs`, query),
    },

    /**
     * GET /health (public): status and server time. Since audit wave 3 scheduler and problems read "hidden" unless the
     * monitoring header X-Health-Token is sent (monitoring only, never from a browser): the panel uses system.jobs() instead.
     */
    health: () => http.get<HealthStatus>('/health'),
  };
}

// ── Platform & auth (no store, no token) ────────────────────────────────

export function createAuthApi(options: { baseUrl: string; locale?: ClientOptions['locale'] }) {
  const http = createClient(options);

  return {
    blueprints: () => http.get<Blueprint[]>('/platform/blueprints'),
    slugAvailability: (slug: string) => http.get<SlugAvailability>('/platform/slug-availability', { slug }),
    /** Since wave 2 (public): the terms in force. Sign-up sends accept_terms: true with this version. */
    terms: () => http.get<PlatformTerms>('/platform/terms'),
    /** Since wave 2 accept_terms + terms_version are required (422 without; an old version → 422 on terms_version: fetch terms() again). */
    register: (input: RegisterInput) => http.post<Session>('/auth/register', input),
    /**
     * Five wrong passwords lock that email + IP for 15 minutes: ApiError code "too_many_attempts".
     * Since November 20: with two-step sign-in on, the answer is a challenge (two_factor_required: true, no token);
     * finish with verifyTwoFactor. A deactivated team member: ApiError "account_disabled" (403).
     */
    login: (email: string, password: string) => http.post<LoginResult>('/auth/login', { email, password }),
    /** The second step: the challenge from login + a code (or a recovery code). Wrong code: 401 invalid_two_factor_code; expired: 401 two_factor_challenge_expired. */
    verifyTwoFactor: (challenge: string, input: TwoFactorCodeInput) => http.post<Session>('/auth/2fa/verify', { challenge, ...input }),

    /** Always succeeds, whether or not the email has an account. */
    forgotPassword: (email: string) => http.post<null>('/auth/forgot-password', { email }),
    /** `token` and `email` come from the query string of {dashboard}/reset-password. Signs every session out. */
    resetPassword: (input: { email: string; token: string; password: string }) =>
      http.post<null>('/auth/reset-password', input),
    /** `signedUrl` is the "url" query parameter of {dashboard}/verify-email. Just GET it. */
    verifyEmail: async (signedUrl: string) => {
      const language = (typeof options.locale === 'function' ? options.locale() : options.locale) ?? 'ar';
      const response = await fetch(signedUrl, { headers: { Accept: 'application/json', 'Accept-Language': language } });
      if (!response.ok) {
        const failure = (await response.json().catch(() => null)) as ApiFailure | null;
        throw new ApiError(response.status, failure?.code ?? 'invalid_verification_link', failure?.message ?? response.statusText, failure?.errors ?? null);
      }
    },
  };
}

// ── Dashboard ───────────────────────────────────────────────────────────

export function createAdminApi(options: {
  baseUrl: string;
  getToken: () => string | null;
  locale?: ClientOptions['locale'];
  /** Since audit wave 1: told when an idempotent write answered with its first answer (see withIdempotencyKey). */
  onIdempotentReplay?: ClientOptions['onIdempotentReplay'];
}) {
  const http = createClient({
    baseUrl: options.baseUrl,
    locale: options.locale,
    onIdempotentReplay: options.onIdempotentReplay,
    headers: () => ({ Authorization: options.getToken() ? `Bearer ${options.getToken()}` : null }),
  });

  return {
    /** The user, the store and (since November 20) two_factor. */
    me: () => http.get<AuthMe>('/auth/me'),
    /**
     * The signed-in person's own name, phone and (since November 20) locale: the language of their emails, and of
     * messages when no Accept-Language is sent. Send locale when they switch the dashboard's language. The email is not changed here.
     */
    updateProfile: (input: ProfileUpdateInput) => http.patch<AuthMe>('/auth/me', input),
    logout: () => http.post<null>('/auth/logout'),
    logoutEverywhere: () => http.post<null>('/auth/logout-all'),
    /** Swap the token for a new one before session.expires_at. The old token stops working: store the new one. */
    refresh: () => http.post<Session>('/auth/refresh'),
    /** Keeps this session, signs the others out. */
    changePassword: (currentPassword: string, password: string) =>
      http.post<null>('/auth/change-password', { current_password: currentPassword, password }),
    resendVerificationEmail: () => http.post<null>('/auth/email/resend'),

    /** Two-step sign-in on the signed-in account (optional for the owner and staff). */
    twoFactor: {
      /** A new secret (not on yet): show a QR of otpauth_uri. 409 two_factor_already_enabled while on. */
      setup: () => http.post<TwoFactorSetup>('/auth/2fa/setup'),
      /** The first code from the app turns it on; the recovery codes are shown this once. Wrong code: 422 invalid_two_factor_code. */
      confirm: (code: string) => http.post<TwoFactorRecoveryCodes>('/auth/2fa/confirm', { code }),
      /** Password + a code (or a recovery code). Wrong password: 422 invalid_credentials (errors.password). */
      disable: (password: string, input: TwoFactorCodeInput) =>
        http.post<{ two_factor: TwoFactorSummary }>('/auth/2fa/disable', { password, ...input }),
      /** New recovery codes; the old ones stop working. */
      regenerateRecoveryCodes: (password: string, input: TwoFactorCodeInput) =>
        http.post<TwoFactorRecoveryCodes>('/auth/2fa/recovery-codes', { password, ...input }),
    },

    /** query.chart_days: days in sales_by_day (7–90, default 14). */
    dashboard: (query?: DashboardQuery) => http.get<Dashboard>('/admin/dashboard', { ...query }),

    /**
     * Needs the "staff" permission. Each member: roles + permissions of their own; `permissions` in the answer is the effective union.
     * A non-owner hands out (by role or directly) only what they hold: 403 forbidden, errors.permissions lists the rest.
     */
    staff: {
      /** Deactivated members are listed too (status "disabled"). */
      list: () => http.get<User[]>('/admin/staff'),
      create: (input: StaffInput) => http.post<User>('/admin/staff', input),
      /** role_ids and permissions each replace their list when sent. */
      update: (id: number, input: StaffUpdateInput) => http.patch<User>(`/admin/staff/${id}`, input),
      /**
       * Since November 20 members are never deleted: DELETE deactivates. Signs them out everywhere, removes their roles and
       * permissions, frees their place in the plan; their name stays on what they did. Answers the member (status "disabled").
       */
      deactivate: (id: number) => http.deleteFor<User>(`/admin/staff/${id}`),
      /** The same call as deactivate (kept for older code). */
      remove: (id: number) => http.deleteFor<User>(`/admin/staff/${id}`),
      /** Back to active, with no roles and no permissions. The plan full: ApiError "plan_limit_reached" (402). */
      reactivate: (id: number) => http.post<User>(`/admin/staff/${id}/reactivate`),
    },

    /** The 12 store permissions with Arabic and English names, for the role and staff checklists. Needs "staff". */
    permissions: () => http.get<PermissionDefinition<Permission>[]>('/admin/permissions'),

    /** The store's roles. Needs "staff". A change applies at once to everyone holding the role. */
    roles: {
      /** By name, with staff_count. Not paged. */
      list: () => http.get<StoreRole[]>('/admin/roles'),
      create: (input: StoreRoleInput) => http.post<StoreRole>('/admin/roles', input),
      update: (id: string, input: Partial<StoreRoleInput>) => http.patch<StoreRole>(`/admin/roles/${id}`, input),
      /** 409 role_in_use with errors.staff ({ id, name }[]) while anyone holds it. */
      delete: (id: string) => http.delete(`/admin/roles/${id}`),
    },

    /**
     * Needs the "settings" permission. Newest first. Since audit wave 3 each entry has actor { type, id, name } (user is
     * deprecated) and details is always an object; action matches the text as typed ("%" and "_" are plain characters).
     */
    auditLog: (query?: { user_id?: number; action?: string; from?: string; to?: string; page?: number; per_page?: number }) =>
      http.list<AuditLogEntry>('/admin/audit-log', query),

    store: {
      get: () => http.get<Store>('/admin/store'),
      /**
       * Settings are merged: send only the sections you are changing. (settings.timezone, settings.holiday since wave 2.)
       * Since audit wave 3 every setting that really changes is recorded (settingsHistory).
       */
      update: (input: { name?: string; default_locale?: Locale; settings?: DeepPartial<StoreSettings> }) =>
        http.patch<Store>('/admin/store', input),
      /** Since audit wave 3 ("settings"): every setting changed, newest first; key (exact, dotted) for one setting. */
      settingsHistory: (query?: StoreSettingsHistoryQuery) =>
        http.list<StoreSettingsChangeEntry>('/admin/store/settings-history', { ...query }),
      /** Since phase 1a: every capability with its state and why (any team member). */
      capabilities: () => http.get<StoreCapabilities>('/admin/store/capabilities'),
      /**
       * Since phase 1a ("settings"): switch capabilities with a reason (3–300). ApiError "capability_requires" /
       * "capability_required_by" (409), "feature_not_in_plan" (402), "capability_toggle_limit_reached" (429). Nothing is deleted.
       */
      updateCapabilities: (input: CapabilitiesUpdateInput) =>
        http.patch<StoreCapabilitiesUpdated>('/admin/store/capabilities', input),
      /** Since phase 1a: capability switches (kind capability) or blueprint changes (kind blueprint), newest first. */
      capabilityHistory: (query?: CapabilityHistoryQuery) =>
        http.list<CapabilityHistoryEntry | BlueprintHistoryEntry>('/admin/store/capabilities/history', { ...query }),
      /**
       * Since phase 1a, owner only (403 forbidden.blueprint_owner_only): change the blueprint, or preview it with dry_run.
       * ApiError "blueprint_unchanged" / "blueprint_change_cooldown" (409).
       */
      changeBlueprint: (input: BlueprintChangeInput) =>
        http.post<BlueprintChangePreview | BlueprintChangeApplied>('/admin/store/blueprint', input),
      /**
       * Since wave 2, owner only: accept the platform's terms in force (store.terms_version). Lifts 403 terms_acceptance_required.
       * Another version: ApiError "terms_version_mismatch" (422, errors.current_version).
       * Since 22 November it works whatever the store's status (a suspended store can always accept); a closed store has no pending terms.
       */
      acceptTerms: (version: string) => http.post<TermsAccepted>('/admin/store/terms/accept', { version }),
      /** Since wave 2, owner only: confirm the owner's phone; the trial starts if the store waits for it (trial_status awaiting_phone). */
      ownerPhone: {
        /** Sent by the platform, outside the store's message allowance. ApiError "invalid_phone" (422), "phone_already_verified" (409), otp limits (429). */
        sendCode: (phone: string) => http.post<OwnerPhoneCodeSent>('/admin/store/owner-phone/code', { phone }),
        /** Wrong code: ApiError "otp_invalid" / "otp_expired" (422). */
        verify: (phone: string, code: string) => http.post<OwnerPhoneVerified>('/admin/store/owner-phone/verify', { phone, code }),
      },
      /** Since wave 2, owner only: ask the platform to close the store. Nothing is deleted; after closing the owner can still read and export. */
      closeRequest: {
        /** The open request (null if none) and what the store owes now. */
        get: () => http.get<CloseRequestOverview>('/admin/store/close-request'),
        /** reason 3–500. ApiError "close_request_open" (409). */
        create: (reason: string) => http.post<StoreCloseRequest>('/admin/store/close-request', { reason }),
        /** "I have read what the store still owes." ApiError "no_close_request" (404). */
        acknowledge: () => http.post<StoreCloseRequest>('/admin/store/close-request/acknowledge'),
        /** Changed their mind. ApiError "no_close_request" (404). */
        withdraw: () => http.deleteFor<StoreCloseRequest>('/admin/store/close-request'),
      },
    },

    /** Since wave 2 ("settings"): what is above the plan's limits, until when, and the store's choice of what stays active. */
    overLimit: {
      get: () => http.get<OverLimitDetail>('/admin/billing/over-limit'),
      /**
       * The ids that STAY active (at most the limit). ApiError "not_over_limit" (409), "too_many_kept" / "unknown_items" (422).
       * Since audit wave 3 a store suspended for not paying gets "over_limit_keep_waits" (409): it waits for reactivation (D-20).
       */
      keep: (input: OverLimitKeepInput) => http.post<OverLimitOverview>('/admin/billing/over-limit/keep', input),
    },

    /**
     * Since wave 2: CSV downloads (UTF-8 with BOM, headers in the request's language, money in major units with a currency column,
     * times on the store's clock). Each needs its area's permission; 5 a minute per account (limits.exports). Every download is audited.
     */
    exports: {
      orders: (query?: OrderExportQuery) => http.download('/admin/exports/orders', { ...query }),
      /** Archived customers are left out unless archived is "include" or "only". */
      customers: (query?: CustomerExportQuery) => http.download('/admin/exports/customers', { ...query }),
      products: (query?: ProductExportQuery) => http.download('/admin/exports/products', { ...query }),
    },

    /** Since wave 2 ("customers"): every privacy request of the store, open ones first. */
    privacyRequests: (query?: { status?: PrivacyRequestStatus; type?: PrivacyRequestType; page?: number; per_page?: number }) =>
      http.list<PrivacyRequest>('/admin/privacy-requests', query),

    products: {
      /**
       * Since audit wave 2 archived products are left out unless status is "archived" or include_archived is true;
       * missing_field={key} lists the products a product field applies to that hold no value for it.
       */
      list: (query?: ProductListQuery) => http.list<AdminProduct>('/admin/products', { ...query }),
      get: (id: string) => http.get<AdminProduct>(`/admin/products/${id}`),
      /**
       * idempotencyKey (since audit wave 1): the same key on a retry creates the product once (withIdempotencyKey).
       * Since audit wave 3 a slug the merchant SENDS is kept exactly or refused: ApiError "product_slug_taken" (409,
       * SlugTakenErrors, archived products included); only a slug made from the name gets the next free suffix. Above the plan's
       * product limit → 402 (counted under a lock, so two parallel creates at limit − 1 never both pass).
       */
      create: (input: ProductInput, idempotencyKey?: string) =>
        http.post<AdminProduct>('/admin/products', input, idempotencyHeader(idempotencyKey)),
      /**
       * Tracked stock (since November 20): send stock_adjustment (+5 / −2), or stock_quantity with expected_stock_quantity.
       * ApiError "stock_changed" / "stock_insufficient" (409) carry errors.current_stock_quantity: show it and ask again.
       * Since audit wave 3: send expected_updated_at (the product's updated_at as loaded) to be told when someone saved since:
       * ApiError "product_changed" (409, ProductChangedErrors); a slug change may answer "product_slug_taken" (409).
       */
      update: (id: string, input: Partial<ProductInput>) => http.patch<AdminProduct>(`/admin/products/${id}`, input),
      /** Shorthand: change the stock by a difference, applied to whatever it is at that moment. */
      adjustStock: (id: string, adjustment: number, reason?: string) =>
        http.patch<AdminProduct>(`/admin/products/${id}`, { stock_adjustment: adjustment, stock_reason: reason }),
      /**
       * Since audit wave 2 (D-24) it ARCHIVES the product (never deletes) and answers with it (status "archived", archived_by,
       * archived_note). Archived products do not count in the plan. Archiving an archived one changes nothing.
       */
      delete: (id: string, reason?: string) => http.deleteFor<AdminProduct>(`/admin/products/${id}`, { reason }),
      /**
       * Since audit wave 2: back as a DRAFT (publish it again with update({ status: 'active' })). It takes a place in the plan
       * again: ApiError "plan_limit_reached" (402). Not archived: nothing changes. Takes an Idempotency-Key.
       */
      restore: (id: string, reason?: string, idempotencyKey?: string) =>
        http.post<AdminProduct>(`/admin/products/${id}/restore`, { reason }, idempotencyHeader(idempotencyKey)),
      /** Since audit wave 2: created, status changes, archive and restore, variants archived and back; newest first. */
      history: (id: string, query?: { page?: number; per_page?: number }) =>
        http.list<ProductHistoryEntry>(`/admin/products/${id}/history`, query),
      /** Since audit wave 2: every stock change of the product and its variants (variant_id for one), newest first. */
      stockMovements: (id: string, query?: { variant_id?: string; page?: number; per_page?: number }) =>
        http.list<StockMovement>(`/admin/products/${id}/stock-movements`, query),
    },

    categories: {
      /** Flat list; nest by parent_id. Since audit wave 2 archived categories only with includeArchived. */
      list: (includeArchived = false) => http.get<Category[]>('/admin/categories', { include_archived: includeArchived || undefined }),
      /**
       * template_suffix (since themes phase B): "default", or an active category alternate of the published theme (else 422).
       * Since audit wave 3 a slug sent (create or update) is kept or refused: ApiError "category_slug_taken" (409, SlugTakenErrors).
       */
      create: (input: { name: Translations; slug?: string; parent_id?: string | null; image_url?: string | null; position?: number; is_active?: boolean; template_suffix?: string }) =>
        http.post<Category>('/admin/categories', input),
      update: (id: string, input: Partial<{ name: Translations; slug: string; parent_id: string | null; image_url: string | null; position: number; is_active: boolean; template_suffix: string }>) =>
        http.patch<Category>(`/admin/categories/${id}`, input),
      /**
       * Since audit wave 2 it ARCHIVES the category and answers with it: hidden from shoppers with its whole branch (its
       * sub-categories and products keep it). An archived category cannot be chosen as category_id or parent_id (422
       * fields.category_archived). 409 category_in_use when a custom field applies to it alone.
       */
      delete: (id: string, reason?: string) => http.deleteFor<Category>(`/admin/categories/${id}`, { reason }),
      /** Since audit wave 2: shown again (if its parents are active). Not archived: nothing changes. */
      restore: (id: string, reason?: string) => http.post<Category>(`/admin/categories/${id}/restore`, { reason }),
      /** Since audit wave 2: created, moved, archived, restored; newest first. */
      history: (id: string, query?: { page?: number; per_page?: number }) =>
        http.list<CategoryHistoryEntry>(`/admin/categories/${id}/history`, query),
    },

    customFields: {
      /** Readable by every team member. Changing them needs the "custom_fields" permission. */
      list: (entity?: CustomFieldEntity, includeArchived = false) =>
        http.get<CustomField[]>('/admin/custom-fields', { entity, include_archived: includeArchived ? 1 : undefined }),
      create: (input: CustomFieldInput) => http.post<CustomField>('/admin/custom-fields', input),
      /**
       * entity, key and type cannot be changed. Removing an option that rows still use → ApiError "option_in_use".
       * Since audit wave 2: a required field sent as null / '' / [] → 422; tightening the rules, making it required or widening a
       * required field's categories while stored rows would break it → ApiError "rules_violated_by_existing" (409,
       * RulesViolatedErrors): show the counts, then send again with confirmExistingViolations.
       */
      update: (id: string, input: Partial<Omit<CustomFieldInput, 'entity' | 'key' | 'type'>>, confirmExistingViolations = false) =>
        http.patch<CustomField>(`/admin/custom-fields/${id}`, confirmExistingViolations ? { ...input, confirm_existing_violations: true } : input),
      /** Hides the field everywhere but keeps the stored values. Reversible. Since audit wave 2 answers with the archived field (archived_by, archived_note). */
      archive: (id: string, reason?: string) => http.deleteFor<CustomField>(`/admin/custom-fields/${id}`, { reason }),
      /**
       * Since audit wave 2 the stored values are checked against the field as it is now: rows that break its rules and, for a
       * REQUIRED field, rows (in its categories) with no value → ApiError "rules_violated_by_existing" (409,
       * RulesViolatedErrors with violations.rules / violations.required_missing and, for product fields, missing_filter).
       * Send again with confirm_existing_violations: true to restore anyway (the counts are kept on its history).
       * Above the plan's limit → 402 plan_limit_reached.
       */
      restore: (id: string, input: CustomFieldRestoreInput = {}) => http.post<CustomField>(`/admin/custom-fields/${id}/restore`, input),
      /** Since audit wave 2: created, updated (from / to), archived, restored; newest first. */
      history: (id: string, query?: { page?: number; per_page?: number }) =>
        http.list<CustomFieldHistoryEntry>(`/admin/custom-fields/${id}/history`, query),
      // There is no permanent delete: since 22 November ?force=1 answers ApiError "custom_field_purge_not_allowed" (422). Archive instead.
    },

    orders: {
      /**
       * customer_id lists one customer's orders; requires_review=true lists the flagged ones;
       * needs_closing=true lists the ones left at "shipped" for too long; close_reason filters cancelled / returned orders by why.
       * refund_status / refund_overdue=true (since November 20): money owed back, and owed for longer than settings.orders.refund_overdue_days.
       * return_status (since wave 2): none | partial | full (any other value → 422).
       */
      list: (query?: { search?: string; status?: OrderStatus; payment_status?: PaymentStatus; source?: OrderSource; customer_id?: string; requires_review?: boolean; needs_closing?: boolean; close_reason?: CloseReason; refund_status?: RefundStatus; refund_overdue?: boolean; return_status?: ReturnStatus; confirmation_status?: ConfirmationStatus; from?: string; to?: string; page?: number; per_page?: number }) =>
        http.list<AdminOrder>('/admin/orders', query),
      get: (id: string) => http.get<AdminOrder>(`/admin/orders/${id}`),
      /**
       * An order taken in chat or by phone. Set input.source to the channel.
       * prepaid_*: a deposit or full payment already received; needs the "payments" permission since November 20 and goes on
       * the order's money record. manual_discount_amount / shipping_amount:
       * a price agreed by hand; these two need the "pricing" permission (ApiError "forbidden" without it).
       * shipping_amount is ignored when nothing in the order ships. use_credit: pay from the customer's store
       * credit; needs the "loyalty" permission (ApiError "forbidden" without it).
       * ApiError "order_limit_reached" (402, only under the block_all policy): errors is OrderLimitReachedErrors
       * ({ limit, used, policy }): explain it and link to the billing page.
       */
      create: (input: AdminOrderInput, idempotencyKey = newIdempotencyKey()) =>
        http.post<AdminOrder>('/admin/orders', input, { 'Idempotency-Key': idempotencyKey }),
      /**
       * internal_notes at any time. customer_name, shipping_address and the prepayment (prepaid_amount / prepaid_method /
       * prepaid_note) only until the order ships: afterwards ApiError "order_not_editable".
       * Since audit wave 3 notes is gone: the team edits internal_notes only; the customer's customer_notes stays theirs.
       */
      update: (id: string, input: OrderUpdateInput) => http.patch<AdminOrder>(`/admin/orders/${id}`, input),
      /** Since audit wave 3 the team's own note (internal_notes); recorded in the order's corrections. */
      updateNotes: (id: string, internalNotes: string | null) =>
        http.patch<AdminOrder>(`/admin/orders/${id}`, { internal_notes: internalNotes }),
      /**
       * Totals and stock problems for the "new order" form, before saving. Same pricing as the storefront.
       * manualDiscountAmount / shippingAmount need the "pricing" permission: leave them out for staff without it.
       * Since audit wave 3: customerPhone + useCredit previews paying from that customer's credit (needs "loyalty", ApiError
       * "forbidden" 403 without it); credit_amount and credit_balance are then what placing will take.
       */
      quote: (items: CartLine[], options: { couponCode?: string; manualDiscountAmount?: number; shippingAmount?: number; customerPhone?: string; useCredit?: boolean; region?: string } = {}) =>
        http.post<Quote>('/admin/orders/quote', {
          items,
          shipping_address: options.region ? { region: options.region } : undefined,
          coupon_code: options.couponCode,
          manual_discount_amount: options.manualDiscountAmount,
          shipping_amount: options.shippingAmount,
          customer: options.customerPhone ? { phone: options.customerPhone } : undefined,
          use_credit: options.useCredit || undefined,
        }),
      /**
       * `status` must be one of order.allowed_transitions.
       * `reason`: for cancelled / returned, why — REQUIRED since wave 2 (422 without). It decides whether the order counts against the customer's delivery risk.
       * Since November 20: delivered → returned after the return window: ApiError "return_window_passed" (409, ReturnWindowPassedErrors);
       * confirmed past the monthly allowance under a blocking policy: ApiError "order_limit_reached" (402).
       */
      setStatus: (id: string, status: OrderStatus, note?: string, reason?: ChoosableCloseReason, idempotencyKey?: string, restock?: boolean) =>
        http.post<AdminOrder>(`/admin/orders/${id}/status`, { status, note, reason, restock }, idempotencyHeader(idempotencyKey)),
      /**
       * Since audit wave 2: mark it returned — `restock` is REQUIRED for status "returned" (422 without): ask "put the pieces
       * back in stock?". The pieces can still be put back later with restockReturn().
       */
      markReturned: (id: string, reason: ChoosableCloseReason, restock: boolean, note?: string, idempotencyKey?: string) =>
        http.post<AdminOrder>(`/admin/orders/${id}/status`, { status: 'returned', reason, restock, note }, idempotencyHeader(idempotencyKey)),
      /**
       * Since audit wave 2: put a return's pieces back in stock later, once (when it was recorded with restock false, or the
       * order was marked returned before restock was asked). Show it only while return.can_restock. Takes an Idempotency-Key.
       * ApiError "return_already_restocked" / "return_nothing_to_restock" (409); a return of another order → 404.
       */
      restockReturn: (id: string, returnId: string, idempotencyKey?: string) =>
        http.post<OrderReturnRestocked>(`/admin/orders/${id}/returns/${returnId}/restock`, {}, idempotencyHeader(idempotencyKey)),
      /**
       * Since wave 2: some (or all) pieces of a delivered order came back, within the return window. The last pieces make it "returned".
       * ApiError "return_not_allowed" / "return_window_passed" (409), "return_lines_invalid" (422, ReturnLinesInvalidErrors).
       */
      returnGoods: (id: string, input: OrderReturnInput, idempotencyKey?: string) =>
        http.post<OrderReturnRecorded>(`/admin/orders/${id}/returns`, input, idempotencyHeader(idempotencyKey)),
      /**
       * Since wave 2: pieces come back and other goods go out in a new, linked order. difference says who pays whom.
       * The same errors as returnGoods; "store_winding_down" (409) while the store winds down.
       */
      exchange: (id: string, input: OrderExchangeInput, idempotencyKey?: string) =>
        http.post<OrderExchangeRecorded>(`/admin/orders/${id}/exchange`, input, idempotencyHeader(idempotencyKey)),
      /** The order's money record (needs "orders"), oldest first, with where its money stands. */
      payments: (id: string) => http.get<OrderMoney>(`/admin/orders/${id}/payments`),
      /**
       * Money received (until the order ships, or since 22 November on a delivered order while due_amount > 0: the cash after an
       * automatic delivery, recorded on_delivery with a payment_collected timeline entry; at most due_amount) or refunded (at most
       * refund_outstanding_amount). Needs "orders" and "payments". ApiError "payment_not_allowed" (409, errors: { status,
       * due_amount }), "payment_exceeds_due" / "refund_exceeds_due" (422).
       */
      recordPayment: (id: string, input: OrderPaymentInput, idempotencyKey?: string) =>
        http.post<OrderPaymentRecorded>(`/admin/orders/${id}/payments`, input, idempotencyHeader(idempotencyKey)),
      /**
       * Cancel a line recorded by mistake, saying why (up to 500 characters). ApiError "payment_already_reversed" /
       * "payment_not_reversible" (409; since 22 November also every line with method "exchange", errors.reference).
       */
      reversePayment: (id: string, paymentId: string, reason: string, idempotencyKey?: string) =>
        http.post<OrderPaymentRecorded>(`/admin/orders/${id}/payments/${paymentId}/reverse`, { reason }, idempotencyHeader(idempotencyKey)),
    },

    /** The store's plan, what it gives, and how much of it is used. */
    billing: () => http.get<Billing>('/admin/billing'),

    /** What the store owes the platform, and changing its plan. */
    subscription: {
      invoices: (query?: { status?: InvoiceStatus; page?: number; per_page?: number }) => http.list<Invoice>('/admin/billing/invoices', query),
      invoice: (id: string) => http.get<Invoice>(`/admin/billing/invoices/${id}`),
      /** "I transferred it": the invoice stays open until the platform confirms. amount (optional): what was sent, in minor units. */
      claimPayment: (id: string, input: { reference: string; note?: string; amount?: number }) =>
        http.post<Invoice>(`/admin/billing/invoices/${id}/claim`, input),
      /** What changing to this plan would cost and when it would happen. */
      previewChange: (plan: string) => http.get<PlanChangeQuote>('/admin/billing/plan-change', { plan }),
      /** Owner only. An upgrade comes back with an invoice and starts when that is paid. */
      changePlan: (plan: string) => http.post<PlanChangeResult>('/admin/billing/plan-change', { plan }),
      /** Owner only. Withdraw a change that has not happened yet. The API answers with the subscription; this helper does not return it: reload billing() afterwards. */
      cancelChange: () => http.delete('/admin/billing/plan-change'),
    },

    customers: {
      /** search matches name, email, or the phone in any form it is typed. */
      /** archived (since wave 2): exclude (default) · include · only. */
      list: (query?: { search?: string; status?: CustomerStatus; tag?: string; cod_risk?: CodRisk; marketing_consent?: boolean; archived?: ArchivedFilter; page?: number; per_page?: number }) =>
        http.list<Customer>('/admin/customers', query),
      /** With addresses. A merged or archived record opens too (since wave 2; read-only when merged). */
      get: (id: string) => http.get<Customer>(`/admin/customers/${id}`),
      /** A customer with no order yet. A phone that already exists → validation error on "phone". */
      create: (input: CustomerInput) => http.post<Customer>('/admin/customers', input),
      /**
       * The phone cannot be changed. custom_fields is merged: send only the keys that change. tags replaces the list.
       * trusted: true marks the customer as known to the merchant: their cod_risk is then always "low".
       */
      update: (id: string, input: CustomerUpdateInput) =>
        http.patch<Customer>(`/admin/customers/${id}`, input),
      /**
       * Moves the other record's orders, addresses and tags into `id`. Since wave 2 the other record is kept, archived as merged and
       * read-only (merged_into_id = id). Cannot be undone. A merged record on either side: ApiError "customer_merged" (409).
       */
      merge: (id: string, sourceId: string) =>
        http.post<Customer>(`/admin/customers/${id}/merge`, { source_id: sourceId }),
      /**
       * Since audit wave 2: bring back a customer archived for an erase request (reason required, up to 500). Marketing stays
       * off (marketing_consent_lock stays erase_request: only the shopper can switch it on). ApiError "customer_not_archived" /
       * "customer_merged" (409).
       */
      unarchive: (id: string, reason: string) => http.post<Customer>(`/admin/customers/${id}/unarchive`, { reason }),
      /** Since audit wave 2: every change of the record (status, trust, archive and back, merge, marketing lock, details), newest first. */
      history: (id: string, query?: { page?: number; per_page?: number }) =>
        http.list<CustomerHistoryEntry>(`/admin/customers/${id}/history`, query),
      /** Since wave 2: privacy without deletion. Handling an erase request turns marketing off and archives the customer. */
      privacy: {
        requests: (id: string) => http.get<PrivacyRequest[]>(`/admin/customers/${id}/privacy-requests`),
        record: (id: string, input: PrivacyRequestInput) => http.post<PrivacyRequest>(`/admin/customers/${id}/privacy-requests`, input),
        /** Does what it asks, then marks it handled. ApiError "privacy_request_handled" (409). */
        handle: (id: string, requestId: string, note?: string | null) =>
          http.post<PrivacyRequest>(`/admin/customers/${id}/privacy-requests/${requestId}/handle`, { note }),
        /** Every consent change, newest first (append-only). */
        consentHistory: (id: string) => http.get<ConsentChange[]>(`/admin/customers/${id}/consent-history`),
        /** Everything stored about the customer, as JSON (for an access request). Audited. */
        export: (id: string) => http.get<CustomerPrivacyExport>(`/admin/customers/${id}/privacy-export`),
      },
      credit: (id: string, query?: { page?: number; per_page?: number }) => http.list<CreditEntry>(`/admin/customers/${id}/credit`, query),
      points: (id: string, query?: { page?: number; per_page?: number }) => http.list<PointEntry>(`/admin/customers/${id}/points`, query),
      /** Needs the "loyalty" permission. Negative removes. The note is shown to the customer. Adding settles any debt first (credit_debt / points_debt). */
      adjustCredit: (id: string, amount: number, note: string) =>
        http.post<CreditAdjusted>(`/admin/customers/${id}/credit`, { amount, note }),
      adjustPoints: (id: string, points: number, note: string) =>
        http.post<PointsAdjusted>(`/admin/customers/${id}/points`, { points, note }),
      referrals: (query?: { status?: ReferralStatus; referrer_id?: string; page?: number; per_page?: number }) =>
        http.list<Referral>('/admin/referrals', query),
      /**
       * .xlsx or .csv, up to 2 MB / 5000 rows; first row = column names (name + phone required;
       * email, notes, tags optional; English or Arabic). Call with dryRun first and show the report.
       */
      import: (file: File, dryRun: boolean) => {
        const form = new FormData();
        form.append('file', file);
        form.append('dry_run', dryRun ? '1' : '0');
        return http.post<CustomerImportReport>('/admin/customers/import', form);
      },
      /**
       * Since deployment phase 0: a real import keeps the spreadsheet (report.file: kept, with a signed url until expires_at).
       * The kept files, newest first (never deleted), and a fresh signed link to one when the old one has expired
       * (opening an expired link: 403 forbidden.signed_url_expired). Open the url directly in the browser (GET /files/{path},
       * outside /api, no token needed: the signature is the key). Each new link is recorded in the store's audit log.
       */
      importFiles: {
        list: (query?: { page?: number; per_page?: number }) => http.list<CustomerImportFile>('/admin/customers/import-files', query),
        link: (id: string) => http.post<PrivateFileLink>(`/admin/customers/import-files/${id}/link`),
      },

      addresses: {
        list: (customerId: string) => http.get<CustomerAddress[]>(`/admin/customers/${customerId}/addresses`),
        create: (customerId: string, input: Omit<CustomerAddress, 'id' | 'last_used_at' | 'is_default'> & { is_default?: boolean }) =>
          http.post<CustomerAddress>(`/admin/customers/${customerId}/addresses`, input),
        /**
         * Since audit wave 2: changing the label or the place archives the old address and answers with a NEW one (a new id):
         * replace the id you hold. Only is_default changes the address in place.
         */
        update: (customerId: string, addressId: string, input: Partial<Omit<CustomerAddress, 'id' | 'last_used_at'>>) =>
          http.patch<CustomerAddress>(`/admin/customers/${customerId}/addresses/${addressId}`, input),
        /** Since wave 2 it archives, never deletes ("Address removed."): out of the address book, kept with who removed it. */
        delete: (customerId: string, addressId: string) => http.delete(`/admin/customers/${customerId}/addresses/${addressId}`),
      },
    },

    /** Since phase 1a (F-4): permission "shipping" and capability shipping_zones (ApiError "capability_off" 409 otherwise). */
    shipping: {
      zones: (status?: 'active' | 'archived' | 'all') => http.get<ShippingZoneList>('/admin/shipping/zones', { status }),
      /** ApiError "shipping_region_taken" / "shipping_zones_limit_reached" (409), "shipping_region_invalid" (422). */
      createZone: (input: ShippingZoneInput) => http.post<ShippingZone>('/admin/shipping/zones', input),
      updateZone: (id: string, input: ShippingZoneInput) => http.patch<ShippingZone>(`/admin/shipping/zones/${id}`, input),
      archiveZone: (id: string, reason: string) => http.post<ShippingZone>(`/admin/shipping/zones/${id}/archive`, { reason }),
      restoreZone: (id: string, reason: string) => http.post<ShippingZone>(`/admin/shipping/zones/${id}/restore`, { reason }),
    },

    coupons: {
      /** archived (since audit wave 2): exclude (default) · only · include. */
      list: (query?: { archived?: ArchivedFilter; page?: number; per_page?: number }) => http.list<Coupon>('/admin/coupons', query),
      /** max_uses_per_customer and first_order_only since wave 2; a winding-down store answers ApiError "store_winding_down" (409). */
      create: (input: CouponInput) => http.post<Coupon>('/admin/coupons', input),
      /**
       * Since audit wave 2: an archived coupon → ApiError "coupon_archived" (409). Switching is_active alone works without the
       * coupons feature (other fields: 402).
       */
      update: (id: string, input: Partial<CouponInput>) => http.patch<Coupon>(`/admin/coupons/${id}`, input),
      /**
       * Since audit wave 2 (D-07) it ARCHIVES the coupon (is_active false, archive_status "archived") and answers with it. Its
       * code stays reserved: creating it again → 422 fields.coupon_code_archived. At checkout it is "not found".
       */
      delete: (id: string) => http.deleteFor<Coupon>(`/admin/coupons/${id}`),
    },

    /**
     * Product reviews. Needs the "reviews" permission. A customer's review can be published, rejected,
     * hidden and answered, never edited or deleted (ApiError "review_not_yours").
     */
    reviews: {
      /** Newest first. The "waiting" tab is list({ status: 'pending' }); its badge is dashboard().reviews_pending. */
      list: (query?: AdminReviewFilters) => http.list<AdminReview>('/admin/reviews', query),
      /** With the reports (reason, note, date). */
      get: (id: string) => http.get<AdminReview>(`/admin/reviews/${id}`),
      /**
       * Enter a review the store received elsewhere. Published at once, shown as "added by the store",
       * never a verified purchase. photos: the "path" values returned by uploadImage (not the url).
       */
      create: (input: AdminReviewInput) => http.post<AdminReview>('/admin/reviews', input),
      /** Only a review the store entered itself (source "merchant"). photos, when sent, replaces the list. */
      update: (id: string, input: AdminReviewUpdateInput) => http.patch<AdminReview>(`/admin/reviews/${id}`, input),
      /**
       * Only a review the store entered itself. Since audit wave 2 (D-06) it is ARCHIVED (archive.reason discarded_by_store),
       * never deleted, photos kept; list({ archived: 'only' }) shows it. The answer carries no data.
       */
      delete: (id: string) => http.delete(`/admin/reviews/${id}`),
      /** From pending, rejected or hidden. Otherwise ApiError "invalid_review_status". Gives the reward points if any. */
      publish: (id: string) => http.post<AdminReview>(`/admin/reviews/${id}/publish`),
      /** A pending review only. The reason (3–300 characters) is required: it stays on the review and in the audit log. */
      reject: (id: string, reason: string) => http.post<AdminReview>(`/admin/reviews/${id}/reject`, { reason }),
      /** A published review only. The reason (3–300 characters) is required. */
      hide: (id: string, reason: string) => http.post<AdminReview>(`/admin/reviews/${id}/hide`, { reason }),
      /** The store's one public answer (1–2000 characters); sending again replaces it. The customer gets an email if they have one. */
      reply: (id: string, body: string) => http.put<AdminReview>(`/admin/reviews/${id}/reply`, { body }),
      removeReply: (id: string) => http.deleteFor<AdminReview>(`/admin/reviews/${id}/reply`),
    },

    /**
     * jpg / png / webp, up to 4 MB and 6000 px a side. Put the returned url in product.images,
     * category.image_url, branding.logo_url or an "image" custom field. Those fields accept
     * only https URLs (or URLs returned here). Since November 20 the answer is also the media item
     * (id …): theme settings point at it by id ({ mediaId: id }), never by url.
     * Needs "products", "settings" or "themes".
     */
    uploadImage: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return http.post<MediaUpload>('/admin/media', form);
    },

    /**
     * The media library (since November 20): every uploaded image with an id. Needs "products", "settings" or "themes".
     * Nothing is deleted: archive takes an image out of the default list; a theme still pointing at it shows a fallback.
     * Archiving an archived image (or restoring an active one): ApiError "media_state" (409).
     */
    media: {
      /** Newest first; status active by default; search looks in the alt text of either language. */
      list: (query?: MediaQuery) => http.list<MediaAsset>('/admin/media', query),
      /** With its history (uploaded, alt_changed, archived, restored). */
      get: (id: string) => http.get<MediaAssetDetail>(`/admin/media/${id}`),
      /** The alt text, in either language or both. */
      updateAlt: (id: string, alt: MediaAltInput['alt']) => http.patch<MediaAsset>(`/admin/media/${id}`, { alt }),
      archive: (id: string) => http.post<MediaAsset>(`/admin/media/${id}/archive`),
      restore: (id: string) => http.post<MediaAsset>(`/admin/media/${id}/restore`),
    },

    /**
     * Design (since November 20, themes phase A). Needs "themes". The catalogue of templates, the store's theme library
     * (one published, the others unpublished or archived; nothing is deleted) and each theme's settings.
     */
    themeCatalog: {
      /**
       * Published templates with a released version. Since phase C: filtered (pricing, tag, search), sorted (featured: the
       * default first, then free before paid; newest; name) and paged (themes.catalog_per_page, 24, by default; up to
       * themes.max_per_page, 100); each with the store's license_status, addable and add_blocked_reason; since phase D also
       * license (the open licence or null), purchasable and purchase_blocked_reason; meta.library { used, limit } against the plan.
       */
      list: (query?: ThemeCatalogQuery) => http.listWithMeta<ThemeCatalogEntry, ThemeCatalogListMeta>('/admin/theme-catalog', query),
      /** With its released versions (newest first) and the sections (named in both languages), setting groups and presets of the latest one. */
      get: (key: string) => http.get<ThemeCatalogDetail>(`/admin/theme-catalog/${key}`),
      /**
       * Since phase C: a preview token for a released version (the latest, or input.version) before adding it. The storefront
       * then shows the version's defaults with the store's own products, categories and published pages (preview_kind
       * catalog_version). Nothing is added to the library. Not in the catalogue: 404, or 409 theme_not_available.
       */
      previewToken: (key: string, input: CatalogPreviewTokenInput = {}) =>
        http.post<CatalogPreviewToken>(`/admin/theme-catalog/${key}/preview-token`, input),
      /** Since phase C: the catalogue preview tokens this store issued for the template's versions, newest first, by status. */
      previewTokens: (key: string, query?: PreviewTokenQuery) =>
        http.listWithMeta<PreviewTokenRecord, PreviewTokenListMeta>(`/admin/theme-catalog/${key}/preview-tokens`, query),
      /** Since phase C: it stops working at once (401 reason revoked). reason 3–500; a second time: 409 preview_token_already_revoked. */
      revokePreviewToken: (key: string, tokenId: string, reason: string) =>
        http.post<PreviewTokenRecord>(`/admin/theme-catalog/${key}/preview-tokens/${tokenId}/revoke`, { reason }),
    },

    /**
     * Paid templates' licences (since themes phase D). Reading needs "themes"; buying and cancelling are the store owner's
     * alone (ApiError "owner_only", 403). Paying goes through the store's invoices: subscription.claimPayment(invoice.id, …).
     */
    themeLicenses: {
      /** Every licence, newest first, each with its history; status and theme (a key) filter; paged. */
      list: (query?: ThemeLicenseQuery) => http.list<ThemeLicense>('/admin/theme-licenses', query),
      /** The licence with its history, and for a purchase its invoice in full (with pay while unpaid). */
      get: (id: string) => http.get<ThemeLicenseDetail>(`/admin/theme-licenses/${id}`),
      /**
       * Ask to buy: a pending_payment licence and an immediate invoice (kind theme_license, due in billing.due_days). Paid in
       * full, the licence becomes active and the store's trial themes on the template become licensed. Unpaid past its due
       * date, the request lapses (cancelled, the invoice voided). ApiError "owner_only" (403), "billing_overdue",
       * "theme_not_purchasable", "theme_not_available", "license_already_active", "license_request_open" (409).
       */
      buy: (themeKey: string) => http.post<ThemeLicenseDetail>('/admin/theme-licenses', { theme_key: themeKey }),
      /**
       * Withdraw a request still waiting for payment (reason optional, up to 500): cancelled, its invoice voided. ApiError
       * "license_not_pending" (409); "payment_being_confirmed" (409) while a reported transfer is looked into or part was paid.
       */
      cancel: (id: string, reason?: string) => http.post<ThemeLicenseDetail>(`/admin/theme-licenses/${id}/cancel`, { reason }),
    },

    themes: {
      /** meta: { limit (null = none), used }: themes outside the archive against the plan's max_store_themes. */
      list: (query?: StoreThemeQuery) => http.listWithInfo<StoreTheme, StoreThemeListMeta>('/admin/themes', query),
      /** With its history (events) and every time it was published. */
      get: (id: string) => http.get<StoreThemeDetail>(`/admin/themes/${id}`),
      /**
       * Add a template to the library: unpublished, on its latest version, with its default settings. A paid template is
       * added as a trial (license_status trial). Full library: ApiError "theme_library_full" (402); not in the catalogue:
       * "theme_not_available" (409).
       */
      add: (themeKey: string, name?: string) => http.post<StoreTheme>('/admin/themes', { theme_key: themeKey, name }),
      /** A full unpublished copy (name defaults to "Copy of …"). 402 theme_library_full; 409 theme_is_archived. */
      duplicate: (id: string, name?: string) => http.post<StoreTheme>(`/admin/themes/${id}/duplicate`, { name }),
      /** 1–80 characters. */
      rename: (id: string, name: string) => http.patch<StoreTheme>(`/admin/themes/${id}`, { name }),
      /**
       * Replaces the published theme at once (the old one stays in the library, unpublished) and tells the storefront to
       * refresh. A trial: ApiError "theme_license_required" (402); archived: "theme_is_archived"; already published: "theme_is_published".
       * Since phase C: when products, categories or pages ask for alternates this theme lacks, ApiError "theme_missing_alternates"
       * (409, errors.missing [{ type, suffix, count }]); show them, then call again with confirm_fallback: true.
       */
      publish: (id: string, input: StoreThemePublishInput | string = {}) =>
        http.post<StoreTheme>(`/admin/themes/${id}/publish`, typeof input === 'string' ? { note: input } : input),
      /** Not the published one (409 theme_is_published). Archived themes do not count toward the plan's limit. */
      archive: (id: string) => http.post<StoreTheme>(`/admin/themes/${id}/archive`),
      /** Back to unpublished if the plan has room (402 theme_library_full); 409 theme_not_archived. */
      restore: (id: string) => http.post<StoreTheme>(`/admin/themes/${id}/restore`),
      /** The form (groups, presets), the draft, the published values and the images they point at. */
      settings: (id: string) => http.get<ThemeSettingsScreen>(`/admin/themes/${id}/settings`),
      /**
       * Save the draft (a "saved" revision); the storefront still shows the published values. Fields left out keep their
       * draft value. 422 theme_document_invalid / theme_reference_invalid with the problems by path ("settings.logo").
       */
      saveSettings: (id: string, input: ThemeSettingsInput) => http.put<ThemeSettingsScreen>(`/admin/themes/${id}/settings`, input),
      /** The draft becomes the published values; on the published theme the storefront shows them at once. */
      publishSettings: (id: string, note?: string) => http.post<ThemeSettingsScreen>(`/admin/themes/${id}/settings/publish`, { note }),

      /**
       * Page templates (since phase B): the default of every type and the alternates (product.offer). meta says whether the
       * plan allows alternates (alternate_templates) and for which types (product, category, page).
       */
      templates: {
        list: (themeId: string, query?: { status?: ThemeTemplateStatus | 'all' }) =>
          http.listWithInfo<ThemeTemplateSummary, ThemeTemplateListMeta>(`/admin/themes/${themeId}/templates`, query),
        /**
         * A new alternate, published at once as a copy of the type's default (or of copy_from_template_id), so products can
         * point at it. 402 feature_not_in_plan (alternate_templates); 409 template_suffix_taken (errors.template_id, status).
         */
        create: (themeId: string, input: ThemeTemplateInput) => http.post<ThemeTemplateDetail>(`/admin/themes/${themeId}/templates`, input),
        /** The draft and published documents, the last revision, and for the editor the sections, blocks, locked sections and limits. */
        get: (themeId: string, templateId: string) => http.get<ThemeTemplateDetail>(`/admin/themes/${themeId}/templates/${templateId}`),
        /**
         * Save the draft (a "saved" revision); the storefront still shows the published one. 422 theme_document_invalid /
         * theme_reference_invalid by path; 409 template_is_archived / theme_is_archived.
         */
        save: (themeId: string, templateId: string, input: ThemeTemplateSaveInput) =>
          http.put<ThemeTemplateDetail>(`/admin/themes/${themeId}/templates/${templateId}`, input),
        /** The draft, checked again, becomes the published revision; on the published theme the storefront is told to refresh. */
        publish: (themeId: string, templateId: string, note?: string) =>
          http.post<ThemeTemplateDetail>(`/admin/themes/${themeId}/templates/${templateId}/publish`, { note }),
        /** Alternates only (409 template_is_default). falls_back lists the products, categories or pages now shown with the default. */
        archive: (themeId: string, templateId: string) =>
          http.post<ThemeTemplateArchived>(`/admin/themes/${themeId}/templates/${templateId}/archive`),
        /** 402 feature_not_in_plan; 409 template_not_archived. */
        restore: (themeId: string, templateId: string) =>
          http.post<ThemeTemplateDetail>(`/admin/themes/${themeId}/templates/${templateId}/restore`),
      },

      /**
       * Revisions of the settings and of every template (since phase B), newest first. status active by default; beyond
       * themes.revisions_kept per target the oldest move to archived (still listed with status "archived", still restorable).
       */
      revisions: {
        list: (themeId: string, query?: ThemeRevisionQuery) =>
          http.listWithMeta<ThemeRevision, ThemeRevisionListMeta>(`/admin/themes/${themeId}/revisions`, query),
        /** With its full document and images, to preview before rolling back. */
        get: (themeId: string, revisionId: string) => http.get<ThemeRevision>(`/admin/themes/${themeId}/revisions/${revisionId}`),
        /** Its document becomes the draft (a new "restored" revision). Nothing is published: publish the usual way. */
        restore: (themeId: string, revisionId: string, note?: string) =>
          http.post<ThemeRevision>(`/admin/themes/${themeId}/revisions/${revisionId}/restore`, { note }),
      },

      /**
       * A short-lived preview token for this theme (published, unpublished or a trial; not archived: 409 theme_is_archived).
       * Open the storefront with ?preview_token=… once; the storefront keeps it in a preview-only cookie (section 20.15).
       */
      previewToken: (themeId: string) => http.post<PreviewToken>(`/admin/themes/${themeId}/preview-token`),
      /** Since phase C: every token issued for this theme, newest first, with its status (active, expired, revoked) and who issued it. */
      previewTokens: (themeId: string, query?: PreviewTokenQuery) =>
        http.listWithMeta<PreviewTokenRecord, PreviewTokenListMeta>(`/admin/themes/${themeId}/preview-tokens`, query),
      /** Since phase C: ends it at once (401 reason revoked), with a reason (3–500); once only (409 preview_token_already_revoked). */
      revokePreviewToken: (themeId: string, tokenId: string, reason: string) =>
        http.post<PreviewTokenRecord>(`/admin/themes/${themeId}/preview-tokens/${tokenId}/revoke`, { reason }),
      /**
       * Since phase E: the newer released versions of the theme's template (newest first, with changelog and chain), where an
       * update without a version goes (latest_version), update_blocked_reason (none, no_newer_version, no_migration_path,
       * license_required, library_full), license, library and the updates already made (reports).
       */
      updates: (themeId: string) => http.get<ThemeUpdates>(`/admin/themes/${themeId}/updates`),
      /**
       * Since phase E: a NEW unpublished theme on the newer version (the theme updated stays as it was), with its settings and
       * every page template carried, and the migration report. dry_run: true = the report alone, nothing made (licence and
       * library not checked: read update_blocked_reason). 402 theme_license_required, theme_library_full; 409 theme_no_newer_version,
       * theme_migration_missing, theme_is_archived; 422 theme_document_invalid.
       */
      update: (themeId: string, input: ThemeUpdateInput = {}) => http.post<ThemeUpdateResult>(`/admin/themes/${themeId}/update`, input),
      /** Since phase E: one update's report, from the theme updated or the theme it made (404 otherwise). */
      updateReport: (themeId: string, reportId: string) =>
        http.get<ThemeUpdateReport>(`/admin/themes/${themeId}/update-reports/${reportId}`),
    },

    /**
     * Free-form pages (since themes phase B). Needs "themes". Drafts, published, archived; nothing is deleted. meta: { limit,
     * used } against the plan's max_pages. 402 plan_limit_reached (create, restore); 409 page_slug_taken; 422 page_slug_reserved.
     */
    pages: {
      list: (query?: StorePageQuery) => http.listWithMeta<StorePage, StorePageListMeta>('/admin/pages', query),
      /** With every change (events). */
      get: (id: string) => http.get<StorePageDetail>(`/admin/pages/${id}`),
      /** A draft. */
      create: (input: StorePageInput) => http.post<StorePage>('/admin/pages', input),
      /** Fields left out stay. An archived page: 409 page_is_archived. A published page changes on the storefront at once. */
      update: (id: string, input: Partial<StorePageInput>) => http.patch<StorePage>(`/admin/pages/${id}`, input),
      /** 409 page_state (already published). */
      publish: (id: string) => http.post<StorePage>(`/admin/pages/${id}/publish`),
      /** Back to a draft; 409 page_state (a draft). */
      unpublish: (id: string) => http.post<StorePage>(`/admin/pages/${id}/unpublish`),
      /** Off the storefront and out of the plan's count; the slug stays taken. */
      archive: (id: string) => http.post<StorePage>(`/admin/pages/${id}/archive`),
      /** Back as a draft, if the plan has room. */
      restore: (id: string) => http.post<StorePage>(`/admin/pages/${id}/restore`),
    },

    /**
     * The store's cache-refresh notifications to its storefront (since themes phase B). Needs "themes". meta.configured false =
     * no revalidate address or secret on the platform (every one skipped_not_configured). retry: a failed one only (409
     * notification_not_failed); its attempts start again and the resend is recorded.
     */
    storefrontNotifications: {
      list: (query?: StorefrontNotificationQuery) =>
        http.listWithMeta<StorefrontNotification, StorefrontNotificationListMeta>('/admin/storefront-notifications', query),
      retry: (id: string) => http.post<StorefrontNotification>(`/admin/storefront-notifications/${id}/retry`),
    },
  };
}

// ── Storefront ──────────────────────────────────────────────────────────

export function createStorefrontApi(options: {
  baseUrl: string;
  /** The store slug ("demo") or the host the storefront is served on ("shop.example.com"). */
  store: string;
  locale?: ClientOptions['locale'];
  /** The signed-in shopper's token, if any. It is a different token from the dashboard's and only works in this store. */
  getCustomerToken?: () => string | null;
  /**
   * Sent as X-Device-Id (since November 20): orders, codes, shopper sign-in and reviews are limited per device and per
   * phone number instead of per IP. Generate it once and keep it (getOrCreateDeviceId does both). Defaults to getOrCreateDeviceId().
   */
  deviceId?: string | (() => string | null);
  /**
   * Since themes phase B: a preview token (from the dashboard's admin.themes.previewToken), sent as X-Preview-Token to
   * theme, render and page. Read it from the preview-only cookie; return null outside a preview. Since phase C also a
   * catalogue preview token (admin.themeCatalog.previewToken): the answers then carry preview_kind "catalog_version".
   */
  previewToken?: () => string | null;
}) {
  const deviceId = () => (typeof options.deviceId === 'function' ? options.deviceId() : options.deviceId ?? getOrCreateDeviceId());

  const http = createClient({
    baseUrl: options.baseUrl,
    locale: options.locale,
    headers: () => {
      const token = options.getCustomerToken?.();
      return { 'X-Store': options.store, 'X-Device-Id': deviceId(), Authorization: token ? `Bearer ${token}` : null, 'X-Preview-Token': options.previewToken?.() ?? null };
    },
  });

  type AddressInput = Omit<CustomerAddress, 'id' | 'last_used_at' | 'is_default'> & { is_default?: boolean };

  return {
    /**
     * Proving a phone number. A code is a paid message, so it is only used to sign up, to reset a
     * password, and for guest checkout when the store asks; signing in uses the password.
     */
    otp: {
      /**
       * ApiError "otp_too_soon" carries errors.retry_after seconds. Since wave 2 also "message_allowance_reached" (402) and
       * "store_email_unverified" (403): show a generic "we cannot send the code right now, try later".
       */
      request: (phone: string) => http.post<OtpSent>('/storefront/otp/request', { phone }),
      /** Returns the proof to pass to register / resetPassword / placeOrder. */
      verify: (phone: string, code: string) => http.post<PhoneProof>('/storefront/otp/verify', { phone, code }),
    },

    auth: {
      /** After otp.verify said has_account: false. */
      register: (input: { verification_token: string; name: string; password: string; email?: string | null; marketing_consent?: boolean }) =>
        http.post<CustomerSession>('/storefront/auth/register', input),
      /** Phone + password. No code is sent. */
      login: (phone: string, password: string) => http.post<CustomerSession>('/storefront/auth/login', { phone, password }),
      /** Forgot password: otp.request → otp.verify → this. Signs every other session out. */
      resetPassword: (verificationToken: string, password: string) =>
        http.post<CustomerSession>('/storefront/auth/reset-password', { verification_token: verificationToken, password }),
      changePassword: (currentPassword: string, password: string) =>
        http.post<null>('/storefront/auth/change-password', { current_password: currentPassword, password }),
      logout: () => http.post<null>('/storefront/auth/logout'),
    },

    /** The signed-in shopper. Every call needs getCustomerToken to return a token. */
    me: {
      get: () => http.get<Account>('/storefront/me'),
      update: (input: { name?: string; email?: string | null; marketing_consent?: boolean }) =>
        http.patch<Account>('/storefront/me', input),
      /** Only orders whose number was proven (signed in, a verified code, or entered by the merchant); others answer 404 on order/reorder. */
      orders: (query?: { page?: number; per_page?: number }) => http.list<PublicOrder>('/storefront/me/orders', query),
      order: (number: number | string) => http.get<PublicOrder>(`/storefront/me/orders/${number}`),
      /** "Order again": cart lines that can still be bought. Quote them before showing prices. */
      reorder: (number: number | string) => http.post<ReorderResult>(`/storefront/me/orders/${number}/reorder`),
      addresses: {
        list: () => http.get<CustomerAddress[]>('/storefront/me/addresses'),
        create: (input: AddressInput) => http.post<CustomerAddress>('/storefront/me/addresses', input),
        update: (id: string, input: Partial<AddressInput>) => http.patch<CustomerAddress>(`/storefront/me/addresses/${id}`, input),
        /** Since wave 2 it archives, never deletes: out of the address book; past orders keep their own copy. */
        delete: (id: string) => http.delete(`/storefront/me/addresses/${id}`),
      },
      /** Store credit, points and the referral code, in one call. */
      loyalty: () => http.get<LoyaltySummary>('/storefront/me/loyalty'),
      /**
       * The statements. Since audit wave 1: 10 a page by default (was 20) and at most 60 (was 50); a per_page out of range is
       * brought within them, not refused. Each line has reason_label in the request's language.
       */
      wallet: (query?: { page?: number; per_page?: number }) => http.list<CreditEntry>('/storefront/me/wallet', query),
      points: (query?: { page?: number; per_page?: number }) => http.list<PointEntry>('/storefront/me/points', query),
      /** Turn points into store credit. */
      redeemPoints: (points: number) =>
        http.post<LoyaltySummary & { credit_added_amount: number }>('/storefront/me/points/redeem', { points }),
      /**
       * Everything the shopper wrote, whatever its status, newest first. Since audit wave 1: 10 a page by default
       * (pagination.storefront_per_page; was a fixed 20) and per_page is taken (up to storefront_max_per_page, 60).
       */
      reviews: (query?: { page?: number; per_page?: number }) => http.list<OwnReview>('/storefront/me/reviews', query),
    },

    /**
     * Product reviews. Reading is open to everyone. Writing takes an identity: the signed-in shopper's token,
     * or — for a guest — the tracking token of one of their orders (pass it as trackingToken / tracking_token).
     * With neither: ApiError "review_identity_required" (401; do not sign anyone out for it).
     * A tracking token reaches only its own order's reviews; for a customer who has an account it answers
     * ApiError "review_sign_in_required" (401; not a sign-out: send them to sign in, then call with their token).
     * Writing, uploading, voting and reporting share a limit of 30 calls a minute per device (X-Device-Id; the IP without one)
     * in each store, and 150 per IP address.
     */
    reviews: {
      /**
       * A product's published reviews. meta.rating carries the product's numbers for the summary and the bars.
       * Send the customer token when there is one, so helpful_by_me is theirs.
       */
      list: async (slug: string, query?: { rating?: number; with_photos?: boolean; verified?: boolean; sort?: 'newest' | 'helpful' | 'highest' | 'lowest'; page?: number; per_page?: number }) => {
        const page = await http.list<PublicReview>(`/storefront/products/${slug}/reviews`, query);
        return { items: page.items, meta: page.meta as ReviewListMeta };
      },
      /**
       * "What can I review?" Signed in: everything delivered to them (within the store's window).
       * Guest: what was in the order whose tracking_token is passed. One row per product on sale, most recently
       * delivered first, each with the review already written, if any. Paged: meta { current_page, per_page, total, last_page }.
       * status defaults to "pending" (not reviewed yet): a reviewed product leaves that list.
       * Use status "reviewed" or "all" to show what was written. per_page: since audit wave 1 1–60, default 10 (was 1–50, default 20).
       */
      reviewable: (query: ReviewableQuery = {}): Promise<ReviewablePage> => http.getPaged<Reviewable>('/storefront/reviews/reviewable', { ...query }),
      /**
       * jpg / png / webp up to store.reviews.photo_max_kb. Upload each photo first, then send the ids in media_ids.
       * ApiError "review_photos_disabled" when store.reviews.max_photos is 0.
       */
      uploadPhoto: (file: File, trackingToken?: string) => {
        const form = new FormData();
        form.append('file', file);
        if (trackingToken) form.append('tracking_token', trackingToken);
        return http.post<ReviewPhotoUpload>('/storefront/reviews/media', form);
      },
      /**
       * Comes back "published", or "pending" when the store reads reviews first (or the text has a link or a number).
       * ApiError "review_exists" carries errors.review_id: offer to edit that one.
       */
      create: (input: ReviewInput) => http.post<OwnReview>('/storefront/reviews', input),
      /** While review.can_edit. An edited review is evaluated again and may go back to "pending". */
      update: (id: string, input: ReviewUpdateInput) => http.patch<OwnReview>(`/storefront/reviews/${id}`, input),
      /** Possible at any time. Takes back the points it earned. */
      delete: (id: string, trackingToken?: string) => http.delete(`/storefront/reviews/${id}`, { tracking_token: trackingToken }),
      /** Any visitor, once each (a guest = one IP address). Not on your own review (ApiError "review_own"); "reviews_disabled" when reviews are off. */
      markHelpful: (id: string) => http.post<ReviewVoteResult>(`/storefront/reviews/${id}/helpful`),
      unmarkHelpful: (id: string) => http.deleteFor<ReviewVoteResult>(`/storefront/reviews/${id}/helpful`),
      /**
       * Any visitor, once each. Always answers the same, whether or not it was new. A guest on the tracking page
       * sends input.tracking_token: only reports from signed-in shoppers or order-link holders count toward hiding.
       */
      report: (id: string, input: ReviewReportInput) => http.post<null>(`/storefront/reviews/${id}/report`, input),
    },

    /** Call once at boot: theme, currency, shipping rules, custom fields. */
    store: () => http.get<PublicStore>('/storefront/store'),
    /** Since phase 1a (F-4): the regions of the store's country with each one's fee, delivery time and cash on delivery. */
    shippingRegions: () => http.get<ShippingRegions>('/storefront/shipping/regions'),
    /**
     * Since November 20: the published theme (template key, version, published settings, header and footer documents,
     * and the images they point at). Published values only. Cache by store and `revision`; refresh on the signed
     * notification to POST /api/revalidate. No published theme: ApiError "theme_not_available" (404).
     */
    theme: () => http.get<StorefrontTheme>('/storefront/theme'),
    /**
     * Since themes phase B: a storefront path ("/", "/products/{slug}", "/categories/{slug}", "/pages/{slug}", "/cart",
     * "/search", "/account…") with its template, document, entity and every referenced product, category, page and image.
     * status 404 = not found (type not_found, with the not_found template): render it and answer 404 yourself.
     * template: in a preview only, an alternate to show. With a bad preview token: ApiError "preview_token_invalid" (401).
     * With a catalogue preview token (phase C): the version's default template, document_source "catalog_default".
     */
    render: (path: string, template?: string) =>
      http.getWithStatus<StorefrontRender>('/storefront/render', { path, template }, [404]),
    /** Since themes phase B: a published free-form page (a draft too in a theme's preview, never in a catalogue one). Unknown: ApiError "not_found" (404). */
    page: (slug: string) => http.get<StorefrontPage>(`/storefront/pages/${encodeURIComponent(slug)}`),
    /** Flat list; nest by parent_id. Categories under an inactive parent are left out; products_count covers the visible branch. */
    categories: () => http.get<Category[]>('/storefront/categories'),
    /** sort "top_rated": best average first. min_rating (1–5): "4 stars and up"; products with no reviews are left out. */
    products: (query?: { search?: string; category?: string; fields?: CustomFieldFilters; sort?: 'newest' | 'price_asc' | 'price_desc' | 'top_rated'; min_rating?: number; page?: number; per_page?: number }) =>
      http.list<StorefrontProduct>('/storefront/products', query),
    /** The filter sidebar, with product counts. Pass a category slug to count within it. */
    filters: (category?: string) => http.get<StorefrontFilter[]>('/storefront/filters', { category }),
    product: (slug: string) => http.get<StorefrontProduct>(`/storefront/products/${slug}`),

    /** Price the cart. Call whenever the cart or coupon changes; never compute totals in the browser. */
    /** Since phase 1a (F-4): region (shipping_address.region) picks the zone's fee; without one in zones mode shipping.basis is region_required. */
    quote: (items: CartLine[], options: { couponCode?: string | null; referralCode?: string | null; useCredit?: boolean; region?: string | null } = {}) =>
      http.post<Quote>('/storefront/checkout/quote', {
        items,
        shipping_address: options.region ? { region: options.region } : undefined,
        coupon_code: options.couponCode ?? null,
        referral_code: options.referralCode ?? null,
        use_credit: options.useCredit ?? false,
      }),
    /**
     * Guests send customer {name, phone}; signed-in shoppers can leave it out.
     * On ApiError "phone_verification_required": run otp.request / otp.verify for errors.phone,
     * then call again with phone_verification_token (and the same idempotency key).
     * On ApiError "order_limit_reached" (402): the store cannot take orders right now. No details come
     * with it: show a generic message, keep the cart, and do not mention plans or limits.
     * Since wave 2: "store_on_holiday" (409, errors.until), "store_winding_down" (409, store.accepting_orders is false),
     * "coupon_first_order_only" / "coupon_used_up_for_customer" (422): drop the coupon and say why.
     * Limits (since November 20): 20 a minute per device, 10 per phone number, 100 per IP address (429 too_many_requests).
     */
    placeOrder: (input: PlaceOrderInput, idempotencyKey: string) =>
      http.post<PublicOrder>('/storefront/orders', input, { 'Idempotency-Key': idempotencyKey }),
    /** The tracking link: the token comes from the order that placeOrder returned. */
    trackOrder: (trackingToken: string) => http.get<PublicOrder>(`/storefront/orders/track/${trackingToken}`),
    /**
     * Since phase 1a (F-3): the shopper answers the WhatsApp confirmation on the tracking page, with the same rules as the
     * buttons (show them while PublicOrder.confirmation_can_answer). outcome late_answer: the order had already moved or been
     * answered, nothing changed. ApiError "order_confirmation_not_requested" (409) when no confirmation was asked.
     */
    confirmOrder: (trackingToken: string) => http.post<ConfirmationAnswerResult>(`/storefront/orders/track/${trackingToken}/confirm`),
    declineOrder: (trackingToken: string) => http.post<ConfirmationAnswerResult>(`/storefront/orders/track/${trackingToken}/decline`),
    /** For a shopper who lost the link. Limited to 5 tries a minute. */
    findOrder: (number: number | string, phone: string) => http.get<PublicOrder>(`/storefront/orders/${number}`, { phone }),

    /**
     * Since wave 2: the customer's unsubscribe link ({storefront}/unsubscribe/{token}, token = Customer.unsubscribe_token). No sign-in.
     * get only shows the state (never changes anything); confirm turns marketing off. Wrong link: ApiError "unsubscribe_link_invalid" (404).
     */
    unsubscribe: {
      get: (token: string) => http.get<UnsubscribeState>(`/storefront/unsubscribe/${encodeURIComponent(token)}`),
      confirm: (token: string) => http.post<UnsubscribeState>(`/storefront/unsubscribe/${encodeURIComponent(token)}`),
    },
  };
}

// ── Helpers ─────────────────────────────────────────────────────────────

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

/** formatMoney(25000, 'EGP', 'ar') → "٢٥٠٫٠٠ ج.م.‏" */
export function formatMoney(amount: number, currency: string, locale: Locale): string {
  const formatter = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'currency', currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;

  return formatter.format(amount / 10 ** digits);
}

/** Form value "250.50" → 25050. Use when submitting prices. */
export function toMinorUnits(value: string | number, currency: string): number {
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;

  return Math.round(Number(value) * 10 ** digits);
}

/** Pick the display text of a Translations value in the dashboard. */
export function translate(value: Translations | null | undefined, locale: Locale): string {
  return value?.[locale] || value?.ar || value?.en || '';
}
