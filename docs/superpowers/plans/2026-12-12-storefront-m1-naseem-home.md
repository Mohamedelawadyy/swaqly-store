# المرحلة 1: هيكل الريبو + الصفحة الرئيسية بثيم "نسيم" — خطة التنفيذ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** متجر Next.js بيفتح على دومين المتجر، يقرا الثيم المنشور (`souqly-basic` = "نسيم") والصفحة الرئيسية من الباك إند، ويرسمها على السيرفر بالعربي والإنجليزي، مع تحديث الكاش من إشعار الباك إند.

**Architecture:** pnpm workspace فيه تطبيق Next واحد (`apps/storefront`)، وباكدج `@souqly/core` من غير UI (الـ API، والأنواع، والفلوس، والنصوص، وعقد الثيم)، وثيم "نسيم" كـ package مستقل (`@souqly/theme-naseem`) ليه layout وsections وUI kit وCSS بتوعه. التطبيق بيختار الثيم من سجل بالمفتاح، وبيحط CSS الثيم المنشور بس.

**Tech Stack:** Node ≥ 24، pnpm 10، TypeScript (strict)، Next.js (أحدث إصدار مستقر، App Router)، React 19، Tailwind CSS v4 (build منفصل لكل ثيم)، shadcn/ui + Radix (للأجزاء التفاعلية بس)، Zod 4، Vitest + Testing Library، MSW 2، Playwright.

**Spec:** [docs/superpowers/specs/2026-12-12-storefront-architecture-design.md](../specs/2026-12-12-storefront-architecture-design.md)

**خارج المرحلة دي (مراحل جاية):** صفحات المنتج والأقسام والبحث والصفحات الحرة، `platform-ui` (السلة والدفع والحساب)، المعاينة جوه محرر الداشبورد، و`/api/capabilities` (مستني رد شريك الباك إند على شكل الرد).

## Global Constraints

- كل طلب للباك إند معاه `X-Store` (الـ slug وقت التطوير من `DEV_STORE`، وإلا الدومين زي ما هو)، و`Accept-Language: ar|en`، و`Accept: application/json`، و`X-Device-Id` لو موجود (16–128 حرف `[A-Za-z0-9_-]`).
- غلاف الرد: `{ success, message, data, errors, code }`. الخطأ بيتحوّل لـ `ApiError { status, code, message, errors }`.
- الفلوس بأصغر وحدة (`45000` = 450 ج.م).
- العربي على `/` (افتراضي، `dir="rtl"`)، والإنجليزي على `/en` (`dir="ltr"`). المسار اللي بيتبعت لـ `render` من غير بادئة اللغة.
- `themes/*` بتستورد من `@souqly/core` بس، وممنوع من ثيم تاني أو من `apps/*`. `@souqly/core` ما بيستوردش React components ولا CSS.
- الثيمات ما بتستوردش ملفات CSS من جوه الـ components. CSS الثيم بيتعمل له build لملف واحد بـ prefix (`nsm`).
- Tailwind جوه "نسيم": `@import "tailwindcss" prefix(nsm);`.
- أهداف الأداء: LCP ≤ 2.5 ث، CLS ≤ 0.1، INP ≤ 200 مللي ث.
- الأنواع بتيجي من `docs/api/openapi.en.json` و`docs/frontend/types.ts` (متولّدة، ممنوع تتعدّل بإيدك).
- النصوص الظاهرة للعميل بالمصري/العربي الفصيح البسيط زي التصميم، ومن غير أرقام أو معلومات مخترعة.

## Review Focus

1. **إعدادات التاجر جوه `<style>`:** قيمة لون أو رقم غريبة (`"red;}</style><script>"`) لازم تترفض وتتحط القيمة الافتراضية، وما تتكتبش في الصفحة أبدًا. → Task 5.
2. **مرجع مش موجود في `data`:** section بيشاور على منتج أو قسم مش موجود في `data.products/categories` (اتأرشف أو اتخفى). المرجع ده بيتشال بهدوء، ولو القايمة فضيت الـ section كله بيختفي، والصفحة ما تقعش. → Task 9.
3. **نص فاضي باللغة الحالية:** زي `copyright_text: {"ar":"","en":""}` في متجر `demo`. الأول نجرّب اللغة التانية، ولو فاضية برضه العنصر ما يترسمش، من غير ما يظهر عنصر فاضي. → Task 4، وTask 9.
4. **section مقفول (`disabled: true`):** زي `announcementBar` في `demo`، ما بيترسمش. → Task 6.
5. **section نوعه أو إصداره مش مدعوم:** (`header@3`، `video@1`) بيتجاهل، ويتسجّل `console.error` مرة واحدة ومعاه النوع والإصدار، والصفحة تكمل. → Task 6.

---

## الملفات

```
package.json  pnpm-workspace.yaml  tsconfig.base.json  eslint.config.js  .prettierrc.json  vitest.workspace.ts  .gitignore  .env.example
tooling/
  contract.mjs              يولّد الأنواع من docs/ (زي الداشبورد)
  build-theme-css.mjs       يعمل build لـ CSS كل ثيم → apps/storefront/public/themes/<key>/
  check-budgets.mjs         حجم الـ JS/CSS لكل ثيم وصفحة
packages/core/src/
  contract/{schema.d.ts,curated.ts,index.ts}
  api/{errors.ts,server.ts,request-context.ts}
  i18n/{locale.ts,text.ts}
  money/money.ts
  links/links.ts
  theme-contract/{module.ts,document.ts,render-sections.ts,css-vars.ts}
  index.ts
packages/core/test/fixtures/{theme.demo.json,render-index.demo.json,store.demo.json}
themes/naseem/
  manifest.json  index.ts  tokens.ts  styles/theme.css  components.json
  ui/{button.tsx,input.tsx,badge.tsx,price.tsx,product-card.tsx,section-header.tsx,media.tsx}
  layout/{theme-layout.tsx,mobile-nav.tsx}
  sections/{announcement-bar.v1.tsx,header.v2.tsx,footer.v1.tsx,hero.v1.tsx,category-list.v1.tsx,product-grid.v1.tsx,newsletter.v1.tsx}
  blocks/{heading.tsx,button.tsx}
  templates/{index.tsx,not-found.tsx}
apps/storefront/
  middleware.ts  next.config.ts  env.ts
  lib/{theme-registry.ts,request.ts,revalidate.ts}
  app/[locale]/layout.tsx  app/[locale]/[[...path]]/page.tsx  app/[locale]/not-found.tsx
  app/api/revalidate/route.ts
  mocks/{handlers.ts,server.ts}
  e2e/home.spec.ts  playwright.config.ts
```

---

### Task 1: هيكل الريبو والحدود بين الباكدجات

**Files:**
- Create: `package.json`، `pnpm-workspace.yaml` (`apps/*`، `packages/*`، `themes/*`)، `tsconfig.base.json` (strict، `moduleResolution: bundler`)، `eslint.config.js`، `.prettierrc.json` (زي الداشبورد)، `.gitignore`، `.env.example`، و`package.json` + `tsconfig.json` لكل من `apps/storefront` و`packages/core` و`themes/naseem`.
- Test: `tooling/lint-fixtures/` (ملفين بيكسروا القواعد عمدًا)، و`tooling/lint-boundaries.test.ts`.

**Interfaces:**
- Produces: أسماء الباكدجات `@souqly/core` و`@souqly/theme-naseem` و`@souqly/storefront`. سكريبتات الـ root: `dev`، `build`، `typecheck`، `lint`، `test`، `check` (= `check:contract && lint && typecheck && test`).

- [ ] **Step 1:** `git init`، وأول commit فيه `docs/` بس كما هي.
- [ ] **Step 2: اكتب الاختبار الفاشل** `lint-boundaries.test.ts`: بيشغّل ESLint API على `lint-fixtures/theme-imports-app.ts` (فيه `import x from '@souqly/storefront/lib/x'`) و`lint-fixtures/core-imports-react.ts` (فيه `import React from 'react'`)، ويتأكد إن كل ملف ليه خطأ واحد على الأقل من القاعدة `no-restricted-imports`.
- [ ] **Step 3:** شغّل `pnpm vitest run tooling/lint-boundaries.test.ts`. المتوقع: FAIL.
- [ ] **Step 4:** ظبط `eslint.config.js` بـ `no-restricted-imports` لكل مجموعة ملفات:
  - `themes/**`: ممنوع `@souqly/storefront*` و`@souqly/theme-*` (إلا نفسه).
  - `packages/core/**`: ممنوع `react` و`react-dom` و`*.css` و`@souqly/theme-*`.
  - قواعد React Hooks وTypeScript ESLint الموصى بيها.
- [ ] **Step 5:** شغّل الاختبار. المتوقع: PASS. وشغّل `pnpm lint && pnpm typecheck`: المتوقع إنهم يعدّوا على الهيكل الفاضي.
- [ ] **Step 6:** Commit: `chore: scaffold pnpm workspace with package boundaries`.

### Task 2: الأنواع من العقد + الـ fixtures

**Files:**
- Create: `tooling/contract.mjs`، `packages/core/src/contract/index.ts`، و`packages/core/test/fixtures/*.json`.
- Generated: `packages/core/src/contract/schema.d.ts` و`curated.ts`.

**Interfaces:**
- Produces: من `@souqly/core/contract` بيتصدّر `StorefrontTheme`، `StorefrontRender`، `StorefrontRenderData`، `StorefrontProduct`، `Category`، `Bilingual`، `ThemeLinkValue`، `ThemeMediaEntry`، `PublicStore`، `StorefrontRevalidateBody` (re-export من `curated.ts`). والسكريبتات `contract:gen` و`check:contract`.

- [ ] **Step 1:** انسخ `D:\frontend\scripts\contract.mjs` وغيّر المخرجات لـ `packages/core/src/contract/`. ضيف `openapi-typescript` كـ devDependency.
- [ ] **Step 2:** شغّل `pnpm contract:gen` وبعده `pnpm check:contract`. المتوقع: `✔ contract is up to date`.
- [ ] **Step 3:** خد الـ fixtures من متجر `demo` (قراية بس) واحفظها كما هي، `data` بس:
  ```bash
  B=https://79-72-6-122.sslip.io/api/v1; H='-H Accept:application/json -H X-Store:demo -H Accept-Language:ar'
  curl -s $H "$B/storefront/theme"           # → theme.demo.json
  curl -s $H "$B/storefront/render?path=/"   # → render-index.demo.json
  curl -s $H "$B/storefront/store"           # → store.demo.json
  ```
- [ ] **Step 4: اختبار** `contract.test.ts`: كل fixture بيتعمل له `satisfies` على نوعه وقت الـ typecheck (`const t = fixture as StorefrontTheme`)، و`render.document.sections.length === 4`.
- [ ] **Step 5:** `pnpm typecheck && pnpm test`. المتوقع: PASS. Commit: `feat(core): generated API contract and demo fixtures`.

### Task 3: عميل الـ API على السيرفر

**Files:**
- Create: `packages/core/src/api/errors.ts`، `request-context.ts`، `server.ts`.
- Test: `packages/core/src/api/server.test.ts` (MSW node).

**Interfaces:**
- Produces:
  ```ts
  type Locale = 'ar' | 'en'
  interface RequestContext { apiUrl: string; store: string; locale: Locale; deviceId?: string; previewToken?: string }
  class ApiError extends Error { status: number; code: string; errors: Record<string, string[]> | null }
  interface FetchOptions { tags?: string[]; revalidate?: number | false; noStore?: boolean; allowStatus?: number[] }
  function storefrontGet<T>(ctx: RequestContext, path: string, query?: Record<string, string>, opts?: FetchOptions): Promise<{ data: T; status: number }>
  function getStore(ctx): Promise<PublicStore>      // GET /storefront/store, tags ['store']
  function getTheme(ctx): Promise<StorefrontTheme>      // GET /storefront/theme
  function renderPath(ctx, path: string): Promise<StorefrontRender>  // allowStatus [404]
  ```

- [ ] **Step 1: اختبارات فاشلة:**
  - `sends store, language and device headers`: الـ handler بيتأكد من `X-Store: demo`، و`Accept-Language: en`، و`X-Device-Id`.
  - `unwraps data`: `getTheme(ctx)` بيرجّع `theme.key === 'souqly-basic'` من الـ fixture.
  - `render 404 returns the body`: لما الرد 404 وفيه `type: 'not_found'`، `renderPath` بترجّع الـ body ومش بترمي خطأ.
  - `maps errors`: لما الرد 404 وفيه `code: 'theme_not_available'`، `getTheme` بيرمي `ApiError` فيه `status 404` و`code 'theme_not_available'`.
  - `network failure`: لما الاتصال يفشل، بيترمي `ApiError` فيه `status 0` و`code 'network'`.
  - `preview disables cache`: لو فيه `previewToken`، بيتبعت `preview_token` في الـ query، والـ `fetch` بيتنادى بـ `cache: 'no-store'`.
- [ ] **Step 2:** شغّلهم. المتوقع: FAIL.
- [ ] **Step 3:** اكتب الكود:
  - `fetch` مع `next: { tags, revalidate }`.
  - الافتراضي `revalidate: 3600` والـ tags من الـ fixture (`cache_tags`). لكن الـ tags دي بترجع في الرد، فالكاش بيتعلّم بـ tag عام `store:<slug>`، والـ tags الحقيقية بتتسجّل عن طريق Task 10.
  - طلبات `me` و`auth` مش في المرحلة دي.
- [ ] **Step 4:** PASS. Commit: `feat(core): server API client with envelope and errors`.

### Task 4: النصوص والفلوس والروابط

**Files:**
- Create: `packages/core/src/i18n/locale.ts`، `text.ts`، `money/money.ts`، `links/links.ts`.
- Test: ملف `*.test.ts` جنب كل واحد.

**Interfaces:**
- Produces:
  ```ts
  function dirOf(locale: Locale): 'rtl' | 'ltr'
  function splitLocalePath(pathname: string): { locale: Locale; path: string }   // "/en/x" → en, "/x"
  function localizedHref(locale: Locale, path: string): string                     // ar → path, en → "/en"+path
  function pickText(value: Bilingual | string | null | undefined, locale: Locale): string | null
  function formatMoney(amountMinor: number, currency: string, locale: Locale): string
  function discountPercent(amount: number, compareAt: number | null): number | null
  function linkHref(link: ThemeLinkValue | null, data: StorefrontRenderData, locale: Locale): string | null
  ```

- [ ] **Step 1: اختبارات فاشلة** بالقيم دي:
  - `pickText({ar:'أهلًا',en:'Hi'}, 'en') === 'Hi'`
  - `pickText({ar:'أهلًا',en:''}, 'en') === 'أهلًا'`
  - `pickText({ar:'',en:''}, 'ar') === null`
  - `pickText('   ', 'ar') === null`
  - `discountPercent(45000, 60000) === 25`، و`discountPercent(129000, 159000) === 19`
  - `discountPercent(500, null) === null`، و`discountPercent(600, 500) === null`
  - `formatMoney(45000, 'EGP', 'ar')` فيه `450`، و`formatMoney(45000,'EGP','en')` فيه `EGP` و`450`
  - `splitLocalePath('/en/products/x')` = `{locale:'en', path:'/products/x'}`، و`splitLocalePath('/')` = `{locale:'ar', path:'/'}`، و`splitLocalePath('/english')` بيفضل `ar`
  - `linkHref({type:'none'})` = `null`
  - `linkHref({type:'category',id})` = `/categories/men` (من `data.categories`)، وبالإنجليزي `/en/categories/men`
  - `linkHref` لقسم مش موجود في `data` = `null`
  - `linkHref({type:'url',url:'javascript:alert(1)'})` = `null`. الروابط المسموحة `http(s)` والروابط النسبية اللي بتبدأ بـ `/` بس.
- [ ] **Step 2:** FAIL. **Step 3:** اكتب الكود: `Intl.NumberFormat` (`ar-EG` / `en-EG`، `style: 'currency'`)، و`Math.round` للخصم، ولو الخصم أقل من 1% يرجع `null`.
- [ ] **Step 4:** PASS. Commit: `feat(core): locale, text, money and link helpers`.

### Task 5: عقد الثيم ومتغيرات الـ CSS الآمنة

**Files:**
- Create: `packages/core/src/theme-contract/module.ts`، `document.ts`، `css-vars.ts`.
- Test: `css-vars.test.ts`، `document.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  // document.ts — Zod
  const sectionSchema: z.ZodType<ThemeSection>  // { id, type, version:number, disabled?:boolean, locked?:boolean, settings: Record<string,unknown>, blocks: ThemeBlock[] }
  function parseDocument(doc: unknown): { sections: ThemeSection[]; invalid: number }   // section غلط بيتشال ويتعدّ
  // css-vars.ts
  const safe = { color(v: unknown, fallback: string): string, px(v: unknown, min: number, max: number, fallback: number): string, oneOf<T extends string>(v: unknown, allowed: T[], fallback: T): T }
  function cssVarsToStyleTag(vars: Record<`--${string}`, string>): string   // ":root{--a:b;...}"
  // module.ts
  interface SectionProps<S = Record<string, unknown>> { section: ThemeSection & { settings: S }; data: StorefrontRenderData; locale: Locale; media: Record<string, ThemeMediaEntry> }
  interface ThemeModule {
    key: string                     // backend key, "souqly-basic"
    stylesheet: { href: string }    // from build-theme-css output
    tokens(theme: StorefrontTheme): Record<`--${string}`, string>
    fontPreloads(theme: StorefrontTheme): { href: string; type: string }[]
    Layout: (p: { theme: StorefrontTheme; store: PublicStore; locale: Locale; children: React.ReactNode }) => React.ReactNode
    templates: Partial<Record<StorefrontRenderType, (p: { render: StorefrontRender; locale: Locale }) => React.ReactNode>>
    sections: Record<string, (p: SectionProps<any>) => React.ReactNode>   // key "hero@1"
  }
  ```
  `module.ts` نوع بس (`import type` من React)، وده مسموح جوه core.

- [ ] **Step 1: اختبارات فاشلة:**
  - `safe.color('#0F766E','#000') === '#0F766E'`
  - `safe.color('red;}</style><script>', '#000') === '#000'`
  - `safe.color('#0F766E80','#000') === '#000'` (مسموح `#RRGGBB` بس)
  - `safe.px(8,0,32,12) === '8px'`، و`safe.px(999,0,32,12) === '32px'`، و`safe.px('8','0','32',12) === '12px'`
  - `cssVarsToStyleTag` بيرمي خطأ لو أي قيمة فيها `<` أو `;` أو `}` أو `{` (حماية تانية)
  - `parseDocument` على الـ fixture: 4 sections و`invalid === 0`. ولو section ناقص `type`: بيتشال و`invalid === 1`.
- [ ] **Step 2:** FAIL. **Step 3:** اكتب الكود. **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat(core): theme module contract, document parsing and safe CSS vars`.

### Task 6: رسم الـ sections من المستند

**Files:**
- Create: `packages/core/src/theme-contract/render-sections.ts`.
- Test: `render-sections.test.ts`.

**Interfaces:**
- Consumes: `ThemeModule`، `parseDocument` (Task 5).
- Produces: `function resolveSections(mod: Pick<ThemeModule,'sections'|'key'>, doc: unknown, log?: (msg: string, meta: object) => void): Array<{ section: ThemeSection; Component: ThemeModule['sections'][string] }>`. الرسم نفسه بيحصل جوه القالب في الثيم.

- [ ] **Step 1: اختبارات فاشلة:**
  - section فيه `disabled: true` مش بيرجع في النتيجة.
  - `header@3` لما الثيم بيدعم `header@2` بس: مش بيرجع، و`log` اتنادى مرة واحدة ومعاه `{ theme:'souqly-basic', type:'header', version:3 }`.
  - الترتيب زي المستند.
  - fixture الرئيسية بيرجّع `hero@1، categoryList@1، productGrid@1، newsletter@1`.
- [ ] **Step 2–4:** FAIL، بعدين الكود (الـ `log` الافتراضي `console.error` بـ `[storefront] unsupported_section`)، بعدين PASS.
- [ ] **Step 5:** Commit: `feat(core): resolve document sections against a theme`.

### Task 7: "نسيم": الـ manifest والـ tokens وبناء الـ CSS

**Files:**
- Create: `themes/naseem/manifest.json`، `tokens.ts`، `styles/theme.css`، `components.json`، `tooling/build-theme-css.mjs`.
- Test: `themes/naseem/tokens.test.ts`، `tooling/build-theme-css.test.ts`.

**Interfaces:**
- Consumes: `safe`، `ThemeModule['tokens']` (Task 5).
- Produces:
  - `naseemTokens(theme: StorefrontTheme): Record<\`--${string}\`, string>`.
  - ملف `themes/naseem/dist/stylesheet.json` = `{ "href": "/themes/souqly-basic/<hash8>.css" }`، والملف نفسه في `apps/storefront/public/themes/souqly-basic/`.

- [ ] **Step 1:** اكتب `manifest.json` بنفس مفتاح وإصدار الباك إند (`"theme":"souqly-basic"`، `"version":"1.1.0"`):
  - الـ sections: `announcementBar@1`، `header@2`، `footer@1`، `hero@1`، `categoryList@1`، `productGrid@1`، `newsletter@1`، والـ blocks `heading` و`button`.
  - الـ manifest ده مرجع للمطابقة في المرحلة دي، والرفع بيبقى مرحلة جاية.
- [ ] **Step 2: اختبارات فاشلة** لـ `naseemTokens(themeFixture)`:
  - `--primary` من `brand.color_primary.value` (مش من `settings.color_primary`، زي ما العقد بيقول) = `#0F766E`
  - `--accent` = `settings.color_secondary` = `#F59E0B`
  - `--ink` = `settings.color_text`، و`--bg` = `settings.color_background`
  - `--r` = `8px`، والقيمة محصورة بين 0 و32
  - `--container`: `normal`=`1280px`، `wide`=`1440px`، `narrow`=`1080px`، وأي قيمة غيرهم = `1280px`
  - `--on-primary`: `#FFFFFF` لو تباينه مع `--primary` ≥ 4.5، وإلا `#111827`
  - `--accent-text`: نسخة أغمق من `--accent` (بتقليل الـ lightness في OKLCH)، لحد ما تباينها مع `--bg` يوصل ≥ 4.5. اختبار: تباين الناتج مع `#FFFFFF` ≥ 4.5
  - لو اللون مش صالح: القيم الافتراضية `#0F766E` و`#F59E0B` و`#10201C` و`#F6F8F7`
- [ ] **Step 3:** اكتب `tokens.ts`، ودوال التباين جوّاه (WCAG relative luminance).
- [ ] **Step 4:** اكتب `styles/theme.css`:
  - `@import "tailwindcss" prefix(nsm); @source "../";`
  - `@theme inline` بيربط `--color-primary: var(--primary)` وباقي الألوان، و`--radius-*: var(--r)`.
  - `:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px }`.
  - `@font-face` لـ IBM Plex Sans Arabic (400/500/700، `woff2`، `font-display: swap`) من `themes/naseem/fonts/`، وبتتنسخ وقت الـ build.
- [ ] **Step 5:** اكتب `build-theme-css.mjs <themeDir>`: بيقرا `manifest.theme`، ويشغّل `@tailwindcss/node` (compile + optimize)، ويكتب الملف بـ hash، وينسخ `fonts/`، ويكتب `dist/stylesheet.json`. واختباره: بعد ما يشتغل على "نسيم"، الملف موجود، وفيه `nsm\:flex` (لو مستخدمة)، ومفيهوش أي كلاس من غير prefix زي `.flex{`.
- [ ] **Step 6:** PASS. Commit: `feat(naseem): manifest, tokens and isolated stylesheet build`.

### Task 8: "نسيم": الـ UI kit

**Files:**
- Create: `themes/naseem/ui/*.tsx` (حسب قايمة الملفات)، و`ui/*.test.tsx`.

**Interfaces:**
- Produces (Server Components إلا اللي متعلّم عليه):
  - `Button({ href?, variant: 'solid'|'outline'|'accent', size: 'md'|'lg', children })`: لو فيه `href` بيترسم `<a>`، وإلا `<button>`. أقل ارتفاع 44px.
  - `Input(props: InputHTMLAttributes & { label: string; hideLabel?: boolean })`: label حقيقي دايمًا.
  - `Badge({ tone: 'accent'|'soft', children })`
  - `Price({ amount, compareAt, currency, locale })`: بيعرض السعر القديم مشطوب لو أعلى بس.
  - `Media({ src, alt, ratio: '4/5'|'1/1'|'16/9', priority?, sizes })`: `next/image` بأبعاد ثابتة. ولو مفيش `src`، مكان فاضي بنفس النسبة ولون `--soft` وأيقونة `aria-hidden`.
  - `ProductCard({ product, locale })`:
    - الاسم رابط لـ `/products/{slug}`.
    - `Badge` الخصم من `discountPercent` (Task 4)، وبيتكتب `خصم 25%` / `25% off`.
    - النجوم بتظهر بس لو `rating_status === 'enabled'` و`rating.count > 0`.
  - `SectionHeader({ title, eyebrow?, link? })`
  - كلها بتستخدم كلاسات `nsm:*`. نقطة البداية shadcn (`components.json` بيشاور على `themes/naseem/ui`)، والشكل حسب التصميم المعتمد.
- [ ] **Step 1: اختبارات فاشلة (Testing Library):**
  - `ProductCard` لمنتج الـ fixture (`45000`/`60000`): فيه `خصم 25%`، و`450`، و`<s>` فيه `600`.
  - منتج `compare_at_amount: null`: مفيش badge ولا `<s>`.
  - `images: []`: بيترسم المكان الفاضي، ومفيش `<img>`.
  - `rating.count === 0`: مفيش نجوم.
  - `Input` بـ `hideLabel`: الـ label موجود في الـ DOM (`getByLabelText`).
- [ ] **Step 2–4:** FAIL، بعدين الكود، بعدين PASS.
- [ ] **Step 5:** Commit: `feat(naseem): UI kit`.

### Task 9: "نسيم": الـ layout والـ sections والقالب الرئيسي

**Files:**
- Create: `themes/naseem/layout/*`، `sections/*`، `blocks/*`، `templates/*`، `index.ts`.
- Test: `themes/naseem/sections/*.test.tsx`، `templates/index.test.tsx`.

**Interfaces:**
- Consumes: Tasks 4–8.
- Produces: `export default naseem: ThemeModule` من `@souqly/theme-naseem`، و`key: 'souqly-basic'`.
  - الـ settings لكل section (من الـ fixture): `hero@1 { image: MediaRef|null, height: 'small'|'medium'|'large' }`، `categoryList@1 { limit, title }`، `productGrid@1 { limit, title, source, columns }`، `newsletter@1 { title, text }`، `header@2 { sticky, show_search, transparent }`، `announcementBar@1 { text, link }`، `footer@1 { copyright_text, show_payment_icons }`.
  - **قايمة الموبايل** `layout/mobile-nav.tsx` (`'use client'`، shadcn Sheet): زرار بـ `aria-label="القايمة"`، بيظهر تحت 820px، وفيه الأقسام اللي في `data.categories` بتاعة الثيم.

- [ ] **Step 1: اختبارات فاشلة:**
  - القالب الرئيسي بالـ fixture بالعربي: `h1` = `أهلًا بك في متجرنا`، وفيه رابط `تسوق الآن`، و6 كروت منتجات، وقسمين، وعنوان `اشترك في نشرتنا`.
  - **مرجع مش موجود:** شيل `products-1` IDs من `data.products` ما عدا واحد، النتيجة كارت واحد. ولو شلتهم كلهم، الـ section مش موجود خالص (مفيش عنوان `منتجات مختارة`).
  - `categoryList` بـ `limit: 1`: قسم واحد.
  - **نص فاضي:** footer بـ `copyright_text {ar:'',en:''}`: مفيش عنصر copyright فاضي، والفوتر فيه اسم المتجر من `store.name`.
  - `announcementBar` بـ `disabled: true`: مش موجود.
  - زرار الـ hero `link: {type:'none'}`: بيترسم `<span>` مش `<a>`، أو مش بيترسم. اختيار المطوّر، بس ممنوع `href` فاضي.
  - الإنجليزي: `h1` = `Welcome to our store`، والروابط بتبدأ بـ `/en`.
  - الـ hero من غير صورة: نص بس على أرضية `--soft`، ومفيش `<img>`.
- [ ] **Step 2–4:** FAIL، بعدين الكود حسب الـ canvas المعتمد وملاحظات المراجعة (spec §9)، بعدين PASS.
- [ ] **Step 5:** `pnpm lint` (الحدود) و`pnpm --filter @souqly/theme-naseem build:css`. Commit: `feat(naseem): layout, home sections and index template`.

### Task 10: التطبيق: middleware، وسجل الثيمات، والصفحة

**Files:**
- Create: `apps/storefront/env.ts`، `middleware.ts`، `lib/request.ts`، `lib/theme-registry.ts`، `app/[locale]/layout.tsx`، `app/[locale]/[[...path]]/page.tsx`، `app/[locale]/not-found.tsx`، `next.config.ts`.
- Test: `lib/request.test.ts`، `lib/theme-registry.test.ts`.

**Interfaces:**
- Consumes: Tasks 3–9.
- Produces:
  ```ts
  // env.ts (Zod): NEXT_PUBLIC_API_URL (url), DEV_STORE (optional), STOREFRONT_REVALIDATE_SECRET (min 32), EDITOR_ORIGIN (url, optional)
  function resolveIncoming(i: { host: string; pathname: string; cookies: Map<string,string>; searchParams: URLSearchParams }, env): { store: string; locale: Locale; path: string; rewriteTo: string; setCookies: Array<[string,string]> }
  function loadTheme(key: string): Promise<ThemeModule>   // unknown → souqly-basic + console.error('[storefront] unknown_theme')
  ```
  - الكوكيز: `sq_did` (device id، 32 حرف عشوائي، سنة، `HttpOnly`، `SameSite=Lax`).
  - `/` بيتعمل له rewrite داخلي لـ `/ar/`، و`/en/x` بيفضل زي ما هو.

- [ ] **Step 1: اختبارات فاشلة:**
  - `localhost:3000` و`DEV_STORE=demo`: `store === 'demo'`.
  - `shop.example.com:443`: `store === 'shop.example.com'` (من غير port).
  - `/en/products/x`: `{ locale:'en', path:'/products/x', rewriteTo:'/en/products/x' }`.
  - `/`: `rewriteTo === '/ar'`.
  - لو مفيش `sq_did`: `setCookies` فيه `sq_did` بطول 32.
  - `loadTheme('souqly-basic')`: الثيم "نسيم". و`loadTheme('nope')`: "نسيم" برضه، و`console.error` اتنادى.
- [ ] **Step 2–4:** FAIL، بعدين الكود، بعدين PASS.
  - `layout.tsx`: `getStore` و`getTheme`، و`<html lang dir>`، و`<link rel="stylesheet" href={mod.stylesheet.href}>`، و`<style>{cssVarsToStyleTag(mod.tokens(theme))}</style>`، والـ preloads، و`mod.Layout`.
  - `page.tsx`: `renderPath(ctx, path)`. لو `http_status === 404`: `notFound()`. وإلا `mod.templates[render.type]`، ولو مش موجود: `notFound()`.
  - `generateMetadata`: العنوان من اسم المتجر، و`hreflang` (`ar` و`en`).
  - لو المتجر مش موجود: صفحة خطأ بسيطة من المنصة بكود 404.
- [ ] **Step 5:** `pnpm --filter @souqly/storefront build`: المتوقع إنه يعدّي. Commit: `feat(storefront): request resolution, theme registry and home rendering`.

### Task 11: إشعار تحديث الكاش

**Files:**
- Create: `apps/storefront/lib/revalidate.ts`، `app/api/revalidate/route.ts`.
- Test: `lib/revalidate.test.ts`، `app/api/revalidate/route.test.ts`.

**Interfaces:**
- Produces: `function verifySignature(secret: string, timestamp: string, rawBody: string, header: string, nowSec: number): 'ok' | 'bad_signature' | 'stale' | 'malformed'`.
  - السماح: ±300 ثانية.
  - المقارنة بـ `crypto.timingSafeEqual`.
  - الرسالة الموقّعة `"{timestamp}\n{body}"`.

- [ ] **Step 1: اختبارات فاشلة:**
  - توقيع صحيح بـ secret معروف (احسبه في الاختبار بـ `createHmac`): `'ok'`.
  - body اتغيّر حرف واحد: `'bad_signature'`.
  - timestamp أقدم بـ 301 ثانية: `'stale'`.
  - header من غير `sha256=`: `'malformed'`.
  - الـ route: طلب سليم بيرد 200 و`revalidateTag` (mock) اتنادى مرة لكل tag في `tags`. وأي طلب غلط بيرد 401 من غير أي `revalidateTag`.
  - body مش JSON بس التوقيع صحيح: 400.
- [ ] **Step 2–4:** FAIL، بعدين الكود. اقرا الـ body كـ text قبل `JSON.parse`. بعدين PASS.
- [ ] **Step 5:** Commit: `feat(storefront): signed cache revalidation endpoint`.

> **ملحوظة لـ Task 3 و11:** عشان `revalidateTag('product:…')` يمسح صفحة، لازم الـ fetch بتاع الصفحة يكون متعلّم بنفس الـ tag. الصفحة بتنادي `renderPath` بـ tags `['store:'+store, 'path:'+store+path]`، وبعد ما الرد يرجع بتسجّل `cache_tags` بتاعته عن طريق `cacheTag(...render.cache_tags)` جوه دالة `'use cache'` في `lib/cached-render.ts`. لو إصدار Next المستخدم ما بيدعمش `cacheTag`: `unstable_cache` ومعاه `tags` = `['store:'+store]` بس، و`revalidateTag` على أي tag فيه `store:<id>` بيمسح المتجر كله. سجّل القرار في الـ commit.

### Task 12: Mocks للتطوير، وE2E، وميزانية الحجم

**Files:**
- Create: `apps/storefront/mocks/handlers.ts` و`server.ts` (بترد بالـ fixtures لو `API_MOCKING=true`، عن طريق `instrumentation.ts`)، و`e2e/home.spec.ts`، و`playwright.config.ts`، و`tooling/check-budgets.mjs`، و`.github/workflows/ci.yml`.

- [ ] **Step 1: E2E (Playwright، `API_MOCKING=true`):**
  - `/`: `html[dir=rtl]`، والـ `h1` ظاهر، و6 كروت، ومفيش أخطاء في الـ console.
  - `/en`: `html[dir=ltr]`، و`Welcome to our store`.
  - موبايل 390×844: زرار `القايمة` ظاهر، ولما يتضغط القايمة بتفتح، و`Escape` بيقفلها والـ focus بيرجع للزرار.
  - كيبورد: أول `Tab` بيوصل لعنصر وعليه outline ظاهر (`getComputedStyle(...).outlineStyle !== 'none'`).
  - الصفحة فيها `<link>` واحد بس لـ `/themes/`.
- [ ] **Step 2:** `check-budgets.mjs`: بيقرا `.next` بعد الـ build. الـ JS اللي بيتحمّل في المتصفح للصفحة الرئيسية ≤ **90 KB gzip** (قيمة بداية، بتتراجع بعد أول قياس)، وCSS "نسيم" ≤ **25 KB gzip**. ولو عدّى أي حد، بيخرج بـ 1 ومعاه الرقم.
- [ ] **Step 3:** CI: `pnpm install --frozen-lockfile && pnpm check && pnpm build && pnpm budgets && pnpm e2e`.
- [ ] **Step 4:** شغّل الكل محليًا: المتوقع إنه يعدّي. وجرّب مرة على الباك إند الحقيقي (`API_MOCKING=false`، `DEV_STORE=demo`)، وقارن الصفحة بالـ canvas.
- [ ] **Step 5:** Commit: `chore: dev mocks, e2e, size budgets and CI`.
