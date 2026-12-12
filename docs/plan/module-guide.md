# دليل بناء الـ module

> **مين يقرا ده:** كل agent بيبني module. اقراه كله **قبل** ما تكتب سطر، ومعاه `ARCHITECTURE.md` وخطة التنفيذ (`docs/plan/merchant-execution-plan.md`): من القسم 4 فيها هتعرف المصادر بتاعتك.

---

## 1. القواعد اللي ما تتكسرش

1. **اكتب جوه `src/modules/<name>/` بس.** لو محتاج حاجة برا فولدرك (أداة مشتركة، أو route، أو قاعدة وصول، أو نص في الـ layout)، اكتبها في `src/modules/<name>/NEEDS.md` ومتعدّلش برا.
2. **عناصر القائمة متسجلة خلاص** في `<name>.nav.ts`، وقواعد الوصول في `src/config/permissions.config.ts` (`rules.*`). استخدمها زي ما هي.
3. **ممنوع تكتب نص في الكود:** كل نص في `locales/{ar,en}/<name>.json`، بنفس المفاتيح في اللغتين. والعربي من الدليل والتصميم.
4. **رسالة السيرفر بتتعرض زي ما هي.** التفرّع على `error.code` بس، ممنوع على `message`.
5. **الفلوس بالـ minor units** في كل مكان، والتواريخ بالـ timezone بتاع المتجر (`store.timezone`).
6. **ممنوع `dangerouslySetInnerHTML`، وممنوع axios مباشرة:** استخدم `api` من `@/config/axios.config`.
7. **أي حاجة مرسومة في التصميم لازم تتبني:** الحالة الفاضية، والتحميل، والخطأ، و422 تحت الحقول، و402 الباقة، و409، والصلاحيات، وحالة المتجر. ولو حاجة ما اتبنتش، قول ليه.

---

## 2. شكل الـ module

```
src/modules/orders/
├── index.ts                 # موجود: ordersModule. ضيف exports لحاجات الـ modules التانية محتاجاها بس
├── orders.nav.ts            # موجود: ما تعدّلوش
├── orders.routes.tsx        # الشاشات (lazy) + handle
├── orders.api.ts            # كل endpoint في دالة
├── orders.queries.ts        # الـ keys + الـ queries + الـ mutations
├── orders.schemas.ts        # zod للفورمز والفلاتر
├── orders.rules.ts          # قواعد بيزنس pure + orders.rules.test.ts
├── orders.types.ts          # re-export من @/contract + أنواع مشتقة
├── pages/                   # شاشة لكل ملف: orders-list.page.tsx …
├── components/              # أجزاء الشاشات
├── locales/{ar,en}/orders.json
├── orders.mocks.ts          # MSW handlers + factories
└── *.test.tsx               # tests الشاشات
```

### 2.1 الـ routes

```tsx
import type { RouteObject } from 'react-router'
import { paths } from '@/config/paths.config'
import { rules } from '@/config/permissions.config'
import type { RouteHandle } from '@/shared/routing'

export const ordersRoutes: RouteObject[] = [
  {
    path: paths.orders.list.slice(1),
    lazy: () => import('./pages/orders-list.page'),          // the page exports `Component`
    handle: { access: rules.orders, breadcrumb: 'nav.orders' } satisfies RouteHandle,
  },
  {
    path: 'orders/:id',
    lazy: () => import('./pages/order-detail.page'),
    handle: { access: rules.orders } satisfies RouteHandle,
  },
]
```

**ملاحظات:**
- `AccessGuard` بيقرا `handle.access`، وبيعرض 403 أو «رقّي باقتك» أو 404 لوحده.
- الشاشة بتصدّر `export function Component()`، وده اللي react-router بيحمّله lazy.
- الترجمة: `useTranslation('<name>')`، وبتتحمّل مع أول شاشة.

### 2.2 الـ API والـ queries

```ts
// orders.api.ts
import { api } from '@/config/axios.config'
import { idempotencyHeaders, type PageMeta } from '@/shared/api'

export const ordersApi = {
  list: (query: OrdersQuery) => api.list<AdminOrder[], PageMeta>('/admin/orders', query),
  get: (id: string) => api.get<AdminOrder>(`/admin/orders/${id}`),
  setStatus: (id: string, body: StatusInput, key: string) =>
    api.post<AdminOrder>(`/admin/orders/${id}/status`, body, idempotencyHeaders(key)),
  export: (query: OrdersQuery) => api.download('/admin/exports/orders', query, 'orders.csv'),
}

// orders.queries.ts — every key starts with ['store', storeId] (no data crosses stores)
export const orderKeys = {
  all: (storeId: string) => ['store', storeId, 'orders'] as const,
  list: (storeId: string, query: OrdersQuery) => [...orderKeys.all(storeId), 'list', query] as const,
  detail: (storeId: string, id: string) => [...orderKeys.all(storeId), id] as const,
}
// storeId: useCurrentStore().id from '@/modules/auth'
```

- **القوايم:** `placeholderData: keepPreviousData` عشان الجدول ما يرمشش لما الصفحة تتغير.
- **بعد أي mutation:** اعمل `invalidateQueries` على الـ keys اللي اتأثرت، ورسالة السيرفر في `toast.success(message)`. ولو محتاج الـ message، اقرا الـ envelope من `http` مباشرة، أو اكتبها في `NEEDS.md`.

---

## 3. الأدوات المشتركة (استخدمها، متكتبش نسختك)

| المحتاج | الأداة | منين |
|---|---|---|
| جدول بـ pagination من السيرفر، وskeleton، وحالة فاضية | `DataTable` | `@/shared/ui/patterns/data-table` |
| الفلاتر والصفحة في الـ URL | `useTableParams(schema)` + `tableParamsSchema.extend({...})` | `@/shared/hooks` |
| الأرشيف (`archived=exclude\|only\|include`) والاسترجاع | `ArchiveFilter`، `RestoreButton` | `@/shared/ui/patterns/archive-filter` |
| سجل التغييرات (`ChangeRecord`، والـ label من السيرفر) | `HistoryTimeline` | `@/shared/ui/patterns/history-timeline` |
| Idempotency-Key على الفلوس والحالات (§22.3) | `useIdempotentMutation({ mutationFn: (vars, key) => … })` | `@/shared/hooks` |
| `409 product_changed` / `*_slug_taken` | `ConflictNotice` | `@/shared/ui/patterns/conflict-notice` |
| عرض فلوس (و`money_visible`) / إدخال فلوس | `MoneyText`، `MoneyInput` | `@/shared/ui/patterns/money` |
| حقل بلغتين `{ar, en}` | `TranslatedInput` | `@/shared/ui/patterns/translated-input` |
| تأكيد خطير بسبب (3–300 حرف) | `ConfirmDialog askReason` | `@/shared/ui/patterns/confirm-dialog` |
| أثر التغيير قبل الحفظ (dry run) | `DryRunPreview` | `@/shared/ui/patterns/dry-run-preview` |
| تنزيل CSV (§17.12) | `DownloadButton download={() => xApi.export(query)}` | `@/shared/ui/patterns/download-button` |
| حالة فاضية بأول خطوة | `EmptyState` | `@/shared/ui/patterns/empty-state` |
| تنبيه / خطأ | `Alert tone="info\|ok\|warn\|bad"` | `@/shared/ui/components/alert` |
| badge حالة (ألوان §7 و§17.18) | `Badge tone=… dot` (`warn` · `info` · `violet` · `cyan` · `ok` · `mute` · `orange` · `bad`) | `@/shared/ui/components/badge` |
| عنوان الصفحة + breadcrumbs + أزرار | `PageHeader` | `@/shared/ui/patterns/page-header` |
| كروت الأرقام / رسم / أشرطة | `StatCard`، `BarChart`، `BarList` | `@/shared/ui/patterns/*` |
| الفورمز | shadcn `Form` + `FormField` + zod، و`applyServerErrors(error, form.setError, [fields])` للـ 422 | `@/shared/ui/components/form`، `@/shared/api` |
| مكونات shadcn | `button`، و`input`، و`textarea`، و`select`، و`checkbox`، و`switch`، و`radio-group`، و`tabs`، و`sheet`، و`dialog`، و`popover`، و`dropdown-menu`، و`table`، و`skeleton`، و`separator`، و`tooltip`، و`card`، و`badge`، و`progress`، و`kbd`، و`password-input` | `@/shared/ui/components/*` |
| toast | `toast.success(message)` | `@/shared/ui/components/sonner` |
| الوصول جوه الشاشة | `useAccess(rules.x)` → `allowed\|denied\|off\|locked\|blocked`، و`<Gate rule={…} fallback={…}>` | `@/shared/access` |
| الحدود (X من Y) | `limitState({ limit, used, warningPercent })` | `@/shared/lib` |
| المستخدم والمتجر | `useCurrentUser()`، `useCurrentStore()`، `useSignedIn()`، `isOwner(me)` | `@/modules/auth` |
| تنسيق | `formatMoney`، و`formatDate(iso, locale, store.timezone)`، و`formatNumber`، و`toMinorUnits`، و`localized({ar,en}, locale)` | `@/shared/lib` |
| الروابط | `paths.orders.detail(id)` | `@/config/paths.config` |

**لو الأداة مش موجودة:** اكتبها في `NEEDS.md`، واعمل نسخة مؤقتة **جوه فولدرك** عليها تعليق `// TEMP: see NEEDS.md`. وأنا بنقلها للـ shared في الختام.

---

## 4. الـ mocks

```ts
import { http, type HttpHandler } from 'msw'
import { accountFromRequest } from '@/modules/auth/auth.mocks'
import { apiUrl, fail, ok, paged, unauthenticated } from '@/mocks/http'

export const ordersHandlers: HttpHandler[] = [
  http.get(apiUrl('/admin/orders'), ({ request }) => {
    const account = accountFromRequest(request)
    if (!account) return unauthenticated()
    if (account.user.role !== 'owner' && !account.user.permissions.includes('orders')) return fail(403, 'forbidden', 'دورك ما بيشملش ده.')
    return paged(filterOrders(demoOrders, new URL(request.url).searchParams), request)
  }),
]
```

- **البيانات التجريبية:** متجر النيل وبيانات `docs/design/merchant/*.html`. وكل كائن مطابق لنوعه في `@/contract`. لو استخدمت `as`، اكتب جنبه تعليق بالسبب.
- **الحالات الصعبة:** أي حالة مرسومة في التصميم (422، و409، و402) لازم يبقى فيه طريقة تطلّعها من الـ mock، زي قيمة معينة في الـ input أو حساب معين. ووثّقها في أول الملف.
- **الحسابات التجريبية** (الباسورد `Password1`) هي اللي في `auth.mocks.ts`: `owner@`، و`staff@` (صلاحياته `orders` و`customers` بس)، و`terms@`، و`closed@`، و`winding@` (الدومين `souqly.test`).

---

## 5. الـ tests

| النوع | الأداة | بيغطي إيه |
|---|---|---|
| unit | `*.rules.test.ts`، `*.schemas.test.ts` | كل قاعدة بيزنس، والفلوس، والحالات |
| شاشة كاملة | `renderApp(path)` من `@/test/render-app` + `server` من `@/mocks/server` | الـ router الحقيقي، والـ guards، والـ MSW |
| component | `renderUi(<X/>)` من `@/test/render-ui` | component لوحده بالترجمة |

```tsx
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest'
import { server } from '@/mocks/server'
import { renderApp, resetApp } from '@/test/render-app'
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(resetApp)
// sign in by typing owner@souqly.test / Password1 into /login, as src/guards/guards.test.tsx does
```

**الأوامر:**

| الأمر | بيعمل إيه |
|---|---|
| `pnpm test` | **بس من خلال السكريبت ده**، عشان مسار Windows. أو `node scripts/vitest.mjs run src/modules/<name>` |
| `pnpm typecheck` | الـ types |
| `pnpm lint` | الـ lint |
| `pnpm check:i18n` | العربي والإنجليزي متطابقين |

---

## 6. معيار الخلاص

- [ ] كل شاشة في التصميم بتاعك اتبنت، ومعاها حالاتها المرسومة، أو مكتوب في `NEEDS.md` ليه لأ.
- [ ] `pnpm lint` و`pnpm typecheck` و`node scripts/vitest.mjs run src/modules/<name>` و`pnpm check:i18n` كلهم نضاف.
- [ ] ممنوع أي تعديل برا `src/modules/<name>/`.
- [ ] في الآخر: ملخص قصير بالشاشات اللي اتبنت، والحاجات اللي مكتوبة في `NEEDS.md`، وأي اختلاف بين الدوكس والـ API لقيته.
