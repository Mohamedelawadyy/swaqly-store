# تصميم واجهة المتجر (Storefront) — البنية والثيمات

| البند | القيمة |
|---|---|
| التاريخ | 12 ديسمبر 2026 |
| الحالة | مسودة للموافقة |
| الريبو | `store-swaqly` (منفصل عن لوحة التاجر `Mohamedelawadyy/frontend`) |
| المرجع | `docs/themes-plan/ar/plan.md` (خطة الثيمات، مبنية في الباك إند)، `docs/api/` (العقد) |

## 1. الهدف وليه

المتجر هو الموقع اللي عميل التاجر بيشتري منه. التاجر بيتحكم فيه من لوحة التاجر: بيختار ثيم، يعدّله، وينشره، والمتجر يعرض التغيير فورًا من غير deploy.

صاحب المشروع عايز **الثيم يبقى تصميم كامل مش مجرد ألوان**: ممكن ثيم يبقى ليه هيكل صفحة مختلف تمامًا وdesign system خاص بيه (زراير، inputs، كروت، كل حاجة). وفي نفس الوقت **الموقع لازم يفضل سريع**: إضافة ثيمات ما ينفعش تتقّل المتجر.

## 2. الأهداف، واللي مش أهداف، واللي يعتبر فشل

**الأهداف**
- Next.js بيعرض الصفحات على السيرفر، ويقرا الثيم المنشور ومستند الصفحة من الباك إند.
- كل ثيم وحدة مستقلة: الـ layout والقوالب والـ sections والـ UI kit والـ CSS بتوعه.
- المتجر بيحمّل كود الثيم المنشور بس، والثيمات التانية ما بتأثرش على حجمه.
- أول ثيم: **نسيم** (التصميم المعتمد في canvas «Souqly storefront — home page themes»).
- أول صفحة: **الرئيسية**.

**مش أهداف دلوقتي**
- ثيمات من مطوّرين برّه المنصة (الهيكل بيسمح بيها بعدين، مش مبنية دلوقتي).
- تعديل كود أو CSS من التاجر (ممنوع بقرار معماري في خطة الثيمات).
- صفحات الدفع/السلة/الحساب بشكل مختلف لكل ثيم.

**يعتبر فشل حتى لو شغال**
- ثيم جديد بيزوّد حجم الـ JavaScript أو الـ CSS لمتجر مش مستخدمه.
- ثيم بيستورد كود من ثيم تاني (يربطهم ببعض).
- ثيم بيكسر الدفع أو السلة.
- أرقام الأداء أسوأ من: LCP ≤ 2.5 ث، INP ≤ 200 مللي ث، CLS ≤ 0.1 (عند الـ 75%).

## 3. القيود

- **الباك إند جاهز ومش بتاعنا:** Laravel، العنوان `…/api/v1` (نفس اللي الداشبورد بتستخدمه)، الرد ملفوف `{ data, meta }`، والأخطاء `{ code, message, errors }`.
- **كل طلب للمتجر لازم معاه `X-Store`:** الـ slug أو الدومين اللي المتجر شغال عليه. و`X-Device-Id` اختياري (16–128 حرف) والحدود بتتحسب بيه.
- **`Accept-Language`:** `ar` أو `en`.
- **ممنوع الكاش** على `me` و`auth` و`orders/*` و`unsubscribe/*` و`reviews/reviewable`.
- **إشعار تحديث الكاش:** الباك إند بيبعت `POST /api/revalidate` موقّع بـ HMAC ومعاه tags (`store:{id}`، `theme:{id}`، `product:{id}`، `grid:category:{id}`، ...).
- **قايمة الـ sections:** الباك إند بيقرا من المتجر قايمة الـ sections وإصداراتها (`themes.storefront_capabilities_url`) قبل ما يطلّع إصدار ثيم.
- **المسارات المحجوزة:** `products`، `categories`، `cart`، `checkout`، `account`، `orders`، `search`، `pages`، `api`، `preview`، `unsubscribe`، وأي مسار بيبدأ بـ `_`.
- **أدوات زي الداشبورد:** Node ≥ 24، pnpm 10، TypeScript، Zod، والأنواع متولّدة من `docs/api/openapi.en.json` و`docs/frontend/types.ts`.

## 4. الطرق اللي اتدرست

| الطريقة | الفكرة | المكسب | التمن | القرار |
|---|---|---|---|---|
| **1. ريبو واحد، كل ثيم package (pnpm workspace)** | تطبيق Next واحد، وكل ثيم فولدر package ليه حدود | deploy واحد، الثيم المنشور بس هو اللي بيتحمّل، الحدود بين الثيمات متفروضة بـ lint | لازم نلتزم بقواعد الاستيراد | **اتختارت** |
| 2. كل ثيم ريبو و npm package | الثيمات بتتنشر وتتنزل | مناسبة لمطوّرين برّه | versioning ونشر من غير فايدة دلوقتي | مؤجلة؛ 1 بتتحوّل لها بسهولة |
| 3. كل ثيم تطبيق Next منفصل | توجيه من الـ edge لتطبيق الثيم | عزل كامل | السلة والدفع متكررين، والبنية التحتية مضاعفة | مرفوضة |

وكمان اتحسم إن **الثيم بيتحكم في صفحات العرض بس** (الرئيسية، الأقسام، المنتج، الصفحات الحرة، البحث، 404). السلة والدفع والحساب وتتبع الطلب **صفحات المنصة**، وبتاخد tokens الثيم (ألوان، خطوط، حواف) بس. زي Shopify.

## 5. شكل الريبو

تطبيق Next.js واحد بـ `package.json` واحد. مفيش workspace ومفيش باكدجات: الثيم فولدر، والباك إند بيبعت مفتاحه، والـ registry بيعمله `import()` ديناميكي، فكود الثيم بيبقى chunk لوحده ومش بيتحمّل غير للمتجر اللي بيستخدمه.

```
store-swaqly/
├─ app/                             Next.js (App Router)
│  ├─ [locale]/
│  │  ├─ layout.tsx                 اللغة والاتجاه
│  │  ├─ error.tsx                  آخر حل لو صفحة وقعت
│  │  └─ [store]/
│  │     ├─ layout.tsx              يقرا الثيم، يحط الـ CSS والخطوط والـ tokens، أو صفحة "المتجر غير متاح"
│  │     └─ [[...path]]/page.tsx    أي مسار عرض → render → قالب الثيم
│  │     (بعدين: (platform)/cart|checkout|account|orders|unsubscribe/…)
│  └─ api/revalidate/route.ts       يتحقق من HMAC ويمسح الكاش بالـ tags   (بعدين: api/capabilities)
├─ src/
│  ├─ core/                         مفيش UI هنا
│  │  ├─ modules/<ميزة>/            المنطق بس، زي modules الداشبورد:
│  │  │     <ميزة>.api.ts · .types.ts · .rules.ts · .mocks.ts · index.ts
│  │  │     store (المتجر والثيم) · pages (render) · catalog · (بعدين: cart · checkout · orders · account · reviews · shipping)
│  │  ├─ mocks/                     بيجمع mocks الـ modules (handlers، server، http)
│  │  ├─ shared/                    http (الـ client والأخطاء) · i18n · money · links
│  │  ├─ contract/                  الأنواع المتولّدة
│  │  ├─ theme-contract/            شكل الثيم (interface) + Zod لمستند الصفحة
│  │  └─ test/                      fixtures من متجر demo، وأدوات الاختبار
│  ├─ themes/
│  │  ├─ registry.ts                مفتاح الباك إند → import('./<ثيم>')
│  │  └─ naseem/                    (souqly-basic)
│  │     ├─ manifest.json           الإعدادات، الـ sections، القوالب الافتراضية
│  │     ├─ index.ts                تصدير الثيم حسب الـ theme-contract
│  │     ├─ layout/ · templates/ · sections/ · blocks/
│  │     ├─ ui/                     Button، Input، Badge، Price… (الـ design system بتاع الثيم)
│  │     ├─ styles/ · fonts/        CSS الثيم وخطوطه
│  │     └─ tokens.ts               إعدادات الثيم → CSS variables
│  │  (بعدين: platform-ui/ للسلة والدفع والحساب، بنفس أسماء الـ modules)
│  ├─ lib/                          تحميل البيانات والكاش، الطلب → المتجر، التوقيع، أخطاء المتجر
│  └─ env.ts
├─ proxy.ts · instrumentation.ts · next.config.ts
├─ public/themes/<key>/<hash>.css   ناتج build الـ CSS لكل ثيم (متولّد)
├─ e2e/                             Playwright
├─ tooling/                         contract-gen، build-theme-css، check-budgets، اختبارات الـ lint
└─ docs/
```

**ثيم جديد:** فولدر جوه `src/themes/` فيه `manifest.json`، وسطر واحد في `registry.ts`. و`pnpm build:themes` بيبني CSS كل فولدر فيه `manifest.json`.

**قواعد الاستيراد (بتتفرض بـ ESLint، ومتختبرة في `tooling/lint-boundaries.test.ts`):**
- كل الاستيراد من `src` بيبقى بـ `@/` (زي الداشبورد): `@/core`، `@/lib/…`، `@/themes/registry`.
- الثيم بيستورد من `@/core` بس. ممنوع يستورد من `@/lib` أو `app` أو `@/env`، وممنوع من ثيم تاني، سواء بـ `@/themes/…` أو بمسار نسبي زي `../atelier/…`.
- `core` ما بيستوردش من أي حاجة فوقه: لا `@/lib` ولا `app` ولا الثيمات. ومفيهوش React (غير الأنواع) ولا CSS.
- جوه `core`: الـ module بيستورد من module تاني عن طريق الـ `index` بتاعه بس (`../catalog`، مش `../catalog/catalog.api`). و`shared` ما بيستوردش من أي module.
- الـ module بيتعمل لما الميزة بتاعته تتبني، مش قبلها.
- نداءات الباك إند بتتستورد من `@/core/modules/<ميزة>`. أما `@/core` نفسه فبيصدّر الأدوات المشتركة وعقد الثيم والقواعد، عشان كود الثيم اللي بيشتغل في المتصفح ما يسحبش نداءات API بالغلط.

## 6. عقد الثيم (theme-contract)

كل ثيم بيصدّر object بالشكل ده:

```ts
export interface StorefrontTheme {
  key: string                          // "naseem"
  manifest: ThemeManifest              // من manifest.json بعد التحقق بـ Zod
  stylesheet: string                   // مسار ملف الـ CSS بعد الـ build
  fonts: FontSpec[]                    // الخطوط اللي الثيم محتاجها
  tokens(settings): CssVars            // إعدادات التاجر → CSS variables
  Layout: ServerComponent<{ theme, store, children }>
  templates: Record<PageType, ServerComponent<{ document, data, entity }>>
  sections: Record<`${type}@${version}`, ServerComponent<SectionProps>>
  platformTokens(settings): PlatformTokens   // اللي صفحات المنصة تاخده
}
```

- **سجل الثيمات** في `src/themes/registry.ts`: `{ 'souqly-basic': () => import('./naseem') }`. المفتاح جاي من `GET /storefront/theme` (`theme.key`).
- **ثيم مش معروف** → الثيم الافتراضي + خطأ متسجّل ومراقَب.
- **section مش معروف أو إصدار مش مدعوم** → بيتجاهل بأمان + خطأ متسجّل (زي ما الخطة بتقول).

## 7. إزاي الصفحة بتترسم

1. **middleware:** الدومين → `X-Store`. اللغة: العربي على `/`، والإنجليزي على `/en/...`. لو فيه preview token في الرابط → كوكي معاينة. لو مفيش device id → كوكي جديدة.
2. **layout:** `GET /storefront/theme` (كاش طويل بـ tag الثيم) → يختار الثيم من السجل → يحط `<link>` لملف الـ CSS بتاعه، والخطوط بتاعته، و`<style>:root{…}</style>` من `tokens(settings)`.
3. **صفحة عرض:** `GET /storefront/render?path=…` (من غير بادئة اللغة) → `templates[pageType]` من الثيم → كل section بياخد بياناته من `data` اللي رجعت في نفس الرد. مفيش طلب لكل section.
4. **صفحة منصة:** بتترسم بـ `platform-ui` جوه `Layout` بتاع الثيم (عشان الهيدر والفوتر يفضلوا بتوع الثيم)، وبتاخد `platformTokens`.
5. **الكاش:**
   - مفتاح الكاش: الدومين + اللغة + المسار + رقم الـ revision المنشور.
   - الـ tags من `cache_tags` اللي `render` بيرجّعها.
   - السعر والمخزون بكاش قصير جدًا.
   - المعاينة من غير كاش ومعاها `noindex`.

## 8. ليه هيفضل سريع

- **الـ JavaScript:** الـ sections والـ templates Server Components، وده معناه صفر JavaScript في المتصفح. الـ JavaScript بيروح بس مع الأجزاء التفاعلية (السلة، البحث، اختيار المقاس، زرار أضف للسلة)، ودي بتتقسم chunks لكل ثيم، فمتجر "نسيم" عمره ما يحمّل chunk بتاعة ثيم تاني.
- **الـ CSS:** كل ثيم ليه ملف CSS واحد منفصل. بيتعمل له build بـ Tailwind v4 لوحده، و`@source` بيبص على فولدر الثيم بس. الناتج بيتحط في `public/themes/<key>/<hash>.css`، والـ layout بيحط `<link>` للثيم المنشور بس.
  - **الثيمات ما بتستوردش CSS من جوه الـ components**، لأن Next ساعتها ممكن يجمّع CSS كل الثيمات مع بعض.
  - كل ثيم بيستخدم Tailwind بـ prefix خاص بيه (`@import "tailwindcss" prefix(nsm)` → `nsm:flex`)، عشان كلاسات الثيم ما تتداخلش مع كلاسات `platform-ui` اللي بتظهر في نفس الصفحة.
- **الخطوط:** ملفات الخطوط جوه فولدر الثيم، و`@font-face` جوه CSS الثيم، و`<link rel="preload">` للخط الأساسي بس، و`display: swap`. مش هنستخدم `next/font` للثيمات، لأنه محتاج استيراد ثابت، وده هيحمّل خطوط كل الثيمات.
- **الصور:** مقاسات متولّدة وأبعاد ثابتة. صورة الـ Hero `priority`، والباقي lazy.
- **ميزانية:** حد أقصى لحجم الـ JavaScript والـ CSS لكل ثيم ولكل صفحة، بيتفحص في الـ CI.

## 8.1 shadcn/ui و Radix

- **`platform-ui`:** مبنية على shadcn/ui (Radix + Tailwind v4)، زي الداشبورد. الألوان والحواف والخطوط جاية من CSS variables الثيم (`platformTokens`)، فالسلة والدفع بياخدوا شكل الثيم من غير ما الكود يتغيّر.
- **كل ثيم:** بياخد نسخته من مكوّنات shadcn اللي محتاجها في `themes/<key>/ui/` (بـ `components.json` خاص بالثيم)، ويعيد تصميمها براحته. ده اللي بيدّي كل ثيم design system خاص بيه من غير ما نبدأ من الصفر.
- **Radix في المتصفح:** بيتستخدم بس في المكوّنات التفاعلية (Dialog، Sheet لقايمة الموبايل، Select، Popover). أي مكوّن عرض بس (زرار رابط، كارت، badge) بيفضل Server Component من غير Radix، عشان ما نزوّدش JavaScript.

## 9. صفحة "نسيم" الرئيسية (أول حاجة هتتبني)

حسب الـ canvas المعتمد، مع تعديلات المراجعة:

- **Sections الرئيسية:** شريط إعلان، هيدر (بقايمة موبايل)، Hero، أقسام، شبكة منتجات، بانر عرض + نقاط، مميزات المتجر، نشرة بريدية، فوتر.
- **من المراجعة، لازم يتنفّذ:**
  - `--accent-text` للنصوص بلون التمييز (التباين 4.5:1).
  - `:focus-visible` واضح على كل عنصر بيتضغط.
  - قايمة للموبايل تحت 820px.
  - صور حقيقية بمقاسات ثابتة.
  - الخصم بيتحسب من السعرين، مش بيتكتب.
  - أي رقم (تقييم، مدة توصيل) جاي من بيانات المتجر، ولو مش موجود بيختفي.
- **Variants جوه إعدادات الـ section** (من غير كود زيادة في المتصفح): الـ Hero (جنب بعض / بعرض الشاشة / في النص)، والكارت (بإطار / من غير)، وعناوين الأقسام (يمين / نص).

## 10. التواصل مع الباك إند

- **من السيرفر:** `fetch` مع `next: { tags, revalidate }`، والرد بيتفك من `{ data, meta }`. الأخطاء بتتحوّل لـ `ApiError { status, code, message, errors }`.
- **من المتصفح** (السلة والحساب): client صغير بـ `fetch` (مش axios، عشان الحجم). بيبعت `X-Store` و`X-Device-Id` و`Accept-Language`، وتوكن العميل مع `me` و`auth` بس.
- **الطلب:** `POST /storefront/orders` معاه `Idempotency-Key`.
- **التحقق:** متغيرات البيئة بتتشيّك بـ Zod أول ما التطبيق يشتغل. أهمها:
  - `NEXT_PUBLIC_API_URL` = نفس عنوان الداشبورد.
  - `STOREFRONT_REVALIDATE_SECRET` (نفس القيمة اللي في الباك إند).
  - `DEV_STORE` (الـ slug وقت التطوير).
  - `EDITOR_ORIGIN` (origin الداشبورد للمعاينة).
- **العقد:** نفس فكرة `contract.mjs` بتاعة الداشبورد: الأنواع بتتولّد من `docs/api` و`pnpm check:contract` بيفشل لو قديمة.

### 10.1 شكل الردود الفعلي (اتجرّب على الباك إند في 12 ديسمبر، متجر `demo`)

- **الغلاف:** `{ success, message, data, errors, code }`.
- **الفلوس:** بأصغر وحدة. `price: { amount: 45000, compare_at_amount: 60000, currency: "EGP" }` يعني 450 ج.م بدل 600. والتنسيق بيتعمل في `core/money`.
- **`GET /storefront/theme`** بيرجّع:
  - `theme.key` (`souqly-basic`)، و`version.version` (`1.1.0`).
  - `settings`: `color_primary`، `color_secondary`، `color_text`، `color_background`، `radius`، `font_heading`، `font_body`، `container_width`، `logo`، `logo_width`، `logo_source`.
  - `header.document` و`footer.document`: الـ sections هي `announcementBar@1` و`header@2` و`footer@1`.
  - `fonts`: كل خط معاه `files` و`files_state`. ممكن ترجع `missing`، وساعتها الثيم بيستخدم خط النظام البديل.
  - `revision` و`cache_tags`.
- **`GET /storefront/render?path=/`** بيرجّع:
  - `type: "index"`، و`template`، و`document`.
  - sections الرئيسية في `souqly-basic` 1.1.0: `hero@1` (blocks: `heading`، `button`)، و`categoryList@1`، و`productGrid@1`، و`newsletter@1`.
  - `data.products|categories|pages|media|sections`، و`cache_tags`.
- **`GET /storefront/store`:** الاسم، واللغة، والعملة، والـ branding، والإعلان، والشحن والمناطق، والـ capabilities. **ده أول طلب لما الموقع يفتح.**
- **الحد الأدنى اللي "نسيم" لازم يدعمه:** `announcementBar@1`، `header@2`، `footer@1`، `hero@1`، `categoryList@1`، `productGrid@1`، `newsletter@1`، والـ blocks `heading` و`button`. أي section زيادة في التصميم (بانر العرض، مميزات المتجر) بينزل في إصدار جديد من الـ manifest.

### 10.2 إشعار تحديث الكاش (من `docs/frontend/README.en.md`)

- **الـ headers:** `X-Souqly-Timestamp` (ثواني Unix)، و`X-Souqly-Signature: sha256=<hex>`.
- **التوقيع:** `hex = HMAC-SHA256(STOREFRONT_REVALIDATE_SECRET, "{timestamp}.{body}")`.
- **الـ body (`StorefrontRevalidateBody`):** `{ id, event, store_id, tags, payload, sent_at }`.
- **الترتيب:** التوقيع بيتشيّك الأول، والمقارنة بوقت ثابت (constant-time)، والطلبات القديمة بتترفض. بعدها `revalidateTag` لكل tag.
- **`X-Store`:** الباك إند بيقبل الدومين زي ما هو، والتعامل مع `www` والدومينات الخاصة عنده (اتأكد 12 ديسمبر).

## 11. الاختبارات

- **وحدات:** `tokens()`، السجل والـ fallback، التحقق من HMAC، تحويل المسارات واللغة، حساب الخصم.
- **عقد:** كل `manifest.json` بيعدّي من Zod، وكل section في الـ manifest موجود في الثيم (`pnpm check:themes`).
- **Mocks:** MSW بيرد على `/storefront/*` من fixtures، عشان نشتغل من غير باك إند (زي الداشبورد).
- **E2E (Playwright):** الرئيسية بالعربي والإنجليزي، الموبايل، والكيبورد.
- **الأداء:** Lighthouse CI على الرئيسية، ويفشل لو عدّى الميزانية.

## 12. اللي متساب لاختيار المطوّر

اختيار lint rule للحدود (eslint-plugin-boundaries أو `no-restricted-imports`)، وشكل الـ fixtures، وتقسيم الـ hooks جوه `headless/`، وأسماء الكلاسات جوه الثيم طالما ليها prefix.

## 13. أسئلة مفتوحة

1. ~~"نسيم" والقالب الافتراضي~~ **اتحسم (12 ديسمبر):**
   - "نسيم" هو `souqly-basic`. الفولدر `themes/naseem`، والسجل بيربط المفتاح `souqly-basic` بيه.
   - المتاجر الموجودة بتاخد "نسيم" من غير ما تتنقل.
   - "نسيم" لازم يدعم كل الـ sections اللي في manifest `souqly-basic` الحالي، أو ينزل إصدار جديد بخطوات migration.
2. **أسماء الـ sections لكل ثيم (مستني رد شريك الباك إند):** الباك إند لازم يقبل sections خاصة بكل ثيم، سواء بأسماء زي `naseem/hero` في الـ manifest، أو بقايمة capabilities مقسومة لكل ثيم. ده محتاج تأكيد من شريك الباك إند، وممكن يبقى تعديل عنده.

## 14. قرارات اتاخدت من غير ما حد يطلبها (لمراجعتها)

- الاستضافة على Vercel، زي الداشبورد.
- العربي على `/`، والإنجليزي على `/en`.
- Tailwind v4 بـ build منفصل لكل ثيم، وبـ prefix، والخطوط جوه فولدر الثيم من غير `next/font`.
- **تطبيق واحد من غير باكدجات (12 ديسمبر، بطلب صاحب المشروع):** الثيم فولدر بيتحمّل بـ `import()` بمفتاحه، بدل باكدج لكل ثيم. الحدود اللي كانت بين الباكدجات بقت قواعد lint على الفولدرات.
- `fetch` بدل axios في المتجر، على السيرفر والمتصفح.
- MSW وfixtures عشان نشتغل من غير باك إند.
- الريبو لسه مش git: أول خطوة في خطة التنفيذ هتبقى `git init` وربطه بريبو جديد على GitHub.
- **ميزانية الحجم:** JavaScript لحد 170 KB وCSS لحد 25 KB (gzip) على الرئيسية، من غير ملفات `noModule` لأن المتصفحات الحديثة مش بتنزّلها. React والـ router بتوع Next لوحدهم حوالي 125 KB، والصفحة الرئيسية في M1 بتحمّل 154 KB.
- **الكاش:** الـ API client مش بيستخدم كاش الـ fetch بتاع Next. الكاش كله في `'use cache'` بالـ `cache_tags` اللي راجعة من الباك إند، عشان `revalidateTag` يمسح النسخة القديمة فعلًا. المتجر اللي مش موجود أو مش متاح بيتكاش ثواني بس.
- **صفحة "المتجر غير موجود" أو "غير متاح":** صفحة من المنصة من غير ثيم وبـ `noindex`. بترجع HTTP 200 مش 404/503، لأن الصفحة بتتبعت على أجزاء (streaming)، زي الصفحة اللي مش موجودة.
- **الصور:** أي صورة من دومين مش في `IMAGE_HOSTS` أو دومين الـ API بتتحمّل زي ما هي من غير ما تعدّي على الـ image optimizer.
