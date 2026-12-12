# Souqly Merchant Dashboard — خطة التنفيذ

> **المرجع:** `ARCHITECTURE.md` (v4.1). الخطة دي بتقول **مين يبني إيه وبأنهي ترتيب**، و**المصادر اللي كل module لازم يقراها**.
> **القرارات المتفق عليها (2 ديسمبر 2026):**
> - **محرر الثيمات (الاختيار أ):** كل حاجة **ما عدا** المحرر بالمعاينة الحية.
> - **الملفات الناقصة:** `verticals-plan` و`decisions.md` و`labels.php` مش متاحين، فهنعتمد على الدليل و`types.ts`.
> - **صلاحية `shipping`:** موجودة، فبقوا 13 صلاحية.

---

## 1. المراحل

| # | المرحلة | مين | المخرجات |
|---|---|---|---|
| 0 | الأساس | أنا | الهيكل بقى للتاجر، والـ 14 module متسجلين في الـ config، والجلسة، والـ guards، والـ layouts، والـ banners، والـ MSW، والدخول البسيط |
| 0.5 | الأدوات المشتركة | أنا | الـ components والـ hooks المشتركة (القسم 3)، عشان ما يتكتبوش 14 مرة |
| 1 | الموجة الأولى | 6 agents بالتوازي | `auth`، و`home`، و`orders`، و`customers`، و`catalog`، و`media` |
| 2 | الموجة التانية | 6 agents | `settings`، و`shipping`، و`team`، و`billing`، و`marketing`، و`reviews` |
| 3 | الموجة التالتة | 2 agents | `design` (من غير المحرر الحي)، و`reports` |
| 4 | الختام | أنا | تجميع كل حاجة، و`pnpm check`، وtests الـ guards، والـ build، والصور، والـ PR |

**ليه الترتيب ده:**
- **الموجة الأولى** فيها الشغل اليومي (الطلبات والعملاء والمنتجات)، ومعاه الـ auth كامل.
- **الموجة التانية** بتعتمد على اللي قبلها: الكوبونات والنقاط بيلمسوا العملاء والطلبات، والشحن بيلمس الطلبات.
- **`design`** آخر حاجة لأنه الأكبر (46 endpoint)، ولأن جزء منه مستني واجهة المتجر.

---

## 2. طريقة شغل كل agent

1. **القراءة:** يقرا كل المصادر اللي في القسم 4 للـ module بتاعه:
   - أقسام الدليل `docs/frontend/README.en.md` (والعربي `README.md` للنصوص)
   - شاشات `docs/design/merchant/*.html`، **وصندوق الـ API اللي تحت كل شاشة**، والحالات المرسومة فيها (فاضي، وتحميل، وخطأ، و422، و402، و409، وصلاحيات، وحالة المتجر)
   - الـ endpoints في `docs/api/openapi.en.json` (بالـ tag)، والأنواع في `src/contract/curated.ts`
   - جداول الأخطاء والنصوص المقترحة
2. **البناء جوه `src/modules/<name>/` بس:**
   - `*.api.ts` و`*.queries.ts` و`*.schemas.ts` و`*.rules.ts` و`*.types.ts`
   - `pages/` و`components/` و`locales/{ar,en}`
   - `*.mocks.ts` و`*.routes.tsx` و`*.nav.ts`
3. **ممنوع يلمس أي حاجة برا فولدره.** لو محتاج حاجة مشتركة أو route أو صلاحية، يكتبها في `NEEDS.md` جوه فولدره، وأنا بضيفها.
4. **الـ tests:**
   - **unit:** للقواعد (`*.rules.test.ts`) والـ schemas.
   - **integration:** لكل شاشة بالـ MSW. بتغطي الحالة العادية والفاضي والخطأ والـ 422، وصلاحية ناقصة، وباقة مقفولة لو فيه.
5. **المراجعة:** agent تاني بيراجع الكود ويطابقه مع الدوكس والتصميم. بيدوّر على:
   - bugs
   - endpoint أو حقل غلط
   - حالة مرسومة في التصميم ومش مبنية
   - نص مكتوب في الكود بدل الترجمة
   - تفرّع على `message` بدل `code`
   - فلوس مش بالـ minor units
   - تاريخ مش بتوقيت المتجر
   - Idempotency-Key ناقص
   - خرق لقواعد الاستيراد

   والملاحظات بتتصلّح، وبعدها الـ tests بتتشغّل تاني.
6. **معيار الخلاص (Definition of Done):**
   - `pnpm lint` و`pnpm typecheck` و`pnpm test` كلهم نضاف
   - كل شاشة التصميم بتاعها موجود اتبنت، أو مكتوب ليه ما اتبنتش
   - مفيش ولا نص مكتوب في الكود من غير ترجمة، والعربي والإنجليزي متطابقين

---

## 3. الأدوات المشتركة (المرحلة 0.5، قبل الـ agents)

| الأداة | ليه | المصدر |
|---|---|---|
| `DataTable` + `useTableParams` (فلاتر وpagination في الـ URL، وحجم الصفحة من `meta`) | كل الشاشات اللي فيها لستة | §2، §22.11 |
| فلتر الأرشيف + زرار الاسترجاع | DELETE بيأرشف | §24، api README |
| `HistoryTimeline` (`ChangeRecord`، والـ label من السيرفر) | سجل لكل حاجة | §24، §25 |
| `useIdempotentMutation` (key لكل ضغطة، ونفسه في الـ retry، والـ replay) | الفلوس والحالات | §22.3 |
| `ConflictNotice` (`409 product_changed`، `*_slug_taken`) | التعديل في نفس الوقت | §25 |
| `MoneyText` / `MoneyInput` (minor units، و`money_visible`) | الفلوس | §2، §22.6 |
| `TranslatedInput` (`{ar, en}`) | الحقول اللي بلغتين | §2 |
| `DownloadButton` + `api.download` (الـ CSV بيرجع blob على طول، مش job). والـ signed links بتتفتح كروابط عادية | الـ CSV والـ import | §17.12، §26 |
| `ConfirmDialog` بالسبب (3–300 حرف) + `DryRunPreview` | العمليات الخطيرة | §17، §28 |
| `StatusBadge` بالألوان والأسماء من الدليل | الطلبات والدفع والمخزون وغيرهم | §7، §16.15، §17.18 |
| `resolveAccess` (صلاحية × باقة × capability × حالة)، و`useLimit`، و`<Gate>`، و`UpgradeView` | الوصول | §3، §5.7، §17.6، §17.8، §28 |
| شيل حروف التحكم من النص في الـ axios | `422 nul_character` | §27 |

---

## 4. خريطة المصادر لكل module

> الأرقام هي أقسام `docs/frontend/README.en.md`. وفيه أقسام **لازم كل agent يقراها**: §2 (القواعد)، و§7 (الألوان والحالات)، و§18 (اللغة)، و§22.2 و§24.2 و§25.1 (التغييرات اللي بتكسر الكود القديم)، و§27.

| Module | أقسام الدليل | التصميم | الـ API (tag) | ملاحظات |
|---|---|---|---|---|
| `auth` | §3، §16.9، §17.7، §17.9، §18.2، §21.3 | `auth/login`، `two-factor`، `register`، `forgot-password`، `reset-password`، `verify-email`، `verify-phone`، `accept-terms`، `pricing`، `merchant/security` | Merchant auth، `/admin/store/terms`، `/admin/store/owner-phone/*`، `/platform/plans`، `blueprints`، `terms`، `slug-availability` | لستة الأجهزة مقترح، فمش هتتبني |
| `home` | §4 (Home)، §17.7 (كارت الموبايل)، §16.1 | `merchant/dashboard` | Dashboard: home | الكروت بتظهر حسب صلاحية كل واحد |
| `orders` | §4 (Orders)، §6، §16.2، §16.3، §16.5، §16.6، §17.2، §17.3، §17.15، §21.2، §22.3، §22.5، §24.6، §25.1 (الملاحظات)، §30.2 (الطلب اليدوي بالمنطقة) | `orders`، `order`، `order-new` (و`returns` كمرجع شكل بس) | Dashboard: orders | المرتجعات من صفحة الطلب، لأن لستة المرتجعات على مستوى المتجر مقترح |
| `customers` | §4 (Customers)، §16.7، §17.13، §17.14، §24.7، §26 (ملفات الـ import) | `customers`، `customer`، `privacy-requests` | Dashboard: customers | `cod_risk` ميزة مهمة للتاجر |
| `catalog` | §4 (Products، Custom fields)، §16.5، §22.8، §24.4، §24.5، §25.1 (الـ slug)، §28 (`variants`) | `products`، `product`، `categories`، `custom-fields` | Dashboard: products and categories، custom fields | `409 product_changed`، وسجل المخزون |
| `media` | §20.1–20.4 (مكتبة الميديا)، §24.4 (المساحة) | `media` | Dashboard: media library | `max_media_storage_mb` |
| `settings` | §4 (Store and settings)، §17.5، §17.10، §22.7، §28 (capabilities ونوع النشاط) | `settings`، `close-store` | Dashboard: store | **سجل التغييرات وشاشة الـ capabilities مالهمش تصميم**، فهيتبنوا بنفس الـ design system |
| `shipping` | §30 | قسم في `settings` | Dashboard: shipping | صلاحية `shipping`، و`mode` بين flat وzones، والـ capability بتاعتها `shipping_zones` |
| `team` | §4 (Staff and audit)، §14.1، §16.4 | `staff`، `activity` | Dashboard: team and roles | مفيش دعوة بالإيميل |
| `billing` | §5.7، §17.6، §17.11، §22.6، §24 | `billing`، `invoice` | Dashboard: billing | الدفع تحويل يدوي |
| `marketing` | §4 (Coupons)، §5.6، §17.4 | `coupons`، `loyalty`، `referrals` | Dashboard: coupons، loyalty | entitlements `coupons` و`loyalty_points` و`referrals`، وcapability `coupons` |
| `reviews` | §13.7–13.10 | `reviews` | Dashboard: reviews | `reviews_plus` |
| `design` | §20 كله (المراحل A–E)، §21.4، وخطة الثيمات §11 و§17 | `themes`، `pages`، `page-templates`، `preview-links`، `storefront-notifications` (`theme-editor` كمرجع بس) | Dashboard: design | **من غير المحرر الحي.** مكانه: فورم إعدادات، وترتيب الـ sections والـ blocks كلستة، والمعاينة بتفتح المتجر برا |
| `reports` | §4 (Home) | `reports` | Dashboard: home | التقارير المفصلة مقترح، فهيتبني من `/admin/dashboard` بس |

---

## 5. حاجات مش هتتبني (مقترح أو مش في الـ API)

- **من `design/README`:** التقارير المفصلة، ولستة الأجهزة، وحقول SEO، وتفضيلات الإشعارات، ولستة المرتجعات على مستوى المتجر، وكشف النقاط
- **من الدليل §8:**
  - الدفع أونلاين
  - تعديل بنود الطلب بعد ما يتعمل
  - دعوة موظف بالإيميل
  - شراء الإضافات
  - إشعارات واتساب
  - دومين مخصص
- **من الثيمات:** المحرر بالسحب والإفلات بالمعاينة الحية، و«معاينة قبل الإضافة». الاتنين مستنيين واجهة المتجر
- **من الـ layout:** **store switcher**، لأن مفيش endpoint بيرجّع لستة المتاجر. **وجرس الإشعارات**، لأن مفيش API للإشعارات

> **بعد المرحلة 0.5:** الـ rich text اتنقل لموجة `design`، لأنه بيستخدم في الصفحات وإعدادات الثيم بس (وصف المنتج نص عادي). ودليل بناء الـ module للـ agents في `docs/plan/module-guide.md`.

## 6. أسئلة للباك إند (مش بتوقف الشغل)

1. صلاحية `shipping` مش موجودة في `types.ts`، بس §30 بيقول إنها موجودة. اعتبرناها موجودة.
2. لستة روابط المعاينة على مستوى المتجر: `design/README` بيقول مقترح، و§20.25 بيقول اتبنت.
3. الملفات اللي الدوكس بيشاور عليها ومش موجودة: `verticals-plan`، و`deployment-plan`، و`technical`، و`business`، و`decisions.md`، و`labels.php`.
4. **لستة الـ tags المسموحة في الـ rich text** (الـ allowlist §21.4) مش موجودة في الدوكس. الـ editor بتاع `design` هيطلّع tags محافظة (`p`، `br`، `strong`، `em`، `a`، `ul`، `ol`، `li`، `h2`، `h3`) لحد ما نعرفها.
