# دليل الفرونت — Souqly API v1

الباك إند API فقط (JSON) ومنفصل تمامًا عن الفرونت. الدليل ده فيه كل اللي محتاجه عشان تبني عليه.

| الملف | فيه إيه |
|---|---|
| `README.md` | القواعد العامة، كل الـ endpoints، والديزاين |
| [`types.ts`](types.ts) | TypeScript types لكل request و response. ومن 25 نوفمبر 2026 كل pull request بيعمله compile مع `api-client.ts` بـ `tsc --noEmit --strict --target es2022 --lib es2022,dom`، بـ TypeScript 7.0.2 (الـ job `types` في الـ CI)، فالملفين دايمًا بيعملوا compile زي ما هم |
| توثيق الـ API | `/docs/api` (صفحة تفاعلية، والعربي بـ `?lang=ar`)، ومجموعة Postman وأوامر curl في [`docs/api/`](../api/README.md): قسم 19 |
| [`api-client.ts`](api-client.ts) | client جاهز بـ `fetch` (انسخه زي ما هو أو استخدمه كمرجع) |
| الديزاين | [`docs/design/`](../design/README.md): 69 شاشة كصفحات HTML على الجهاز (قسم 23)؛ مفيش حاجة منشورة أونلاين |

---

## 1. الصورة العامة

تلات تطبيقات فرونت بتكلم API واحد:

| التطبيق | مين بيستخدمه | بيتعرّف على المتجر إزاي | الـ endpoints |
|---|---|---|---|
| **Dashboard** (لوحة التحكم) | التاجر وفريقه | من الـ token (المستخدم تابع لمتجر واحد) | `/auth/*` و `/admin/*` |
| **Storefront** (واجهة المتجر) | العميل | هيدر `X-Store` | `/storefront/*` |
| **لوحة إدارة المنصة** (قسم 9) | اللي بيشغّلوا المنصة نفسها (مسؤولين المنصة) | مش تابعة لمتجر: بتشوف كل المتاجر | `/platform/*` |

**Base URL:** `{API_HOST}/api/v1` — محليًا: `http://127.0.0.1:8000/api/v1`

### تشغيل الباك محليًا

```bash
composer install
php artisan migrate:fresh --seed   # بيعمل متجر تجريبي
php artisan storage:link           # عشان الصور المرفوعة تتفتح
php artisan serve
```

**المتجر التجريبي:**
- Dashboard: `demo@souqly.test` / `password`
- Storefront: `X-Store: demo`
- فيه 6 منتجات، تصنيفين، 4 طلبات بحالات مختلفة، كوبون `WELCOME10`، و 3 حقول مخصصة.

---

## 2. القواعد اللي بتنطبق على كل request

### Headers

| Header | إمتى | القيمة |
|---|---|---|
| `Accept: application/json` | دايمًا | — |
| `Authorization: Bearer {token}` | Dashboard | الـ token من login/register |
| `X-Store` | Storefront | slug المتجر (`demo`) **أو** الدومين اللي الواجهة شغالة عليه (`shop.example.com`) |
| `Accept-Language` | دايمًا (من 20 نوفمبر) | لغة الواجهة، `ar` أو `en` (الأكواد الإقليمية زي `ar-EG` بتتقري `ar`، وأي لغة تانية بتتجاهل). هي اللي بتحدد لغة كل `message`؛ ومن غيرها: `locale` بتاع الحساب الداخل، وبعدين `default_locale` بتاع المتجر، وبعدين إعداد المنصة `accounts.default_locale` (`ar`). كل رد بيقول استخدم أنهي لغة في `Content-Language` — قسم 18 |
| `Idempotency-Key` | مع إنشاء طلب (قسم 6)؛ ومن الدفعة الأولى من المراجعة على كتابات الفلوس والحالة في الداشبورد: `POST /admin/orders/{id}/status` و `/returns` و `/exchange` و `/payments` و `/payments/{paymentId}/reverse` و `POST /admin/products` | UUID، **واحد لكل فعل من المستخدم ونفسه في كل إعادة محاولة** للفعل ده — قسم 22.3 |
| `X-Device-Id` | Storefront (من 20 نوفمبر) | معرّف عشوائي للجهاز (16–128 حرف: حروف إنجليزي وأرقام و `-` `_`)، **يتولّد مرة واحدة ويتحفظ** (`localStorage`) ويتبعت مع كل نداء. الحدود بتتعد عليه بدل عنوان الـ IP — قسم 16.8 |

> الـ Storefront يبعت في `X-Store` قيمة `window.location.hostname` في الـ production، و slug ثابت في الـ development.
> CORS مفتوح لكل الـ origins، والـ auth بالـ Bearer token (مفيش cookies).

### شكل الرد (Envelope)

كل الردود بنفس الشكل، **والـ HTTP status دايمًا صح**:

```jsonc
// نجاح
{ "success": true, "message": "OK", "data": { }, "errors": null, "code": null }

// قائمة بصفحات
{ "success": true, "message": "OK", "data": [ ], "errors": null, "code": null,
  "meta": { "current_page": 1, "per_page": 20, "total": 57, "last_page": 3 } }

// خطأ
{ "success": false, "message": "…", "data": null, "errors": { }, "code": "out_of_stock" }
```

- `message` جاهزة للعرض **زي ما هي**، بلغة الطلب (من 20 نوفمبر: عربي فصحى، أو إنجليزي — قسم 18). **اعتمد على `code`** (وعلى `errors.reason` لو موجود) في المنطق، وعمرك ما تعتمد على النص.
- الـ pagination: `?page=2&per_page=20`.
- **عمرك ما تعتمد على ترتيب المفاتيح جوه أي object** (من 25 نوفمبر): الـ object اللي السيرفر خزّنه (اسم `{ar, en}`، أو إعدادات، أو قيم حقول مخصصة، أو مستندات ثيم، أو صلاحيات) ممكن يرجع بمفاتيحه بترتيب غير اللي بعته بيه، لأن قاعدة البيانات بترتّبها (المفاتيح الأقصر الأول). اقرا كل مفتاح باسمه، وقارن الـ objects بمحتواها وعمرك ما تقارنها كنص JSON، واعرض أي قايمة طالعة من object بترتيب من عندك (`position`، أو مفتاح مترتّب). والـ arrays بتحافظ على ترتيبها — قسم 27.

### الأخطاء

| HTTP | `code` | المعنى | تتصرف إزاي |
|---|---|---|---|
| 422 | `validation_failed` | بيانات غلط | `errors` = `{ "customer.phone": ["…"] }` — اعرض كل رسالة تحت الحقل بتاعها |
| 422 | `validation_failed` (`nul_character`، من 25 نوفمبر) | نص في الطلب فيه المحرف NUL (الرمز 0، `\u0000`)، في أي حقل أو مفتاح، والـ query string كمان | `errors` بتسمّي كل حقل؛ شيل محارف التحكم من النص الملصوق قبل ما تبعت — قسم 27 |
| 401 | `unauthenticated` | مفيش token أو انتهى | امسح الـ token وروح للـ login |
| 401 | `invalid_credentials` | إيميل أو باسورد غلط | رسالة في فورم الـ login |
| 429 | `too_many_attempts` | محاولات دخول غلط كتير: 5 لنفس الإيميل من نفس العنوان، **أو** 20 على نفس الحساب من أي عنوان (من 20 نوفمبر) — الاتنين إعدادات منصة | اعرض عدّاد من `errors.retry_after` (ثواني) |
| 422 | `invalid_reset_token` | رابط استرجاع غلط أو منتهي | اطلب رابط جديد |
| 403 | `forbidden` | الموظف مالوش صلاحية القسم ده (وكمان: خصم يدوي أو سعر توصيل مختلف من غير صلاحية `pricing`). لو معاه `errors.permissions`: حاول يدّي (بدور أو مباشرة) صلاحيات مش معاه. في لوحة المنصة معاه `errors.requires` | اخفي القسم أصلًا من `user.permissions` (أو `admin.permissions` في المنصة). التفاصيل والنصوص في قسم 14 |
| 409 | `role_in_use` | حذف دور حد شايله | `errors.staff` (المتجر) أو `errors.admins` (المنصة) = `[{id, name}]` — اعرضهم في نافذة (قسم 14) |
| 409 | `last_super_admin` | (المنصة) إيقاف أو شيل "مسؤول عام" وهو آخر واحد شغّال | قسم 14.2 |
| 403 | `account_disabled` | (المنصة) حساب المسؤول موقوف. **ومن 20 نوفمبر في لوحة التاجر كمان:** عضو فريق اتوقف (بعد كلمة مرور صح) | امسح الـ token وارجع لشاشة الدخول برسالة (قسم 14.2 / 16.4) |
| 409 | `order_not_editable` | تعديل الاسم / العنوان / المدفوع مقدمًا بعد ما الطلب اتشحن | `errors.status` — اخفي زراير التعديل بعد `processing` |
| 403 | `origin_not_allowed` | لوحة التحكم مفتوحة من دومين غير مسجّل | خطأ إعداد — راجع `DASHBOARD_ORIGINS` |
| 403 | `owner_protected` | محاولة تعديل/حذف صاحب المتجر | — |
| 403 | `no_store` / `store_suspended` | غير مسموح | صفحة خطأ |
| 409 | `option_in_use` | حذف اختيار مستخدم في حقل مخصص | `errors.options` = `{ "القيمة": عدد العناصر }` |
| 422 | `custom_field_limit_reached` | وصل السقف التقني (50 حقل افتراضيًا، إعداد منصة `catalog.custom_fields.max_per_entity`). حد الباقة بييجي قبله بـ `402 plan_limit_reached` | اقترح أرشفة حقل |
| 422 | `rejected` | الطلب اترفض كـ bot | رسالة عامة |
| 422 | `order_not_accepted` | المتجر مش بيقبل طلبات العميل ده | "تعذّر إتمام الطلب، برجاء التواصل مع المتجر" — من غير ذكر أي سبب |
| 402 | `order_limit_reached` | المتجر خلّص حد طلبات باقته الشهري، وسياسة باقته بتوقف الطلب ده | **الواجهة:** مفيش تفاصيل — رسالة عامة "المتجر مش بياخد طلبات دلوقتي" (قسم 6). **اللوحة:** `errors` = `{ limit, used, policy }` — قسم 5.7 |
| 422 | `import_invalid` | ملف استيراد العملاء غير صالح | اعرض `message` والأعمدة المطلوبة من `errors.expected_columns` |
| 404 | `not_found` | العنصر مش موجود (أو تابع لمتجر تاني) | صفحة 404 |
| 404 | `store_not_found` | `X-Store` مش معروف | صفحة "المتجر غير موجود" |
| 503 | `store_unavailable` | المتجر موقوف (والمقفول من الدفعة التانية: `410 store_closed`، قسم 17.8) | صفحة "المتجر غير متاح حاليًا" |
| 422 | `product_unavailable` | منتج اتحذف/اتخفى | `errors.product_ids` — شيلهم من السلة |
| 422 | `variant_required` | لازم يختار مقاس/خيار | `errors.product_id` |
| 422 | `out_of_stock` | الكمية مش متاحة | `errors.items[]` فيها `available` لكل منتج — عدّل الكمية |
| 422 | `coupon_invalid` | الكوبون مش صالح | `message` فيها السبب |
| 422 | `payment_method_unavailable` | طريقة الدفع مقفولة | — |
| 409 | `invalid_status_transition` | تغيير حالة غير مسموح | `errors.allowed` — اعمل refresh للطلب |
| 429 | `too_many_requests` | نداءات كتير (الحدود في الدقيقة إعدادات منصة: مجموعة `limits`، قسم 9). في الواجهة من 20 نوفمبر بتتعد لكل جهاز (`X-Device-Id`) ولكل رقم، والعنوان حد خارجي واسع (قسم 16.8) | استنى وجرّب تاني |
| 401 | `review_identity_required` | تقييم من غير token عميل ولا `tracking_token` | **ما تعملش logout**: اعرض "ادخل حسابك أو افتح رابط طلبك" (قسم 13) |
| 403 | `reviews_disabled` · `review_not_allowed` · `review_purchase_required` · `review_photos_disabled` | التقييم مش متاح (المتجر قافله / العميل ممنوع / ما استلمش المنتج / الصور مقفولة) | جدول الأخطاء الكامل في قسم 13 |
| 409 | `review_exists` · `review_not_editable` · `review_not_yours` · `invalid_review_status` | تعارض في التقييمات | قسم 13 |
| 422 | `review_own` | تصويت أو بلاغ على تقييمك إنت | اخفي الزرارين على تقييم صاحبه |
| 429 | `review_limit_reached` | تقييمات كتير في يوم، أو صور مرفوعة كتير من غير تقييم | قسم 13 |
| 401 | `review_sign_in_required` | (التقييمات، من 20 نوفمبر) رابط تتبع (`tracking_token`) اتستخدم لعميل **عنده حساب** (كلمة مرور): كتابة، `reviewable`، صور، تعديل، حذف | **ما تعملش logout** وما تعرضش الفورم: ودّي العميل يدخل حسابه ("ادخل حسابك عشان تكمّل")، ورجّعه لنفس الصفحة، وكرّر النداء بالـ token بتاع العميل (قسم 15) |
| 409 | `order_status_changed` | أمر مجدول (قفل الطلبات المشحونة / إلغاء اللي ما اتأكدتش) لقى الطلب اتغيّر في النص فسابه زي ما هو؛ `errors.status` = حالته دلوقتي | نداءات اللوحة ما بتاخدهوش دلوقتي؛ لو وصل في يوم، حدّث الطلب زي `invalid_status_transition` |
| 429 | `otp_limit_reached` | أكواد تأكيد كتير للرقم ده: 5 في الساعة في المتجر الواحد، **أو** 10 في الساعة في كل المتاجر مع بعض (من 20 نوفمبر، ومعاه `errors.retry_after`) | "طلبت أكواد كتير للرقم ده، جرّب بعد ساعة" — وعدّاد لو `retry_after` موجود |
| 503 | `email_not_sent` | (اللوحة، من 20 نوفمبر) `POST /auth/email/resend` ما قدرش يبعت الإيميل | "ما قدرناش نبعت الإيميل دلوقتي، جرّب كمان شوية" + زرار إعادة المحاولة |
| 409 / 422 | `payment_not_allowed` · `payment_exceeds_due` · `refund_exceeds_due` · `payment_already_reversed` · `payment_not_reversible` | (من 20 نوفمبر) سجل فلوس الطلب: استلام بعد الشحن (من 22 نوفمبر مسموح على طلب اتسلّم وفاضل عليه تحصيل)، مبلغ أكبر من الباقي، رد أكبر من المطلوب رده، عكس سطر اتعكس أو ما ينفعش يتعكس (من 22 نوفمبر كمان سطر الاستبدال) | قسمين 16.2 و 21.2 |
| 409 | `stock_changed` · `stock_insufficient` | (من 20 نوفمبر) المخزون اتغيّر من ساعة ما اتقرا، أو التعديل هينزّله تحت الصفر؛ `errors.current_stock_quantity` | اعرض الرقم الحالي واطلب تأكيد — قسم 16.5 |
| 409 | `return_window_passed` | (من 20 نوفمبر) "مرتجع" لطلب اتسلّم من أكتر من مهلة المرتجع (30 يوم افتراضيًا)؛ `errors` = `{ delivered_at, return_window_days, window_closed_at }` | قسم 16.6 |
| 401 / 422 / 409 / 403 | `two_factor_challenge_expired` · `invalid_two_factor_code` · `two_factor_already_enabled` · `two_factor_not_pending` · `two_factor_not_enabled` · `two_factor_setup_required` · `two_factor_required_by_platform` | (من 20 نوفمبر) الدخول بخطوتين | قسم 16.9 |
| 409 / 422 | `duplicate_payment_reference` · `payment_exceeds_balance` · `invoice_has_payments` · `confirmation_required` | (لوحة المنصة، من 20 نوفمبر) دفع الفواتير، وتغيير باقة بيقلّل اللي المتاجر بتاخده (من 22 نوفمبر كمان تعديل إضافة أو تحديث اللي عندهم) | أقسام 16.10 و 16.12 و 21.7 |
| 409 / 410 / 403 / 402 / 422 / 404 | `store_winding_down` · `store_closed` · `store_on_holiday` · `terms_acceptance_required` · `terms_version_mismatch` · `message_allowance_reached` · `store_email_unverified` · `customer_merged` · `return_not_allowed` · `return_lines_invalid` · `coupon_first_order_only` · `coupon_used_up_for_customer` · … | (الدفعة التانية، 26 كود) حالات المتجر، الإجازة، الشروط، الرسايل، العميل المدموج، المرتجع الجزئي، الكوبونات، الزيادة عن الباقة، القفل، الخصوصية | الجدول الكامل والنصوص المقترحة في قسم 17.17 |
| 409 / 404 / 422 | `conflict` · `not_found` · `out_of_range` · `idempotency_key_conflict` · `idempotency_key_in_progress` | (من الدفعة الأولى من المراجعة) طلب تاني عمل نفس الحاجة قبلها بلحظة؛ id مش مظبوط في الـ URL (404، عمره ما بقى 500)؛ رقم أكبر من اللي يتخزّن؛ `Idempotency-Key` اتستخدم لطلب مختلف، أو طلبه الأول لسه شغّال | قسم 22.4 و 22.14 |
| 500 | `server_error` | خطأ في السيرفر | رسالة عامة |

### الفلوس — أهم قاعدة

كل المبالغ **أعداد صحيحة بأصغر وحدة للعملة**: `25000` = `250.00 ج.م`.

- للعرض: `formatMoney(25000, 'EGP', 'ar')` (موجودة في `api-client.ts`).
- للإرسال من فورم: `toMinorUnits('250.50', 'EGP')` → `25050`.
- **ممنوع** تحسب إجمالي أو خصم أو شحن في المتصفح — كله بييجي من `/checkout/quote`.

### الحقول المترجمة

- **Dashboard:** بتستقبل وتبعت object: `"name": { "ar": "قميص", "en": "Shirt" }` — لازم لغة واحدة على الأقل. استخدم `translate(value, locale)` للعرض.
- **Storefront:** النص بييجي جاهز بلغة الـ request: `"name": "قميص"`.
- التصنيفات والحقول المخصصة فيها الاتنين: `name` (object) و `name_text` / `label_text` (جاهز للعرض).

### التحديث الجزئي (PATCH)

كل الـ `PATCH` جزئية: ابعت الحقول اللي بتتغير بس. استثناء واحد: `variants` في المنتج — لو اتبعتت **بتستبدل** القائمة كلها (اللي له `id` بيتحدّث، اللي من غير `id` بيتضاف، واللي مش موجود بيتحذف).

---

## 3. التسجيل والدخول

| Method | Path | الوصف |
|---|---|---|
| GET | `/platform/blueprints` | أنواع النشاط لشاشة التسجيل (من 26 نوفمبر كل نوع معاه `capabilities`، الإعداد المبدئي بتاعه: قسم 28) |
| GET | `/platform/slug-availability?slug=` | فحص توفر اسم الدومين وهو بيكتب |
| GET | `/platform/terms` | (الدفعة التانية، عام) شروط المنصة السارية `{ version, url }` — قسم 17.9 |
| POST | `/auth/register` | إنشاء متجر + حساب صاحبه → `Session`. **من الدفعة التانية** محتاج `accept_terms: true` و `terms_version` (من `/platform/terms`)، وإلا `422` — قسم 17.9 |
| POST | `/auth/login` | `{email, password}` → `Session` |
| GET | `/auth/me` | المستخدم والمتجر الحاليين |
| PATCH | `/auth/me` | `{name?, phone?, locale?}` — الاسم والموبايل بتوعه و(من 20 نوفمبر) لغته `ar` / `en`: لغة إيميلاته، ولغة الرسائل لو مفيش `Accept-Language`. بيرد زي `/auth/me` برسالة "تم حفظ إعداداتك." — قسم 18 |
| POST | `/auth/logout` | إلغاء الـ token الحالي |
| POST | `/auth/logout-all` | الخروج من كل الأجهزة |
| POST | `/auth/refresh` | token جديد بدل الحالي (القديم بيتلغي) |
| POST | `/auth/change-password` | `{current_password, password}` — بيخرّج باقي الأجهزة |
| POST | `/auth/forgot-password` | `{email}` — دايمًا بيرد بنجاح |
| POST | `/auth/reset-password` | `{email, token, password}` — بيخرّج كل الأجهزة |
| POST | `/auth/email/resend` | إعادة إرسال إيميل التأكيد |
| GET | `/auth/email/verify/{id}/{hash}` | رابط موقّع — الفرونت ما بيبنيهوش، بياخده جاهز (شوف تحت) |
| POST | `/auth/2fa/verify` | (من 20 نوفمبر، من غير token) `{challenge, code}` أو `{challenge, recovery_code}` ← `Session` — الخطوة التانية للدخول |
| POST | `/auth/2fa/setup` · `/auth/2fa/confirm` | تشغيل الدخول بخطوتين: سر جديد ← `{code}` أول كود ← أكواد الاسترداد (مرة واحدة) |
| POST | `/auth/2fa/disable` · `/auth/2fa/recovery-codes` | `{password, code}` (أو `recovery_code`) — قفله، أو أكواد استرداد جديدة. الشاشات والأخطاء في قسم 16.9 |

`Session` = `{ two_factor_required: false, token, token_type, expires_at, user, store }`. خزّن الـ token، ومع كل فتح للتطبيق نادِ `/auth/me`. **من 20 نوفمبر:** لو الحساب مشغّل الدخول بخطوتين، `login` بيرجّع `200` بـ `{ two_factor_required: true, challenge, challenge_expires_at, methods }` **من غير token**: افتح شاشة الكود ونادِ `/auth/2fa/verify` (قسم 16.9). افحص `two_factor_required` قبل ما تدوّر على `token`.

`user` (في الدخول و `/auth/me` و `/admin/staff`) = `{ id, name, email, email_verified, phone, role, locale, status, disabled_at, permissions, direct_permissions, roles }` (`status`: `active` / `disabled`، من 20 نوفمبر، و `disabled_over_limit` من الدفعة التانية: قسم 17.6؛ و`/auth/me` بقى فيه كمان `two_factor`: قسم 16.9؛ و`locale` من 20 نوفمبر: قسم 18). **`permissions` هي الصلاحيات الفعلية** (صلاحياته المباشرة + صلاحيات كل أدواره)، و `direct_permissions` اللي اتدّت له مباشرة بس، و `roles` = `[{id, name}]`. لصاحب المتجر الاتنين الأخرانيين `[]`. (قسم 14)

**مدة الـ token:** 30 يوم افتراضيًا (`expires_at`؛ إعداد منصة `accounts.sessions.merchant_days`، ولو `0` بييجي `expires_at: null` = لحد الخروج). قبل ما ينتهي نادِ `/auth/refresh` وخزّن الـ token الجديد. لو رجع 401 `unauthenticated` روح للـ login.

**كلمة المرور:** 8 حروف على الأقل وفيها حروف وأرقام.

**قفل الدخول:** 5 محاولات غلط لنفس الإيميل من نفس الـ IP = قفل 15 دقيقة (`too_many_attempts`). الرقمين افتراضيين (إعدادات منصة `accounts.login.*`): اعتمد على `errors.retry_after` مش على رقم ثابت.

**صفحتين لازم تتعمل في لوحة التحكم** (روابط الإيميلات بتفتحهم):

| الصفحة | الرابط اللي بييجي في الإيميل | تعمل إيه |
|---|---|---|
| `/reset-password` | `?token=…&email=…` | فورم كلمة مرور جديدة ← `POST /auth/reset-password` |
| `/verify-email` | `?url={رابط API موقّع}` | اعمل `GET` على قيمة `url` زي ما هي، واعرض نجاح أو فشل |

تأكيد الإيميل **مش إجباري** للاستخدام حاليًا؛ اعرض تنبيه لو `user.email_verified` بـ `false`. (من الدفعة التانية أكواد تأكيد العملاء محتاجة إيميل صاحب المتجر يكون متأكد — `messaging_blocked_reason`، قسم 17.11.)

### الصلاحيات

`user.permissions` قائمة من (12): `products` · `orders` · `customers` · `coupons` · `custom_fields` · `loyalty` · `pricing` · `payments` · `reviews` · `themes` · `settings` · `staff`. (**`themes` جديدة من 20 نوفمبر:** التصميم ومكتبة الثيمات ومكتبة الوسائط — قسم 20.) (**`payments` جديدة من 20 نوفمبر:** تسجيل المبالغ المستلمة والمستردة على الطلب وعكسها — قسم 16.2. الموظفين الحاليين **مش** معاهم لحد ما تتدّى لهم.)

- **من 19 نوفمبر فيه أدوار:** الموظف بيشيل دور أو أكتر + صلاحيات خاصة بيه، و `user.permissions` بقت **الفعلية** (مجموع الاتنين، بترتيب القايمة دي). ابني إخفاء وإظهار اللوحة كله عليها زي ما كان؛ ما تجمّعش من `roles` بنفسك. الأسماء العربية للصلاحيات بتيجي من `GET /admin/permissions`. التفاصيل في **قسم 14**.
- صاحب المتجر (`role: owner`) معاه الكل. ده علامة على الحساب مش دور: ما بيتشالش، والمتجر عمره ما يتقفل على صاحبه.
- **`reviews`** (جديدة): قسم "التقييمات" كله (القراءة، النشر، الرفض، الإخفاء، الرد، وإضافة تقييم باليد). إعدادات التقييمات نفسها تبع `settings`. الموظفين الحاليين **مش** معاهم الصلاحية لحد ما تتدّى لهم. التفاصيل في قسم 13.
- كل صلاحية بتغطي العرض والتعديل لقسمها. `products` بتشمل التصنيفات ورفع الصور، و `settings` بتشمل سجل العمليات وفواتير المتجر والتبليغ بالدفع ومعاينة تغيير الباقة (ومن الدفعة التانية شاشة الزيادة عن حدود الباقة)، و `loyalty` لإضافة وخصم رصيد ونقاط العملاء. والتصدير بصلاحية القسم بتاعه (`orders` / `customers` / `products`)، وطلبات الخصوصية بـ `customers`.
- **`pricing` مش قسم**: هي إذن إن الموظف يدّي **خصم يدوي** أو **سعر توصيل مختلف** في "طلب جديد" (`POST /admin/orders` و `POST /admin/orders/quote`). موظف معاه `orders` بس يقدر يسجّل طلب عادي، لكن ما يغيّرش السعر. (**من 20 نوفمبر** العربون محتاج `payments` كمان.) شوف قسم الطلبات.
- متاح لكل الفريق من غير صلاحية: الرئيسية، `GET /admin/store`، `GET /admin/billing`، `GET /admin/categories`، `GET /admin/custom-fields`. ولصاحب المتجر بس (`403 owner_only` لغيره، من الدفعة التانية): الموافقة على الشروط، تأكيد رقمه، وطلب قفل المتجر (قسم 17).
- **اخفي** الأقسام اللي مش في القائمة — الـ API بيرد 403 `forbidden` عليها.

**الـ Blueprint بيحدد شكل لوحة التحكم:** `store.modules` قائمة بالأقسام المفعّلة (`catalog`, `variants`, `orders`, `customers`, `coupons`, `shipping`, `delivery`). ابنِ القائمة الجانبية منها، واخفي قسم المقاسات/الخيارات في فورم المنتج لو `variants` مش موجودة. و `store.default_product_type` هو النوع الافتراضي للمنتج الجديد.

---

## 4. Dashboard endpoints

كلها تحت `/admin` وبتحتاج `Authorization`.

### الرئيسية

| Method | Path | الوصف |
|---|---|---|
| GET | `/admin/dashboard` | كل بيانات الشاشة في نداء واحد: `today`, `last_7_days`, `last_30_days`, `pending_orders`, `orders_needing_closing`, `refunds_overdue`, `refund_overdue_days`, `low_stock_at`, `reviews_pending`, `products_count`, `loyalty`, `sales_by_day` (14 يوم افتراضيًا، `?chart_days=`), `orders_by_status`, `low_stock_products`, `recent_orders`, و `timezone` (الدفعة التانية: الأيام على ساعة المتجر، قسم 17.5) |

- **`orders_needing_closing`** (رقم): طلبات واقفة على "تم الشحن" أكتر من مدة التنبيه بتاعة المنصة (14 يوم افتراضيًا). لو أكبر من صفر اعرض كارت تنبيه "عندك N طلب مشحون من فترة: اتسلّم ولا رجع؟" ووصّله بـ `GET /admin/orders?needs_closing=1`. بيبقى صفر دايمًا لو المنصة قافلة التنبيه.
- **`refunds_overdue`** (رقم، من 20 نوفمبر): طلبات ملغية أو مرتجعة لسه عليها فلوس للعميل (`refund_status` = `due` أو `partly_refunded`) من أكتر من `refund_overdue_days` يوم (إعداد المتجر `settings.orders.refund_overdue_days`، الافتراضي 3). لو أكبر من صفر اعرض كارت أحمر "عندك N طلب متأخر رد فلوسه (أكتر من {refund_overdue_days} أيام)" ووصّله بـ `GET /admin/orders?refund_overdue=1`. قسم 16.3.
- **`low_stock_at`** (رقم): حد المخزون القليل بتاع المتجر ده (`settings.catalog.low_stock_at`، الافتراضي 5). اكتب العنوان منه ("مخزونها 5 أو أقل") بدل رقم ثابت. `low_stock_products` هي المنتجات **المعروضة** اللي مخزونها متتبّع وعند الحد أو أقل (على المنتج أو على أي مقاس)، ولحد 10.
- **`reviews_pending`** (رقم أو `null`): تقييمات مستنية المتجر يراجعها (`status = pending`). لو أكبر من صفر اعرض كارت "عندك N تقييم مستني مراجعة" ووصّله بـ `GET /admin/reviews?status=pending`، واستخدم نفس الرقم كـ badge على "التقييمات" في القائمة الجانبية. بييجي **`null`** للموظف اللي معندوش صلاحية `reviews`: اخفي الكارت. (قسم 13)
- **`?chart_days=`** (جديد 19 نوفمبر): عدد أيام `sales_by_day`، من 7 لـ 90 (برّاها `422`)، والافتراضي 14. الشاشة هي اللي بتختار: حط فوق الرسم اختيار "7 أيام / 14 يوم / 30 يوم / 90 يوم" واطلب `GET /admin/dashboard?chart_days=30`، واحفظ اختيار المستخدم في المتصفح. باقي الأرقام (`today`، `last_7_days`، `last_30_days`، `orders_by_status`) ما بتتأثرش.

### المتجر والإعدادات

| Method | Path | الوصف |
|---|---|---|
| GET | `/admin/store` | بيانات المتجر (ومن الدفعة التانية فيها الحالة وسببها، التجربة ورقم صاحب المتجر، الشروط، سبب وقف الرسايل، الإجازة، المنطقة الزمنية، و `return_window_days` — قسم 17) |
| PATCH | `/admin/store` | `name`, `default_locale`, `settings` — الـ settings بتتدمج، ابعت القسم اللي بيتغير بس |
| GET | `/admin/store/capabilities` | (من 26 نوفمبر، أي عضو في الفريق) نشاط المتجر بيستخدم إيه: كل خاصية، مفتوحة ولا مقفولة، وليه — قسم 28 |
| PATCH | `/admin/store/capabilities` | (`settings`) `{ capabilities: { key: "on" \| "off" }, reason }` — فتح وقفل الخصائص؛ مفيش حاجة بتتمسح — قسم 28 |
| GET | `/admin/store/capabilities/history` | تغييرات الخصائص (`kind=capability`) أو تغييرات نوع النشاط (`kind=blueprint`)، من الأحدث — قسم 28 |
| POST | `/admin/store/blueprint` | (صاحب المتجر بس) تغيير نوع النشاط، أو معاينة التغيير بـ `dry_run` — قسم 28.3 |

`settings`: `branding` (`logo_url`, `primary_color` بصيغة `#RRGGBB`) · `contact` (`phone`, `whatsapp`, `email`) · `shipping` (`flat_rate_amount`, `free_over_amount`) · `checkout` (`cod_enabled`, `phone_verification`: `off` / `new_and_risky` / `always`) · `orders` · `risk` · `catalog` (الجدول تحت) · `reviews` (13 إعداد للتقييمات: الجدول في قسم 13) · `loyalty` (`points.*`, `referrals.*`: قسم 5.6) · `timezone` و `holiday` (الدفعة التانية، قسم 17.5).

**إعدادات الطلبات والمخاطرة والمخزون** — كلها بيغيّرها **التاجر** (صلاحية `settings`) من `PATCH /admin/store`، في أي وقت، وبتطبّق فورًا. `GET /admin/store` بيرجّعها دايمًا بقيمتها الحالية (الافتراضي لو التاجر ما غيّرش):

| المفتاح | المعنى | الافتراضي | الحدود | في الواجهة |
|---|---|---|---|---|
| `settings.orders.pending_expires_after_hours` | طلب من واجهة المتجر فضل `pending` المدة دي بيتلغي لوحده | `48` | 1–720 ساعة، أو **`null` = ما يتلغيش أبدًا** | رقم + وحدة (ساعات/أيام، والحد الأقصى 30 يوم) ومعاه اختيار **"أبدًا"** يبعت `null` |
| `settings.orders.first_number` | رقم أول طلب في المتجر (الطلبات بعده بتتعد منه) | `1001` | 1–1,000,000,000 · **قبل أول طلب بس** | رقم. بعد أول طلب اعرضه للقراءة بس (مقفول) وجنبه "بيتحدد قبل أول طلب بس" |
| `settings.orders.refund_overdue_days` | (جديد 20 نوفمبر) فلوس مطلوب ردها للعميل من أكتر من العدد ده من الأيام (من وقت الإلغاء أو الإرجاع) بتتحسب "متأخرة" في الرئيسية والفلتر | `3` | 1–60 يوم | رقم + "يوم" |
| `settings.timezone` | (الدفعة التانية) ساعة المتجر: الرئيسية وفلاتر التاريخ وتواريخ الكوبونات والحد الشهري للإحالات عليها | `"Africa/Cairo"` | اسم منطقة زمنية (غيره ← `422`) | قايمة مناطق فيها بحث |
| `settings.holiday.*` | (الدفعة التانية) وضع الإجازة: `enabled`، `until` (تاريخ الرجوع)، `message.ar/en`، `stop_orders` | مقفول | `until` بعد النهارده؛ الرسالة لحد 500 | كارت "الإجازة" (قسم 17.5) |
| `settings.risk.window_orders` | علامة المخاطرة بتتحسب على آخر كام طلب منتهي للعميل | `10` | 3–100 | رقم |
| `settings.risk.high_min_refused` | "عالية" محتاجة على الأقل كام رفض… | `2` | 1–20 | رقم |
| `settings.risk.high_min_refused_percent` | …ويكونوا على الأقل النسبة دي من الطلبات المحسوبة | `50` | 1–100 (%) | رقم أو slider |
| `settings.catalog.low_stock_at` | الرئيسية بتنبّه على المنتج اللي مخزونه الرقم ده أو أقل | `5` | 0–10000 (`0` = اللي خلص بس) | رقم |

- مفاتيح `risk.*` و `catalog.low_stock_at` **ما ينفعش تتبعت `null`** (422)؛ `pending_expires_after_hours` هو الوحيد اللي `null` فيه له معنى.
- **من الدفعة الأولى من المراجعة** مفيش حاجة هنا معناها "مقفول" بـ `null` تاني: `pending_expires_after_hours` بقى `settings.orders.pending_expiry` = `{ mode: after_hours | never, hours }`، و `shipping.free_over_amount` بقى `shipping.free_shipping` = `{ mode: over_amount | none, over_amount }` (المفاتيح القديمة لسه بتظهر ومقبولة لمدة إصدار واحد؛ و `null` ← الوضع المقفول). و `contact.phone` / `whatsapp` لازم يبقوا أرقام حقيقية. قسم 22.7.
- **`orders.first_number` بعد أول طلب:** أي قيمة مختلفة ← `422` على `settings.orders.first_number` ("Order numbers can only be changed before the first order."). إرسال نفس القيمة الحالية سليم، فالفورم يقدر يبعت قسم `orders` كله عادي. اعرف إن فيه طلبات من `GET /admin/orders?per_page=1` (`meta.total`).
- اعرض جنب إعدادات المخاطرة جملة توضّح القاعدة بالأرقام الحالية: "عالية = رفض {high_min_refused} أو أكتر، وهم {high_min_refused_percent}% أو أكتر من آخر {window_orders} طلبات".
- تغيير إعدادات المخاطرة بيغيّر علامة كل العملاء فورًا (بتتحسب وقت القراءة، مش مخزّنة).
- مدتين **مش** عند التاجر: تنبيه وقفل الطلبات المشحونة (`shipped_orders.*`) عند أدمن المنصة — قسم 9.

### الموظفين وسجل العمليات

| Method | Path | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/admin/staff` | `staff` | كل الفريق (صاحب المتجر أولًا)، وكل واحد معاه `roles` و `direct_permissions` و `permissions` الفعلية (ومن الدفعة التانية ممكن `status: "disabled_over_limit"`: قسم 17.6) |
| POST | `/admin/staff` | `staff` | `{name, email, password, phone?, role_ids?, permissions?}` — **`permissions` بقت اختيارية** (كانت لازم تتبعت حتى لو فاضية) |
| PATCH | `/admin/staff/{id}` | `staff` | `name`, `phone`, `role_ids[]`, `permissions[]` (كل قايمة بتستبدل نفسها لو اتبعتت) |
| DELETE | `/admin/staff/{id}` | `staff` | **من 20 نوفمبر: إيقاف مش حذف** — خروج من كل أجهزته، وبيفضل في السجل باسمه، وبيرجّع `User` بـ `status: "disabled"` (قسم 16.4) |
| POST | `/admin/staff/{id}/reactivate` | `staff` | (جديد 20 نوفمبر) يرجّع العضو الموقوف، من غير صلاحيات ولا أدوار؛ `402 plan_limit_reached` لو الباقة مليانة |
| GET | `/admin/permissions` | `staff` | الـ 12 صلاحية بأسمائها عربي وإنجليزي (قسم 14) |
| GET · POST | `/admin/roles` | `staff` | أدوار المتجر (قسم 14) |
| PATCH · DELETE | `/admin/roles/{id}` | `staff` | تعديل وحذف دور (قسم 14) |
| GET | `/admin/audit-log` | `settings` | فلاتر: `user_id`, `action`, `from`, `to` |

- صاحب المتجر ما بيتعدّلش من هنا (`owner_protected`).
- الأدوار وقواعد "ما تدّيش أكتر من اللي معاك" في **قسم 14**.
- **سجل العمليات** بيتسجّل تلقائيًا لكل تعديل ناجح في لوحة التحكم + الدخول وتغيير كلمة المرور. `action` شكلها `POST admin/orders/{id}/status` أو `auth.login`. اعمل قاموس في الفرونت يحوّلها لجمل مفهومة.

### المنتجات والتصنيفات

| Method | Path | الوصف |
|---|---|---|
| GET | `/admin/products` | فلاتر: `search`, `status`, `type`, `category_id`, `sort` (`newest`/`oldest`/`price_asc`/`price_desc`), `page`, `per_page` |
| POST | `/admin/products` | إنشاء — المطلوب: `name`, `price_amount` |
| GET | `/admin/products/{id}` | — |
| PATCH | `/admin/products/{id}` | تعديل جزئي |
| DELETE | `/admin/products/{id}` | حذف (soft delete — الطلبات القديمة مش بتتأثر) |
| GET | `/admin/categories` | قائمة flat — اعمل الشجرة بـ `parent_id` |
| POST · PATCH · DELETE | `/admin/categories[/{id}]` | — |
| POST | `/admin/media` | رفع صورة (`multipart`, الحقل `file`, حتى 4MB) → `{url, path}`، ومن 20 نوفمبر عنصر الوسائط كله بالـ `id` بتاعه (قسم 20) |
| GET | `/admin/exports/products` | (الدفعة التانية، صلاحية `products`) ملف CSV بنفس الفلاتر + `from` / `to` — قسم 17.12 |

- المخزون: `stock_quantity: null` = مش متتبّع (متوفر دايمًا). لو المنتج له variants، المخزون بيتحسب من الـ variants. **من 20 نوفمبر** المخزون المتتبّع ما بيتغيّرش بـ `stock_quantity` لوحده في الـ `PATCH`: ابعت `stock_adjustment` (+5 / −2) أو `stock_quantity` مع `expected_stock_quantity` (الرقم اللي كان قدام التاجر) — قسم 16.5.
- الـ `slug` بيتولّد تلقائيًا من الاسم لو مبعتوش.
- العملة بتتاخد من المتجر، متبعتهاش.
- الصور: ارفع بـ `/admin/media` (JPG / PNG / WebP، حتى 4MB و 6000px افتراضيًا — إعدادات منصة `catalog.images.*`) وحط الـ `url` الراجع في `images[]`.
- **أي حقل فيه رابط صورة** (`images[]`, `image_url`, `logo_url`, وحقول `image` / `url` المخصصة) بيقبل `https` بس أو روابط راجعة من `/admin/media`.
- الفلترة بالحقول المخصصة: `?fields[material]=cotton` (شوف قسم الحقول المخصصة).
- كل منتج (`AdminProduct`) فيه **`rating`**: `{ average, count, breakdown }` من التقييمات **المنشورة** بس. موجود دايمًا هنا (حتى لو المتجر قافل التقييمات)، و `count: 0` لو مفيش. للقراءة بس: ما بيتبعتش في الإنشاء أو التعديل. اعرضه عمود "التقييم" في قايمة المنتجات ورابط لـ `GET /admin/reviews?product_id=`. ومن الدفعة التانية فيه `plan_status` (`active` / `paused_over_limit`) و `plan_paused_at`: المنتج المتوقف فوق حد الباقة مش ظاهر في الواجهة (قسم 17.6).

### الحقول المخصصة (Custom fields)

التاجر بيعرّف حقول إضافية، والفرونت **بيرسمها ديناميك** حسب `type`.

| Method | Path | الوصف |
|---|---|---|
| GET | `/admin/custom-fields?entity=product` | `entity`: `product` / `order` / `customer` · `include_archived=1` |
| POST | `/admin/custom-fields` | شوف `CustomFieldInput` في `types.ts` |
| PATCH | `/admin/custom-fields/{id}` | `entity` و `key` و `type` ما بيتغيروش بعد الإنشاء |
| DELETE | `/admin/custom-fields/{id}` | **أرشفة** (القيم بتفضل، وبيرجع بـ restore) |
| DELETE | `/admin/custom-fields/{id}?force=1` | مرفوض من 22 نوفمبر (`422 custom_field_purge_not_allowed`): الحقل بيتأرشف بس، عمره ما بيتمسح نهائي (قسم 21.5) |
| POST | `/admin/custom-fields/{id}/restore` | إلغاء الأرشفة |

**الأنواع (12):**

| `type` | الـ input | القيمة | قيود (`rules`) |
|---|---|---|---|
| `text` | input نص | string | `min_length`, `max_length` |
| `textarea` | textarea | string | `min_length`, `max_length` |
| `number` | input رقم | number | `min`, `max` |
| `boolean` | checkbox / switch | boolean | — |
| `select` | select / radio من `options[]` | `option.value` | — |
| `multiselect` | checkboxes / multi-select | `string[]` | — |
| `date` | date picker | `YYYY-MM-DD` | `min_date`, `max_date` |
| `url` | input رابط | رابط `https` | — |
| `email` | input إيميل | string | — |
| `phone` | input تليفون | string | — |
| `color` | color picker | `#RRGGBB` | — |
| `image` | رفع صورة عبر `/admin/media` | الـ `url` الراجع | — |

**خصائص كل حقل** (كلها في `CustomField`):

| الخاصية | الفرونت يعمل بيها إيه |
|---|---|
| `label_text` / `placeholder_text` / `help_text_text` | عنوان الحقل، الـ placeholder، ونص مساعد تحته |
| `rules` | طبّقها كـ `min` / `max` / `maxlength` في الـ input (السيرفر بيتحقق برضه) |
| `default_value` | املأ بيها الفورم الجديد |
| `group_text` | الحقول اللي لها نفس الـ group تترسم تحت عنوان واحد |
| `is_required` | علامة إجباري |
| `position` | الترتيب |
| `category_ids` | (حقول المنتج) لو مش فاضية، اعرض الحقل بس لما المنتج يبقى في تصنيف منهم |
| `is_filterable` | الحقل يظهر في فلاتر المتجر (متاح لـ `select` / `multiselect` / `boolean`) |
| `archived_at` | مؤرشف — ما يترسمش في الفورمز. ومعاه `archived_reason` (الدفعة التانية): `none` · `merchant` (إنت أرشفته) · `over_limit` (فوق حد الباقة، بيرجع لوحده) |

القيم بتتبعت وترجع في `custom_fields: { "{key}": value }`. أخطاء الـ validation بترجع على `custom_fields.{key}`.

- `entity: product` → قسم "حقول متجرك" في فورم المنتج، وبتظهر كمواصفات في صفحة المنتج.
- `entity: order` + `show_on_storefront` → **أسئلة إضافية في الـ checkout** (مثال: "ميعاد التوصيل المفضل").
- `entity: customer` → في ملف العميل، وبتتبعت مع `PATCH /admin/customers/{id}`.

**في شاشة الطلب** اعرض `order.custom_field_entries` (مش `custom_fields`): فيها `label_text` و `value_text` زي ما كانوا وقت الطلب، حتى لو التاجر غيّر الحقل أو أرشفه بعدين.

**حذف اختيار من قائمة:** لو فيه عناصر بتستخدمه، الـ API بيرد 409 `option_in_use` بعدد العناصر. تغيير اسم الاختيار مسموح دايمًا.

**متجر جديد بييجي بحقول جاهزة** حسب نوع النشاط (مثلاً "الخامة" و"الفئة" للملابس)، والتاجر يقدر يعدّلها أو يأرشفها.

**الحدود:** حد الباقة `max_custom_fields` للحقول الفعّالة لكل نوع (3 مجانية / 10 أساسية / 20 نمو / بلا حد احترافية، وبيرد `402 plan_limit_reached`)، وسقف تقني 50 فوقه، و 100 اختيار لكل قائمة.

### الطلبات

| Method | Path | الوصف |
|---|---|---|
| GET | `/admin/orders` | فلاتر: `search` (رقم/اسم/موبايل), `status`, `payment_status`, `source`, `customer_id`, `requires_review`, `needs_closing`, `close_reason`, `refund_status`, `refund_overdue` (من 20 نوفمبر)، `return_status` (`none` / `partial` / `full`، الدفعة التانية)، `from`, `to` (`YYYY-MM-DD`، على يوم المتجر) |
| GET | `/admin/orders/{id}` | التفاصيل + `items` + `timeline` + `payments` (سجل الفلوس، من 20 نوفمبر) |
| POST | `/admin/orders/quote` | تسعير فورم "طلب جديد" قبل الحفظ: `{items, coupon_code?, manual_discount_amount?, shipping_amount?}` |
| POST | `/admin/orders` | طلب اتاخد من واتساب/تليفون — نفس body الـ checkout + `source` + حقول التاجر (تحت). لو باقة المتجر `block_all` وخلّص طلبات الدورة ← `402 order_limit_reached` ومعاه `{ limit, used, policy }` (قسم 5.7). مع `block_storefront` التسجيل من هنا شغّال عادي |
| PATCH | `/admin/orders/{id}` | `notes` دايمًا · `customer_name`, `shipping_address`, `prepaid_amount`, `prepaid_method`, `prepaid_note` لحد ما الطلب يتشحن |
| POST | `/admin/orders/{id}/status` | `{status, note?, reason?}` — `reason` **إجباري** مع `cancelled` و `returned` من الدفعة التانية (قسم 17.3) |
| GET | `/admin/orders/{id}/payments` | (من 20 نوفمبر، `orders`) سجل فلوس الطلب: `{ order: {…الأرقام}, payments: [...] }` |
| POST | `/admin/orders/{id}/payments` | (`orders` **و** `payments`) `{kind: received\|refunded, amount, method, reference?, note?}` — قسم 16.2 |
| POST | `/admin/orders/{id}/payments/{paymentId}/reverse` | (`orders` **و** `payments`) `{reason}` — عكس سطر اتسجّل غلط |
| POST | `/admin/orders/{id}/returns` | (الدفعة التانية، `orders`) مرتجع جزئي أو كامل لطلب اتسلّم: `{lines, reason, restock, note?}` — قسم 17.2 |
| POST | `/admin/orders/{id}/exchange` | (الدفعة التانية، `orders`) استبدال: القطع ترجع وطلب جديد مربوط — قسم 17.2 |
| GET | `/admin/exports/orders` | (الدفعة التانية، `orders`) ملف CSV بنفس فلاتر القايمة — قسم 17.12 |

**دورة حياة الطلب:**

```
pending ──► confirmed ──► processing ──► shipped ──► delivered ──► returned
   │            │              │            │
   └────────────┴──────────────┴─► cancelled └─► returned
```

- **متحفظش الدورة دي في الفرونت.** كل طلب بييجي معاه `allowed_transitions` — ارسم زرار لكل حالة فيها بس.
- `cancelled` بيرجّع المخزون تلقائيًا. `delivered` بيخلّي طلب الدفع عند الاستلام `paid`. **من 20 نوفمبر:** `confirmed` ممكن يرجع `402 order_limit_reached` تحت سياسة حد بتمنع (قسم 16.6)، و`delivered → returned` بعد مهلة المرتجع ← `409 return_window_passed`، وتعليم طلب الدفع عند الاستلام "تم التسليم" **بإيد شخص** بيسجّل سطر "استلام عند الباب" بالمبلغ اللي اتحصّل. **ومن الدفعة التانية:** المرتجع الجزئي والاستبدال من endpoints لوحدهم (قسم 17.2)، و `delivered → returned` بيرجّع كل القطع الباقية في سجل مرتجع.
- `customer.cod_risk` (`new` / `low` / `medium` / `high`): مؤشر مخاطرة رفض الاستلام من **آخر** طلبات العميل مع المتجر (القاعدة في قسم العملاء). اعرضه بوضوح جنب اسم العميل — دي ميزة أساسية للتاجر.

**حقول الطلب الجديدة (`AdminOrder`)**

| الحقل | المعنى | في الواجهة |
|---|---|---|
| `prepaid_amount` · `prepaid_method` · `prepaid_note` | فلوس التاجر استلمها قبل التسليم (عربون أو المبلغ كله)، وصلت إزاي، وملاحظة | سطر "مدفوع مقدمًا" في ملخص الطلب |
| `due_amount` | **المطلوب تحصيله** = `total_amount − credit_amount − prepaid_amount − collected_amount` (ما ينزلش عن صفر؛ `collected_amount` من 22 نوفمبر: قسم 21.2) | ده رقم المندوب. لو صفر اعرض "مدفوع بالكامل — لا يوجد تحصيل" |
| `manual_discount_amount` · `manual_discount_reason` | الجزء اليدوي من `discount_amount` وسببه. `discount_amount` = خصم الكوبون/الإحالة + اليدوي | سطر "خصم خاص" بالسبب |
| `close_reason` | سبب الإلغاء أو الإرجاع (`null` لو ما اتسجّلش) | جنب حالة "ملغي" / "مرتجع" |
| `refund_due_amount` | **مطلوب رده** للعميل بعد الإلغاء أو الإرجاع = كل اللي اتسجّل إنه اتستلم (من 20 نوفمبر). صفر = مفيش | تنبيه واضح "مطلوب رد X للعميل". المنصة ما بتحرّكش فلوس: التاجر بيرد وبيسجّل الرد (قسم 16.2) |
| `refunded_amount` · `refund_outstanding_amount` · `refund_status` | (من 20 نوفمبر، **موجودين دايمًا**) اللي اتردّ لحد دلوقتي، والباقي، والحالة: `none` / `due` / `partly_refunded` / `refunded` | badge الحالة جنب "مطلوب رده" (الأسماء والألوان في قسم 16.15)، و"اترد X من Y" |
| `confirmed_at` · `delivered_at` | (من 20 نوفمبر، **موجودين دايمًا**، `null` لو ما حصلش) اتأكد إمتى (بيفضل لما الطلب يكمّل) واتسلّم إمتى (بيفضل لو رجع) | سطرين في تفاصيل الطلب ("اتأكد في …" و "اتسلّم في …") |
| `payments` | (التفاصيل بس) سطور سجل الفلوس من الأقدم (`OrderPayment`) | جدول "الفلوس" في صفحة الطلب (قسم 16.2) |
| `status_changed_at` | الطلب دخل حالته الحالية إمتى (ممكن `null` لطلب قديم) | "مشحون من 16 يوم" |
| `needs_closing` | `true` لما الطلب على `shipped` أكتر من مدة تنبيه المنصة | علامة "محتاج قفل" على الصف + زراير "تم التسليم" / "مرتجع" |
| `return_status` · `returned_amount` · `returns` · `exchange_for_order_id` · `exchanged_by_order_id` | (الدفعة التانية، **موجودين دايمًا** ما عدا `returns` في التفاصيل بس) اللي رجع من الطلب، صافيه، سجل المرتجعات، والطلب المربوط بالاستبدال؛ وفي `items[]`: `returned_quantity` و `returnable_quantity` | badge "اترجع جزء" وجدول "المرتجعات" (قسم 17.2) |

**المدفوع مقدمًا (عربون أو دفع كامل)**

- التاجر بس اللي بيسجّله: مع الإنشاء (`POST /admin/orders`) أو بعده (`PATCH /admin/orders/{id}`) بـ `prepaid_amount` (بأصغر وحدة) و `prepaid_method` و `prepaid_note` (لحد 300 حرف). **من 20 نوفمبر محتاج صلاحية `payments` كمان** (`403 forbidden` من غيرها)، وكل تغيير بيكتب سطر في سجل الفلوس: مبلغ أكبر بنفس الطريقة = سطر بالفرق؛ أي تغيير تاني = عكس اللي اتسجّل (السبب "Corrected through the order form") + سطر جديد. الطريقة الأوضح للفلوس اللي بتيجي بعد الإنشاء: `POST /admin/orders/{id}/payments` (قسم 16.2).
- `prepaid_method`: `instapay` إنستاباي · `wallet` محفظة · `bank_transfer` تحويل بنكي · `cash` كاش · `card` كارت · `other` أخرى (أو `null`).
- **من الدفعة التانية** المبلغ الأكبر من `total_amount − credit_amount` **بيترفض** (`422` على `prepaid_amount`، والرسالة فيها الحد) بدل ما يتقص: اعرض الحد جنب الخانة (قسم 17.15).
- لما `due_amount` يوصل صفر قبل التسليم `payment_status` بيبقى `paid`؛ غير كده بيفضل `unpaid` لحد التسليم. (من 22 نوفمبر `payment_status` بيتحسب من سجل الفلوس، بنفس القاعدة لكل حالة: قسم 21.2.)
- `PATCH` بـ `prepaid_amount: 0` بيشيل المدفوع (والطريقة والملاحظة معاه)، و `payment_status` بيرجع `unpaid` (إلا لو الرصيد مغطّي الطلب كله).
- التعديل متاح في `pending` / `confirmed` / `processing` بس. بعد الشحن: `409 order_not_editable` (مع `errors.status`) — المندوب خرج بالمبلغ خلاص.
- واجهة المتجر بتتجاهل الحقول دي في صمت (ما تبعتهاش من الـ storefront).
- عند الإلغاء أو الإرجاع وفيه فلوس عند التاجر: `refund_due_amount` بيتحط و `payment_status = "refunded"`:

| الانتقال | `refund_due_amount` |
|---|---|
| إلغاء قبل الشحن، أو `shipped → returned` | `prepaid_amount` |
| `delivered → returned` | كل اللي اتسجّل إنه اتستلم (مقدم + عند الباب لو شخص علّمه "تم التسليم")؛ من 20 نوفمبر بيتحسب من سجل الفلوس، والطلب اللي اتسلّم تلقائيًا ما اتسجّلش عليه استلام عند الباب |

الرصيد (`credit_amount`) بيرجع لمحفظة العميل لوحده ومش جوه الرقم ده. **من 20 نوفمبر** الرد نفسه بيتسجّل (`kind: refunded`)، وبيغيّر `refunded_amount` و `refund_status` (قسم 16.2).

**سعر متفق عليه باليد (خصم يدوي / سعر توصيل مختلف)** — صلاحية **`pricing`**

- في `POST /admin/orders` و `POST /admin/orders/quote` بس:
  - `manual_discount_amount`: خصم فوق الكوبون. الحد الأقصى `subtotal − خصم الكوبون`، وأكتر من كده `422` على الحقل.
  - `manual_discount_reason`: **إجباري** لما المبلغ أكبر من صفر (لحد 300 حرف)، وبيتحفظ على الطلب.
  - `shipping_amount`: بيستبدل سعر توصيل المتجر للطلب ده. `0` مسموح (توصيل مجاني).
- الـ quote بيرجّع `manual_discount_amount` كمان (جوه `discount_amount`)، والإجمالي متحسّب بيه: سعّر بالـ quote بعد كل تغيير، وما تحسبش في المتصفح.
- **من غير `pricing`:** إرسال `manual_discount_amount` أكبر من صفر **أو أي `shipping_amount` (حتى `0` أو نفس سعر المتجر)** بيرد `403 forbidden` في الإنشاء والـ quote. يعني: اخفي الخانتين عن اللي معندوش الصلاحية، و**ما تبعتش المفتاحين أصلًا** (مش تبعت القيمة الافتراضية). صاحب المتجر معاه الصلاحية دايمًا.
- مفيش تعديل للخصم أو التوصيل بعد إنشاء الطلب (الـ `PATCH` ما بيقبلهمش).
- نسبة المنصة بتتحسب على السعر المتفق عليه (قسم 5.7).

**سبب الإلغاء / الإرجاع (`reason`)**

`POST /admin/orders/{id}/status` بياخد `reason` مع `cancelled` و `returned`، و**من الدفعة التانية إجباري** (من غيره ← `422`)؛ مع أي حالة تانية بيتجاهل. قيمة مش معروفة (أو `expired` / `exchange`) ← `422`. بيتخزّن في `close_reason`، وتقدر تفلتر بيه: `GET /admin/orders?close_reason=refused_at_door`.

| `reason` | النص المقترح | بيتحسب على العميل؟ |
|---|---|---|
| `customer_changed_mind` | العميل غيّر رأيه | أيوه |
| `customer_unreachable` | العميل ما بيردّش | أيوه |
| `refused_at_door` | رفض الاستلام | أيوه |
| `other` | سبب تاني | أيوه |
| *(من غير سبب)* | — | أيوه (السلوك القديم) |
| `out_of_stock` | المنتج خلص عندنا | لأ |
| `merchant_error` | خطأ من المتجر | لأ |
| `expired` | انتهت مهلة التأكيد (النظام) | لأ |
| `fake_order` | طلب وهمي (حد استخدم الرقم) — الدفعة التانية | لأ |
| `duplicate` | طلب مكرر — الدفعة التانية | لأ |
| `exchange` | استبدال (النظام، من `…/exchange`) — الدفعة التانية | لأ |

- افتح نافذة اختيار السبب مع زرار "إلغاء" و "مرتجع"؛ السبب **إجباري** (الـ API بيفرضه من الدفعة التانية). الطلبات القديمة اللي اتقفلت من غير سبب بتتحسب على العميل.
- `expired` بيحطه النظام: اعرضه كنص، وما تحطوش في قايمة الاختيار.

**طلبات ما اتأكدتش بتتلغي لوحدها**

كل ساعة، الطلب اللي جاي من واجهة المتجر (`source = storefront`) ولسه `pending` وعدّى مدة المتجر (`settings.orders.pending_expires_after_hours`، الافتراضي 48 ساعة، `null` = أبدًا) بيتلغي بالمسار العادي: المخزون والكوبون والرصيد بيرجعوا، `close_reason = "expired"`، وسطر في الـ `timeline` بـ `by: null` (النظام). الطلبات اللي التاجر دخّلها بإيده ما بتتلمسش. في قايمة الطلبات المعلّقة اعرض "هيتلغي بعد X ساعة" من `placed_at` + الإعداد. **ومن الدفعة التانية:** طول ما المتجر في إجازة مفيش حاجة بتتلغي، وبعدها كل طلب بياخد المهلة كاملة من نهاية الإجازة (قسم 17.5).

**طلبات واقفة على "تم الشحن"**

- `needs_closing: true` بعد مدة التنبيه (14 يوم افتراضيًا): فلتر `GET /admin/orders?needs_closing=1`، وعدّاد `orders_needing_closing` في الرئيسية.
- بعد مدة القفل (30 يوم افتراضيًا) أمر يومي بيحوّلها `delivered` بالمسار العادي (`payment_status = paid`، نسبة المنصة، نقط العميل، مكافأة الإحالة)، وبيكتب في الـ `timeline` ملاحظة `Closed automatically: 30 days after shipping with no update.` بـ `by: null`، وصاحب المتجر بيوصله **إيميل واحد** بأرقام الطلبات (عربي وإنجليزي).
- لو طلب منهم ما وصلش فعلًا: التاجر يحوّله `returned` (مسموح من `delivered`) وكل حاجة بتتعكس (النسبة، النقط، و `refund_due_amount`).
- المدتين إعداد منصة مش إعداد متجر (قسم 9)، والتاجر ما يقدرش يقفلهم. ملاحظة الـ timeline إنجليزي: لو `by` بـ `null` والنص بيبدأ بـ `Closed automatically` اعرض جملة عربي من عندك.

### العملاء والكوبونات

| Method | Path | الوصف |
|---|---|---|
| GET | `/admin/customers` | فلاتر: `search`, `status`, `tag`, `cod_risk`, `marketing_consent`, `archived` (`exclude` الافتراضي / `include` / `only`، الدفعة التانية) |
| POST | `/admin/customers` | إضافة عميل من غير طلب: `name`, `phone` + اختياري |
| GET | `/admin/customers/{id}` | العميل + `addresses` (المدموج والمؤرشف بيفتحوا كمان، من الدفعة التانية) |
| PATCH | `/admin/customers/{id}` | `name`, `email`, `notes`, `status`, `tags`, `marketing_consent`, `trusted`, `custom_fields` |
| POST | `/admin/customers/{id}/merge` | `{source_id}` — دمج سجل تاني في ده (التاني بيفضل مؤرشف وللقراءة بس، الدفعة التانية) |
| POST | `/admin/customers/import` | رفع Excel / CSV (`file`, `dry_run`)؛ الاستيراد الحقيقي بيحتفظ بالملف (`file` في الرد، قسم 26) |
| GET | `/admin/customers/import-files` | ملفات الاستيراد المحفوظة (قسم 26.2) |
| POST | `/admin/customers/import-files/{id}/link` | لينك موقّع جديد لملف محفوظ (قسم 26.2) |
| GET · POST | `/admin/customers/{id}/addresses` | عناوين العميل |
| PATCH · DELETE | `/admin/customers/{id}/addresses/{addressId}` | `DELETE` بقى **أرشفة** مش حذف (الدفعة التانية، قسم 17.14) |
| GET · POST · PATCH · DELETE | `/admin/coupons[/{id}]` | `type: percent` (القيمة 1–100) أو `fixed` (مبلغ بأصغر وحدة)؛ ومن الدفعة التانية `max_uses_per_customer` و `first_order_only` (قسم 17.4) |
| GET | `/admin/privacy-requests` | (الدفعة التانية، `customers`) طلبات الخصوصية في المتجر — قسم 17.13 |
| GET · POST | `/admin/customers/{id}/privacy-requests[/{requestId}/handle]` · `…/consent-history` · `…/privacy-export` | (الدفعة التانية، `customers`) طلبات العميل، سجل موافقته، وكل بياناته — قسم 17.13 |
| GET | `/admin/exports/customers` | (الدفعة التانية، `customers`) ملف CSV — قسم 17.12 |

**رقم الموبايل**

- بيتخزّن ويرجع دايمًا بالصيغة الدولية: `phone: "+201001234567"`، ومعاه `phone_display: "010 01234567"` للعرض.
- الـ API بيقبله بأي شكل (`0100 123 4567`، `+20 100…`، أرقام عربية) وبيقراه على بلد المتجر (`store.country`) لو من غير كود دولة. الرقم غير الحقيقي بيترفض بـ 422.
- نفس الرقم = نفس العميل مهما اتكتب. والبحث بيلاقيه بأي شكل.
- الرقم هو هوية العميل وما بيتعدّلش؛ لو فيه سجلين لنفس الشخص استخدم الدمج.

**حالة العميل (`status`)**

| القيمة | المعنى | في الواجهة |
|---|---|---|
| `active` | عادي | — |
| `watch` | تحت المراقبة | طلبه بيتسجّل ومعاه `requires_review: true` — اعرض علامة واضحة على الطلب |
| `blocked` | محظور | واجهة المتجر بترفض طلبه بـ `order_not_accepted`. التاجر يقدر يدخّل له طلب من لوحة التحكم (وبيتعلّم للمراجعة) |

فلتر الطلبات المحتاجة مراجعة: `GET /admin/orders?requires_review=1`. وطلبات عميل معيّن: `GET /admin/orders?customer_id=`.

**مخاطرة الاستلام (`cod_risk`) و "عميل موثوق" (`trusted`)**

العلامة بتتحسب على **آخر `settings.risk.window_orders` طلب منتهي** للعميل (الافتراضي 10)، الأحدث أولًا بـ `placed_at`. "منتهي" = اتسلّم، أو اتلغى/اترجّع بسبب **بيتحسب عليه** (جدول الأسباب في قسم الطلبات). بالترتيب:

| الشرط | `cod_risk` |
|---|---|
| `trusted: true` | `low` دايمًا |
| مفيش طلبات منتهية | `new` |
| المرفوض ≥ `risk.high_min_refused` (2) **و** نسبته ≥ `risk.high_min_refused_percent` (50%) من الطلبات المحسوبة | `high` |
| المرفوض ≥ 1 | `medium` |
| غير كده | `low` |

- **تغيير سلوك:** قبل كده رفض واحد من طلب واحد كان `high`. دلوقتي بالافتراضي رفض واحد = `medium`، و `high` محتاجة رفضين يكونوا نص الطلبات الأخيرة على الأقل. المتجر اللي عايز التشديد القديم يحط `high_min_refused = 1`. الأرقام التلاتة إعدادات متجر (جدولها في "المتجر والإعدادات").
- العلامة **بتتحسّن مع الوقت**: الرفض القديم بيخرج من الحساب لما العميل يكمّل طلبات جديدة بعده.
- `stats` (`orders_count`, `delivered_count`, `refused_count`, `spent_amount`) لسه **على كل التاريخ**، فممكن تلاقي `refused_count: 3` والعلامة `low`: ده مقصود. اعرض الاتنين.
- `trusted` (boolean): `PATCH /admin/customers/{id}` بـ `{ "trusted": true }` معناها "أنا عارف العميل ده" ← `low` مهما كان تاريخه. `false` بترجّعه للحساب العادي. اعرضها switch "عميل موثوق" في ملف العميل (صلاحية `customers`)، وعلامة صغيرة جنب الـ badge عشان التاجر يعرف إن `low` دي بقراره.
- `trusted` ما بتغيّرش `status`: عميل `blocked` وموثوق لسه محظور.
- فلتر `GET /admin/customers?cod_risk=` بيطابق نفس القاعدة بالظبط (والموثوق بيطلع مع `low`).

**الاسم:** طلب جديد من الواجهة برقم عميل موجود **ما بيغيّرش** اسم العميل المحفوظ. `order.customer.name` هو الاسم اللي اتكتب في الطلب ده، و `customer.name` هو اسم السجل.

**العناوين:** بتتحفظ تلقائيًا مع كل طلب بيتشحن لمكان جديد (من غير تكرار). في شاشة "طلب جديد" اعرض عناوين العميل يختار منها. أول عنوان بيبقى الافتراضي، ودايمًا فيه افتراضي واحد. ومن الدفعة التانية "شيل" العنوان بيأرشفه (بيختفي من القايمة وبيفضل متخزّن مع مين شاله) — قسم 17.14.

**الوسوم والموافقة التسويقية:** `tags` قائمة نصوص (لحد 20) بتستبدل القائمة عند التعديل. `marketing_consent` بيتسجّل معاه التاريخ. الـ checkout يقدر يفعّلها بس (`customer.marketing_consent: true`)، وإلغاءها من لوحة التحكم. ومن الدفعة التانية كل تغيير بيتسجّل بمصدره (`marketing_consent_source`) في سجل الموافقة، والعميل يقدر يلغيها برابط إلغاء الاشتراك (قسم 17.13).

**الاستيراد**

1. ارفع الملف مع `dry_run=1` واعرض التقرير: `total`, `created`, `updated`, و `skipped[]` (رقم الصف والسبب).
2. لو التاجر وافق، ارفع نفس الملف مع `dry_run=0`.

الملف `.xlsx` أو `.csv` لحد 2MB و 5000 صف (افتراضيًا: `data.import_max_rows`). أول صف أسماء الأعمدة بأي ترتيب، عربي أو إنجليزي: `name / الاسم` و `phone / الموبايل` (مطلوبين)، و `email / الإيميل` و `notes / ملاحظات` و `tags / وسوم` (مفصولة بفاصلة). الرقم الموجود بيحدّث العميل والوسوم بتتضاف على القديمة. ومن 25 نوفمبر الاستيراد الحقيقي بيحتفظ بالملف زي ما اتبعت وبيرد بـ `file: { id, status, url, expires_at }`: لينك تحميل بيخلص (قسم 26.3 و 26.4).

**الدمج:** `POST /admin/customers/{id}/merge` بـ `source_id`. السجل `{id}` بيحتفظ ببياناته وبياخد طلبات وعناوين ووسوم التاني، والتاني **مابقاش بيتحذف** (الدفعة التانية): بيفضل مؤرشف بسبب `merged` وللقراءة بس، ورقمه بيوصّل للسجل ده (قسم 17.14). **ما بيترجعش** — اطلب تأكيد. لو السجل التاني (`source_id`) له حساب عميل الرد `409 customer_has_account`: اعرض على التاجر يدمج في الاتجاه العكسي.

---

## 5. Storefront endpoints

كلها تحت `/storefront` وبتحتاج `X-Store`. حسابات العملاء (اختيارية) في قسم 5.5.

| Method | Path | الوصف |
|---|---|---|
| GET | `/storefront/store` | **أول نداء عند فتح الموقع** (من 26 نوفمبر فيه كمان `capabilities`: قسم 28) |
| GET | `/storefront/categories` | flat list + `products_count` (من 20 نوفمبر: منتجات القسم **وكل الأقسام الفرعية الظاهرة تحته**؛ والقسم اللي تحت أب مقفول بيستخبى هو وفرعه كله) |
| GET | `/storefront/products` | `search`, `category` (slug), `fields[...]`, `sort` (`newest`/`price_asc`/`price_desc`/`top_rated`), `min_rating` (1–5), `page`, `per_page` (حتى 60) |
| GET | `/storefront/filters?category=` | الفلاتر المتاحة بعدد المنتجات لكل اختيار |
| GET | `/storefront/products/{slug}` | صفحة المنتج |
| POST | `/storefront/checkout/quote` | تسعير السلة |
| POST | `/storefront/orders` | تأكيد الطلب |
| GET | `/storefront/orders/track/{token}` | تتبع الطلب بالرابط |
| GET | `/storefront/orders/{number}?phone=` | بديل لمن ضيّع الرابط (5 محاولات في الدقيقة) |
| GET | `/storefront/products/{slug}/reviews` | تقييمات المنتج المنشورة + أرقامه في `meta.rating` — قسم 13 |
| GET · POST · PATCH · DELETE | `/storefront/reviews…` · `/storefront/me/reviews` | كتابة التقييم وصوره وتعديله، "مفيد"، والتبليغ — قسم 13 |
| GET · POST | `/storefront/unsubscribe/{token}` | (الدفعة التانية، من غير دخول) صفحة إلغاء الاشتراك في التسويق — قسم 17.13 |

### `/storefront/store` بيرجّع إيه

- `name`, `currency`, `locale`, `default_locale`
- لون الواجهة → حطه في CSS variable (`--accent`) من `brand.color_primary.value` بتاع الثيم (`GET /storefront/theme`، قسم 20.8)، مش من `branding.primary_color` اللي للإيميلات والفواتير ولوحة التحكم.
- `branding.logo_url`, `contact.whatsapp` (زرار واتساب)
- `shipping` → بانر "شحن مجاني فوق …"
- `payment_methods` → حاليًا `["cod"]`
- `product_fields[]` → المواصفات اللي تتعرض في صفحة المنتج (القيم في `product.custom_fields`)
- `checkout_fields[]` → الحقول الإضافية اللي تترسم في فورم الـ checkout
- `reviews` → `{ enabled, verified_only, requires_approval, max_photos, photo_max_kb, max_body_chars, edit_days, reward_points }`: كل اللي فورم التقييم وبلوك التقييمات محتاجينه، **بعد** تطبيق الباقة (`max_photos: 0` = مفيش صور). لو `enabled: false` ما ترسمش أي حاجة عن التقييمات. الشرح في قسم 13.
- (الدفعة التانية) `timezone` (ساعة المتجر)، `holiday` (الإجازة دلوقتي: بانر، ولو `stop_orders` الطلب مقفول)، و `accepting_orders` (`false` في الإيقاف التدريجي: اقفل السلة). والمتجر المقفول بيرد `410 store_closed` — أقسام 17.5 و 17.8.

### الفلاتر

`GET /storefront/filters` بيرجّع لكل حقل قابل للفلترة اختياراته وعدد المنتجات (الاختيارات اللي مفيش عليها منتجات مش بترجع):

```json
[{ "key": "material", "type": "select", "label_text": "الخامة",
   "options": [{ "value": "cotton", "label_text": "قطن", "count": 12 }] }]
```

طبّق الاختيار على قائمة المنتجات:

| المطلوب | الـ query |
|---|---|
| قيمة واحدة | `?fields[material]=cotton` |
| أي قيمة من كذا (OR) | `?fields[material][]=cotton&fields[material][]=linen` |
| حقل نعم/لا | `?fields[organic]=1` (القيم في `/filters` بتيجي `"true"` / `"false"`) |
| حقلين مع بعض (AND) | `?fields[material]=cotton&fields[organic]=1` |

لو بعت مفتاح مش قابل للفلترة هيرجع 422 على `fields.{key}`. الـ `api-client` بيبني الـ query ده من object: `products({ fields: { material: ['cotton', 'linen'] } })`.

### المنتج

- `variants` فاضية → زرار "أضف للسلة" مباشرة.
- `variants` فيها عناصر → لازم العميل يختار واحد، وابعت `variant_id`. الخيار اللي `in_stock: false` يتعرض مقفول.
- `price.compare_at_amount` لو أكبر من `price.amount` → اعرضه مشطوب مع نسبة الخصم.
- `requires_shipping: false` (رقمي/خدمة) → مفيش عنوان في الـ checkout.
- `rating` → `{ average: 4.37, count: 12, breakdown: { "1": 0, "2": 1, "3": 1, "4": 1, "5": 9 } }` من التقييمات المنشورة، في كارت المنتج وصفحته. **`null`** لو المتجر قافل التقييمات (ما ترسمش نجوم خالص). `count: 0` = "لا توجد تقييمات بعد" (مش صفر نجوم).
- ترتيب القايمة `sort=top_rated` (الأعلى متوسطًا، وعند التساوي الأكتر تقييمات؛ اللي من غير تقييمات في الآخر) وفلتر `min_rating=4` ("4 نجوم وأكتر"؛ اللي من غير تقييمات **بيتشال**). اخفي الاتنين لو `store.reviews.enabled` بـ `false` (من 20 نوفمبر الـ API بيتجاهل `min_rating` وبيحوّل `top_rated` لـ `newest` في الحالة دي).

---

## 5.5 حسابات العملاء

الشراء كضيف لسه هو الافتراضي. الحساب اختياري وبيدّي العميل "طلباتي" وعناوينه وإعادة الطلب.

**القاعدة:** كود التحقق (OTP) رسالة بفلوس، فبيتبعت في حالتين بس: **إنشاء الحساب** و**نسيان كلمة المرور** (وفي الـ checkout للضيف لو المتجر طالب تحقق). الدخول اليومي **بالموبايل + كلمة المرور** ومن غير أي كود.

| Method | Path | الوصف |
|---|---|---|
| POST | `/storefront/otp/request` | `{phone}` — بيبعت كود 6 أرقام (افتراضيًا: `messaging.otp.length`، والطول مش بيرجع في الرد، فخلّي خانة الكود تقبل من 4 لـ 8 أرقام). من الدفعة التانية ممكن `402 message_allowance_reached` أو `403 store_email_unverified`: رسالة عامة (قسم 17.11) |
| POST | `/storefront/otp/verify` | `{phone, code}` ← `verification_token` + `has_account` |
| POST | `/storefront/auth/register` | `{verification_token, name, password, email?, marketing_consent?}` ← جلسة |
| POST | `/storefront/auth/login` | `{phone, password}` ← جلسة |
| POST | `/storefront/auth/reset-password` | `{verification_token, password}` ← جلسة، وبيخرّج باقي الأجهزة |
| POST | `/storefront/auth/change-password` | `{current_password, password}` — محتاج دخول |
| POST | `/storefront/auth/logout` | محتاج دخول |
| GET · PATCH | `/storefront/me` | بيانات العميل: `name`, `email`, `marketing_consent` |
| GET | `/storefront/me/orders` · `/storefront/me/orders/{number}` | طلباتي — الطلبات اللي رقمها **اتثبت** بس (`phone_proven`، قسم 15)؛ غيرها ← `404` |
| POST | `/storefront/me/orders/{number}/reorder` | بنود الطلب اللي لسه متاحة |
| GET · POST | `/storefront/me/addresses` | عناويني |
| PATCH · DELETE | `/storefront/me/addresses/{addressId}` | `DELETE` بيأرشف (الدفعة التانية)؛ الطلبات بتحتفظ بنسختها |

### التدفقات

**إنشاء حساب**
1. `otp/request` بالموبايل ← اعرض شاشة الكود مع عدّاد إعادة الإرسال من `resend_in` (60 ثانية).
2. `otp/verify` ← لو `has_account: true` وجّهه للدخول أو استرجاع كلمة المرور؛ لو `false` كمّل.
3. `auth/register` بالـ `verification_token` والاسم وكلمة المرور ← خزّن `token` الراجع.

**دخول:** `auth/login` بالموبايل وكلمة المرور. 5 محاولات غلط = قفل 15 دقيقة (`too_many_attempts`). رسالة الخطأ واحدة سواء الرقم مش موجود أو الكلمة غلط.

**نسيت كلمة المرور:** `otp/request` ← `otp/verify` ← `auth/reset-password` بالـ token وكلمة المرور الجديدة.

### الـ tokens — فيه نوعين مختلفين

| | بييجي من | بيتبعت إزاي | بيعيش قد إيه |
|---|---|---|---|
| **جلسة العميل** (`token`) | register / login / reset-password | `Authorization: Bearer …` مع `X-Store` | 90 يوم، ومفيش تجديد — يدخل تاني |
| **إثبات الرقم** (`verification_token`) | otp/verify | جوه الـ body | 30 يوم — خزّنه لكل متجر + رقم |

- جلسة العميل **مش** token لوحة التحكم: مالوش أي صلاحية على `/admin`، وبيشتغل في المتجر بتاعه بس.
- كلمة المرور: 8 حروف على الأقل وفيها حروف وأرقام.

### أخطاء الكود

| `code` | المعنى | تتصرف إزاي |
|---|---|---|
| `otp_too_soon` (429) | لسه مبعوت كود | عدّاد من `errors.retry_after` |
| `otp_limit_reached` (429) | 5 أكواد في الساعة للرقم | "جرّب بعد ساعة" |
| `otp_invalid` (422) | كود غلط | اعرض `errors.attempts_left` |
| `otp_expired` (422) | انتهى (5 دقايق افتراضيًا) أو اتستخدم أو 5 محاولات غلط (افتراضيًا) | زرار "ابعت كود جديد" |
| `message_not_sent` (503) | الرسالة ما اتبعتتش | "حاول تاني" — مش محسوبة عليه |
| `verification_expired` (422) | الـ `verification_token` منتهي أو مش لنفس المتجر | ارجع لخطوة الكود |
| `account_exists` (409) | الرقم له حساب | وجّهه للدخول |
| `account_not_found` (404) | استرجاع لرقم مالوش حساب | وجّهه لإنشاء حساب |
| `message_allowance_reached` (402) · `store_email_unverified` (403) | (الدفعة التانية) المتجر مش قادر يبعت أكواد دلوقتي | "مش قادرين نبعت الكود دلوقتي، جرّب بعدين" — من غير تفاصيل |

### في الـ checkout

- **عميل داخل بحسابه:** ابعت الـ `Authorization` مع `POST /storefront/orders`. `customer` مش مطلوبة (الاسم والرقم من الحساب)، والعناوين من `/storefront/me/addresses`.
- **ضيف:** زي الأول. ولو معاه `verification_token` محفوظ لنفس الرقم ابعته في `phone_verification_token`.
- **لو المتجر طالب تحقق** (`store.phone_verification` مش `off`) والطلب رجع `422 phone_verification_required`: افتح شاشة الكود للرقم اللي في `errors.phone`، وبعد `otp/verify` ابعت **نفس الطلب بنفس الـ `Idempotency-Key`** ومعاه `phone_verification_token`.
- الإثبات بيفضل 30 يوم، فالعميل ما بيتطلبش منه كود تاني على نفس الجهاز.
- **جلسة منتهية:** لو بعتّ `Authorization` بـ token غلط أو منتهي الرد `401 unauthenticated` والطلب **ما بيتسجّلش**. امسح الـ token وخيّر العميل: يدخل تاني أو يكمّل كضيف (من غير الهيدر).
- **`409 idempotency_key_reused`:** المفتاح اتستخدم قبل كده لطلب برقم موبايل تاني (مثلاً العميل غيّر الرقم بعد محاولة نجحت). ولّد مفتاح جديد وابعت تاني. نفس المفتاح بنفس الرقم بيرجّع الطلب الأصلي.
- **الحقول المخصصة للمنتج في الواجهة:** `product.custom_fields` فيها الحقول اللي التاجر مفعّل لها "تظهر في المتجر" بس.

### في التطوير

`MESSAGING_DRIVER=log` (الافتراضي): الكود **ما بيتبعتش**، بيتكتب في `storage/logs/laravel.log` بالشكل:
`[messaging] verification code for +2010… (اسم المتجر): 123456`

---

## 5.6 الرصيد والنقاط والإحالات

تلات خصائص مربوطين ببعض. **الرصيد** هو الأساس: النقاط بتتحوّل له، ومكافأة الإحالة بتتحط فيه، وهو الوحيد اللي بيتصرف في الـ checkout.

| | بيتكسب إزاي | بيتصرف إزاي | لازم حساب؟ |
|---|---|---|---|
| **رصيد** (فلوس بعملة المتجر) | التاجر يضيفه، تحويل نقط، مكافأة إحالة، رجوع رصيد طلب ملغي | `use_credit: true` في الـ checkout | أيوه |
| **نقط** | مع كل طلب **اتسلّم** (حتى للضيف، على رقم موبايله) | تتحوّل لرصيد | للتحويل بس |
| **إحالة** | صاحب الكود ياخد رصيد لما طلب صاحبه يتسلّم | الصاحب ياخد خصم على أول طلب | للداعي بس |

النقاط والإحالات مقفولين افتراضيًا. اعرف المفعّل من `GET /storefront/store`: `loyalty.points` و `loyalty.referrals` (الواحد منهم `null` لو مقفول).

### Endpoints العميل (كلها بـ token العميل)

| Method | Path | الوصف |
|---|---|---|
| GET | `/storefront/me/loyalty` | **كل حاجة لصفحة "مكافآتي" في request واحد** |
| GET | `/storefront/me/wallet` | كشف حركات الرصيد (paginated، الأحدث أولًا) |
| GET | `/storefront/me/points` | كشف حركات النقط |
| POST | `/storefront/me/points/redeem` | `{points}` — تحويل نقط لرصيد، وبيرجّع نفس شكل `/me/loyalty` + `credit_added_amount` |

`GET /storefront/me/loyalty`:

```json
{
  "credit":   { "balance_amount": 5000, "currency": "EGP" },
  "points":   { "enabled": true, "balance": 250, "worth_amount": 2500, "point_value_amount": 10,
                "min_redeem_points": 100, "can_redeem": true, "expires_at": "2027-11-17T10:00:00+00:00" },
  "referral": { "enabled": true, "code": "K7MNP2QR", "friend_discount_amount": 5000, "reward_amount": 5000,
                "min_order_amount": 0, "invited_count": 3, "rewarded_count": 2, "earned_amount": 10000 }
}
```

- `worth_amount`: قيمة كل النقط لو اتحوّلت رصيد. اعرضها جنب العدد ("250 نقطة = 25 ج").
- `expires_at`: النقط كلها بتنتهي في التاريخ ده لو العميل ما كسبش ولا حوّل. أي نشاط بيأجّله. `null` = مفيش انتهاء.
- `referral.code`: ابني منه لينك مشاركة في الفرونت (مثلاً `/?ref=K7MNP2QR`)، واحفظ الـ `ref` عند الزائر لحد الـ checkout.

سطر كشف الحساب (`/me/wallet` و `/me/points`):

```json
{ "id": "…", "amount": -10000, "balance_after": 0, "debt_change": 0, "debt_after": 0, "reason": "order_payment", "order_number": 1005, "note": null, "created_at": "…" }
```

(في النقط الحقل اسمه `points` بدل `amount`.) الموجب إضافة والسالب خصم. `note` هي ملاحظة التاجر على التعديل اليدوي و**العميل بيشوفها**. **من 20 نوفمبر:** `debt_change` (موجب = دين اتسجّل، سالب = دين اتسدّد) و `debt_after` (الدين بعد السطر) موجودين دايمًا — الدين في قسم 16.7.

| `reason` (رصيد) | اعرضها |
|---|---|
| `manual` | تعديل من المتجر (+ الملاحظة) |
| `order_payment` | دفع طلب #… |
| `order_refund` | استرجاع من طلب #… |
| `points_redeemed` | تحويل نقط |
| `referral_reward` | مكافأة دعوة صديق |
| `referral_reversed` | استرجاع مكافأة (الطلب اترجّع) |
| `merged` | مرحّل من سجل تاني |
| `debt_recorded` | (من 20 نوفمبر) دين: رصيد كان لازم يتسحب واتصرف خلاص |
| `debt_settled` | (من 20 نوفمبر) سداد دين من رصيد جديد |

| `reason` (نقط) | اعرضها |
|---|---|
| `order_earned` | نقط طلب #… |
| `order_reversed` | سحب نقط طلب مرتجع |
| `redeemed` | تحويل لرصيد |
| `expired` | انتهت |
| `review_reward` | مكافأة تقييم منتج |
| `review_reversed` | سحب مكافأة تقييم (التقييم اترفض أو اتخفى أو اتحذف) |
| `debt_recorded` | (من 20 نوفمبر) دين: نقط كان لازم تتسحب واتصرفت خلاص |
| `debt_settled` | (من 20 نوفمبر) سداد دين من نقط جديدة |
| `manual` / `merged` | زي الرصيد |

### في الـ checkout

`POST /storefront/checkout/quote` و `POST /storefront/orders` بيقبلوا حقلين جداد:

- `use_credit: true` — ادفع من الرصيد أكبر قدر ممكن. **للعميل الداخل بحسابه بس**؛ الضيف بياخد `422 credit_requires_account`. (وفي "طلب جديد" من اللوحة الموظف اللي معاه صلاحية `loyalty` يقدر يبعته برضه: قسم 15.)
- `referral_code` — كود صديق. لأول طلب بس، وما بيتجمعش مع `coupon_code`.

والـ quote بيرجّع:

| الحقل | المعنى |
|---|---|
| `credit_balance` | رصيد العميل الداخل (`null` للضيف). لو أكبر من صفر اعرض "استخدم رصيدي" |
| `credit_amount` | اللي هيتخصم من الرصيد (مع `use_credit`) |
| `due_amount` | **المطلوب دفعه عند الاستلام** = `total_amount − credit_amount`. ده الرقم اللي يتعرض كـ "المطلوب" (في الطلب نفسه بيتخصم منه كمان `prepaid_amount`) |
| `manual_discount_amount` | الخصم اليدوي (جوه `discount_amount`). صفر دايمًا في واجهة المتجر؛ بيتستخدم في `POST /admin/orders/quote` |
| `referral_code` | الكود لو اتقبل؛ وخصمه جوه `discount_amount` |
| `points_to_earn` | النقط اللي الطلب هيكسبها لما يتسلّم (صفر لو النقط مقفولة) |

- ابعت الـ quote **بـ token العميل** لو داخل، عشان يرجع `credit_balance`.
- الطلب نفسه (`PublicOrder`) فيه `credit_amount` و `prepaid_amount` و `due_amount` و `referral_code` و `points_earned`. و `due_amount` هنا = `total_amount − credit_amount − prepaid_amount`.
- لو الرصيد غطّى الطلب كله: `due_amount = 0` و `payment_status = "paid"`.
- **كود الإحالة محتاج رقم متأكد دايمًا** (حتى لو المتجر مش طالب تحقق): ضيف من غير `phone_verification_token` بياخد `422 phone_verification_required`. نفس تدفق الكود اللي في 5.5.
- النقط على **فلوس البضاعة المدفوعة**: مش على الشحن ولا على الجزء المدفوع بالرصيد.

| `code` | المعنى | تتصرف إزاي |
|---|---|---|
| `credit_requires_account` (422) | ضيف بعت `use_credit` | وجّهه للدخول |
| `referral_invalid` (422) | الكود مش موجود / كودك إنت / مع كوبون / مش أول طلب / الطلب أقل من الحد / الكود وصل حده الشهري / الخاصية مقفولة | اعرض `message` وشيل الكود |
| `points_unavailable` (422) | المتجر مش مفعّل النقط | اخفي زرار التحويل |
| `points_insufficient` (422) | أقل من الحد الأدنى أو أكتر من الرصيد | `errors.balance` و `errors.min_redeem_points` |

### لوحة التحكم

| Method | Path | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/admin/customers/{id}/credit` | `customers` | كشف الرصيد (فيه `by`: اسم الموظف) |
| GET | `/admin/customers/{id}/points` | `customers` | كشف النقط |
| POST | `/admin/customers/{id}/credit` | **`loyalty`** | `{amount, note}` — موجب يضيف، سالب يخصم. `note` إجبارية والعميل بيشوفها |
| POST | `/admin/customers/{id}/points` | **`loyalty`** | `{points, note}` |
| GET | `/admin/referrals` | `customers` | `?status=pending\|rewarded\|void` و `?referrer_id=` |

- صلاحية **`loyalty`**: اخفي زراير "إضافة/خصم رصيد" عن اللي معندوش الصلاحية.
- الخصم بأكتر من الرصيد: `422 insufficient_credit` (أو `points_insufficient`) ومعاه `errors.balance`.
- `Customer` فيه `credit_balance` و `points_balance` و `referral_code`، ومن 20 نوفمبر `credit_debt` و `points_debt` (دايمًا، 0 لو مفيش؛ قسم 16.7). وسطور الكشف في اللوحة فيها `by` (اسم الموظف وقتها، حتى لو اتغيّر أو اتوقف) و `user_id`.
- `AdminOrder` فيه `credit_amount` و `prepaid_amount` و `due_amount` و `referral_code` و `points_earned`. **اعرض `due_amount` للمندوب مش `total_amount`** (`due_amount` = الإجمالي − الرصيد − المدفوع مقدمًا).
- الرئيسية: `loyalty.credit_outstanding_amount` و `loyalty.points_outstanding` (اللي على المتجر لعملائه).
- الإعدادات: `PATCH /admin/store` بـ `settings.loyalty.points.*` و `settings.loyalty.referrals.*` (شوف `StoreSettings` في `types.ts`). المبالغ بالقروش.

### إيه اللي بيحصل لوحده

| الحدث | النتيجة |
|---|---|
| الطلب اتسلّم | العميل يكسب نقطه؛ والداعي ياخد مكافأته |
| الطلب اتلغى أو اترجّع | الرصيد المستخدم يرجع؛ النقط المكسوبة تتسحب؛ الإحالة تتلغى (والمكافأة تتسحب لو اتدفعت)؛ واستخدام الكوبون يرجع لو الطلب ما اتسلّمش أصلًا. **من 20 نوفمبر:** اللي ما ينفعش يتسحب لأنه اتصرف بيتسجّل دين (`debt_recorded`) بدل ما يضيع |
| دمج عميلين | الرصيد والنقط **والديون** بيتنقلوا للسجل الباقي |
| كل يوم 3 الصبح | النقط الخاملة بتنتهي (`php artisan loyalty:expire-points` — محتاج الـ scheduler شغال) |

---

## 5.7 الباقات: إيه المتاح للمتجر

كل متجر على باقة، والباقة بتحدد **مميزات** (مفتوحة أو مقفولة) و**حدود** (رقم، أو `null` = بلا حد). الباقات نفسها بيانات بيديرها أدمن المنصة، فما تكتبش أسماءها ولا أرقامها في الفرونت.

### اعرف المتاح منين

`store.entitlements` موجودة في رد الدخول و `GET /auth/me` و `GET /admin/store`:

```json
{
  "coupons": true, "customer_import": true, "loyalty_points": false, "referrals": false,
  "phone_verification": false, "reviews_plus": true, "remove_branding": false,
  "max_products": 500, "max_staff": 3, "max_custom_fields": 10, "max_orders_per_month": 500, "max_messages_per_month": 200
}
```

ومعاها `store.plan` (باقة المتجر نفسه) و `store.on_trial` و `store.trial_ends_at` و `store.billing_status` (`active` / `past_due` / `restricted`)، ومن الدفعة التانية `store.trial_status` (التجربة مستنية تأكيد رقم صاحب المتجر: قسم 17.7).

**القاعدة:** الميزة اللي قيمتها `false` اعرضها مقفولة ومعاها "رقّي باقتك" — ما تخفيهاش. والـ API بيفرض ده على أي حال.

| المفتاح | بيقفل إيه |
|---|---|
| `coupons` | إنشاء وتعديل الكوبونات (القراءة والحذف مفتوحين) |
| `customer_import` | استيراد العملاء من ملف |
| `loyalty_points` | تفعيل النقاط من الإعدادات |
| `referrals` | تفعيل الإحالات من الإعدادات |
| `phone_verification` | اختيار `new_and_risky` أو `always` لتأكيد الرقم |
| `reviews_plus` | صور التقييمات، طلب التقييم تلقائيًا بعد التسليم، ومكافأة التقييم بالنقاط. (كتابة التقييمات وعرضها ومراجعتها والرد عليها في **كل** الباقات.) الافتراضي: مقفول في المجانية ومفتوح في الأساسية والنمو والاحترافية، وأدمن المنصة يغيّره لكل باقة — قسم 13 |
| `remove_branding` | (واجهة المتجر) إخفاء علامة المنصة |
| `max_products` | عدد المنتجات |
| `max_staff` | عدد الموظفين غير صاحب المتجر |
| `max_custom_fields` | الحقول المخصصة **لكل نوع** (منتج / طلب / عميل) |
| `max_orders_per_month` | طلبات الدورة. اللي بيحصل بعد الحد **حسب الباقة** (`order_limit_policy`): يكمّل عادي، يكمّل ويتحاسب على الزيادة، يقفل الواجهة بس، أو يقفل كل الطلبات — تحت |
| `max_messages_per_month` | (الدفعة التانية) رسايل العملاء في الدورة؛ بعدها بسعر `message_overage_amount` أو مرفوضة لو 0 — قسم 17.11 |
| `max_store_themes` | (من 20 نوفمبر) الثيمات اللي في المكتبة بره الأرشيف، والمنشور منهم — قسم 20 |

### `GET /admin/billing` — صفحة "باقتي"

```json
{
  "plan": { "key": "growth", "name_text": "نمو", "price_amount": 80000, "currency": "EGP", "interval": "month",
            "commission_bps": 50, "commission_cap_amount": null, "overage_per_order_amount": 300, "order_limit_policy": "charge", "entitlements": { … } },
  "on_trial": true,
  "trial_ends_at": "2026-12-01T10:00:00+00:00",
  "own_plan": "free",
  "entitlements": { … },
  "usage": { "max_products": 12, "max_staff": 1, "max_custom_fields": { "product": 3, "order": 1, "customer": 0 }, "max_orders_per_month": 40 },
  "order_limit": { "limit": 500, "used": 40, "policy": "charge", "warning_percent": 80 },
  "addons": [ { "id": "…", "quantity": 2, "ends_at": null, "addon": { "key": "extra_seats", "name_text": "موظفين إضافيين", … } } ]
}
```

- `plan`: الباقة اللي شروطها سارية **دلوقتي** (باقة التجربة أثناء التجربة). `own_plan`: الباقة اللي هيرجع لها بعد التجربة.
- `usage` بنفس مفاتيح الحدود: اعرض شريط "12 من 500". لو الحد `null` اعرض "بلا حد". و `usage.max_orders_per_month` بيعدّ طلبات **دورة الفوترة الحالية** (من `subscription.period_start`)، مش الشهر الميلادي. **من 20 نوفمبر** بيعدّ الطلبات اللي **اتأكدت** في الدورة (`confirmed_at`) بس: المعلّق ما بيتعدّش، والملغي والمرتجع بيطلعوا.
- `commission_bps`: نسبة من المبيعات بالـ basis points (`50` = 0.5%). اعرضها `commission_bps / 100` %.
- **النسبة بتتحسب على إيه:** لكل طلب **اتسلّم**: `max(0, subtotal_amount − discount_amount)`. يعني بعد كل الخصومات (كوبون، إحالة، وخصم يدوي)، ومن غير الشحن. **الرصيد اللي العميل دفع بيه ما بيتخصمش من الأساس** (الرصيد طريقة دفع مش تخفيض سعر)، وكذلك المدفوع مقدمًا. مثال: بضاعة 250.00، منهم 100.00 بالرصيد، نسبة 2% ← 5.00. لو كتبت شرح للنسبة في صفحة "باقتي" خلّيه "على قيمة البضاعة بعد الخصم". **من 20 نوفمبر** الأساس = البضاعة بعد الخصم **+ أي سعر توصيل فوق سعر المتجر العادي** للطلب ده (السعر الثابت، أو صفر لو الطلب عدّى حد الشحن المجاني)، للطلبات اللي بتتسلّم من دلوقتي. يعني الجملة تبقى "على قيمة البضاعة بعد الخصم، وعلى أي توصيل فوق سعرك العادي". سطر النسبة في الفاتورة فيه `goods_amount` و `extra_shipping_amount`.
- `entitlements` هنا هي النهائية: الباقة + الإضافات + أي استثناء من المنصة.
- **`order_limit`** (جديد 19 نوفمبر، للفريق كله): `{ limit, used, policy, warning_percent }`. اعمله بلوك لوحده في "باقتي": شريط استخدام "{used} من {limit} طلب في الدورة دي" (لو `limit` = `null` اكتب "طلبات بلا حد" ومن غير شريط)، ولوّن الشريط تحذير لما `used × 100 ≥ warning_percent × limit` وأحمر لما `used ≥ limit`. تحته جملة السياسة من الجدول اللي تحت. وجملة صغيرة: "هيوصلك إيميل لما توصل {warning_percent}% وإيميل لما توصل للحد" (لو `warning_percent` = `0` اكتب إيميل الحد بس). الطلبات الملغية والمرتجعة ما بتتعدّش. **من 20 نوفمبر** فيه كمان `counting_rule` (`"confirmed_in_cycle"`) و `counting_rule_text` (`{ar, en}`): اعرض النص تحت الشريط زي ما هو ("تُحتسب الطلبات التي تأكدت خلال الدورة…").

| `policy` | الجملة للتاجر في "باقتي" |
|---|---|
| `allow` | "لو عدّيت الحد، طلباتك بتكمّل عادي ومن غير أي رسوم زيادة." |
| `charge` | "لو عدّيت الحد، طلباتك بتكمّل، وكل طلب زيادة بيتحسب بـ {overage_per_order_amount} في فاتورتك الجاية." (السعر من `subscription.terms`) |
| `block_storefront` | "لو وصلت للحد، واجهة متجرك هتوقف استقبال الطلبات لحد الدورة الجاية، وتقدر تسجّل طلبات بإيدك من اللوحة. رقّي باقتك عشان ما تقفش." |
| `block_all` | "لو وصلت للحد، مش هتقدر تاخد طلبات جديدة لحد الدورة الجاية. رقّي باقتك عشان ما تقفش." |

### الاشتراك والفواتير

`GET /admin/billing` بقى فيه كمان:

```json
{
  "billing_status": "active",
  "subscription": {
    "plan_key": "basic",
    "terms": { "price_amount": 30000, "currency": "EGP", "interval": "month",
               "commission_bps": 100, "commission_cap_amount": null, "overage_per_order_amount": 500 },
    "period_start": "2026-11-17T10:00:00+00:00", "period_end": "2026-12-17T10:00:00+00:00",
    "paid_through": "2026-12-17T10:00:00+00:00",
    "pending_plan_key": null, "pending_invoice_id": null, "past_due_since": null
  },
  "balance_due_amount": 30000,
  "accrued": { "commission_amount": 1250, "orders": 40, "overage_orders": 0, "overage_amount": 0 },
  "pay": { "method": "manual_transfer", "accounts": { "instapay": "…", "bank_name": "…" }, "reference": null, "checkout_url": null }
}
```

- **`subscription.terms` هي الأسعار اللي المتجر بيدفعها فعلًا.** بتتثبّت لحظة ما ياخد الباقة، وتعديل سعر الباقة بعدها ما بيغيّرهاش. اعرض السعر والنسبة منها، مش من `plan`.
- `accrued`: اللي اتراكم في الدورة المفتوحة ولسه ما اتفوترش (النسبة والطلبات الزيادة). اعرضه "المستحق حتى الآن".
- `balance_due_amount`: مجموع الفواتير غير المدفوعة.
- `billing_status`:

| القيمة | المعنى | الواجهة |
|---|---|---|
| `active` | مفيش حاجة متأخرة | — |
| `past_due` | فاتورة عدّت ميعادها (مهلة 7 أيام) | شريط تحذير ثابت + زرار "ادفع الفاتورة" |
| `restricted` | المهلة خلصت: المتجر اتنقل للباقة المجانية | شريط أحمر. المتجر شغّال وبيستقبل طلبات، ومفيش حاجة اتحذفت |

**الإيقاف بسبب عدم الدفع (شغّال افتراضيًا من الدفعة التانية، وأدمن المنصة يقدر يقفله):** المتجر اللي فضل ما دفعش بعد نزوله للمجانية بيدخل **إيقاف تدريجي** (`winding_down`: مفيش طلبات جديدة، قسم 17.8) لمدة `wind_down_days`، وبعدها بيتوقف. وقت الإيقاف:

- `store.status = "suspended"` و `store.suspended_for_billing = true` (في رد الدخول و `GET /auth/me`).
- كل مسارات `/admin/*` بترد `403 store_suspended` ومعاها `errors.reason`: `"billing"` (فواتير غير مدفوعة) أو `"platform"` (قرار من المنصة).
- **مسارات `/admin/billing*` بتفضل شغّالة** في حالة `"billing"` بس: اعرض صفحة واحدة "متجرك متوقف — ادفع الفواتير" فيها الفواتير وزرار "أنا حوّلت". واجهة المتجر بترد `503 store_unavailable`.
- المتجر بيرجع يشتغل لوحده أول ما المنصة **تأكد** الدفع (البلاغ لوحده ما بيفتحوش).

**إمتى بتطلع فاتورة؟** أمر يومي بيصدر اللي استحق: الاشتراك الثابت **مقدمًا** لما المدة المدفوعة تخلص، والنسبة والطلبات الزيادة والإضافات **عن الدورة اللي خلصت** (الدورة شهر دايمًا). اللي يستحق في نفس اليوم بيطلع في فاتورة واحدة. أثناء التجربة مفيش أي رسوم. لو التشغيل فات أيام، بتطلع **فاتورة لكل دورة فاتت** (كل واحدة بنسبتها وطلباتها الزيادة وإضافاتها؛ والاشتراك الثابت على آخر واحدة). والفاتورة اللي إجماليها 0 بتطلع برضه كسجل وبتبقى `paid` على طول (`payment.method: "credit"`، من غير إيميل).

| Method | Path | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/admin/billing/invoices` | `settings` | `?status=open\|partly_paid\|paid\|void` (`partly_paid` من 20 نوفمبر) · paginated، من غير `lines` |
| GET | `/admin/billing/invoices/{id}` | `settings` | الفاتورة ببنودها |
| POST | `/admin/billing/invoices/{id}/claim` | `settings` | `{reference, note?, amount?}` — "أنا حوّلت" (`amount` من 20 نوفمبر: المبلغ اللي التاجر بيقول إنه حوّله، اختياري) |
| GET | `/admin/billing/plan-change?plan=growth` | `settings` | معاينة: هيتكلف كام وهيبدأ إمتى |
| POST | `/admin/billing/plan-change` | **المالك بس** | `{plan}` |
| DELETE | `/admin/billing/plan-change` | **المالك بس** | إلغاء تغيير لسه ما حصلش |

**الفاتورة:**

```json
{
  "id": "…", "number": "INV-000042", "kind": "cycle", "status": "open", "is_overdue": false,
  "currency": "EGP", "total_amount": 31250, "paid_amount": 0, "balance_amount": 31250,
  "period_start": "…", "period_end": "…", "issued_at": "…", "due_at": "…",
  "paid_at": null, "voided_at": null, "void_reason": null, "plan_key": null,
  "claim": null, "payment": null, "payments": [], "allowance_usage": [],
  "pay": { "method": "manual_transfer", "accounts": { … }, "reference": "INV-000042", "checkout_url": null },
  "lines": [
    { "type": "plan_fee", "description_text": "اشتراك باقة أساسية", "quantity": 1, "unit_amount": 30000, "amount": 30000,
      "meta": { "plan_key": "basic", "interval": "month", "from": "…", "to": "…" } },
    { "type": "commission", "description_text": "نسبة المنصة من المبيعات المُسلَّمة", "quantity": 1, "unit_amount": 1250, "amount": 1250,
      "meta": { "sales_amount": 125000, "orders": 5, "commission_bps": 100, "uncapped_amount": 1250, "capped_amount": 1250, "earlier_returns_amount": 0, "carried_in_amount": 0, "carried_out_amount": 0 } }
  ]
}
```

- `kind`: `cycle` (الفاتورة الدورية)، أو `plan_change` (ترقية: الباقة بتبدأ لما تتدفع)، أو من المرحلة (د) للثيمات `theme_license` (قالب مدفوع: الترخيص بيبدأ لما تتدفع كلها؛ و `purchase_pending` و `refunded_amount` والاستردادات في `payments`: قسم 20.35).
- **من 20 نوفمبر:** `status` ممكن يبقى `partly_paid` (اتدفع جزء)؛ `paid_amount` (المستلم ناقص المعكوس) و `balance_amount` (الباقي، صفر لما تتدفع كلها أو تتعدم) دايمًا موجودين — اعرض "مدفوع X من Y، الباقي Z". `payments` = كل دفعة اتأكدت وكل عكس (من الأقدم، للعرض بس). `allowance_usage` (الفواتير الدورية) = لكل باقة في الدورة: `counted_orders` و `allowance` و `orders_above_allowance` و `rule_text`. وسطر `overage` بقى فيه `counted_orders` و `rule` و `rule_text`. `claim` فيه `amount` و `amount_stated`؛ ولما المنصة تأكد جزء من الفاتورة البلاغ بيتقفل (`claim: null`) والدفعة بتظهر في `payments`.
- `lines[].type`: `plan_fee` · `credit` (بالسالب) · `commission` · `overage` · `addon`. **التفاصيل في `meta` (من 20 نوفمبر):** `commission` ← `uncapped_amount` (نصيب الدورة نفسها قبل سقف الباقة) · `capped_amount` (بعد السقف) · `earlier_returns_amount` (مرتجعات طلبات اتفوترت في دورات قبل كده، ≤ 0، بتتخصم بعد السقف) · `carried_in_amount` (باقي من الفاتورة اللي فاتت، ≤ 0) · `carried_out_amount` (اللي اترحّل للفاتورة الجاية، ≤ 0). `overage` ← سطر **لكل باقة** لو الباقة اتغيّرت في نص الدورة: `plan_key`، `from`، `to`، `orders`، `allowance`. `plan_fee` ← `from`/`to`، وسطر لكل فترة لو كذا فترة استحقت. اعرضها تحت السطر، اللي مش صفر بس ("حد أقصى للنسبة" · "مرتجعات من فواتير سابقة" · "مرحَّل" · "من … لـ … على باقة …").
- **الدفع (تحويل يدوي حاليًا):** اعرض `pay.accounts` و `pay.reference` (يتكتب في بيان التحويل). بعد ما التاجر يحوّل يبعت `claim`؛ الفاتورة بتفضل `open` ويظهر عليها `claim` ("في انتظار التأكيد") لحد ما المنصة تأكد. لما `pay.checkout_url` يبقى له قيمة (بوابة دفع لاحقًا) وجّه التاجر له بدل كده.

- **طول ما فيه `claim`** الفاتورة ما بتتحسبش متأخرة وما بتتلغيش: الساعة **متوقفة مؤقتًا** لحد ما المنصة ترد (من 20 نوفمبر بتكمّل من مكان ما وقفت، بدل ما تبدأ من الأول). لو المنصة ما لقتش التحويل، `claim` بيرجع `null` ويظهر `claim_rejection: { reason, reference, rejected_at }`: اعرض السبب وزرار "بلّغ تاني". (فاتورة دورية اترفض بلاغها بعد ميعادها بتاخد مهلة 7 أيام جديدة من وقت الرفض.)

**تغيير الباقة** — `POST /admin/billing/plan-change` بيرجّع `{ outcome, quote, invoice, subscription }`:

| `outcome` | حصل إيه | الواجهة |
|---|---|---|
| `invoiced` | **ترقية:** طلعت فاتورة، والباقة بتبدأ لما تتدفع | روح لصفحة الفاتورة |
| `scheduled` | **نزول:** هيحصل في `quote.effective_at` (نهاية المدة المدفوعة) | "باقتك هتتغيّر يوم …" + زرار إلغاء |
| `switched` | اتغيّرت فورًا (مفيش مدة مدفوعة، أو الرصيد غطّى الترقية) | حدّث `store` |

- `quote`: `{ plan, direction: "upgrade"|"downgrade", price_amount, credit_amount, due_amount, currency, effective_at, covers_until }`. في الترقية `credit_amount` هو قيمة المدة المتبقية من الباقة الحالية وبيتخصم، و `covers_until` هو التاريخ اللي الباقة الجديدة هتبقى مدفوعة لحده (لو الرصيد أكبر من سعرها، المدة بتطول بنسبته بدل ما الفرق يضيع). الرصيد بيتحسب بس على مدة **اتفوترت فعلًا**: المدة المجانية من المنصة أو اللي فاتورتها اتعدمت رصيدها صفر. **الرصيد بيتحسب تاني ساعة دفع الفاتورة** (من 20 نوفمبر): لو اتدفعت متأخر والمدة الباقية بقت أقل من اللي الفاتورة حسبته، أول فترة في الباقة الجديدة بتبقى **أقصر** بنفس النسبة (من غير أي رسوم زيادة). بعد الدفع اعرض التاريخ من `subscription.paid_through` مش `covers_until`.
- الطلب الجديد بيلغي اللي قبله (وفاتورته). طلب **نفس الباقة** تاني (ضغطتين) بيرجّع نفس الفاتورة. فاتورة ترقية ما اتدفعتش في ميعادها بتتلغي لوحدها من غير أي عقوبة. **من 20 نوفمبر:** الترقية اللي ما اتدفعتش **بتسقط لما المدة المدفوعة الحالية تخلص** (`void_reason`: "Not paid before the current paid period ended.") وتجديد الباقة الحالية بيتفوتر من آخر المدة المدفوعة. الترقية اللي اتبلّغ عن تحويلها (`claim`) بس هي اللي بتأجّل التجديد لحد ما المنصة ترد.
- `subscription.pending_plan_key` ≠ `null` معناه فيه تغيير في الانتظار: اعرضه.
- أخطاء: `409 already_on_plan` · `409 billing_overdue` (لازم يسدّد المتأخر الأول) · `403 owner_only` · `409 invoice_not_open` (الفاتورة مدفوعة أو ملغية) · `409 payment_being_confirmed` (بلّغ بتحويل لفاتورة الترقية المعلّقة، أو من 20 نوفمبر اتدفع جزء منها: ما ينفعش يغيّر أو يلغي لحد ما المنصة ترد؛ `errors.invoice_id`).

### أخطاء الباقة (HTTP 402)

| `code` | `errors` | تتصرف إزاي |
|---|---|---|
| `feature_not_in_plan` | `{ entitlement, plan }` | نافذة "الميزة دي مش في باقتك" + زرار ترقية |
| `plan_limit_reached` | `{ entitlement, limit, used, plan }` | "وصلت لحد الباقة (2 من 2)" + زرار ترقية |
| `order_limit_reached` | لوحة التحكم: `{ limit, used, policy }` · الواجهة: ولا حاجة | (لوحة التحكم، "طلب جديد"، مع `block_all` بس؛ **ومن 20 نوفمبر كمان على "تأكيد" الطلب**: طلب من الواجهة تحت `block_storefront`، وأي طلب تحت `block_all`) "خلّصت طلبات باقتك الشهر ده ({used} من {limit}). الطلبات الجديدة واقفة لحد الدورة الجاية أو لحد ما ترقّي" + زرار ترقية ورابط "باقتي" |

التعامل مع 402 يتعمل مرة واحدة في الـ client (زي 401)، مش في كل شاشة. استثناء: `order_limit_reached` في **واجهة المتجر** رسالة عامة للعميل (قسم 6).

### صفحة الأسعار (عامة، من غير دخول)

`GET /platform/plans` ← `{ plans, addons, entitlements, trial_days }`. `entitlements` فيها اسم كل مفتاح بلغة الـ request (`label_text`) لرسم جدول المقارنة. بترجّع الباقات **المعلنة والفعّالة** بس.

### النزول لباقة أقل

البيانات ما بتتحذفش. اللي فوق الحد بيفضل موجود ومقروء (ومن الدفعة التانية بعد مهلة بيتوقف لحد ما الباقة تسمح، والمتجر يختار اللي يفضل: قسم 17.6)، والميزة اللي خرجت من الباقة بتقف عن العمل من غير ما إعداداتها تتمسح (الكوبونات القديمة ما بتتقبلش، النقط ما بتتكسبش). لما المتجر يرقّي، كل حاجة بترجع زي ما كانت.

### في واجهة المتجر

`GET /storefront/store` بقى فيه `branding.powered_by`: لو `true` اعرض "Powered by Souqly" في الفوتر. و `phone_verification` و `loyalty` و `reviews` بيرجّعوا الحالة **الفعلية** (بعد الباقة)، فما تحتاجش تفحص الباقة في الواجهة. (مثال: متجر على باقة من غير `reviews_plus` بييجي له `reviews.max_photos: 0` و `reviews.reward_points: 0` مهما كانت إعداداته.)

---

## 6. مسار الشراء (Checkout flow)

السلة **في المتصفح** (`localStorage`)، والـ API stateless.

```ts
// شكل السلة المخزّنة
type Cart = { product_id: string; variant_id?: string | null; quantity: number }[];
```

1. **عرض السلة / أي تغيير فيها أو في الكوبون** → `POST /storefront/checkout/quote`
   ```json
   { "items": [{ "product_id": "…", "variant_id": "…", "quantity": 2 }], "coupon_code": "WELCOME10" }
   ```
   الرد فيه الأسماء والصور والأسعار الحالية و `subtotal_amount`, `discount_amount`, `shipping_amount`, `total_amount`, `requires_shipping`.
   لو رجع `out_of_stock` أو `product_unavailable` عدّل السلة واعرض رسالة.

2. **الضغط على "تأكيد الطلب"** → ولّد `Idempotency-Key` (مرة واحدة لكل محاولة) ثم `POST /storefront/orders`
   ```json
   {
     "items": [{ "product_id": "…", "variant_id": "…", "quantity": 2 }],
     "customer": { "name": "أحمد علي", "phone": "01001234567" },
     "shipping_address": { "city": "القاهرة", "area": "المعادي", "street": "9 شارع …" },
     "payment_method": "cod",
     "coupon_code": "WELCOME10",
     "custom_fields": { "delivery_time": "evening" }
   }
   ```
   - لو الشبكة قطعت، **ابعت نفس الـ request بنفس الـ key** — هيرجع نفس الطلب (200) ومش هيتكرر.
   - الـ key لازم يكون 8–100 حرف (حروف، أرقام، `-` `_` `:` `.`) — الـ UUID مناسب.
   - **حماية من الـ bots:** حط في الفورم حقل مخفي بالـ CSS اسمه `website` وسيبه فاضي. لو اتملى (bot) الطلب بيترفض بـ `rejected`. متبعتش الحقل ده أبدًا بقيمة.
   - الحدود لكل متجر (افتراضيًا، إعدادات منصة `limits.*`): 20 طلب في الدقيقة من نفس **الجهاز** (`X-Device-Id`؛ من غيره الـ IP)، و 10 لنفس **رقم الموبايل**، و 100 من نفس الـ IP (حد خارجي واسع، من 20 نوفمبر)، و 300 للمتجر كله، و 15 محاولة تتبع. ابعت `X-Device-Id` دايمًا (قسم 16.8).
   - `shipping_address` مطلوب لو `requires_shipping`. ومن 26 نوفمبر فيه `region`، ومطلوب لما المتجر بيحاسب بالمنطقة (قسم 30.2).
   - نجاح (201) → فضّي السلة وروح لصفحة التأكيد برقم الطلب.
   - **`402 order_limit_reached`:** المتجر خلّص حد طلبات باقته الشهري وباقته بتقفل الواجهة. مفيش `errors` ومفيش أي تفاصيل للعميل: اعرض رسالة عامة "المتجر مش بياخد طلبات دلوقتي، جرّب تاني بعدين"، وسيب السلة زي ما هي. ما تذكرش باقات ولا حدود. (الـ 402 ده **ما يروحش** لمعالج "رقّي باقتك" العام في الواجهة.)
   - **(الدفعة التانية)** `409 store_on_holiday` (الإجازة موقّفة الطلبات: "المتجر في إجازة لحد {until}")، `409 store_winding_down` (المتجر مش بياخد طلبات جديدة)، و `422 coupon_first_order_only` / `coupon_used_up_for_customer` (شيل الكوبون وقول السبب) — قسم 17.

3. **صفحة التأكيد / التتبع** → الطلب الراجع فيه `tracking_token`. اعمل صفحة `/track/{tracking_token}` في الواجهة بتنادي `GET /storefront/orders/track/{token}`، واعرض رابطها للعميل في صفحة التأكيد عشان يحفظه. الـ `timeline` فيه الحالات بالترتيب.
   - **الفلوس في صفحة التتبع و"طلباتي":** لو `prepaid_amount` أكبر من صفر اعرض سطر "مدفوع مقدمًا: X"، ولو `credit_amount` أكبر من صفر "مدفوع من رصيدك: Y"، وتحتهم بخط واضح **"المطلوب عند الاستلام: `due_amount`"**. لو `due_amount = 0` اعرض "مدفوع بالكامل" بدل المبلغ. ما تعرضش `total_amount` على إنه المطلوب.
   - **التقييم من صفحة التتبع:** لما الطلب `delivered` و `store.reviews.enabled`، الصفحة دي هي مكان تقييم الضيف (الـ `tracking_token` هو مفتاحه). ورابط التذكير اللي بيوصل العميل شكله `/orders/track/{token}?review=1`: **لازم الواجهة تخدم المسار ده** وتفتح فورم التقييم لوحده لما `review=1`. التفاصيل في قسم 13.
   - طريقة الدفع المقدم وملاحظة التاجر وسبب الإلغاء **مش** بيرجعوا للعميل (لوحة التحكم بس).
   - اللي ضيّع الرابط: فورم برقم الطلب + الموبايل ← `GET /storefront/orders/{number}?phone=…` (محدود بـ 5 محاولات في الدقيقة افتراضيًا).
   - في فورم الـ checkout: اختار كود الدولة الافتراضي من `store.country`، وضيف checkbox اختياري للموافقة على الرسائل التسويقية (`customer.marketing_consent`).

---

## 7. الديزاين

الشاشات على الـ canvas (اللينك فوق): **Dashboard** — الرئيسية، الطلبات (قائمة + تفاصيل)، تعديل منتج. **Storefront** — صفحة المنتجات (desktop)، إتمام الطلب (موبايل).

### الأساسيات

- **الاتجاه:** RTL افتراضيًا (`<html lang="ar" dir="rtl">`)، ويتقلب LTR مع الإنجليزي. استخدم logical properties (`margin-inline-start`, `inset-inline-end`).
- **الأرقام والمبالغ والأكواد** دايمًا `dir="ltr"` حتى جوه النص العربي.
- **الخط:** IBM Plex Sans Arabic (400 / 500 / 600 / 700) — بيغطي العربي واللاتيني.
- **أقل حجم لمس:** 44px. حقول الموبايل 48px.
- **Radius:** 8px للحقول والأزرار، 12px للكروت، 22px للـ pills.

### الألوان

| Token | القيمة | الاستخدام |
|---|---|---|
| `--ground` | `#F3F5F4` | خلفية الصفحة |
| `--surface` | `#FFFFFF` | الكروت |
| `--border` | `#DDE3E1` | حدود الكروت |
| `--border-strong` | `#C9D2CF` | حدود الحقول والأزرار الثانوية |
| `--ink` | `#13211E` | النص الأساسي |
| `--muted` | `#51615D` | النص الثانوي |
| `--primary` | `#0F766E` | الزرار الأساسي واللينكات (Dashboard ثابت) |
| `--primary-tint` | `#E3F1EF` | الصف/الاختيار المحدد |
| `--sidebar` | `#10201D` | القائمة الجانبية |
| `--danger` | `#8E1B1B` | الأخطاء والإجراءات الخطرة |
| `--accent` | من `brand.color_primary.value` بتاع الثيم | **Storefront فقط** — لون المتجر |

### حالات الطلب (Badge: خلفية / نص)

| `status` | النص | خلفية | نص |
|---|---|---|---|
| `pending` | بانتظار التأكيد | `#FDF0D5` | `#7A4A00` |
| `confirmed` | مؤكد | `#DCEBFB` | `#0B4A8F` |
| `processing` | قيد التجهيز | `#E6E4FA` | `#3B2F9E` |
| `shipped` | تم الشحن | `#D9F0F4` | `#0B5563` |
| `delivered` | تم التسليم | `#DDF2E3` | `#17603A` |
| `cancelled` | ملغي | `#ECEEED` | `#48524F` |
| `returned` | مرتجع | `#FBE3D6` | `#8A3A0E` |

### مخاطرة الاستلام (`cod_risk`)

| القيمة | النص | خلفية | نص |
|---|---|---|---|
| `new` | عميل جديد | `#ECEEED` | `#48524F` |
| `low` | منخفضة | `#DDF2E3` | `#17603A` |
| `medium` | متوسطة | `#FDF0D5` | `#7A4A00` |
| `high` | عالية | `#FBDADA` | `#8E1B1B` |

- العلامة على **آخر** طلبات العميل مش كل تاريخه، وبتتغيّر مع إعدادات المتجر (`settings.risk.*`): ما تحسبهاش في الفرونت من `stats`، خدها جاهزة من `cod_risk`.
- عميل `trusted: true` بيطلع `low`: اعرض جنب الـ badge علامة "موثوق" (أيقونة صغيرة بلون `--primary`) عشان يبان إنها بقرار التاجر.
- tooltip مقترح على `high`: "رفض {n} من آخر طلباته" — والنصيحة للتاجر: "اطلب عربون" (وسجّله في `prepaid_amount`).

### سبب الإلغاء / الإرجاع (`close_reason`)

`customer_changed_mind` العميل غيّر رأيه · `customer_unreachable` العميل ما بيردّش · `refused_at_door` رفض الاستلام · `out_of_stock` المنتج خلص عندنا · `merchant_error` خطأ من المتجر · `expired` انتهت مهلة التأكيد · `other` سبب تاني · `fake_order` طلب وهمي · `duplicate` طلب مكرر · `exchange` استبدال · `null` من غير سبب (الطلبات القديمة بس)

نص ثانوي (`--muted`) جنب badge "ملغي" / "مرتجع". `expired` ما يتعرضش في قايمة الاختيار.

### الدفع المقدم (`prepaid_method`)

`instapay` إنستاباي · `wallet` محفظة · `bank_transfer` تحويل بنكي · `cash` كاش · `card` كارت · `other` أخرى

- **"المطلوب تحصيله"** (`due_amount`) أكبر رقم في ملخص الطلب وفي أي ورقة مطبوعة للمندوب؛ `total_amount` فوقه بخط عادي.
- **"مطلوب رده"** (`refund_due_amount` > 0): شريط بخلفية `#FBE3D6` ونص `#8A3A0E` في صفحة الطلب الملغي/المرتجع. من 20 نوفمبر لونه بيمشي على `refund_status` (الألوان في قسم 16.15): لما يبقى `refunded` الشريط بيبقى أخضر "اترد بالكامل".
- **"محتاج قفل"** (`needs_closing`): badge بألوان `pending` (`#FDF0D5` / `#7A4A00`) جنب "تم الشحن".

### مصادر الطلب (`source`)

`storefront` المتجر · `dashboard` لوحة التحكم · `whatsapp` واتساب · `instagram` إنستجرام · `facebook` فيسبوك · `phone` تليفون

### أنماط ثابتة

- **أزرار حالة الطلب** = `allowed_transitions`. الانتقال الإيجابي زرار أساسي، و `cancelled` / `returned` زرار ثانوي بلون `--danger`.
- **خطأ الحقل:** حد 2px بـ `--danger` + رسالة تحت الحقل مربوطة بـ `aria-describedby`.
- **الجداول على الموبايل:** جوه container بـ `overflow-x: auto`.
- **حالة فاضية:** كل قائمة لها رسالة وزرار للإجراء الأول ("لسه مفيش منتجات — أضف أول منتج").

---

## 9. لوحة أدمن المنصة (Platform API)

تطبيق تالت منفصل عن لوحة التاجر وواجهة المتجر: للي بيشغّل المنصة نفسها. كل المسارات تحت `/api/v1/platform`.

- **الحسابات:** جدول منفصل. مفيش تسجيل. أول حساب بيتعمل من السيرفر: `php artisan platform:create-admin you@example.com` (بيبقى **مسؤول عام** لو مفيش مسؤول عام شغّال، أو مع `--super`). الباقيين بيتعملوا من شاشة **المسؤولين** (قسم 14.2). (محليًا: `admin@souqly.test` / `platform-password`.)
- **الدخول:** `POST /platform/auth/login` بـ `{email, password}` ← `{ token, token_type, expires_at, admin }`، و `admin` بنفس شكل `GET /platform/auth/me`: `{ id, name, email, is_super, status, locale, roles, direct_permissions, permissions, last_login_at, disabled_at, created_at }`. الجلسة **12 ساعة** افتراضيًا (`accounts.sessions.platform_hours`) ومفيش تجديد. 5 محاولات غلط ← قفل 15 دقيقة (افتراضيًا: `accounts.login.*`). حساب موقوف ← `403 account_disabled` (بعد كلمة مرور صح بس). **من 20 نوفمبر الدخول بخطوتين إجباري للمسؤولين افتراضيًا** (إعداد `accounts.platform_two_factor_required`): المسؤول المشغّله بياخد `challenge` بدل الـ token، واللي لسه ما شغّلهوش بياخد token ما يوصلش غير لشاشة التشغيل (`two_factor_setup_required: true`) — قسم 16.9.
- **كل مسار في API إدارة المنصة (بدخول مسؤول منصة) محتاج صلاحية** (من 19 نوفمبر) ما عدا `auth/me` و `auth/logout` و `auth/change-password` و `auth/2fa/*`. أما المسارات العامة `/platform/blueprints` و `/platform/slug-availability` و `/platform/plans` فحاجة تانية: مش محتاجة دخول خالص. من غيرها ← `403 forbidden` ومعاه `errors.requires`. الجدول (شاشة ← صلاحية) في **قسم 14.2**، واخفي كل جزء من `admin.permissions`.
- token التاجر على مسارات المنصة ← `403`. و token الأدمن على مسارات التاجر ← `403`.
- كل تغيير بيتسجّل: `GET /platform/audit-log` (`?subject_id=` لكل اللي اتعمل على متجر أو باقة) — صلاحية `audit`. ومنها تغييرات المسؤولين والأدوار.

### المتاجر

القراءة `stores.view` · الـ `PATCH` `stores.manage` (ومن 20 نوفمبر تغيير الباقة والمدة المدفوعة والتجربة والأسعار محتاج **`billing` كمان** وسبب) · الاستثناءات والإضافات `stores.entitlements` · الفوترة (تحت) القراءة `stores.view` والأفعال `billing` · تقرير صحة المتاجر `stores.view` (قسم 16.13).

| Method | Path | الوصف |
|---|---|---|
| GET | `/platform/stores` | `?search=` (اسم، slug، إيميل المالك) · `?status=` (`active` / `winding_down` / `suspended` / `closed`) · `?plan=` · `?on_trial=1` · `?billing_status=past_due` · `?payment_claimed=1` (تحويلات مستنية تأكيد، الأقدم أولًا) |
| GET | `/platform/stores/{id}` | التفاصيل: الباقة السارية، الـ entitlements النهائية، الاستخدام، الاستثناءات، الإضافات، و `order_limit: { policy, store_override, ends_at, open_ended, store_override_expired, expired_override }`، و `billing_changes[]` (من 20 نوفمبر: قسم 16.11)، ومن الدفعة التانية `status_history[]` و `over_limit` و `close_request` و `obligations` و `ownership_changes[]` و `terms_acceptances[]` (قسم 17.16) |
| GET | `/platform/reports/stores` | (من 20 نوفمبر، `stores.view`) تقرير صحة المتاجر: `from` و `to` إجباريين — قسم 16.13 |
| PATCH | `/platform/stores/{id}` | `plan` · `status` (`active` / `winding_down` / `suspended`؛ `closed` ← `422`، الدفعة التانية؛ من 22 نوفمبر المتجر المقفول ← `409 store_closed`، وما بيتفتحش غير بـ `POST …/reopen`) · `trial_ends_at` (`null` = إنهاء التجربة) · `paid_through` (مدة مجانية لحد التاريخ ده) · `refresh_terms: true` (انقل المتجر لأسعار باقته الحالية وسياسة حد الطلبات بتاعتها) · `auto_suspend_exempt: true` (المتجر ده ما يتوقفش تلقائيًا أبدًا) · `order_limit_policy` (`allow` / `charge` / `block_storefront` / `block_all` لده بس، أو `null` = يرجع لشروطه) · `order_limit_policy_ends_at` (من 20 نوفمبر: تاريخ في المستقبل، `null` = من غير نهاية) · `reason` (3–300، **إجباري** مع `plan` و `paid_through` و `trial_ends_at` و `refresh_terms` لو القيمة بتتغيّر — قسم 16.11؛ ومن 22 نوفمبر كمان مع تغيير الحالة و `order_limit_policy` وتاريخ نهايتها و `auto_suspend_exempt` — قسمين 21.6 و 21.7) |
| POST | `/platform/stores/{id}/overrides` | `{key, value, reason, expires_at?}` — استثناء لمتجر واحد. من 22 نوفمبر: `reason` من 3 لـ 300؛ لو اتحط نفس المفتاح تاني اللي شغال بيخلص (ويفضل محفوظ) وبيتضاف واحد جديد؛ وعلى `max_orders_per_month` / `max_messages_per_month` محتاج `billing` (21.7) |
| DELETE | `/platform/stores/{id}/overrides/{overrideId}` | من 22 نوفمبر `?reason=` (3–300) إجباري: الاستثناء بيخلص دلوقتي والصف بتاعه بيفضل؛ لو خلص قبل كده ← `409 entitlement_ended` |
| POST | `/platform/stores/{id}/addons` | `{addon_id, quantity?, ends_at?, billable?, reason}` — `billable: false` = هدية ما بتتفوترش. من 22 نوفمبر قرار فوترة، هدية أو لأ: محتاج `billing` و `reason` (3–300)؛ وسعر الإضافة ومميزاتها بيتثبتوا على نسخة المتجر (21.7) |
| DELETE | `/platform/stores/{id}/addons/{tenantAddonId}` | من 22 نوفمبر `?reason=` (3–300) و `billing` إجباريين: الإضافة بتخلص دلوقتي والصف بتاعها بيفضل؛ لو خلصت قبل كده ← `409 entitlement_ended` |
| POST | `/platform/stores/{id}/reopen` | (من 22 نوفمبر) `{reason}` (3–300): فتح متجر مقفول تاني؛ للـ super admin بس (قسم 21.6) |
| POST | `/platform/stores/{id}/owner` | (الدفعة التانية، `stores.manage`) `{email, name?, reason}` — نقل الملكية (قسم 17.16) |
| POST | `/platform/stores/{id}/close` | (الدفعة التانية، `stores.manage`) `{reason}` — قفل المتجر بعد طلب صاحبه وتأكيده (قسم 17.10) |
| POST | `/platform/stores/{id}/users/{userId}/2fa/reset` | (الدفعة التانية، `stores.manage`) `{reason}` — إعادة ضبط الخطوتين لتاجر أو عضو فريق |
| GET | `/platform/stores/{id}/capabilities` | (من 26 نوفمبر، `stores.view`) خصائص المتجر — قسم 28 |
| PATCH | `/platform/stores/{id}/capabilities` | (`stores.manage`) `{capabilities, reason}` — فتح وقفل خصائص متجر؛ مش بيتحسب من حد المتجر في الـ 24 ساعة — قسم 28 |

**الفوترة والتحصيل:**

| Method | Path | الوصف |
|---|---|---|
| GET | `/platform/stores/{id}/billing` | `{ billing_status, payment_claimed_at, subscription, balance_due_amount, accrued, invoices[] }` (آخر 100 فاتورة ببنودها، `?status=`) |
| POST | `/platform/stores/{id}/invoices/{invoiceId}/pay` | `{amount, method?, reference?, note?, confirm_duplicate?}` — تأكيد دفعة وصلت **بمبلغها** (`amount` إجباري من 20 نوفمبر؛ أقل من الباقي = `partly_paid`) ← `{ invoice, billing_status, plan }` — قسم 16.10 |
| POST | `/platform/stores/{id}/invoices/{invoiceId}/payments/{paymentId}/reverse` | (من 20 نوفمبر) `{reason}` (3–500) — عكس دفعة اتأكدت غلط ← نفس الرد |
| POST | `/platform/stores/{id}/invoices/{invoiceId}/void` | `{reason}` — إعدام الفاتورة (مش هتتحصّل ومش هتتفوتر تاني). من 20 نوفمبر: فاتورة عليها فلوس اتستلمت ← `409 invoice_has_payments` |
| POST | `/platform/stores/{id}/invoices/{invoiceId}/reject-claim` | `{reason}` — التحويل اللي التاجر بلّغ بيه مش موجود: الفاتورة ترجع غير مدفوعة والتاجر يشوف السبب |
| POST | `/platform/stores/{id}/billing/run` | شغّل فوترة المتجر ده دلوقتي بدل ما تستنى الأمر اليومي |

- **قايمة الشغل اليومية:** `?payment_claimed=1` (تجار قالوا إنهم حوّلوا) ثم `?billing_status=past_due`. كل متجر في القايمة فيه `billing_status` و `payment_claimed_at`.
- تأكيد فاتورة ترقية (`plan_change`) هو اللي بيبدّل باقة المتجر. والباقة بتبدأ **بالأسعار اللي كانت معروضة وقت الطلب** حتى لو سعر الباقة اتغيّر بعدها. لو الباقة نفسها اتحذفت ← `409 plan_unavailable` (اعدم الفاتورة وحط المتجر على باقة مباشرة).
- **كل بلاغ تحويل لازم يترد عليه** (`pay` أو `reject-claim`): طول ما البلاغ معلّق، فاتورة التاجر ما بتتأخرش ولا بتتلغي. `409 no_payment_claim` لو مفيش بلاغ.
- تغيير `plan` لمتجر `restricted` ← `409 billing_overdue`: سدّد أو اعدم فواتيره المتأخرة الأول، وإلا هيرجع للمجانية تاني.
- تغيير `plan` من هنا فوري ومن غير فاتورة، والاشتراك الثابت بيتفوتر في أول تشغيل إلا لو بعتّ `paid_through`.
- **الاستثناء (override):** يدّي متجر ميزة مش في باقته أو يغيّر له حد، بسبب مكتوب (`reason` إجباري) وتاريخ انتهاء اختياري. استثناء واحد لكل مفتاح؛ إرساله تاني بيستبدله. `value`: `true/false` للميزة، رقم أو `null` (بلا حد) للحد.
- الاستثناءات والإضافات المنتهية بتفضل ظاهرة في التفاصيل بـ `is_current: false`.
- **حد الطلبات الشهري للمتجر ده:** في صفحة المتجر اعرض `order_limit.policy` (السياسة السارية فعلًا، بنفس الأسماء العربي في "الباقات والإضافات") ومعاها select بالأربع اختيارات + "زي باقته" (يبعت `null`). لو `store_override` = `null` اكتب "من شروط باقته"، وإلا "مختارة للمتجر ده" (بتغلب الباقة والتجربة). أثناء التجربة من غير اختيار للمتجر بتسري سياسة باقة التجربة. **من 20 نوفمبر** جنب الـ select حط date picker اختياري "لحد يوم …" (`order_limit_policy_ends_at`)، واكتب "لحد {ends_at}" أو "من غير نهاية" (`open_ended`)؛ ولو `store_override_expired` اعرض "السياسة الخاصة ({expired_override.policy}) خلصت يوم {expired_override.ended_at}، ورجعت شروط باقته".

### إعدادات المنصة

صلاحية **`settings`**. `GET /platform/settings` ← `{ billing, reviews, roles, accounts, messaging, limits, catalog, data, orders, jobs, store_health, terms }` (ومن بعدها `themes` و `pagination`، ومن 25 نوفمبر `security`: قسم 26.5، ومن 26 نوفمبر `blueprints`: قسم 28.5) · `PATCH /platform/settings` بأي مجموعة منهم (`{ billing?: { … }, limits?: { … }, … }`) ← نفس الشكل بكل المجموعات (جزئي: اللي ما اتبعتش بيفضل زي ما هو، وبيطبّق فورًا من غير deploy، وبيفضل بعد إعادة تشغيل السيرفر).

- **عشر مجموعات:** `billing` (الفوترة والطلبات المشحونة وتنبيه حد الطلبات)، `reviews` (حدود التقييمات اللي عند المنصة)، **`roles`** (الأدوار الجاهزة للمتاجر الجديدة — `roles.store_presets`، الشرح والشاشة في قسم 14.2)، ومن 19 نوفمبر: **`accounts`** و **`messaging`** و **`limits`** و **`catalog`** و **`data`** و **`jobs`** (الجداول تحت)، ومن 20 نوفمبر **`orders`**، وبعدها **`store_health`** (حدود تقرير صحة المتاجر — قسم 16.13)، ومن الدفعة التانية **`terms`** (شروط المنصة: تحت؛ فبقوا **12 مجموعة**). اعمل الشاشة تابات، تاب لكل مجموعة. **ومن 20 نوفمبر:** `PATCH` بـ `dry_run: true` بيعرض التغييرات وأثرها من غير ما يحفظ، وكل تغيير بيتسجّل في `GET /platform/settings/history` — قسم 16.14.
- ولا مجموعة **إجبارية** في الـ `PATCH`. ابعت المجموعة اللي بتتغير بس (`{ "reviews": { "photo_max_kb": 2048 } }` لوحدها سليمة). body من غير أي مفتاح معروف ما بيغيّرش حاجة وبيرد بالقيم الحالية.
- الرد دايمًا فيه **كل** المجموعات، فحدّث الشاشات من نفس الرد. كل رقم ليه حدود (الجداول)؛ برّاها ← `422` على `{group}.{key}` (مثلًا `limits.login`). الأرقام الثابتة المذكورة في باقي الدليل (مدة الجلسة، محاولات الدخول، حدود الطلبات في الدقيقة، حجم الصور…) هي **الافتراضية** من المجموعات دي.
- **`roles.store_presets` قايمة:** لو اتبعتت **بتستبدل القديمة كلها** (مش بتتدمج). ابعتها كاملة.

```json
{
  "reviews": { "max_per_customer_per_day": 10, "photo_max_kb": 4096, "unattached_photo_hours": 24, "request_lookback_days": 7 },
  "roles": { "store_presets": [ { "key": "order_manager", "name": { "ar": "مسؤول الطلبات", "en": "Order manager" }, "permissions": ["orders", "customers", "pricing"] } ] },
  "billing": {
    "due_days": 7,
    "grace_days": 7,
    "claims_honoured": 2,
    "shipped_orders": { "alert_after_days": 14, "auto_deliver_after_days": 30 },
    "auto_suspend": { "enabled": true, "after_days": 14, "wind_down_days": 14, "reactivate_on_payment": true },
    "trial": { "plan": "growth", "days": 14, "requires_verified_phone": true }, "over_limit_grace_days": 7,
    "manual_transfer": { "account_name": null, "bank_name": null, "account_number": null, "iban": null, "instapay": null, "wallet_number": null },
    "order_limit_warning_percent": 80, "renewal_restart_after_days": 3, "return_window_days": 30
  },
  "accounts": { "login": { "max_attempts": 5, "lockout_seconds": 900, "max_attempts_per_account": 20, "account_lockout_seconds": 900 }, "sessions": { "merchant_days": 30, "platform_hours": 12 }, "passwords": { "merchant_reset_minutes": 60, "shopper_reset_window_minutes": 15, "email_verification_minutes": 60 }, "platform_two_factor_required": true, "two_factor_challenge_minutes": 5, "two_factor_recovery_codes": 8, "two_factor_drift_steps": 1 },
  "messaging": { "otp": { "length": 6, "ttl_seconds": 300, "resend_after_seconds": 60, "max_per_hour": 5, "max_per_phone_platform_per_hour": 10, "max_attempts": 5, "verified_for_days": 30 }, "customer_session_days": 90, "mail_timeout_seconds": 10, "allowance_warning_percent": 80, "daily_alert_threshold": 2000 },
  "limits": { "storefront_orders": 20, "storefront_orders_per_phone": 10, "storefront_orders_per_ip": 100, "storefront_orders_per_store": 300, "storefront_quotes": 60, "login": 20, "…": "…" },
  "catalog": { "max_product_images": 12, "max_variants": 100, "filters_cache_minutes": 10, "images": { "max_upload_kb": 4096, "max_dimension": 6000, "max_pixels": 16000000 }, "custom_fields": { "max_per_entity": 50, "max_options": 100 } },
  "data": { "import_max_rows": 5000, "import_max_kb": 2048, "retention": { "otp_days": 2, "message_log_days": 180 } },
  "orders": { "max_lines": 100, "max_line_quantity": 1000 },
  "jobs": { "timezone": "UTC", "billing_run_at": "02:00", "expire_points_at": "03:00", "prune_at": "04:00", "close_shipped_at": "05:00", "review_requests_at": "10:00", "expire_pending_every_minutes": 60 },
  "store_health": { "anomaly_factor_percent": 200, "min_orders": 20, "max_range_days": 366 },
  "terms": { "version": "1", "url": null }
}
```

كل الحقول دي بيغيّرها **أدمن المنصة بس** (التاجر مالوش وصول لها)، في أي وقت.

| الحقل | المعنى | الافتراضي | الحدود |
|---|---|---|---|
| `due_days` | أيام الدفع بعد إصدار الفاتورة | `7` | 1–60 |
| `grace_days` | أيام المهلة بعد الميعاد وقبل النزول للباقة الافتراضية | `7` | 0–90 |
| `claims_honoured` | كام بلاغ "أنا حوّلت" غلط على نفس الفاتورة، وبعدهم البلاغ الجديد **ما بيوقّفش** عدّاد التأخير (بيتسجّل بس) | `2` | 0–10 (`0` = ولا بلاغ بيوقّف العدّاد) |
| `shipped_orders.alert_after_days` | أيام على "تم الشحن" وبعدها الطلب بياخد `needs_closing` ويتعدّ في `orders_needing_closing` | `14` | 0–365 (`0` = من غير تنبيه) |
| `shipped_orders.auto_deliver_after_days` | أيام على "تم الشحن" وبعدها الطلب بيتحوّل `delivered` لوحده والتاجر بيوصله إيميل | `30` | 0–365 (`0` = ما يتقفلش لوحده أبدًا) |
| `auto_suspend.enabled` | `false`: الإيقاف التدريجي والإيقاف يدويين بس. `true`: المتجر اللي فضل ما دفعش بيدخل إيقاف تدريجي ثم بيتوقف لوحده | `true` (من الدفعة التانية) | |
| `auto_suspend.after_days` | أيام بعد النزول للباقة الافتراضية وقبل الإيقاف التدريجي | `14` | 0–365 |
| `auto_suspend.wind_down_days` | (الدفعة التانية) أيام الإيقاف التدريجي (من غير طلبات جديدة) قبل الإيقاف | `14` | 0–90 (`0` = يتوقف على طول) |
| `auto_suspend.reactivate_on_payment` | يرجع يشتغل لوحده لما مفيش فاتورة متأخرة. `false`: أدمن يفتحه بإيده | `true` | |
| `trial.plan` · `trial.days` | باقة التجربة للمتاجر الجديدة ومدتها (`0` = من غير تجربة) | `growth` · `14` | باقة فعّالة · 0–90 |
| `manual_transfer.*` | حسابات التحويل اللي بتظهر على كل فاتورة مفتوحة (`null` بيشيل الحساب) | `null` | ≤ 100 حرف |
| `order_limit_warning_percent` | المالك بيوصله إيميل تنبيه (مرة لكل دورة) لما طلباته توصل النسبة دي من حد الطلبات الشهري في باقته. اعرضه slider بعلامة % | `80` | 0–100 (`0` = من غير إيميل تنبيه؛ إيميل الوصول للحد بيتبعت برضه) |
| `renewal_restart_after_days` | (جديد 20 نوفمبر) الفترة الجاية من الاشتراك الثابت بتبدأ عادةً من آخر المدة المدفوعة، فتأخير أمر الفوترة ما بيحرّكش ميعاد فوترة المتجر. لو المدة المدفوعة خلصت من أكتر من العدد ده من الأيام (الأمر ما اشتغلش المدة دي كلها)، الفترة الجديدة بتبدأ من يوم الفاتورة بدل كده | `3` | 1–60 |
| `return_window_days` | (جديد 20 نوفمبر) الطلب اللي اتسلّم يتعلّم "مرتجع" لحد كام يوم من `delivered_at`؛ بعدها `409 return_window_passed`، والنسبة اللي اتحسبت ما بترجعش (قسم 16.6). من الدفعة التانية بيوصل اللوحة (`store.return_window_days`) وبيطبّق على المرتجع الجزئي والاستبدال | `30` | 1–365 |
| `trial.requires_verified_phone` | (الدفعة التانية) التجربة بتبدأ بس بعد ما صاحب المتجر يأكّد رقمه، وتجربة واحدة لكل رقم (قسم 17.7). switch | `true` | `true` / `false` |
| `over_limit_grace_days` | (الدفعة التانية) مهلة المتجر قبل ما اللي فوق حد الباقة يتوقف (قسم 17.6) | `7` | 0–60 |

**مجموعة `reviews`** — برضه **أدمن المنصة بس**، في أي وقت، وبتطبّق على كل المتاجر. (إعدادات التقييمات اللي عند التاجر 13 إعداد تاني في `PATCH /admin/store`: قسم 13.)

| الحقل | المعنى | الافتراضي | الحدود |
|---|---|---|---|
| `reviews.max_per_customer_per_day` | أقصى عدد تقييمات يكتبها عميل واحد في 24 ساعة في متجر واحد؛ بعدها `429 review_limit_reached` | `10` | 0–1000 (`0` = من غير سقف) |
| `reviews.photo_max_kb` | أكبر حجم لصورة التقييم بالكيلوبايت. بيوصل الواجهة في `store.reviews.photo_max_kb` | `4096` | 256–10240، وعمره ما يعدّي اللي PHP على السيرفر بيقبله (قيمة أعلى ← `422` ورسالتها فيها الحد الحقيقي) |
| `reviews.unattached_photo_hours` | صورة اترفعت وما اتربطتش بتقييم بتتمسح بعد كام ساعة (أمر `maintenance:prune` اليومي) | `24` | 1–720 |
| `reviews.request_lookback_days` | التذكير بيتبعت بس للطلبات اللي اتسلّمت في آخر (`request_after_days` بتاع المتجر + الرقم ده) يوم: تفعيل التذكير ما بينبّش في الطلبات القديمة | `7` | 1–60 |

- القيم الابتدائية من الـ env (`REVIEWS_MAX_PER_CUSTOMER_PER_DAY`, `REVIEWS_PHOTO_MAX_KB`, `REVIEWS_UNATTACHED_PHOTO_HOURS`, `REVIEWS_REQUEST_LOOKBACK_DAYS`)؛ أي تعديل من هنا بيغطّي عليها.
- حاجتين **مش** في الشاشة دي (env بس، محتاجين deploy): مسار رابط التذكير `REVIEWS_LINK_PATH` (الافتراضي `/orders/track/{token}?review=1`) واسم قالب واتساب `WHATSAPP_REVIEW_REQUEST_TEMPLATE`.
- ميزة **`reviews_plus`** بتتحدد لكل باقة من "الباقات والإضافات" تحت زي أي ميزة، وتتدّى لمتجر واحد بـ override.

- **ليه مدد الطلبات المشحونة عند المنصة مش عند التاجر؟** نسبة المنصة (ونقط العميل ومكافأة الإحالة) بتستنى "تم التسليم"، فالتاجر ما ينفعش يقدر يقفلها. الأمر `orders:close-shipped` بيشتغل يوميًا 5 الصبح (افتراضيًا: `jobs.close_shipped_at`)، وبيطبّق القيمة الحالية على كل المتاجر الفعّالة.
- في الفورم: `auto_deliver_after_days` **أقل من** `alert_after_days` (والاتنين أكبر من 0) ← `422` على `billing.shipped_orders.auto_deliver_after_days` (من 20 نوفمبر؛ وبيتقارن بالقيمة المحفوظة للحقل اللي ما اتبعتش). افحصه في الفورم برضه، ونبّه لو متساويين (التاجر مش هياخد تنبيه قبل القفل).
- القيم الابتدائية على السيرفر من الـ env (`BILLING_CLAIMS_HONOURED`, `ORDERS_SHIPPED_ALERT_DAYS`, `ORDERS_SHIPPED_AUTO_DELIVER_DAYS`)؛ أي تعديل من هنا بيغطّي عليها.

- **الخط الزمني** بالأرقام الافتراضية والإيقاف مفعّل: إصدار ← 7 أيام ← `past_due` ← 7 أيام ← `restricted` (باقة افتراضية) ← 14 يوم ← إيقاف تدريجي (`winding_down`) ← 14 يوم ← إيقاف.
- تغيير المدد بيطبّق على الفواتير الجاية؛ الفاتورة اللي طلعت بتفضل على ميعادها. لكن `grace_days` و `after_days` بيتحسبوا وقت التشغيل، فتفعيل الإيقاف بيطبّق على المتاجر المتأخرة أصلًا من أول تشغيل.
- **المتجر اللي اتوقف تلقائيًا (أو دخل إيقاف تدريجي)** فيه `suspended_for_billing_at`، وكل تغيير في الحالة في `status_history` (قسم 17.16). لو الأدمن غيّر `status` بإيده (إيقاف أو فتح) القرار بيبقى يدوي: الدفع ما بيفتحوش لوحده، وفتحه بإيده وهو لسه مديون هيتوقف تاني في أول تشغيل إلا لو `auto_suspend_exempt`.

#### المجموعات الجديدة (19 نوفمبر): كل رقم كان ثابت في الكود بقى هنا

نفس القواعد: **أدمن المنصة بس**، في أي وقت، فورًا، وكل رقم بحدوده. القيم الابتدائية من الـ env (`.env.example`)، وأي تعديل من هنا بيغطّي عليها. المفاتيح بترجع وبتتبعت **متداخلة**: `accounts.login.max_attempts` يعني `{ "accounts": { "login": { "max_attempts": 5 } } }`.

**`accounts` — الدخول والجلسات** (للتاجر والعميل وأدمن المنصة)

| الحقل | المعنى | الافتراضي | الحدود |
|---|---|---|---|
| `login.max_attempts` | محاولات دخول غلط لنفس الإيميل أو الرقم من نفس العنوان قبل القفل (`429 too_many_attempts`) | `5` | 1–20 |
| `login.lockout_seconds` | مدة القفل بالثواني (اعرضها بالدقايق) | `900` | 60–86400 |
| `login.max_attempts_per_account` | (جديد 20 نوفمبر) محاولات دخول غلط على **نفس الحساب من أي عنوان** قبل ما يتقفل (بيمنع التخمين الموزّع على عناوين كتير) | `20` | 3–1000 |
| `login.account_lockout_seconds` | مدة قفل الحساب ده (اعرضها بالدقايق) | `900` | 60–86400 |
| `sessions.merchant_days` | التاجر وفريقه بيفضلوا داخلين كام يوم (`expires_at` في الـ `Session`) | `30` | 0–365 (`0` = لحد ما يخرج: `expires_at: null`). من 20 نوفمبر كل token بيفضل بالمدة اللي أخدها: التغيير بيطبّق على الدخول الجديد وما بيقطعش الجلسات المفتوحة |
| `sessions.platform_hours` | جلسة أدمن المنصة بالساعات | `12` | 1–72 |
| `passwords.merchant_reset_minutes` | رابط "نسيت كلمة المرور" للتاجر شغّال كام دقيقة | `60` | 10–1440 |
| `passwords.shopper_reset_window_minutes` | العميل لازم يكون أكّد رقمه في آخر كام دقيقة عشان يغيّر كلمة المرور | `15` | 5–120 |
| `passwords.email_verification_minutes` | (جديد 20 نوفمبر) رابط "أكّد إيميلك" للتاجر شغّال كام دقيقة | `60` | 10–10080 |
| `platform_two_factor_required` | (جديد 20 نوفمبر) مسؤولين المنصة لازم يدخلوا بخطوتين: اللي ما شغّلهاش بيدخل على شاشة التشغيل بس، وما يقدرش يقفلها (قسم 16.9). switch | `true` (الـ env `PLATFORM_TWO_FACTOR_REQUIRED`) | `true` / `false` |
| `two_factor_challenge_minutes` | (جديد 20 نوفمبر) الخطوة بين كلمة المرور الصح والكود مفتوحة كام دقيقة؛ بعدها `two_factor_challenge_expired` | `5` | 1–30 |
| `two_factor_challenge_max_attempts` | (جديد 22 نوفمبر) الـ challenge الواحد بياخد كام كود غلط قبل ما يتقفل وتتطلب كلمة المرور تاني (وقفل الأكواد بتاع الحساب بيفضل يعدّ) | `3` | 1–10 |
| `two_factor_recovery_codes` | (جديد 20 نوفمبر) عدد أكواد الاسترداد اللي بتطلع مع التشغيل (كل واحد بيتستخدم مرة) | `8` | 4–20 |
| `two_factor_drift_steps` | (جديد 20 نوفمبر) كام خطوة 30 ثانية قبل وبعد دلوقتي الكود لسه بيتقبل فيها (فرق ساعة الموبايل) | `1` | 0–3 |

**`messaging` — أكواد التأكيد وجلسة العميل**

| الحقل | المعنى | الافتراضي | الحدود |
|---|---|---|---|
| `otp.length` | عدد أرقام الكود | `6` | 4–8 |
| `otp.ttl_seconds` | الكود صالح كام ثانية | `300` | 60–1800 |
| `otp.resend_after_seconds` | انتظار بين كودين لنفس الرقم | `60` | 0–600 |
| `otp.max_per_hour` | أكواد لنفس الرقم في الساعة، في المتجر الواحد | `5` | 1–20 |
| `otp.max_per_phone_platform_per_hour` | (جديد 20 نوفمبر) أكواد لنفس الرقم في الساعة **في كل المتاجر مع بعض** (عشان رقم واحد ما يتكلّفش أكتر بالطلب من متاجر كتير) ← `429 otp_limit_reached` | `10` | 1–100 |
| `otp.max_attempts` | تخمينات غلط قبل ما الكود يبطل | `5` | 1–10 |
| `otp.verified_for_days` | الرقم المتأكد بيفضل متأكد على الجهاز كام يوم | `30` | **1**–365 (من 20 نوفمبر: `0` كان بيبوّظ التسجيل واسترجاع كلمة المرور) |
| `customer_session_days` | العميل بيفضل داخل كام يوم | `90` | 1–365 |
| `mail_timeout_seconds` | (جديد 20 نوفمبر) ثواني استنى سيرفر الإيميل قبل ما نسيبه، عشان سيرفر بطيء ما يعلّقش الطلب | `10` | 1–120 |
| `allowance_warning_percent` | (الدفعة التانية) صاحب المتجر بيوصله إيميل مرة في الدورة لما رسايله توصل النسبة دي من حد الباقة (قسم 17.11) | `80` | 0–100 (`0` = من غير تنبيه) |
| `daily_alert_threshold` | (الدفعة التانية) لما رسايل كل المتاجر في اليوم تعدّي الرقم ده، المسؤولين العامين بيوصلهم إيميل مرة في اليوم | `2000` | 1–10,000,000 |

**`limits` — عدد النداءات المسموح بيه في الدقيقة** (إلا لو المفتاح قال غير كده). اكتب جنب كل رقم "في الدقيقة". حدود واجهة المتجر بتتعد لكل متجر؛ ومن 20 نوفمبر الطلبات والأكواد ودخول العميل والتقييمات **لكل جهاز** (`X-Device-Id`، ومن غيره العنوان) ولكل رقم موبايل، والعنوان حد خارجي واسع (`_per_ip`)؛ الباقي لكل عنوان. حدود اللوحة والدخول والمنصة لكل حساب لو داخل، وإلا لكل عنوان. بعد الحد ← `429 too_many_requests`.

| الحقل | بيحد إيه | الافتراضي | الحدود |
|---|---|---|---|
| `storefront_orders` | إنشاء طلب من الواجهة (**لكل جهاز** من 20 نوفمبر) | `20` | 1–1000 |
| `storefront_orders_per_phone` | (جديد 20 نوفمبر) إنشاء طلب لنفس رقم الموبايل | `10` | 1–1000 |
| `storefront_orders_per_ip` | (جديد 20 نوفمبر) إنشاء طلب من نفس العنوان (الحد الخارجي) | `100` | 1–10000 |
| `storefront_orders_per_store` | إنشاء طلب من الواجهة **للمتجر كله** | `300` | 1–100000 |
| `storefront_quotes` | حساب السلة (`checkout/quote`) | `60` | 1–1000 |
| `storefront_tracking` | صفحة التتبع | `15` | 1–1000 |
| `storefront_lookup` | البحث برقم الطلب والموبايل | `5` | 1–100 |
| `storefront_otp` | طلب كود تأكيد (لكل جهاز) | `3` | 1–60 |
| `storefront_otp_per_phone` | (جديد 20 نوفمبر) طلب كود لنفس الرقم | `3` | 1–60 |
| `storefront_otp_per_ip` | (جديد 20 نوفمبر) طلب كود من نفس العنوان | `15` | 1–1000 |
| `storefront_otp_per_store_per_hour` | أكواد التأكيد **للمتجر كله في الساعة** | `200` | 1–100000 |
| `storefront_auth` | تسجيل ودخول العميل، فحص الكود، كلمات المرور، استبدال النقط (لكل جهاز) | `20` | 1–1000 |
| `storefront_auth_per_phone` | (جديد 20 نوفمبر) نفس الحاجات لنفس الرقم | `10` | 1–1000 |
| `storefront_auth_per_ip` | (جديد 20 نوفمبر) نفس الحاجات من نفس العنوان | `100` | 1–10000 |
| `storefront_reviews` | مسارات التقييمات (لكل جهاز) | `30` | 1–1000 |
| `storefront_reviews_per_ip` | (جديد 20 نوفمبر) مسارات التقييمات من نفس العنوان | `150` | 1–10000 |
| `register` | تسجيل متجر جديد | `10` | 1–1000 |
| `login` | دخول التاجر | `20` | 1–1000 |
| `forgot_password` | طلب رابط استرجاع كلمة المرور | `5` | 1–100 |
| `reset_password` | تعيين كلمة مرور جديدة بالرابط | `10` | 1–100 |
| `verify_email` | فتح رابط تأكيد الإيميل | `10` | 1–100 |
| `change_password` | تغيير كلمة مرور التاجر | `10` | 1–100 |
| `resend_verification` | إعادة إرسال إيميل التأكيد | `3` | 1–100 |
| `slug_check` | فحص توفر اسم الدومين | `60` | 1–1000 |
| `plans_catalog` | صفحة الأسعار العامة | `60` | 1–1000 |
| `staff_create` | إضافة موظف | `20` | 1–1000 |
| `media_upload` | رفع الصور من اللوحة | `60` | 1–1000 |
| `customer_import` | استيراد العملاء | `10` | 1–100 |
| `exports` | (الدفعة التانية) تحميل ملفات CSV (لكل حساب) | `5` | 1–60 |
| `platform_login` | دخول أدمن المنصة | `10` | 1–100 |
| `platform_change_password` | تغيير كلمة مرور أدمن المنصة | `10` | 1–100 |
| `platform_admin_create` | إضافة مسؤول منصة | `20` | 1–1000 |

**`catalog` — المنتجات والصور والحقول المخصصة**

| الحقل | المعنى | الافتراضي | الحدود |
|---|---|---|---|
| `max_product_images` | صور المنتج الواحد | `12` | 1–50 |
| `images.max_upload_kb` | أكبر صورة بترفع من اللوحة، بالكيلوبايت | `4096` | 256–20480، وعمره ما يعدّي اللي PHP على السيرفر بيقبله (`422` ورسالتها فيها الحد الحقيقي) |
| `images.max_dimension` | أطول ضلع في الصورة، بالبكسل | `6000` | 500–12000 (سقف ثابت في الكود) |
| `images.max_pixels` | العرض × الطول | `16000000` | 1000000–50000000 (سقف ثابت في الكود)، وعمره ما يعدّي اللي ذاكرة السيرفر تقدر تفكّه (حوالي 20 مليون عند 256 ميجا؛ `422` بالحد الحقيقي) |
| `custom_fields.max_per_entity` | السقف التقني للحقول المخصصة لكل نوع؛ حد الباقة ممكن يبقى أقل منه | `50` | 1–200 |
| `custom_fields.max_options` | اختيارات الحقل الواحد | `100` | 2–500 |
| `max_variants` | (جديد 20 نوفمبر) أنواع (مقاسات، ألوان…) المنتج الواحد ← `422` على `variants` | `100` | 1–1000 |
| `filters_cache_minutes` | (جديد 20 نوفمبر) أرقام فلاتر الواجهة بتتحفظ قد إيه؛ أي تغيير في منتج أو قسم أو حقل بيحدّثها على طول | `10` | 0–1440 (`0` = بتتحسب مع كل طلب) |

**`data` — الاستيراد ومدة الاحتفاظ**

| الحقل | المعنى | الافتراضي | الحدود |
|---|---|---|---|
| `import_max_rows` | صفوف ملف استيراد العملاء | `5000` | 100–**10000** (من 20 نوفمبر) |
| `import_max_kb` | (جديد 20 نوفمبر) أكبر ملف استيراد عملاء بالكيلوبايت (بيتقري أول شيت بس) | `2048` | 64–10240 |
| `retention.otp_days` | أكواد التأكيد القديمة بتتمسح بعد كام يوم | `2` | 1–30 |
| `retention.message_log_days` | سجل الرسائل المبعوتة بيتمسح بعد كام يوم | `180` | 30–3650 |

**`orders` — حجم الطلب الواحد** (جديد 20 نوفمبر؛ الواجهة والحساب و"طلب جديد"). بعد الحد ← `422` على `items` أو `items.N.quantity`.

| الحقل | المعنى | الافتراضي | الحدود |
|---|---|---|---|
| `max_lines` | السطور (منتجات أو اختيارات مختلفة) في الطلب أو السلة الواحدة | `100` | 1–500 |
| `max_line_quantity` | قطع المنتج أو الاختيار الواحد في السطر الواحد | `1000` | 1–100000 |

**`jobs` — مواعيد الأوامر المجدولة**، بالمنطقة الزمنية `jobs.timezone` (من 20 نوفمبر؛ `UTC` لو ما اتغيّرتش — **مش** توقيت السيرفر المحلي). مفاتيح `*_at` نص `"HH:MM"` بنظام 24 ساعة: اعرضها **time picker** (ساعة ودقيقة) واكتب جنبها المنطقة المختارة؛ أي شكل تاني ← `422`. الجدولة بتاخد الميعاد الجديد من أول دورة بعده.

| الحقل | الأمر | الافتراضي | الحدود |
|---|---|---|---|
| `timezone` | (جديد 20 نوفمبر) المنطقة الزمنية اللي المواعيد اللي تحت بتتقري بيها: أي اسم منطقة (`Africa/Cairo`، `UTC`…). اعرض **قايمة مناطق زمنية فيها بحث** (مثلًا من `Intl.supportedValuesOf('timeZone')`)؛ اسم مش معروف ← `422` | `"UTC"` | اسم منطقة زمنية |
| `billing_run_at` | الفوترة اليومية (الفواتير، التأخير، النزول، الإيقاف) | `"02:00"` | `HH:MM` |
| `expire_points_at` | انتهاء صلاحية النقط | `"03:00"` | `HH:MM` |
| `prune_at` | التنضيف اليومي (`maintenance:prune`) | `"04:00"` | `HH:MM` |
| `close_shipped_at` | قفل الطلبات المشحونة (`orders:close-shipped`) | `"05:00"` | `HH:MM` |
| `review_requests_at` | تذكيرات التقييم | `"10:00"` | `HH:MM` |
| `expire_pending_every_minutes` | كل كام دقيقة بيتشاف الطلبات اللي ما اتأكدتش (`pending_expires_after_hours` بتاع المتجر) | `60` | **قايمة اختيار بس** (select): `5` · `10` · `15` · `20` · `30` · `60` |

**`terms` — شروط المنصة للتجار** (الدفعة التانية، قسم 17.9). رفع `version` بيطلب من كل صاحب متجر يوافق تاني قبل ما يستخدم اللوحة.

| الحقل | المعنى | الافتراضي | الحدود |
|---|---|---|---|
| `version` | نسخة الشروط السارية (أي نص: `"1"`، `"2026-11"`) | `"1"` | 1–40 حرف |
| `url` | مكان نشر الشروط (بيظهر مع كل طلب موافقة) | `null` | رابط `http(s)` لحد 500 حرف، أو `null` |

- **حاجات فضلت في الكود عن قصد (تقنية، مش قرارات بيزنس):** مدة كاش مميزات الباقة (300 ثانية)، أقصى قيمة لأي حد (1,000,000,000)، والسقف الصلب للصور (12000 بكسل و 50 مليون بكسل) اللي الإعداد ما يقدرش يعدّيه. وأحجام الصور كمان محدودة بـ PHP على السيرفر (شوف جداول `catalog` و `reviews`): الشاشة ما تقدرش تعرف الحد ده مقدمًا، فاعرض رسالة الـ `422`.

### الباقات والإضافات

القراءة (`GET` للأربعة اللي تحت) لأي حد معاه `catalog` **أو** أي صلاحية `stores.*` (عشان فورم الاستثناءات والإضافات بتاعة المتجر). الإنشاء والتعديل والحذف `catalog` بس.

| Method | Path | الوصف |
|---|---|---|
| GET | `/platform/entitlements` | قايمة المفاتيح اللي ينفع تتحط في باقة (لبناء الفورم): `key, type, label, default, soft` |
| GET · POST | `/platform/admin/plans` | القايمة (ومعاها `stores_count`) · إنشاء |
| GET · PATCH · DELETE | `/platform/admin/plans/{id}` | من 20 نوفمبر الـ `PATCH` بياخد `confirm` و `dry_run` (قسم 16.12) |
| GET · POST | `/platform/admin/addons` | |
| PATCH · DELETE | `/platform/admin/addons/{id}` | من 22 نوفمبر الـ PATCH بياخد `dry_run` و `confirm`: المتاجر اللي عندها الإضافة بتفضل على شروطها (21.7) |
| POST | `/platform/admin/addons/{id}/refresh-holders` | (من 22 نوفمبر) `{reason, confirm?, dry_run?}`: انقل كل المتاجر اللي عندها الإضافة لسعرها ومميزاتها زي ما هي النهارده؛ محتاج `billing` كمان (21.7) |

حقول الباقة: `key` (ثابت بعد الإنشاء) · `name {ar,en}` · `description` · `price_amount` · `currency` · `interval` (`month`/`year`) · `commission_bps` (0–10000) · `commission_cap_amount` · `overage_per_order_amount` · `order_limit_policy` (جديد 19 نوفمبر: تحت) · `message_overage_amount` (الدفعة التانية: سعر الرسالة فوق `max_messages_per_month`، 0–100,000,000، و `0` = مرفوضة) · `entitlements {key: value}` · `is_public` · `is_active` · `is_default` · `position`.

- **`entitlements` في التعديل:** المفاتيح المبعوتة بتستبدل والباقي بيفضل. (في الإضافة بتتستبدل كلها.)
- **الإضافة (add-on) بتزوّد بس:** ميزة = `true`، حد = رقم يتضاف (× الكمية).
- تعديل **إمكانيات** الباقة (المميزات والحدود) بيطبّق على متاجرها **فورًا** — ومن 20 نوفمبر التعديل اللي **بيقلّل** (حد أقل أو ميزة بتتقفل) لباقة عليها متاجر بيرجع `409 confirmation_required` ومعاه الأثر لحد ما تبعته تاني بـ `confirm: true` (قسم 16.12). تعديل **الأسعار** (الاشتراك، النسبة، سقفها، سعر الطلب الزيادة، و`order_limit_policy`) بيطبّق على اللي ياخد الباقة بعد كده بس؛ المتجر الحالي بيفضل على أسعاره لحد ما تبعت له `refresh_terms`.
- **الحذف:** باقة عليها متاجر ← `409 plan_in_use`؛ إضافة عند متجر ← `409 addon_in_use`. البديل: `is_active: false` (اللي عليها بيفضل، ومحدش جديد ياخدها).
- دايمًا فيه باقة افتراضية واحدة: `409 default_plan_required` لو حاولت تشيلها من غير بديل.
- `is_public: false` = باقة مخفية من صفحة الأسعار لكن تتدّى لمتجر بعينه (عرض خاص).

**`order_limit_policy` — لما طلبات المتجر في الدورة توصل `max_orders_per_month` بتاع الباقة** (اختيار إجباري في فورم الباقة، 4 اختيارات، radio بأسماء عربي ومعناها تحتها):

| القيمة | الاسم في الفورم | المعنى |
|---|---|---|
| `allow` | **يكمّل من غير رسوم** | الطلبات بتكمّل عادي، والحد مجرد إرشاد: ولا قرش زيادة حتى لو للباقة سعر طلب زيادة |
| `charge` | **يكمّل ويدفع عن الزيادة** | الطلبات بتكمّل، وكل طلب فوق الحد بيتحاسب بـ `overage_per_order_amount` في الفاتورة الجاية |
| `block_storefront` | **يقفل واجهة المتجر** | واجهة المتجر بتبطّل تاخد طلبات لحد الدورة الجاية؛ التاجر لسه يقدر يسجّل طلبات بإيده من اللوحة |
| `block_all` | **يقفل كل الطلبات** | مفيش طلبات جديدة خالص (لا من الواجهة ولا من اللوحة) لحد الدورة الجاية أو باقة أكبر |

- **`charge` محتاج سعر لكل طلب زيادة:** من غير `overage_per_order_amount` أكبر من صفر ← `422` على `order_limit_policy`. في الفورم: لو اختار `charge` خلّي حقل السعر إجباري، ولو اختار غيره وضّح إن السعر مش هيتحسب.
- **من غير ما تبعته في الإنشاء:** `charge` لو فيه سعر طلب زيادة، وإلا `allow`. الباقات الجاهزة: المجانية `allow`، الأساسية والنمو `charge`، الاحترافية `allow` (من غير حد أصلًا).
- **زي الأسعار:** السياسة بتتثبّت في شروط اشتراك المتجر لما ياخد الباقة. تغييرها للباقة بيوصل المتجر الحالي لما تبعت له `refresh_terms: true`. ولمتجر واحد فورًا: `PATCH /platform/stores/{id}` بـ `order_limit_policy` (قسم "المتاجر").
- الطلبات الملغية والمرتجعة ما بتتعدّش. والإيميلات للمالك (تنبيه عند `billing.order_limit_warning_percent` ووصول للحد) مرة واحدة لكل دورة.

---

## 10. تغييرات فحص 18 نوفمبر (راجعها لو بدأت التنفيذ قبلها)

| فين | اللي اتغيّر | تتصرف إزاي |
|---|---|---|
| نسيان كلمة مرور العميل | `reset-password` محتاج `verification_token` صادر في آخر **15 دقيقة**، وإلا `422 verification_expired` | اطلب كود جديد في شاشة "نسيت كلمة المرور" دايمًا؛ ما تستخدمش الـ token المحفوظ من قبل |
| الرئيسية | `recent_orders` بتيجي `[]` من غير صلاحية `orders`، و `loyalty` بتيجي `null` من غير `customers` أو `loyalty` | اخفي القسمين لما ييجوا كده |
| الطلبات | `returned` على طلب مدفوع بيخلّي `payment_status = "refunded"` | اعرضها "مردود"؛ التاجر هو اللي بيرد الفلوس فعليًا |
| طلب جديد من اللوحة | `source: "storefront"` مرفوض `422` | ما تعرضهوش في قايمة المصادر |
| الكوبونات | تغيير النوع لـ "نسبة" محتاج قيمة 1–100 في نفس الطلب | ابعت `type` و `value` مع بعض |
| دمج العملاء | لو السجل التاني عليه رصيد أو نقاط، محتاج صلاحية `loyalty` (`403`) | اعرض "محتاج صلاحية الولاء" |
| الفريق | الموظف ما يقدرش يعدّل أو يحذف نفسه، وبيدّي بس الصلاحيات اللي معاه (`403` ومعاه `errors.permissions`) | اقفل صف المستخدم نفسه، واعرض بس الصلاحيات اللي معاه |
| الحقول المخصصة | الرجوع من الأرشيف ممكن يرد `402` أو `422` (الحد)؛ ومن 22 نوفمبر مفيش حذف نهائي (`422 custom_field_purge_not_allowed`، قسم 21.5) | اعرض الأرشفة بس |
| الحقول المخصصة | تعديل القواعد أو الاختيارات بيترفض `422` لو القيمة الافتراضية ما بقتش صالحة | اعرض الخطأ على خانة الافتراضي |
| إعدادات المتجر | اللون الأساسي، سعر الشحن، الدفع عند الاستلام، وتأكيد الرقم ما ينفعش يتبعتوا `null` | ابعت القيمة أو ما تبعتش المفتاح |
| بحث واجهة المتجر | بيطابق الاسم والـ slug بس (مش كود المنتج) | — |
| لوحة المنصة | إيقاف باقة التجربة `409`؛ باقة موقوفة ما تبقاش افتراضية `422`؛ فتح متجر موقوف للفوترة وعليه متأخرات `409 billing_overdue` إلا مع `auto_suspend_exempt: true` | اعرض الرسالة، واقترح الاستثناء في حالة الفتح |

**ما اتغيّرش في الشكل:** طلب ضيف برقم عميل **عنده حساب** بيتسجّل عادي، لكن ما بيغيّرش إيميل صاحب الحساب ولا موافقته ولا عناوينه.

---

## 11. تغييرات الفحص التاني (18 نوفمبر)

**جديد:**

| Method | Path | الصلاحية | الوصف |
|---|---|---|---|
| PATCH | `/auth/me` | أي حد داخل | `{name?, phone?}` — تعديل الاسم والموبايل بتوعه (الإيميل لأ) — ومن 20 نوفمبر كمان `locale?` (قسم 18) |
| POST | `/admin/orders/quote` | `orders` | نفس body ورد `checkout/quote`: الإجمالي ومشاكل المخزون قبل حفظ "طلب جديد" |
| GET | `/health` | عام | للمراقبة |
| GET · POST | `/webhooks/whatsapp` | سيرفرات Meta بس (موقّع) | من 26 نوفمبر: حالات توصيل رسايل واتساب وردود الأزرار. عمرك ما تناديه من الفرونت إند — قسم 29 |
| GET · POST · PATCH | `/storefront/shipping/regions` · `/admin/shipping/zones` (وعمليات الكتابة بتاعته) · `/platform/geo/*` | عام · `shipping` · المنصة `geo` | من 26 نوفمبر: مناطق الشحن بالمحافظة ومحافظات المنصة — قسم 30 |

**اتغيّر:**

| فين | اللي اتغيّر | تتصرف إزاي |
|---|---|---|
| تعديل الطلب | `PATCH /admin/orders/{id}` بيقبل `customer_name` و `shipping_address` لحد ما الطلب يتشحن؛ بعدها `409 order_not_editable` | زرار "تصحيح العنوان" في الحالات `pending` / `confirmed` / `processing` بس |
| "محتاج مراجعة" | بتتشال لوحدها أول ما الطلب يتأكد أو يتلغى | الفلتر بقى يعرض المعلّق فعلًا |
| صلاحية الطلبات | بتقرا المنتجات وعناوين العملاء (من غير تعديل) | فورم "طلب جديد" يشتغل لموظف الطلبات |
| "باقتي" | `balance_due_amount` و `accrued` و `pay` بييجوا `null` للي ما معاهوش `settings` | اخفي قسم الفلوس |
| الفريق | الموظف ما يغيّرش عضو معاه صلاحيات أكتر منه (`403`) | اقفل الصف |
| التصنيفات | صفحة التصنيف الأب بتعرض منتجات اللي تحته؛ حذف تصنيف عليه حقل مخصص لوحده `409 category_in_use` ومعاه `errors.fields` | اعرض الحقول واطلب نقلها أو أرشفتها |
| المخزون القليل | بيشمل المنتجات اللي مخزونها على المقاسات، ولحد 10 | — |
| الكوبون وكود الإحالة | `errors.reason` كلمة ثابتة مع `coupon_invalid` و `referral_invalid` (القايمة في types.ts) | ترجم من `reason` بدل `message` |
| كود التأكيد | الأرقام العربية (١٢٣) مقبولة | ما تحوّلش بنفسك |
| طلب العميل | `notes` و `items[].product_id` في رد الطلب | رابط للمنتج |
| التتبع | رابط التتبع بيفضل شغّال والمتجر موقوف | — |
| التسجيل | `currency` لازم تبقى من عملات المنصة (حاليًا `EGP`) | ما تعرضش اختيار عملة |
| الترقية | `409 invoice_unpaid` (ومعاه `errors.invoice_id`) لو فاتورة التجديد لسه مفتوحة | "ادفع الفاتورة دي الأول" + رابط |
| لوحة المنصة | `?payment_claimed=1` بيرجّع `claimed_invoices[]` لكل متجر؛ `pay` لفاتورة ترقية ومتجر متأخر `409 billing_overdue`؛ تغيير باقة وفيه بلاغ دفع `409 payment_being_confirmed`؛ الباقة الافتراضية لازم تبقى مجانية؛ `Accept-Language` بقى شغّال | قايمة البلاغات من نداء واحد |
| الدفع عند الاستلام مقفول | بيمنع طلبات واجهة المتجر بس | نبّه التاجر في الإعدادات إن ده بيوقف الشراء من المتجر |

---

## 12. تغييرات المجموعة A (18 نوفمبر)

ست قرارات تشغيل اتبنت مع بعض. مفيش endpoints جديدة (لسه 128)؛ الجديد حقول وفلاتر وإعدادات وصلاحية واحدة. التفاصيل في أماكنها (قسم 4: الطلبات، العملاء، المتجر والإعدادات · قسم 9: إعدادات المنصة)، وده الملخص.

**انتبه — تغييرات في السلوك (راجعها حتى لو مش هتبني الجديد):**

| فين | اللي اتغيّر | تتصرف إزاي |
|---|---|---|
| الصلاحيات | صلاحية تاسعة **`pricing`** في `user.permissions` وفي `permissions[]` بتاعة الموظف | ضيفها لشاشة الفريق ("الأسعار: خصم خاص وسعر توصيل مختلف") وللـ union في الكود. الموظفين الحاليين **مش** معاهم الصلاحية لحد ما تتدّى لهم |
| "طلب جديد" | `manual_discount_amount` > 0 أو أي `shipping_amount` من غير `pricing` ← `403 forbidden` (إنشاء و quote) | اخفي الخانتين وما تبعتش المفتاحين خالص للي معندوش الصلاحية |
| `due_amount` | بقى `total − credit − prepaid` (كان `total − credit`) في `AdminOrder` و `PublicOrder` | لو كنت بتحسبه في الفرونت، شيل الحساب وخده من الرد |
| `cod_risk` | بتتحسب على آخر N طلب بس، ورفض واحد بقى `medium` بالافتراضي (كان `high`)، و `out_of_stock` / `merchant_error` / `expired` ما بيتحسبوش على العميل | ما تحسبش العلامة من `stats`. عملاء كانوا `high` ممكن يظهروا `medium` أو `low` |
| `payment_status` | ممكن يبقى `paid` **قبل** التسليم (المقدم غطّى الطلب)، و `refunded` لطلب **اتلغى** وعليه مقدم (مش بس المرتجع) | ما تفترضش إن `paid` معناها `delivered` |
| الطلبات المعلّقة | طلبات واجهة المتجر اللي ما اتأكدتش بتتلغي لوحدها بعد 48 ساعة (إعداد) | اعرض المهلة، و `close_reason: expired` |
| الطلبات المشحونة | بتتحوّل `delivered` لوحدها بعد 30 يوم (إعداد منصة) | سطر timeline بـ `by: null`؛ اعرضه "اتقفل تلقائيًا" |
| نسبة المنصة | الأساس بقى `subtotal − discount` (الرصيد المستخدم **ما بقاش** بيتخصم) | حدّث أي نص بيشرح النسبة. مثال: 250.00 بضاعة منهم 100.00 رصيد بنسبة 2% ← 5.00 (كانت 3.00) |
| `PATCH /admin/orders/{id}` | `409 order_not_editable` بقى بيشمل حقول المقدم كمان | نفس معالجة تصحيح العنوان |

**جديد:**

| الموضوع | الـ API | الفرونت يعمل إيه |
|---|---|---|
| عربون / دفع مقدم | `prepaid_amount`, `prepaid_method`, `prepaid_note` في `POST /admin/orders` و `PATCH /admin/orders/{id}`؛ وبيرجعوا في `AdminOrder`. `PublicOrder` فيه `prepaid_amount` | قسم "مدفوع مقدمًا" في "طلب جديد" وفي صفحة الطلب (لحد الشحن). في التتبع: "مدفوع مقدمًا" و "المطلوب عند الاستلام" |
| مطلوب رده | `refund_due_amount` على الطلب الملغي/المرتجع | تنبيه "مطلوب رد X للعميل" |
| سعر باليد | `manual_discount_amount`, `manual_discount_reason`, `shipping_amount` في الإنشاء والـ quote؛ والـ quote والطلب بيرجّعوا `manual_discount_amount` | خانتين في "طلب جديد" لأصحاب `pricing`، والسبب إجباري مع الخصم |
| سبب القفل | `reason` في `POST /admin/orders/{id}/status`؛ `close_reason` في الطلب؛ فلتر `?close_reason=` | نافذة اختيار السبب مع الإلغاء والإرجاع |
| عميل موثوق | `trusted` في `PATCH /admin/customers/{id}` وفي `Customer` | switch في ملف العميل + علامة جنب الـ badge |
| طلبات محتاجة قفل | `needs_closing` و `status_changed_at` في الطلب؛ فلتر `?needs_closing=1`؛ `orders_needing_closing` في الرئيسية | كارت في الرئيسية + فلتر + علامة على الصف |
| حد المخزون القليل | `low_stock_at` في الرئيسية | العنوان من الرقم ده |

**كل رقم افتراضي بقى إعداد يتغيّر في أي وقت:**

| الإعداد | الافتراضي | الحدود | مين بيغيّره |
|---|---|---|---|
| `settings.orders.pending_expires_after_hours` | 48 | 1–720، `null` = أبدًا | التاجر — `PATCH /admin/store` |
| `settings.risk.window_orders` | 10 | 3–100 | التاجر |
| `settings.risk.high_min_refused` | 2 | 1–20 | التاجر |
| `settings.risk.high_min_refused_percent` | 50 | 1–100 | التاجر |
| `settings.catalog.low_stock_at` | 5 | 0–10000 | التاجر |
| `billing.shipped_orders.alert_after_days` | 14 | 0–365، `0` = من غير تنبيه | أدمن المنصة — `PATCH /platform/settings` |
| `billing.shipped_orders.auto_deliver_after_days` | 30 | 0–365، `0` = أبدًا | أدمن المنصة |
| `billing.claims_honoured` | 2 | 0–10 | أدمن المنصة |

المقدم والخصم اليدوي وسبب القفل مالهمش أرقام افتراضية، فمالهمش إعدادات.

**شاشات الإعدادات المطلوبة:** في إعدادات المتجر قسم "الطلبات" (مهلة التأكيد مع اختيار "أبدًا")، قسم "مخاطرة الاستلام" (التلات أرقام + جملة بتشرح القاعدة)، وخانة "حد المخزون القليل". وفي لوحة المنصة تلات خانات جديدة في إعدادات الفوترة.

**في `types.ts` و `api-client.ts`:** `CloseReason`, `PrepaidMethod`, `AdminOrderInput`, `AdminQuoteInput`, `OrderAdjustments`, `OrderPrepayment`, `OrderUpdateInput`, `OrderStatusInput`, `CustomerUpdateInput`؛ و `orders.list` (فلترين)، `orders.create`، `orders.update` (جديدة)، `orders.quote`، `orders.setStatus` (باراميتر `reason`)، `customers.update`.

---

## 13. تقييمات المنتجات

العميل اللي استلم منتج يقيّمه (نجوم، وعنوان ونص وصور اختياريين)، والتقييمات المنشورة بتظهر في صفحة المنتج ومتوسطها على كارت المنتج. التاجر بيراجع وينشر ويرفض ويخفي ويرد من لوحة التحكم. **20 endpoint جديد** (الإجمالي بقى 148): 10 للواجهة و 10 للوحة.

**القواعد في سطور (اقراها قبل أي شاشة):**

- **مين يقيّم:** بالافتراضي اللي المنتج **اتسلّم** له بس (طلب `delivered` فيه المنتج)، وخلال مدة من التسليم (90 يوم افتراضيًا). **تقييم واحد لكل عميل على كل منتج.**
- **الهوية بطريقتين:** عميل داخل بحسابه (Bearer token) ← أي حاجة اتسلّمت له. أو ضيف معاه **`tracking_token`** بتاع طلبه (نفس توكن رابط التتبع) ← منتجات الطلب ده بس. **مفيش كود (OTP)** في التقييمات.
- **دورة الحياة:** `pending` ← `published` أو `rejected` · `published` ← `hidden` · `rejected` / `hidden` ← `published`.
- بالافتراضي كل تقييم بيستنى موافقة المتجر (`requires_approval`). لو المتجر قفل الموافقة، التقييم بيتنشر فورًا **إلا** لو فيه رابط أو @حساب أو رقم تليفون (حتى بأرقام عربية) فبيستنى.
- التاجر **ما يقدرش يعدّل ولا يحذف** كلام العميل: ينشر أو يرفض أو يخفي (بسبب مكتوب إجباري) ويرد بس.
- الصور والتذكير التلقائي والمكافأة بالنقاط محتاجين ميزة الباقة **`reviews_plus`**. الباقي في كل الباقات.
- الـ HTML بيتشال من العنوان والنص على السيرفر. اعرضهم كنص عادي (مش `innerHTML`).

> **لو بدأت التنفيذ قبل 19 نوفمبر (الجولة التانية)، راجع:** (1) `reviewable` بقى بصفحات وبالافتراضي بيرجّع اللي **لسه ما اتقيّمش** بس: المنتج اللي اتقيّم بيختفي منه، فابعت `status=all` عشان تعرض التقييمات المكتوبة (13.2، 13.5). (2) مكافأة النقاط مرة لكل منتج، حتى لو العميل حذف وكتب تاني (13.6). (3) حفظ إعدادات التقييمات بيرد `422` لو مدة التقييم مش أطول من يوم التذكير (13.8). (4) صورة تقييم المتجر لازم تكون موجودة فعلًا وإلا `422` على `photos` (13.7). (5) توقيع `shop.reviews.reviewable` في الـ client اتغيّر (13.10).

### 13.1 الـ endpoints

**واجهة المتجر** (كلها بـ `X-Store`):

| Method | Path | مين | الوصف |
|---|---|---|---|
| GET | `/storefront/products/{slug}/reviews` | أي زائر | تقييمات المنتج المنشورة + `meta.rating`. فلاتر: `rating` (1–5)، `with_photos=1`، `verified=1` · `sort`: `newest` (الافتراضي) / `helpful` / `highest` / `lowest` · `page`، `per_page` (الافتراضي 10، حتى 50) |
| GET | `/storefront/reviews/reviewable` | هوية | "أقدر أقيّم إيه؟" ← `{ settings, items[] }` + `meta` الصفحات. `status`: `pending` (**الافتراضي**: اللي لسه ما اتقيّمش) / `reviewed` / `all` · `page`، `per_page` (الافتراضي 20، حتى 50). الضيف يبعت `?tracking_token=` |
| POST | `/storefront/reviews/media` | هوية | رفع صورة واحدة (`multipart`: `file` + `tracking_token` للضيف) ← `201 { id, url }` |
| POST | `/storefront/reviews` | هوية | `{ product_id, rating, title?, body?, media_ids?, tracking_token? }` ← `201 OwnReview` |
| PATCH | `/storefront/reviews/{id}` | صاحب التقييم | تعديل جزئي بنفس الحقول (من غير `product_id`) ← `OwnReview` |
| DELETE | `/storefront/reviews/{id}` | صاحب التقييم | حذف. الضيف يبعت `?tracking_token=` في الـ query |
| POST | `/storefront/reviews/{id}/helpful` | أي زائر | "مفيد" ← `{ helpful_count, helpful_by_me: true }` |
| DELETE | `/storefront/reviews/{id}/helpful` | أي زائر | تراجع ← `{ helpful_count, helpful_by_me: false }` |
| POST | `/storefront/reviews/{id}/report` | أي زائر | `{ reason, note?, tracking_token? }` ← نجاح دايمًا. من 20 نوفمبر البلاغ من عميل داخل بحسابه أو معاه `tracking_token` بتاع طلبه بيبقى **موثوق** وبيتحسب في الإخفاء التلقائي؛ والمجهول بيتسجّل بس. `403 reviews_disabled` لو التقييمات مقفولة (و `helpful` كمان) |
| GET | `/storefront/me/reviews` | حساب بس | كل اللي العميل كتبه بكل الحالات، الأحدث أولًا، 20 في الصفحة (`page` بس) |

- "هوية" = Bearer token العميل **أو** `tracking_token`. من غير أي واحد منهم ← `401 review_identity_required`. من 20 نوفمبر الـ `tracking_token` بيوصل **لتقييمات طلبه هو بس**، ولو العميل عنده حساب ← `401 review_sign_in_required` (يدخل حسابه: 13.5).
- كل المسارات من `reviewable` لحد `report` عليها حد مشترك **30 نداء في الدقيقة** لكل عنوان IP في كل متجر (`429 too_many_requests`). (كذا عميل ورا نفس الراوتر بيتقاسموا الحد ده.) القراءة (`…/reviews` و `me/reviews`) مش محسوبة.
- المنتج لازم يكون معروض (`active`)؛ غير كده `404`. المنتج اللي اتشال من العرض تقييماته محفوظة وبترجع معاه.

**لوحة التحكم** (كلها بصلاحية **`reviews`**):

| Method | Path | الوصف |
|---|---|---|
| GET | `/admin/reviews` | القايمة، الأحدث أولًا. فلاتر: `status`, `held_reason`, `rating`, `product_id`, `customer_id`, `source` (`customer`/`merchant`), `reported` (1/0), `answered` (1/0), `with_photos=1`, `search` (العنوان والنص واسم الكاتب) · `page`, `per_page` (20، حتى 100) |
| POST | `/admin/reviews` | إضافة تقييم وصل المتجر من بره ← `201 AdminReview` |
| GET | `/admin/reviews/{id}` | التقييم + `reports[]` |
| PATCH · DELETE | `/admin/reviews/{id}` | **لتقييم المتجر دخّله بس** (`source: merchant`). على تقييم عميل ← `409 review_not_yours` |
| POST | `/admin/reviews/{id}/publish` | نشر (من `pending` / `rejected` / `hidden`) |
| POST | `/admin/reviews/{id}/reject` | `{ reason }` — رفض تقييم `pending` |
| POST | `/admin/reviews/{id}/hide` | `{ reason }` — إخفاء تقييم `published` |
| PUT | `/admin/reviews/{id}/reply` | `{ body }` — رد المتجر (واحد لكل تقييم؛ الإرسال تاني بيستبدله) |
| DELETE | `/admin/reviews/{id}/reply` | شيل الرد |

كل نداء على تقييم واحد (حتى `DELETE …/reply`) بيرجّع `AdminReview` كامل ومعاه `reports`: حدّث الصف من الرد. الاستثناء `DELETE /admin/reviews/{id}` بيرجّع `data: null`.

### 13.2 الأشكال (كلها في `types.ts`)

```jsonc
// ProductRating — على المنتج وفي meta.rating
{ "average": 4.37, "count": 12, "breakdown": { "1": 0, "2": 1, "3": 1, "4": 1, "5": 9 } }

// PublicReview — اللي الزائر بيشوفه
{
  "id": "…", "rating": 5, "title": "ممتاز", "body": "الخامة حلوة والمقاس مظبوط",
  "author_name": "Ahmed A.",          // الاسم مختصر من السيرفر: الاسم الأول + أول حرف من التاني
  "verified_purchase": true,          // badge "مشتري موثّق"
  "from_store": false,                // true = المتجر هو اللي دخّله: badge "مضاف من المتجر"
  "options": { "Size": "M" },         // اللي اشتراه؛ {} لو مفيش
  "photos": ["https://…/a.jpg"],
  "helpful_count": 3, "helpful_by_me": false,
  "reply": { "body": "شكرًا لثقتك", "at": "2026-11-18T10:00:00+00:00" },   // أو null
  "edited": false,
  "created_at": "2026-11-17T09:00:00+00:00"
}

// OwnReview = PublicReview + مكان التقييم دلوقتي (رد الإنشاء والتعديل، reviewable، me/reviews)
{ "…": "…", "status": "pending", "product_id": "…", "photo_ids": ["…"],
  "can_edit": true, "editable_until": "2026-12-17T09:00:00+00:00", "points_awarded": 0 }

// GET /storefront/reviews/reviewable?status=pending&page=1&per_page=20
// data:
{ "settings": { /* نفس store.reviews */ },
  "items": [ { "product": { "id": "…", "slug": "shirt", "name": "قميص", "image": "https://…" },
               "options": { "Size": "M" }, "review": null /* أو OwnReview */ } ] }
// meta (في الـ envelope جنب data، زي أي قايمة):
{ "current_page": 1, "per_page": 20, "total": 3, "last_page": 1 }
```

**`reviewable` بقى بصفحات وبيرجّع اللي لسه ما اتقيّمش بس بالافتراضي (تغيير في السلوك، 19 نوفمبر):**

- `status=pending` (الافتراضي لو ما بعتّوش): المنتجات اللي العميل **لسه ما كتبش** عنها. أول ما يقيّم منتج، **بيختفي من القايمة دي** (حتى لو تقييمه لسه `pending` أو اترفض). فكل `items[].review` هنا `null`.
- `status=reviewed`: اللي كتب عنها بس (أي حالة)، و `review` مليان.
- `status=all`: الاتنين. **أي شاشة كانت بتعرض التقييم المكتوب من `reviewable` لازم تبعت `status=all` (أو `reviewed`)**، وإلا التقييمات المكتوبة هتختفي منها.
- صف واحد لكل منتج **معروض** (`active`)، الأحدث تسليمًا الأول. المنتج اللي اتشال من العرض ما بيظهرش. مفيش سقف (السقف القديم 200 بند اتشال): الصفحات هي الحل.
- `meta`: `{ current_page, per_page, total, last_page }`. `status` غير الثلاثة أو `per_page` بره 1–50 ← `422 validation_failed`.
- المتجر قافل التقييمات ← `items: []` و `meta.total: 0`.

- رقم الموبايل وبيانات العميل **ما بيطلعوش** في أي رد عام.
- `OwnReview` ما فيهوش سبب الرفض: `moderation_note` للفريق بس.
- `AdminReview` (اللوحة) فيه الكاتب الحقيقي وكل اللي المتجر عمله: `status`, `held_reason`, `source`, `verified_purchase`, `rating`, `title`, `body`, `author_name`, `options`, `photos[] {id, url, path}`, `product {id, name{ar,en}, slug, image, deleted}`, `customer {id, name, phone, status}` (أو `null` لتقييم المتجر)، `order {id, number, status}` (أو `null`)، `reply {body, at, by}`, `helpful_count`, `reports_count`, `reports_dismissed`, `reports[] {reason, note, trusted, at}` (**في رد التقييم الواحد بس، مش في القايمة**)، `moderation_note`, `moderated_by`, `moderated_at`, `points_awarded`, `edited_at`, `published_at`, `created_at`.

### 13.3 واجهة المتجر: بلوك التقييمات في صفحة المنتج

اعرض البلوك لو `store.reviews.enabled` بـ `true` بس. (لو مقفول: `product.rating` بييجي `null`، والقايمة بترجع فاضية و `meta.rating: null`.)

| الجزء | منين | ملاحظات |
|---|---|---|
| الملخص (نجوم + "4.4 من 5" + "12 تقييم") | `product.rating` أو `meta.rating` | لو `count = 0` اعرض "لا توجد تقييمات بعد" وزرار "كن أول من يقيّم" لو العميل يقدر |
| الأعمدة (5 ← 1) | `rating.breakdown` | طول العمود = `breakdown[n] / count`. الضغط على عمود = فلتر `rating=n` |
| الفلاتر | `rating`, `with_photos=1`, `verified=1` | chips: "بصور"، "مشتري موثّق"، وعدد النجوم |
| الترتيب | `sort` | الأحدث `newest` · الأكثر إفادة `helpful` · الأعلى تقييمًا `highest` · الأقل تقييمًا `lowest` |
| الصفحات | `meta` العادي | 10 في الصفحة؛ "عرض المزيد" بـ `page + 1` |
| كل تقييم | `PublicReview` | نجوم، `title`، `body`، `author_name`، التاريخ، `options` ("المقاس: M")، الصور (lightbox)، "(معدّل)" لو `edited` |
| "مشتري موثّق" | `verified_purchase: true` | badge أخضر |
| "مضاف من المتجر" | `from_store: true` | badge محايد. عمره ما بيبقى موثّق. الاتنين ما بييجوش مع بعض |
| رد المتجر | `reply` | بلوك تحت التقييم: "رد {اسم المتجر}" + `reply.body` + التاريخ |
| "مفيد (3)" | `helpful_count`, `helpful_by_me` | الزرار مضغوط لو `helpful_by_me`. الضغط: `POST …/helpful`، وتاني مرة `DELETE …/helpful`؛ حدّث العدد من الرد |
| "تبليغ" | `POST …/report` | نافذة فيها السبب (جدول 13.9) وملاحظة اختيارية (لحد 300 حرف) |

- `meta.rating` بيرجع مع **كل** صفحة وبيتحدّث مع كل تغيير: استخدمه بدل `product.rating` لو الصفحة مفتوحة من بدري. الأرقام للمنتج كله، مش للفلتر الحالي.
- ابعت token العميل مع القايمة لو داخل، عشان `helpful_by_me` تبقى بتاعته. الزائر من غير حساب بيتعرّف بعنوان الـ IP بس (من 20 نوفمبر؛ نوع المتصفح مابقاش بيتحسب): كفاية لزرار "مفيد" بس مش هوية (اتنين على نفس الشبكة ممكن يشوفوا الزرار مضغوط).
- "مفيد" و"تبليغ" **مرة واحدة لكل زائر**، وتكرارهم ما بيرجّعش خطأ (حتى ضغطتين في نفس اللحظة بيتحسبوا صوت واحد). البلاغ بيرد بنفس الرسالة سواء جديد أو مكرر: اعرض "شكرًا، المتجر هيراجعه" واقفل الزرار محليًا.
- على تقييم العميل نفسه (داخل بحسابه): `422 review_own`. اخفي الزرارين لو التقييم بتاعه (قارن `id` بـ `me/reviews` أو `reviewable`).
- لما البلاغات توصل حد المتجر (3 افتراضيًا) التقييم بيختفي من القايمة لحد ما المتجر يراجعه. نداء "مفيد" أو "تبليغ" على تقييم ما بقاش منشور ← `404`: شيله من القايمة.

### 13.4 فورم التقييم

**ابنيه من `store.reviews`** (`GET /storefront/store`؛ ونفس القيم بترجع في `reviewable.settings`):

| المفتاح | تعمل بيه إيه |
|---|---|
| `enabled` | `false` ← مفيش فورم ولا بلوك ولا نجوم |
| `verified_only` | `true` (الافتراضي) ← اعرض "اكتب تقييم" بس للمنتجات اللي في `reviewable`. `false` ← أي عميل معروف (داخل بحسابه، أو ضيف معاه `tracking_token` لأي طلب من طلباته) يقدر يقيّم أي منتج معروض، ومن غير badge الموثّق لو ما اشتراهوش. (`reviewable` بيفضل يرجّع اللي اتسلّم بس؛ اعرض "اكتب تقييم" على كل المنتجات للعميل المعروف) |
| `requires_approval` | `true` ← تحت زرار الإرسال: "تقييمك هيظهر بعد مراجعة المتجر" |
| `max_photos` | `0` ← **اخفي** اختيار الصور (المتجر قافلها أو باقته ما فيهاش). غير كده ده أقصى عدد |
| `photo_max_kb` | افحص `file.size` قبل الرفع (4096 = 4MB افتراضيًا) |
| `max_body_chars` | `maxlength` للنص + عدّاد (2000 افتراضيًا) |
| `edit_days` | `0` ← نبّه قبل الإرسال "مش هتقدر تعدّل التقييم بعد إرساله". غير كده: "تقدر تعدّله خلال N يوم" |
| `reward_points` | أكبر من صفر ← "اكسب N نقطة لما تقييمك يتنشر (مرة واحدة لكل منتج)" (13.6) |

**الحقول:** `rating` 1–5 (**الوحيد الإجباري**: النجوم لوحدها تقييم كامل) · `title` لحد 150 حرف · `body` لحد `max_body_chars` · `media_ids[]`.

**الصور (ارفع الأول، وبعدين ابعت الـ ids):**

1. لكل صورة: `POST /storefront/reviews/media` بـ `multipart` فيه `file` (JPG / PNG / WebP لحد `photo_max_kb`)، والضيف يزوّد `tracking_token` كحقل في نفس الـ form ← `{ id, url }`. اعرض الـ `url` كـ thumbnail.
2. ابعت التقييم ومعاه `media_ids: [id, …]` **بالترتيب اللي عايزه يظهر**.
3. عدد أكبر من `max_photos` أو `id` مش بتاع العميل ده أو مستخدم في تقييم تاني ← `422 validation_failed` على `media_ids`.
4. صورة اترفعت وما اتبعتش مع تقييم بتتمسح لوحدها بعد 24 ساعة (إعداد منصة). لو الفورم فضل مفتوح أكتر من كده اطلب رفعها تاني لما ييجي `422`.
5. الصور المرفوعة ومستنية تقييم لها حد (3 × `max_photos`)؛ بعده `429 review_limit_reached`.
6. `403 review_photos_disabled` لو `max_photos = 0` (المتجر قافل الصور، أو باقته ما فيهاش `reviews_plus`) أو المتجر قافل التقييمات كلها.

**بعد الإرسال** (`201`): اقرا `data.status`:

| `status` | الرسالة |
|---|---|
| `published` | "شكرًا! تقييمك اتنشر" + لو `points_awarded > 0`: "وكسبت N نقطة" |
| `pending` | "شكرًا! تقييمك هيظهر بعد ما المتجر يراجعه" |

`pending` ممكن ييجي حتى لو `requires_approval: false` (النص فيه رابط أو رقم)؛ فاعتمد على `status` الراجع مش على الإعداد.

### 13.5 مساري الهوية

**أ) عميل داخل بحسابه ← "طلباتي" و"تقييماتي"**

1. `GET /storefront/reviews/reviewable` (بالـ token) ← كل منتج اتسلّم له خلال مدة المتجر، صف واحد لكل منتج (آخر شراء)، الأحدث تسليمًا الأول، 20 في الصفحة. بالافتراضي اللي **لسه ما اتقيّمش** بس (13.2).
2. **شاشة "قيّم مشترياتك"** (أو "تقييمات مستنياك"): تابين:
   - **"مستني تقييمك"** ← `reviewable({ status: 'pending' })`. العدد على التاب من `meta.total`. بعد ما العميل يبعت تقييم، **شيل الصف من القايمة محليًا** وقلّل العدد (أو اعمل reload للصفحة الحالية)؛ لو الصفحة فضيت وفيه صفحة قبلها، ارجع لها.
   - **"اتقيّمت"** ← `reviewable({ status: 'reviewed' })`: كل صف فيه `review`: "تقييمك ★★★★☆" + حالته (13.6) + تعديل لو `can_edit`.
   - الصفحات: "عرض المزيد" بـ `page + 1` لحد `meta.last_page` (أو أرقام صفحات). `per_page` لحد 50.
   - لو تاب "مستني" فاضي (`meta.total = 0`): "قيّمت كل مشترياتك، شكرًا!".
   - لو عايز قايمة واحدة فيها الاتنين: `status: 'all'` واعرض "قيّم" أو "تقييمك" حسب `review`.
3. في "طلباتي" على الطلب `delivered`: جنب كل منتج "قيّم المنتج" أو "تقييمك ★★★★☆". `reviewable` مش بيتفلتر بطلب ولا بمنتج للعميل الداخل، فاستخدم شاشة الخطوة 2 كمصدر، أو اعتمد على رد الإرسال: `409 review_exists` (ومعاه `review_id` تفتحه للتعديل).
4. في صفحة المنتج: "اكتب تقييم" للعميل المعروف لو المنتج ظاهر في `reviewable` (`status: 'pending'`). **القايمة بقت بصفحات**، فما تحكمش من الصفحة الأولى بس: يا تجيب كل الصفحات مرة واحدة (`per_page: 50`) وتخزّنها في الجلسة، يا تعرض الزرار للعميل الداخل وتتعامل مع الرد (`403 review_purchase_required` ← "التقييم متاح لمن استلم المنتج فقط"، `409 review_exists` ← "عدّل تقييمك").
5. `GET /storefront/me/reviews` ← صفحة "تقييماتي" بكل الحالات (13.6).
6. الإرسال من غير `tracking_token`.

**ب) ضيف ← صفحة التتبع**

1. صفحة التتبع (`/orders/track/{token}`) بتجيب الطلب بـ `GET /storefront/orders/track/{token}`. لو `status = delivered` و `store.reviews.enabled`: نادِ `GET /storefront/reviews/reviewable?tracking_token={token}&status=all` ← منتجات **الطلب ده بس**. **ابعت `status=all`**: من غيره (الافتراضي `pending`) المنتجات اللي اتقيّمت مش هترجع، والقسم مش هيعرض التقييم المكتوب. (الطلب الواحد غالبًا أقل من صفحة؛ لو `meta.last_page > 1` كمّل الصفحات.)
2. اعرض قسم "قيّم مشترياتك": لكل بند زرار "قيّم" لو `review: null`، أو تقييمه المكتوب.
3. كل نداء كتابة يبعت نفس التوكن: في الـ body مع `POST /reviews` و `PATCH`، كحقل form مع رفع الصورة، وفي الـ query مع `DELETE`.
4. **رابط التذكير:** الإيميل/الواتساب اللي بيوصل العميل بعد التسليم فيه `https://{دومين المتجر}/orders/track/{token}?review=1`. الواجهة **لازم** تخدم المسار ده، ولما `review=1` تنزل للقسم وتفتح الفورم لوحده (لأول منتج لسه ما اتقيّمش، أو قايمة المنتجات لو أكتر من واحد). لو كل حاجة متقيّمة (كل `items` فيها `review`، أو `status=pending` بيرجّع `meta.total: 0`) اعرض "شكرًا، قيّمت كل مشترياتك". **لو العميل عنده حساب** (من 20 نوفمبر) الرابط بيرد `401 review_sign_in_required`: اعرض شاشة الدخول بـ "ادخل حسابك عشان تقيّم مشترياتك"، وبعدها ارجع لنفس العنوان وكمّل زي المسار A.
   - المسار ده مختلف عن `/track/{tracking_token}` المقترح في قسم 6: اعمل الاتنين يفتحوا نفس الصفحة، أو اطلب من مشغّل المنصة يغيّر `REVIEWS_LINK_PATH`.
5. `items` فاضية معناها: الطلب لسه ما اتسلّمش، أو عدّت مدة التقييم، أو المنتجات ما بقتش معروضة: اخفي القسم.

- لو العميل داخل بحسابه **ومعاه** توكن، الحساب هو اللي بيتاخد به والتوكن بيتجاهل.
- token حساب منتهي بيرد `401 unauthenticated` العادي (اعمل logout). `401 review_identity_required` معناها مفيش هوية أصلًا: **ما تمسحش** أي token؛ اعرض "ادخل حسابك أو افتح رابط طلبك". لو الـ client بتاعك بيعمل logout على أي 401، استثني الكود ده **و `401 review_sign_in_required`** (ودّيه يدخل حسابه بدل كده).
- اقتراح: خزّن في المتصفح `tracking_token` بتاع كل طلب اتعمل منه، عشان صفحة المنتج تقدر تعرض "اكتب تقييم" للضيف من غير ما يدوّر على الرابط.
- **من 20 نوفمبر:** توكن الطلب الواحد بيوصل **لتقييمات الطلب ده بس** (تقييم من طلب تاني ← `404`)، وعمره ما يوصل لتقييمات عميل عنده حساب (`401 review_sign_in_required`): أي حد يقدر يعمل طلب برقم حد تاني وياخد رابط.

### 13.6 تقييم العميل نفسه: الحالات والتعديل والحذف

| `status` | اعرض للعميل | الأزرار |
|---|---|---|
| `pending` | "في انتظار مراجعة المتجر" — مش ظاهر للناس لسه | تعديل (لو `can_edit`) · حذف |
| `published` | "منشور" + رابط للمنتج | تعديل (لو `can_edit`) · حذف |
| `rejected` | "لم يُنشر" — المتجر ما وافقش عليه. **من غير سبب** (السبب مش بيتبعت للعميل) | تعديل (لو `can_edit`): "عدّله وابعته تاني للمراجعة" · حذف |
| `hidden` | "غير ظاهر حاليًا" — المتجر أخفاه (أو الطلب اترجّع والمتجر مختار الإخفاء) | زي `rejected` |

- **التعديل** `PATCH /storefront/reviews/{id}`: متاح طول ما `can_edit: true` (لحد `editable_until` = تاريخ الكتابة + `edit_days`؛ `null` = المتجر مانع التعديل). اعرض "تقدر تعدّل لحد {editable_until}". بعد المدة ← `409 review_not_editable`: اعمل refresh واخفي الزرار.
- التقييم المعدّل بيتقيّم من جديد زي الجديد: ممكن يرجع `pending`، وبيظهر عليه "(معدّل)". تقييم كان `rejected` أو `hidden` **دايمًا** بيرجع `pending` للمتجر، بـ `held_reason: resubmitted` (من 20 نوفمبر)، مهما كانت قواعد المتجر التانية. والتعديل اللي ما غيّرش حاجة ما بيغيّرش حاجة. وتقييم نزل بسبب البلاغات (`pending` + `held_reason: reported`) **بيفضل** `pending` بعد التعديل لحد ما المتجر يشوفه (التعديل ما بيرجّعهوش). اقرا `status` من الرد.
- **العميل المحظور** ما يقدرش يعدّل حتى تقييم قديم ← `403 review_not_allowed`. الحذف لسه مسموح له.
- **الصور في التعديل:** `media_ids` لو اتبعتت **بتستبدل** القايمة: ابعت الـ `photo_ids` اللي هتفضل + الجديدة. اللي اتشال بيتمسح ملفه. لو ما اتبعتش المفتاح الصور بتفضل. `[]` بتشيل الكل.
- **الحذف** `DELETE /storefront/reviews/{id}`: في أي وقت وأي حالة (حتى لو المتجر قفل التقييمات). اطلب تأكيد: "هيتحذف نهائيًا" + لو `points_awarded > 0`: "وهتتسحب الـ N نقطة. لو كتبت تقييم تاني للمنتج ده، مش هتاخد نقط عليه تاني لو كنت صرفتها". بعدها العميل يقدر يكتب تقييم جديد لو لسه في المدة. (الحذف ما بيرجّعش حد التقييمات اليومي: التقييم المحذوف بيفضل محسوب في الـ 24 ساعة.)
- التعديل والمتجر قافل التقييمات ← `403 reviews_disabled`.
- تقييم مش بتاع العميل ده ← `404 not_found`.
- **النقاط: مرة واحدة لكل منتج، مش لكل تقييم** (19 نوفمبر). بتتدّى أول ما التقييم يتنشر (`points_awarded`) — من 20 نوفمبر **لمشتري موثّق** بس، وعمرها ما تتدّى لعميل ممنوع — وبتتسحب لو اترفض أو اتخفى أو اتحذف. السيرفر فاكر إن العميل اتكافأ على المنتج ده **حتى بعد ما التقييم يتحذف** (من غير ما يحتفظ بكلامه). النقط تتدّى تاني (لتقييم جديد أو لنفس التقييم لو اتنشر تاني) **بس لو كل النقط اللي اتسحبت رجعت فعلًا**:
  - حذف وهو لسه معاه النقط ← اتسحبت كلها ← لو كتب تاني واتنشر بياخدها تاني (المحصلة نفس الرقم).
  - صرف النقط (حوّلها رصيد) وبعدين حذف وكتب تاني ← **`points_awarded: 0`**. ونفس الكلام لو المتجر خبّاه بعد ما صرفها ورجع نشره.
  - اعتمد على `points_awarded` الراجع، ما تفترضش إن النشر = نقط. لو `reward_points > 0` و `points_awarded = 0` بعد النشر، اعرض: "اتكافئت على تقييم المنتج ده قبل كده، والمكافأة بتتدّى مرة واحدة لكل منتج." وفي الفورم ممكن تكتب جنب "اكسب N نقطة": "(مرة واحدة لكل منتج)".
  - تقييم رجع `pending` بس محتفظ بنقطه. بتظهر في كشف النقط بـ `review_reward` / `review_reversed`.

### 13.7 لوحة التحكم

**القايمة** — `GET /admin/reviews`:

| التاب | الـ query | ملاحظات |
|---|---|---|
| **مستني مراجعة** (الافتراضي لو فيه) | `?status=pending` | الـ badge من `dashboard.reviews_pending` (حدّثه بعد كل نشر/رفض). `null` = الموظف مالوش صلاحية |
| منشور | `?status=published` | |
| مرفوض | `?status=rejected` | |
| مخفي | `?status=hidden` | |
| عليها بلاغات | `?reported=1` | |
| من غير رد | `?answered=0&status=published` | |

وفلاتر جانبية: النجوم `rating`، المنتج `product_id`، العميل `customer_id` (من ملف العميل)، المصدر `source`، بصور `with_photos=1`، سبب الانتظار `held_reason`، وبحث `search`.

**الصف:** النجوم، العنوان وأول النص، المنتج (`product.name` + الصورة؛ لو `product.deleted` اعرض "منتج محذوف")، الكاتب (`customer.name` + `customer.phone` ورابط لملفه؛ لتقييم المتجر `author_name` + badge "مضاف من المتجر")، رقم الطلب، badges: الحالة، سبب الانتظار (`held_reason`)، "مشتري موثّق"، "N بلاغ" (`reports_count`)، "تم الرد".

**الإجراءات حسب الحالة** (غلط الحالة ← `409 invalid_review_status` ومعاه `errors.status` بالحالة الحالية: اعمل refresh):

| `status` | الأزرار |
|---|---|
| `pending` | **نشر** · **رفض** (بسبب) |
| `published` | **إخفاء** (بسبب) |
| `rejected` / `hidden` | **نشر** (رجوع عن القرار) |

- **نافذة السبب (رفض / إخفاء):** `reason` **إجباري**، 3–300 حرف (غير كده `422` على `reason`). اقفل زرار التأكيد لحد ما يتكتب 3 حروف. اكتب في النافذة: "السبب بيتحفظ على التقييم وفي سجل العمليات، والعميل مش بيشوفه." بيرجع في `moderation_note` مع `moderated_by` و `moderated_at`: اعرضهم في التفاصيل ("رفضه أحمد يوم … — السبب: …").
- **النشر** من غير سبب، وبيمسح `moderation_note` القديم. لو على التقييم بلاغات، النشر معناه "شفت البلاغات وموافق عليه": `reports_dismissed` بتبقى `true` والبلاغات الجاية بتتسجّل بس **ما بتخفيهوش تاني**.
- النشر بيدّي العميل نقط المكافأة لو مفعّلة (`points_awarded`)، والرفض/الإخفاء بيسحبها. المكافأة **مرة لكل عميل ومنتج**: لو العميل صرف نقط المنتج ده قبل كده، إعادة النشر بترجع بـ `points_awarded: 0` (مش خطأ؛ ممكن تعرض للتاجر "العميل اتكافأ على المنتج ده قبل كده").
- `moderated_by: null` مع `moderation_note: "The order was returned."` = النظام هو اللي أخفاه (الطلب اترجّع والإعداد `on_return: hide`): اعرض "اتخفى تلقائيًا: الطلب اترجّع".

**ممنوع على تقييم العميل** (`source: customer`): **اخفي** زراير التعديل والحذف خالص. `PATCH` / `DELETE` بيردّوا `409 review_not_yours`. اعرض بدلهم سطر: "تقييم العميل ما بيتعدّلش ولا بيتحذف: انشره أو ارفضه أو اخفيه."

**الرد:**

- محرّر نص تحت التقييم: `PUT /admin/reviews/{id}/reply` بـ `{ body }` (1–2000 حرف، الـ HTML بيتشال). رد **واحد** لكل تقييم؛ الحفظ تاني بيستبدله. `DELETE …/reply` بيشيله.
- الرد عام وبيظهر تحت التقييم في المتجر. اعرض `reply.by` و `reply.at` في اللوحة.
- العميل بيوصله **إيميل** بالرد لو التقييم `published` وعنده إيميل (مرة مع كل حفظ: نبّه التاجر ما يحفظش كل شوية).
- الرد متاح في أي حالة (ممكن يتكتب قبل النشر)، وعلى تقييم المتجر كمان.

**إضافة تقييم باليد** — `POST /admin/reviews` (تقييم وصل على واتساب أو إنستجرام):

| الحقل | القواعد |
|---|---|
| `product_id` | إجباري (أي منتج غير محذوف) |
| `rating` | إجباري 1–5 |
| `author_name` | إجباري 2–80 حرف. بيظهر **زي ما اتكتب** (من غير اختصار) |
| `title` | اختياري لحد 150 |
| `body` | اختياري لحد 5000 |
| `photos[]` | اختياري لحد 8: قيم **`path`** الراجعة من `POST /admin/media` (مش الـ `url`). path مش من المتجر ده، أو path صورة من تقييم عميل (`stores/{id}/reviews/…`) ← `422` على `photos` ("Unknown photo."). path شكله صح بس **الملف مش موجود** (اتكتب بالإيد، أو اتمسح) ← `422` على `photos` ("Photo not found."): اعرض "الصورة مش موجودة، ارفعها تاني" وشيلها من الفورم. نفس القاعدة في `PATCH` |

- بيتنشر **فورًا** (`status: published`, `source: merchant`)، وبيظهر في المتجر بـ `from_store: true` ("مضاف من المتجر")، و**عمره ما بياخد** "مشتري موثّق"، ومالوش عميل ولا طلب ولا نقط. وبيدخل في متوسط المنتج.
- ده النوع الوحيد اللي ينفع فيه `PATCH` (نفس الحقول من غير `product_id`؛ `photos` لو اتبعتت بتستبدل القايمة: ابعت `photos[].path` اللي هتفضل + الجديدة) و `DELETE`.
- حذف تقييم المتجر (أو شيل صورة منه) بيشيل **الربط** بالصور بس، والملفات نفسها بتفضل في مكتبة صور المتجر (ممكن تكون مستخدمة على منتج). ما تقولش للتاجر "الصور اتحذفت".
- يتخفى ويتنشر تاني عادي؛ ما بيترفضش (عمره ما بيبقى `pending`).
- نبّه التاجر في الفورم: "هيظهر للعملاء إنه مضاف من المتجر."

**لوحة البلاغات** (في تفاصيل التقييم، من `GET /admin/reviews/{id}`):

- `reports_count` + قايمة `reports[]`: السبب (`reason`، جدول 13.9)، الملاحظة، التاريخ. **مين بلّغ مش بيتعرض.**
- `held_reason: reported` = التقييم نزل لوحده عشان البلاغات وصلت الحد: اعرض "اتشال مؤقتًا بسبب N بلاغ — راجعه"، وزرارين: "رجّعه" (`publish`) أو "ارفضه" (`reject` بسبب).
- `reports_dismissed: true` ← "راجعت البلاغات قبل كده وأبقيت التقييم."

**ملف العميل والمنتج:** رابط "تقييمات العميل" (`?customer_id=`) و"تقييمات المنتج" (`?product_id=`)، و `rating` على `AdminProduct`.

### 13.8 شاشة إعدادات التقييمات

`PATCH /admin/store` بـ `{ "settings": { "reviews": { … } } }` (صلاحية **`settings`**). كلها بيغيّرها **التاجر**، في أي وقت، وبتطبّق فورًا. `GET /admin/store` بيرجّعها دايمًا بقيمتها الحالية. ابعت المفاتيح اللي اتغيّرت بس.

| # | `settings.reviews.` | المعنى | الافتراضي | الحدود | في الواجهة | الباقة |
|---|---|---|---|---|---|---|
| 1 | `enabled` | تشغيل التقييمات كلها. القفل بيخفي النجوم والقايمة والفورم (التقييمات محفوظة وبترجع) | `true` | boolean | switch رئيسي؛ لو مقفول اطفي باقي الشاشة | الكل |
| 2 | `require_approval` | كل تقييم يستنى موافقة المتجر | `true` | boolean | switch + "لو قفلته: التقييمات بتتنشر فورًا، إلا اللي فيها رابط أو رقم" | الكل |
| 3 | `verified_only` | اللي استلم المنتج بس يقيّم | `true` | boolean | switch + تحذير عند القفل: "أي عميل مسجّل هيقدر يقيّم أي منتج" | الكل |
| 4 | `window_days` | أيام بعد التسليم يتقبل فيها التقييم | `90` | 1–3650، أو **`null` = دايمًا** | رقم + اختيار "من غير حد" يبعت `null` | الكل |
| 5 | `edit_days` | أيام بعد الكتابة العميل يقدر يعدّل فيها | `30` | 0–3650 (`0` = ما يعدّلش) | رقم | الكل |
| 6 | `photos_enabled` | السماح بصور مع التقييم | `true` | boolean | switch | **`reviews_plus`** (من غيرها مالهاش أثر) |
| 7 | `max_photos` | أقصى صور في التقييم | `3` | 1–8 | رقم/stepper؛ اطفيه لو 6 مقفول | **`reviews_plus`** |
| 8 | `max_body_chars` | أقصى طول للنص | `2000` | 100–5000 | رقم | الكل |
| 9 | `request_after_days` | اطلب التقييم بعد كام يوم من التسليم | `3` | 0–60 (`0` = ما تطلبش) | رقم + switch "اطلب التقييم تلقائيًا" (القفل يبعت `0`) | **`reviews_plus`** (من غيرها مفيش تذكير) |
| 10 | `request_channel` | قناة التذكير | `email` | `email` / `whatsapp` | radio. جنب واتساب: "رسالة مدفوعة لكل طلب". جنب الإيميل: "بيوصل بس للعملاء اللي سجّلوا إيميل" | `whatsapp` ← **`reviews_plus`** وإلا `402` |
| 11 | `reward_points` | نقط للعميل لما تقييمه يتنشر | `0` | 0–100000 (`0` = من غير مكافأة) | رقم | أكبر من صفر ← **`reviews_plus`** + **`loyalty_points`** وإلا `402` |
| 12 | `reports_to_hide` | كام بلاغ ينزّلوا التقييم لحد ما المتجر يراجعه | `3` | 0–100 (`0` = ما ينزلش لوحده) | رقم | الكل |
| 13 | `on_return` | الطلب اترجّع بعد التقييم | `keep_unverified` | `keep_unverified` / `keep` / `hide` | select (النصوص تحت) | الكل |

`on_return`: `keep_unverified` "يفضل ظاهر من غير علامة مشتري موثّق" · `keep` "يفضل زي ما هو" · `hide` "يتخفى". (لو العميل عنده شراء تاني مستلم لنفس المنتج، مفيش حاجة بتتغير في أي اختيار.)

- **`null`:** `window_days` هو الوحيد اللي `null` فيه له معنى. الباقي `null` ← `422`.
- **من الدفعة الأولى من المراجعة** مدة التقييم بقت `settings.reviews.window` = `{ mode: days | always, days }` (و `window_days` لسه بيظهر ومقبول لمدة إصدار واحد، و `null` ← `always`)؛ وفحص المدة القصيرة بيرد ساعتها على `settings.reviews.window.days`. قسم 22.7.
- **مدة التقييم لازم تبقى أطول من يوم التذكير** (19 نوفمبر): لو `window_days` مش `null` و `request_after_days` أكبر من صفر، لازم `window_days > request_after_days`. غير كده ← **`422 validation_failed`** على **`settings.reviews.window_days`** (حتى لو اللي اتغيّر هو `request_after_days`)، ومفيش حاجة بتتحفظ. الفحص بيشتغل **بس** لما الطلب فيه `window_days` أو `request_after_days`، و**بس** لو الباقة فيها `reviews_plus` (من غيرها مفيش تذكير أصلًا). (قبل كده المتجر ده كان بيتحفظ وعمره ما بيبعت تذكير، لأن التذكير بيوصل بعد ما مدة التقييم تخلص.)
  - الفحص على القيم **زي ما هتبقى بعد الحفظ** (اللي اتبعت فوق المحفوظ)، فتغيير واحد منهم بس ممكن يترفض بسبب قيمة التاني المحفوظة.
  - **امنعها في الشاشة قبل الإرسال:** الاتنين في نفس الفورم، فلما `request_after_days > 0` و "من غير حد" مش مختار، خلّي أقل قيمة لـ `window_days` = `request_after_days + 1`، واعرض تحت الحقل: "لازم مدة التقييم تبقى أطول من {request_after_days} يوم (ميعاد طلب التقييم)". واقفل زرار الحفظ لحد ما يتظبط.
  - لو جه الـ `422` برضه (مثلًا من شاشة قديمة): اعرض تحت حقل مدة التقييم: **"العميل بيوصله طلب التقييم بعد {request_after_days} يوم من الاستلام، فمدة التقييم لازم تبقى أطول من كده. زوّد مدة التقييم عن {request_after_days} يوم، أو اطلب التقييم بدري."** (من 20 نوفمبر نص الـ API بييجي بلغة الطلب وينفع يتعرض زي ما هو؛ واعتمد على اسم الحقل في المنطق.)
  - متجر قيمه المحفوظة أصلًا متعارضة (من قبل التصليح) **بيحفظ أي إعداد تاني عادي** (الشحن أو الدفع أو باقي إعدادات التقييمات): الـ `422` ده بيظهر بس لما الطلب يبعت `window_days` أو `request_after_days`. فشاشة إعدادات التقييمات لازم تبعت الرقمين بس لما التاجر يغيّر واحد منهم، وساعتها تطلب منه يظبّط الاتنين. ولو عايز تنبّه التاجر بدري، قارن القيمتين اللي راجعين في `GET /admin/store` واعرض التنبيه في الشاشة دي.
- **الباقة (`store.entitlements.reviews_plus`):**
  - `false` ← اعرض 6 و 7 و 9 و 10 و 11 **مقفولين** ومعاهم "رقّي باقتك" (ما تخفيهمش — قاعدة قسم 5.7).
  - الـ API بيرد **`402 feature_not_in_plan`** (`errors: { entitlement: "reviews_plus", plan }`) في حالتين بس: `reward_points` أكبر من صفر، أو `request_channel: "whatsapp"`. و `reward_points` أكبر من صفر محتاجة كمان `loyalty_points` (`402` بـ `entitlement: "loyalty_points"`). اعرض نافذة الترقية العادية، ومفيش حاجة بتتحفظ من الطلب ده.
  - `photos_enabled` و `max_photos` و `request_after_days` بيتحفظوا من غير `402` لكن **مالهمش أثر** من غير الميزة (الواجهة بتاخد `max_photos: 0` ومفيش تذكير). عشان كده اقفلهم في الواجهة.
  - لو الباقة نزلت: الإعدادات بتفضل محفوظة وبتقف عن العمل، وبترجع مع الترقية.
- **المكافأة محتاجة برنامج النقاط شغّال** (`settings.loyalty.points.enabled`): لو مقفول، `reward_points` بيتحفظ لكن مفيش نقط بتتدّى (والواجهة بتاخد `reward_points: 0`). اعرض تنبيه "فعّل النقاط الأول" ورابط لإعدادات الولاء.
- **التذكير بيشتغل إزاي** (اشرحه للتاجر في الشاشة): كل يوم 10 الصبح، لكل طلب اتسلّم من `request_after_days` يوم، **مرة واحدة لكل طلب**، ولو لسه فيه منتج ما اتقيّمش، والعميل مش محظور. قناة الإيميل بتتخطى العميل اللي مالوش إيميل (ومش بيتسأل تاني). الطلبات اللي اتسلّمت من أكتر من (`request_after_days` + 7 أيام) ما بيتبعتلهاش: تفعيل التذكير ما بيبعتش لطلبات قديمة.
- أربع أرقام **مش** عند التاجر (أدمن المنصة، قسم 9): حد التقييمات اليومي للعميل (10)، حجم الصورة (4MB)، مسح الصور غير المستخدمة (24 ساعة)، ونافذة التذكير (7 أيام).

**لوحة أدمن المنصة:** مجموعة `reviews` في `GET/PATCH /platform/settings` (الجدول في قسم 9)، ومفتاح `reviews_plus` في فورم الباقة (بييجي لوحده من `GET /platform/entitlements`).

**الصلاحيات:** بقوا **10**. ضيف `reviews` لشاشة الفريق ("التقييمات: مراجعة ونشر ورفض ورد")، وللـ union في الكود. من غيرها: كل `/admin/reviews*` ← `403 forbidden`، و `reviews_pending` ← `null`. اخفي القسم من القائمة الجانبية.

### 13.9 أخطاء التقييمات والنصوص المقترحة

> **من 20 نوفمبر النصوص دي مرجع بس:** `message` من الـ API بييجي بلغة الطلب أصلًا (والعربي فصحى)، فاعرضه زي ما هو واعتمد على `code` في المنطق. خلّي نص من عندك بس لو الشاشة محتاجة حاجة الرسالة ما بتقولهاش (قسم 18).

| HTTP | `code` | إمتى | `errors` | اعرض للمستخدم |
|---|---|---|---|---|
| 401 | `review_identity_required` | كتابة / رفع / تعديل / حذف / `reviewable` من غير token عميل ولا `tracking_token` صحيح | — | "عشان تقيّم، ادخل حسابك أو افتح رابط تتبع طلبك" (من غير logout) |
| 401 | `review_sign_in_required` | (من 20 نوفمبر) `tracking_token` لعميل عنده حساب (كتابة، `reviewable`، صور، تعديل، حذف) | — | "ادخل حسابك عشان تكمّل" + زرار دخول؛ **من غير logout**؛ بعد الدخول ارجع لنفس الصفحة وابعت token العميل من غير `tracking_token` |
| 403 | `reviews_disabled` | المتجر قافل التقييمات (كتابة وتعديل) | — | "المتجر لا يستقبل تقييمات حاليًا" |
| 403 | `review_not_allowed` | العميل محظور في المتجر (كتابة تقييم جديد **أو تعديل** تقييم قديم؛ الحذف مسموح) | — | "تعذّر إرسال التقييم. برجاء التواصل مع المتجر" (من غير ذكر سبب) |
| 403 | `review_purchase_required` | ما استلمش المنتج، أو مش في الطلب ده، أو عدّت المدة | — | "التقييم متاح لمن استلم المنتج فقط" |
| 403 | `review_photos_disabled` | رفع صورة و `max_photos = 0` (الصور مقفولة أو مش في الباقة) أو التقييمات كلها مقفولة | — | اخفي اختيار الصور؛ لو حصل: "المتجر لا يقبل صورًا مع التقييمات" |
| 409 | `review_exists` | العميل قيّم المنتج ده قبل كده (بييجي قبل `429 review_limit_reached`: حتى العميل اللي وصل للحد اليومي بيتوجّه لتقييمه) | `{ review_id }` | "قيّمت المنتج ده قبل كده" + زرار "عدّل تقييمك" يفتح `review_id` |
| 409 | `review_not_editable` | عدّت مدة التعديل أو `edit_days = 0` | — | "انتهت مدة تعديل التقييم" |
| 422 | `review_own` | "مفيد" أو "تبليغ" على تقييمك (العميل داخل بحسابه) | — | "ما ينفعش تصوّت أو تبلّغ على تقييمك" |
| 429 | `review_limit_reached` | عدّى حد التقييمات اليومي (10 منتجات مختلفة في آخر 24 ساعة؛ **الحذف ما بيرجّعش الحد**، وإعادة كتابة نفس المنتج في نفس اليوم بتتحسب مرة)، أو صور كتير مرفوعة من غير تقييم | — | "كتبت تقييمات كتير النهارده. كمّل بكرة" / للصور: "ابعت تقييمك الأول وبعدين ارفع صور تانية" |
| 429 | `too_many_requests` | أكتر من 30 نداء في الدقيقة | — | "استنى شوية وجرّب تاني" |
| 422 | `validation_failed` | `rating` بره 1–5، نص أطول من الحد، صورة مش مقبولة أو أكبر من الحد، `media_ids` أكتر من المسموح أو مش معروفة، `reason` بلاغ مش معروف | `{ rating / title / body / file / media_ids / reason: […] }` | الرسالة تحت الحقل |
| 404 | `not_found` | تقييم مش موجود أو مش بتاعك؛ منتج مش معروض؛ "مفيد"/"تبليغ" على تقييم مش منشور | — | اعمل refresh للقايمة |
| 409 | `review_not_yours` | (اللوحة) `PATCH` / `DELETE` على تقييم عميل | — | "تقييم العميل ما بيتعدّلش ولا بيتحذف. انشره أو ارفضه أو اخفيه" |
| 409 | `invalid_review_status` | (اللوحة) نشر/رفض/إخفاء من حالة غلط | `{ status }` | "حالة التقييم اتغيّرت" + refresh |
| 422 | `validation_failed` | (اللوحة) `reason` أقل من 3 أو أكتر من 300، رد فاضي أو أطول من 2000، `author_name` أقل من 2، `photos` مش من `/admin/media` أو ملفها مش موجود | على الحقل | تحت الحقل. لـ `photos`: "الصورة مش موجودة، ارفعها تاني" |
| 422 | `validation_failed` | (الإعدادات) مدة التقييم `window_days` مش أطول من `request_after_days` (والاتنين شغّالين، وواحد منهم اتبعت، والباقة فيها `reviews_plus`) | `{ "settings.reviews.window_days": […] }` | تحت حقل مدة التقييم: "العميل بيوصله طلب التقييم بعد N يوم من الاستلام، فمدة التقييم لازم تبقى أطول من كده. زوّد مدة التقييم أو اطلب التقييم بدري." (13.8) |
| 422 | `validation_failed` | `reviewable`: `status` مش `pending`/`reviewed`/`all`، أو `per_page` بره 1–50 | `{ status / per_page: […] }` | غلطة في الكود: صلّح النداء |
| 402 | `feature_not_in_plan` | (الإعدادات) `reward_points > 0` أو `request_channel: whatsapp` من غير الباقة | `{ entitlement, plan }` | نافذة "الميزة دي مش في باقتك" + ترقية |
| 403 | `forbidden` | (اللوحة) من غير صلاحية `reviews` | — | اخفي القسم |

**نصوص مقترحة:**

| `status` | للتاجر | للعميل (تقييمه) |
|---|---|---|
| `pending` | مستني مراجعة | في انتظار مراجعة المتجر |
| `published` | منشور | منشور |
| `rejected` | مرفوض | لم يُنشر |
| `hidden` | مخفي | غير ظاهر حاليًا |

| `held_reason` | النص (للتاجر بس) |
|---|---|
| `approval` | مستني موافقتك |
| `contact_details` | فيه رابط أو رقم تليفون |
| `reported` | اتشال مؤقتًا بسبب بلاغات |
| `resubmitted` | اتعدّل بعد الرفض أو الإخفاء — راجعه |

| `reason` (البلاغ) | النص |
|---|---|
| `spam` | إعلان أو محتوى مزعج |
| `offensive` | كلام مسيء |
| `fake` | تقييم مش حقيقي |
| `other` | سبب تاني |

| غيره | النص |
|---|---|
| `verified_purchase` | مشتري موثّق |
| `from_store` | مضاف من المتجر |
| `source: customer` / `merchant` | من عميل / مضاف من المتجر |
| `edited` | (معدّل) |
| `sort` | الأحدث · الأكثر إفادة · الأعلى تقييمًا · الأقل تقييمًا |
| `sort=top_rated` (الكتالوج) | الأعلى تقييمًا |

### 13.10 إيه اللي بيحصل لوحده

| الحدث | النتيجة |
|---|---|
| أي تغيير في تقييم (نشر، إخفاء، تعديل، حذف…) | `rating` بتاع المنتج بيتعاد حسابه في نفس اللحظة من التقييمات المنشورة |
| طلب `delivered` اتحوّل `returned` | لو العميل ما عندوش شراء تاني مستلم للمنتج: حسب `on_return` (الافتراضي: التقييم يفضل ويخسر "مشتري موثّق") |
| دمج عميلين | التقييمات بتتنقل للسجل الباقي؛ لو الاتنين قيّموا نفس المنتج بيفضل **الأحدث**. وتاريخ التقييمات (مين اتكافأ على إيه، والحد اليومي) بيتدمج كمان: لو أي واحد منهم كان لسه متكافئ على منتج، المكافأة ما بتتكررش |
| منتج اتشال من العرض أو اتحذف | تقييماته محفوظة ومش ظاهرة، وبترجع معاه. في اللوحة `product.deleted: true` |
| كل يوم 10 الصبح | `reviews:request` بيبعت التذكير (محتاج الـ scheduler شغال) |
| كل يوم 4 الصبح | `maintenance:prune` بيمسح الصور المرفوعة اللي ما اتربطتش بتقييم |

**في `types.ts` و `api-client.ts`:** `ReviewStatus`, `HeldReason`, `ReportReason`, `ReviewSource`, `ProductRating`, `PublicReview`, `ReviewListMeta`, `OwnReview`, `ReviewableItem`, `Reviewable`, `ReviewInput`, `ReviewUpdateInput`, `ReviewPhotoUpload`, `ReviewVoteResult`, `ReviewReportInput`, `AdminReview`, `AdminReviewInput`, `AdminReviewUpdateInput`, `AdminReviewFilters`, `ReviewSettings`, `StorefrontReviewsConfig`, `ReviewsPlatformSettings`, `PlatformSettings`, `PlatformSettingsInput`؛ وفي الـ client: `shop.reviews.*` (list, reviewable, uploadPhoto, create, update, delete, markHelpful, unmarkHelpful, report)، `shop.me.reviews`، `admin.reviews.*` (list, get, create, update, delete, publish, reject, hide, reply, removeReply)، `shop.products` (`sort: 'top_rated'`, `min_rating`)، و `platform.settings.update` **اتغيّر توقيعها**: بقت تاخد `{ billing?, reviews?, roles? }` بدل `billing` لوحدها (و `updateBilling(billing)` للشكل القديم).

**تحديث 19 نوفمبر (الجولة التانية):** `shop.reviews.reviewable` **اتغيّر توقيعها**: كانت `reviewable(trackingToken?)` وبقت `reviewable({ tracking_token?, status?, page?, per_page? })` وبترجّع `ReviewablePage` (`{ settings, items, meta }`). أي نداء قديم بـ string لازم يتحوّل لـ `reviewable({ tracking_token: token, status: 'all' })` لو الشاشة بتعرض التقييمات المكتوبة. أنواع جديدة: `ReviewableStatus`, `ReviewableQuery`, `ReviewablePage`. وفي الـ client: `http.getPaged` (داخلي) لرد فيه `data` كائن ومعاه `meta`.

---

## 14. الأدوار والصلاحيات

من 19 نوفمبر فيه **أدوار** في المتجر وفي لوحة المنصة: الدور اسم لمجموعة صلاحيات ("خدمة العملاء" = الطلبات + العملاء + التقييمات). العضو بيشيل **أي عدد من الأدوار + صلاحيات خاصة بيه**، واللي يقدر يعمله هو **مجموعهم كلهم**. **16 endpoint جديد** (الإجمالي بقى 164): 5 للوحة التاجر و 11 للوحة المنصة.

**القواعد في سطور:**

- **الصلاحيات زي ما هي:** 10 في المتجر (**11 من 20 نوفمبر**: `payments`) و **8** في المنصة (**12** و **9** من 20 نوفمبر: `themes` و `themes.manage`، قسم 20)، وكل صلاحية بتغطي العرض والتعديل لقسمها (مفيش "عرض فقط").
- `permissions` على الحساب (`user.permissions` في المتجر، `admin.permissions` في المنصة) بقت **الفعلية**: صلاحياته المباشرة + صلاحيات كل أدواره. **ابني الإخفاء والإظهار عليها بس**، ما تحسبهاش من `roles`.
- **محدش يدّي أكتر من اللي معاه** (بدور أو مباشرة)، ولا يعدّل دور فيه أكتر من اللي معاه، ولا يغيّر عضو معاه أكتر منه ← `403 forbidden`.
- **تغيير الدور بيطبّق فورًا** على كل اللي شايلينه، من أول نداء جاي ليهم.
- الدور اللي حد شايله **ما بيتحذفش** (`409 role_in_use` ومعاه مين شايله).
- **صاحب المتجر** علامة على الحساب مش دور: معاه كل حاجة ودايمًا. وفي المنصة **المسؤول العام** (`is_super`) نفس الفكرة.

### 14.1 لوحة التاجر

| Method | Path | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/admin/permissions` | `staff` | الـ 12 صلاحية بأسمائها: `[{ key, label: { ar, en } }]` بالترتيب الثابت |
| GET | `/admin/roles` | `staff` | أدوار المتجر مترتبة بالاسم (من غير صفحات) |
| POST | `/admin/roles` | `staff` | `{ name, description?, permissions[] }` ← الدور (201) |
| PATCH | `/admin/roles/{id}` | `staff` | أي حقل منهم؛ `permissions` لو اتبعتت بتستبدل القايمة |
| DELETE | `/admin/roles/{id}` | `staff` | `409 role_in_use` لو حد شايله |
| POST · PATCH | `/admin/staff` · `/admin/staff/{id}` | `staff` | بقوا ياخدوا `role_ids[]` كمان، و `permissions` بقت اختيارية (قسم 4) |

**شكل الدور** (`StoreRole`):

```json
{
  "id": "0193…", "name": "خدمة العملاء", "description": null,
  "permissions": ["orders", "customers", "reviews"],
  "preset_key": "customer_service", "staff_count": 2,
  "created_at": "2026-11-19T10:00:00+02:00", "updated_at": "2026-11-19T10:00:00+02:00"
}
```

- `permissions` بترجع دايمًا بالترتيب الثابت ومن غير تكرار، مهما اتبعتت إزاي.
- `preset_key` = الدور الجاهز اللي بدأ منه (`null` = المتجر عمله). **معلومة بس**: الدور الجاهز بيتعدّل ويتغيّر اسمه ويتحذف زي أي دور، فما تقفلوش.
- الـ ID هنا **UUID** (string)، والـ ID بتاع الموظف رقم.

**أسماء الصلاحيات** (هي اللي بترجع من `GET /admin/permissions`؛ استخدم الرد مش الجدول ده):

| `key` | `label.ar` | `label.en` |
|---|---|---|
| `products` | المنتجات والأقسام | Products and categories |
| `orders` | الطلبات | Orders |
| `customers` | العملاء | Customers |
| `coupons` | الكوبونات | Coupons |
| `custom_fields` | الحقول المخصصة | Custom fields |
| `loyalty` | الرصيد والنقاط | Store credit and points |
| `pricing` | تعديل سعر الطلب | Changing an order's price |
| `payments` | تسجيل المبالغ المستلمة والمستردة | Recording money received and refunded |
| `reviews` | التقييمات | Reviews |
| `themes` | التصميم: الثيمات والقوالب والصفحات والوسائط | Design: themes, templates, pages and media |
| `settings` | إعدادات المتجر وسجل العمليات | Store settings and audit log |
| `staff` | الفريق والأدوار | Team and roles |

**الأدوار الجاهزة:** كل متجر جديد بيبدأ بخمس أدوار باسم لغة المتجر (`default_locale`)، والمتاجر اللي كانت موجودة أخدتهم مرة واحدة مع التحديث. المتجر يغيّرهم ويمسحهم براحته، والقايمة دي نفسها إعداد عند المنصة (14.2) فممكن تتغيّر للمتاجر الجديدة:

| `preset_key` | الاسم | الصلاحيات |
|---|---|---|
| `order_manager` | مسؤول الطلبات | `orders` · `customers` · `pricing` |
| `customer_service` | خدمة العملاء | `orders` · `customers` · `reviews` |
| `catalog_manager` | مسؤول المنتجات | `products` · `custom_fields` |
| `marketing` | التسويق | `coupons` · `loyalty` · `reviews` · `customers` |
| `store_manager` | مدير المتجر | كل حاجة ما عدا `settings` و `staff` (ومن الدفعة التانية فيها `payments`، والمتاجر الموجودة اتضافت لها) |

#### شاشة الأدوار (الفريق ← الأدوار)

- **القايمة:** لكل دور: الاسم، الوصف، الصلاحيات كـ chips بالأسماء العربية، و "N عضو" من `staff_count` (رابط لقايمة الفريق متفلترة بالدور في الفرونت: الـ API ما فيهوش فلتر، فلتر `GET /admin/staff` عندك بـ `roles[].id`). زرار "دور جديد".
- **فورم الإنشاء والتعديل:**
  - **الاسم** إجباري 2–60 حرف، ومش متكرر في المتجر (المتكرر ← `422` على `name`). **الوصف** اختياري لحد 200.
  - **الصلاحيات** checklist من `GET /admin/permissions` (الـ 12 بالترتيب). ينفع دور من غير ولا صلاحية (`permissions: []`).
  - **للموظف (مش صاحب المتجر):** اطفي الـ checkbox اللي مش في `user.permissions` بتاعته وجنبه "مش معاك الصلاحية دي". اختيارها برضه ← `403 forbidden` ومعاه `errors.permissions`.
  - **تعديل دور موجود:** قبل الحفظ اعرض "التغيير هيطبّق فورًا على {staff_count} عضو شايلين الدور ده" لو `staff_count > 0`.
- **دور فيه صلاحيات مش معاك** (موظف مش المالك): اقفل زراير التعديل والحذف عليه، واكتب "الدور ده فيه صلاحيات مش معاك، صاحب المتجر بس يقدر يعدّله". الـ API بيرد `403 forbidden` (`errors.permissions` = اللي زيادة) على التعديل والحذف، حتى لو التعديل تغيير الاسم بس.
- **الحذف:** تأكيد "هتحذف الدور {name}؟". لو رجع **`409 role_in_use`**: افتح نافذة:
  > **ما ينفعش تحذف الدور ده دلوقتي.** الأعضاء دول شايلينه: {أسماء `errors.staff`}. اديهم دور تاني (أو شيله منهم) الأول، وبعدين احذفه.

  وكل اسم رابط لفورم تعديل العضو ده (`errors.staff[].id`). ممكن تمنعها قبل الإرسال لو `staff_count > 0`، بس اعتمد على الرد برضه.

#### فورم العضو (إضافة وتعديل)

- **الأدوار:** multi-select من `GET /admin/roles` ← `role_ids` (UUIDs). ممكن صفر أو أكتر. ID دور مش من المتجر ده ← `422` على `role_ids.N`.
- **صلاحيات إضافية:** checklist من `GET /admin/permissions` ← `permissions` (اسمها في الفورم "صلاحيات إضافية غير الأدوار").
- **الاتنين اختياريين:** عضو من غير أدوار ولا صلاحيات بيدخل ويشوف الرئيسية بس. (قبل كده `permissions` كانت لازم تتبعت.)
- **اعرض الصلاحيات الفعلية تحت الفورم وهو بيختار:** "هيقدر يدخل: الطلبات، العملاء، …" = اتحاد صلاحيات الأدوار المختارة + الإضافية، بترتيب `GET /admin/permissions`. الصلاحية اللي جاية من دور اعرضها في الـ checklist متعلّمة ومكتوب جنبها "من دور {اسم}" (بعتها كمان مباشرة مش غلط، بس ملهاش لازمة). بعد الحفظ خد `permissions` من الرد.
- **في التعديل:** ابعت `role_ids` و `permissions` بس لو اتغيّروا؛ كل واحدة لو اتبعتت **بتستبدل** قايمتها. (`role_ids: []` بيشيل كل أدواره.)
- **للموظف (مش المالك):** اطفي الأدوار اللي فيها صلاحية مش معاه (الدور بيدّي كل اللي فيه)، والصلاحيات الإضافية اللي مش معاه.
- **مين ما يتعدّلش من هنا:** صاحب المتجر (`403 owner_protected`)، العضو نفسه (`403 forbidden`)، وعضو صلاحياته الفعلية فيها حاجة مش معاك (`403 forbidden` من غير `errors`، "صاحب المتجر بس يقدر يغيّره"). اقفل الصف للتلاتة.

**قايمة الفريق:** لكل عضو: الاسم والإيميل، **badge "صاحب المتجر"** لما `role === "owner"` (من غير تعديل ولا حذف)، chips الأدوار من `roles`، و "+ صلاحيات إضافية" من `direct_permissions` لو مش فاضية. عضو `permissions` بتاعته فاضية: "مالوش صلاحيات (الرئيسية بس)".

#### الإظهار والإخفاء في اللوحة

- القايمة الجانبية وكل زرار على `user.permissions` (الفعلية) زي ما كان؛ مفيش أي حاجة تتغيّر في الكود ده غير إنها بقت شاملة الأدوار.
- **العضو من غير `staff`:** اخفي "الفريق" و "الأدوار" خالص (الـ 5 مسارات + `/admin/staff` ← `403`). ممكن تعرض له في "حسابي" "دورك: {أسماء `user.roles`}" من `/auth/me` (مش محتاج `staff`).
- **تغيير الدور بيوصل للعضو من أول نداء جاي**، لكن الشاشة اللي مفتوحة عنده مش بتعرف لوحدها. نادِ `/auth/me` تاني مع فتح التطبيق، ولما التاب يرجع له الـ focus، و**بعد أي `403 forbidden`** (غالبًا صلاحياته اتغيّرت): حدّث القايمة، واعرض "صلاحياتك اتغيّرت" لو القسم اللي هو فيه اتقفل.

#### `403 forbidden` ومعاه `errors.permissions`

بيرجع لما موظف (مش المالك) يحاول يدّي أكتر من اللي معاه: يعمل أو يعدّل أو يحذف دور فيه صلاحية مش معاه، أو يدّي عضو دور أو صلاحية مش معاه. `errors.permissions` = المفاتيح الزيادة بس.

> **ما تقدرش تدّي صلاحيات مش معاك:** {أسماء `errors.permissions` بالعربي من `GET /admin/permissions`}. شيلها، أو اطلب من صاحب المتجر يعملها.

ومفيش حاجة بتتحفظ من الطلب ده.

#### أخطاء لوحة التاجر

| HTTP | `code` | إمتى | `errors` | اعرض |
|---|---|---|---|---|
| 403 | `forbidden` | إدّاء أكتر من اللي معاك (دور أو عضو) | `{ permissions: [...] }` | النص اللي فوق |
| 403 | `forbidden` | تعديل نفسك، أو عضو معاه أكتر منك | — | "صاحب المتجر بس يقدر يغيّر العضو ده" / "ما تقدرش تعدّل حسابك من هنا" |
| 403 | `forbidden` | من غير صلاحية `staff` | — | اخفي القسم |
| 403 | `owner_protected` | تعديل أو حذف صاحب المتجر | — | اقفل الصف |
| 409 | `role_in_use` | حذف دور حد شايله | `{ staff: [{ id, name }] }` | النافذة اللي فوق |
| 422 | `validation_failed` | اسم دور فاضي / أقصر من 2 / أطول من 60 / متكرر، وصف أطول من 200، صلاحية مش معروفة، `role_ids` مش من المتجر | على الحقل | تحت الحقل. للاسم المتكرر: "فيه دور بالاسم ده" |
| 402 | `plan_limit_reached` | إضافة عضو والباقة وصلت حدها (زي قبل كده) | `{ entitlement: "max_staff", … }` | نافذة الترقية |

### 14.2 لوحة المنصة

**الدخول و `/platform/auth/me`** — نفس الشكل (`PlatformAdmin`):

```json
{
  "id": 3, "name": "سارة", "email": "sara@souqly.com",
  "is_super": false, "status": "active", "locale": "ar",
  "roles": [{ "id": "0193…", "name": "المحاسبة" }],
  "direct_permissions": ["audit"],
  "permissions": ["stores.view", "billing", "audit"],
  "two_factor": { "enabled": true, "status": "active", "confirmed_at": "2026-11-20T09:00:00+02:00", "recovery_codes_left": 8 },
  "last_login_at": "2026-11-19T09:00:00+02:00", "disabled_at": null, "created_at": "2026-11-01T12:00:00+02:00"
}
```

- `permissions` = الفعلية (كل الـ 9 للمسؤول العام). **اخفي كل جزء في اللوحة منها.** helper: `const can = (...any) => any.some(p => me.permissions.includes(p))`.
- **مسؤول من غير ولا صلاحية** (مش عام ومالوش دور): اعرض صفحة واحدة "حسابك لسه مالوش صلاحيات. كلّم مسؤول عام يديك دور." ومعاها "تغيير كلمة المرور" و "خروج" بس.
- badge "مسؤول عام" لما `is_super`.

**الصلاحيات الـ 9** (بأسمائها من `GET /platform/permissions`):

| `key` | `label.ar` | بتفتح |
|---|---|---|
| `stores.view` | عرض المتاجر | قايمة المتاجر، تفاصيل المتجر واستخدامه، صفحة فواتيره |
| `stores.manage` | إدارة المتاجر | `PATCH /platform/stores/{id}`: الباقة، الحالة (إيقاف/فتح)، التجربة، `paid_through`، `refresh_terms`، `auto_suspend_exempt`، سياسة حد الطلبات ونهايتها. (من 20 نوفمبر الباقة والتجربة و `paid_through` و `refresh_terms` محتاجين `billing` كمان). ومن الدفعة التانية: الإيقاف التدريجي، نقل الملكية، قفل المتجر، وإعادة ضبط خطوتين التاجر |
| `stores.entitlements` | استثناءات المتاجر وإضافاتها | إضافة وشيل استثناء أو إضافة لمتجر واحد |
| `billing` | الفواتير والتحصيل | تشغيل الفوترة، تأكيد دفع بمبلغه، عكس دفعة، إعدام فاتورة، رفض بلاغ تحويل، وتغيير اللي المتجر بيدفع عليه (الباقة، المدة المدفوعة، التجربة، الأسعار) |
| `catalog` | الباقات والإضافات | إنشاء وتعديل وحذف الباقات والإضافات |
| `themes.manage` | القوالب ونسخها | من 20 نوفمبر: كتالوج القوالب، ورفع النسخ وطرحها وسحبها (قسم 20.7) |
| `settings` | إعدادات المنصة | `GET/PATCH /platform/settings` (الفوترة والتقييمات والأدوار الجاهزة) |
| `audit` | سجل العمليات | `GET /platform/audit-log` |
| `admins` | المسؤولون والأدوار | `/platform/admins*`، `/platform/roles*`، `/platform/permissions` |

**الشاشة ← الصلاحية** (أي واحدة من المكتوبين كفاية):

| الشاشة / الزرار | محتاج |
|---|---|
| قايمة المتاجر، صفحة المتجر، تاب فواتيره (عرض) | `stores.view` |
| فورم "تعديل المتجر" (الإيقاف والفتح، الاستثناء من الإيقاف التلقائي، سياسة حد الطلبات) | `stores.manage` |
| خانات الباقة والتجربة ومدفوع لحد وأسعار الباقة الحالية في نفس الفورم (من 20 نوفمبر، ومعاها خانة "السبب") | `stores.manage` **و** `billing` |
| تاب "الاستثناءات والإضافات" في صفحة المتجر (إضافة/شيل) | `stores.entitlements` |
| أزرار "شغّل الفوترة" و "تأكيد الدفع" و "عكس الدفعة" و "إعدام" و "رفض البلاغ" | `billing` |
| شاشة "صحة المتاجر" (من 20 نوفمبر) | `stores.view` |
| صفحة الباقات والإضافات (عرض)، وقايمة الإضافات وقايمة المفاتيح (`/platform/entitlements`) في فورم المتجر | `catalog` **أو** `stores.view` **أو** `stores.manage` **أو** `stores.entitlements` |
| أزرار إنشاء / تعديل / حذف باقة أو إضافة | `catalog` |
| إعدادات المنصة (كل التابات) | `settings` |
| سجل العمليات | `audit` |
| المسؤولين، الأدوار | `admins` |
| حسابي، تغيير كلمة المرور، خروج | أي مسؤول |

- أزرار `billing` و `stores.manage` و `stores.entitlements` جوه صفحة المتجر، والصفحة نفسها محتاجة `stores.view`؛ عشان كده كل الأدوار الجاهزة فيها `stores.view`.
- غلط في الحساب ← `403 forbidden` ومعاه `errors.requires` (المطلوب، أي واحد منهم كفاية): اعرض "دورك ما بيشملش ده ({أسماء `errors.requires`})" ونادِ `/platform/auth/me` تاني.

**الأدوار الجاهزة في المنصة** (اتعملت مرة واحدة مع التحديث، وبعدها أدوار عادية بتتعدّل وتتحذف): الدعم الفني (`stores.view`, `audit`) · المحاسبة (`stores.view`, `billing`) · إدارة الباقات (`stores.view`, `catalog`, `stores.entitlements`) · العمليات (`stores.view`, `stores.manage`, `stores.entitlements`, `billing`). وكل المسؤولين اللي كانوا موجودين قبل التحديث **بقوا مسؤولين عامين** (محدش خسر وصول).

#### Endpoints (كلها صلاحية `admins` ما عدا تغيير كلمة المرور وصلاحيات المتجر)

| Method | Path | الوصف |
|---|---|---|
| GET | `/platform/permissions` | الـ 9: `[{ key, label: { ar, en } }]` |
| GET · POST | `/platform/roles` | الأدوار (بالاسم، من غير صفحات) · إنشاء `{ name, description?, permissions[] }` |
| PATCH · DELETE | `/platform/roles/{id}` | تعديل · حذف (`409 role_in_use` ومعاه `errors.admins`) |
| GET · POST | `/platform/admins` | المسؤولين (العامين الأول ثم بالاسم، من غير صفحات) · إنشاء |
| GET · PATCH | `/platform/admins/{id}` | واحد · تعديل (ومنه الإيقاف وكلمة المرور). **مفيش حذف**: الإيقاف بداله |
| POST | `/platform/admins/{id}/2fa/reset` | (من 20 نوفمبر، **مسؤول عام بس**، مش على نفسه) `{reason}` (3–500): يمسح الدخول بخطوتين لمسؤول تاني (موبايل ضاع) ويخرّجه من كل أجهزته؛ بيتسجّل في سجل العمليات — قسم 16.9 |
| POST | `/platform/auth/change-password` | أي مسؤول: `{ current_password, password, password_confirmation }` |
| PATCH | `/platform/auth/me` | (من 20 نوفمبر) أي مسؤول، من غير صلاحية، وكمان وهو لسه بيشغّل الدخول بخطوتين المطلوب: `{ locale }` (`ar` / `en`، إجباري)، لغته هو للإيميلات وللرسائل لو مفيش `Accept-Language` ← `PlatformAdmin`، برسالة "تم حفظ إعداداتك."؛ بيتسجّل في سجل عمليات المنصة (`auth.locale_changed`) — قسم 18 |
| GET | `/platform/store-permissions` | صلاحية **`settings`** (مش `admins`): صلاحيات المتجر الـ 12 بأسمائها `[{ key, label: { ar, en } }]`، لشاشة "الأدوار الجاهزة للمتاجر الجديدة" (تحت) |

- دور المنصة (`PlatformRole`) زي دور المتجر بالظبط بس فيه `admins_count` بدل `staff_count` ومفيش `preset_key`. الـ ID بتاع الدور UUID، وبتاع المسؤول **رقم**.

#### شاشة المسؤولين

- **القايمة:** الاسم والإيميل، badge "مسؤول عام" (`is_super`)، badge "موقوف" (`status: disabled`، ومعاه `disabled_at`)، chips الأدوار، "آخر دخول" (`last_login_at`)، ومن 20 نوفمبر badge الدخول بخطوتين من `two_factor.status` ("مفعّل" / "لسه بيتفعّل" / "مش مفعّل") وزرار "إعادة ضبط الخطوتين" للمسؤول العام بس على صفوف غيره.
- **إضافة مسؤول** (`POST /platform/admins`): `name` (≤120)، `email` (فريد ← `422`)، `password` (**12 حرف على الأقل**)، `role_ids[]`، `permissions[]` (صلاحيات إضافية)، و `is_super`. الأدوار والإضافية اختياريين (مسؤول من غيرهم بيدخل على صفحة "مالكش صلاحيات").
- **تعديل** (`PATCH`): `name`، `role_ids`، `permissions` (كل قايمة بتستبدل نفسها)، و:
  - **switch "مسؤول عام"**: اعرضه بس لو **إنت** `is_super`، ومش على صفك إنت. غير المسؤول العام لو بعت `is_super: true` ← `403 forbidden`.
  - **إيقاف / تفعيل** (`status: "disabled"` / `"active"`): مش على صفك إنت (`403 forbidden`). قبل الإيقاف: "هيخرج من كل أجهزته فورًا وما يقدرش يدخل لحد ما تفعّله." التفعيل بيرجّع الدخول (بكلمة مروره القديمة).
  - **كلمة مرور جديدة** (`password` ≥ 12): نافذة لوحدها، وجنبها "هيخرج من كل أجهزته". (لكلمة مرورك إنت استخدم شاشة "تغيير كلمة المرور".)
  - اعرض الصلاحيات الفعلية وهو بيختار، زي فورم عضو المتجر (14.1).
- **محدش يدّي أكتر من اللي معاه:** اطفي الأدوار والصلاحيات اللي مش في `me.permissions` (المسؤول العام معاه الكل) ← وإلا `403 forbidden` + `errors.permissions`.
- **اقفل الصف** لو: المسؤول ده عام وإنت مش عام، أو صلاحياته الفعلية فيها حاجة مش معاك (`403 forbidden` من غير `errors`).
- **آخر مسؤول عام شغّال** ما يتوقفش وما يتشالش منه "عام" ← `409 last_super_admin`.

#### شاشة أدوار المنصة

نفس شاشة أدوار المتجر (14.1) بالظبط بـ `admins_count` و `errors.admins` و checklist من `GET /platform/permissions`. نفس القواعد: ما تحطش في دور اللي مش معاك، وما تعدّلش أو تحذفش دور فيه اللي مش معاك (`403` + `errors.permissions`).

#### تغيير كلمة المرور (حسابي)

فورم: كلمة المرور الحالية، الجديدة (12 على الأقل، ومختلفة عن الحالية)، وتأكيدها. `POST /platform/auth/change-password`. النجاح: "اتغيّرت. خرّجناك من باقي الأجهزة" (الجلسة الحالية بتفضل). الحالية غلط ← **`422 invalid_credentials`** ومعاه `errors.current_password`: اعرضها تحت الخانة. التأكيد مختلف أو قصيرة ← `422 validation_failed` على `password`. أكتر من 10 محاولات في الدقيقة ← `429`.

#### إعداد "الأدوار الجاهزة للمتاجر الجديدة" (إعدادات المنصة ← تاب الأدوار)

`roles.store_presets` في `GET/PATCH /platform/settings` (صلاحية `settings`):

- محرر قايمة (لحد **20**): لكل دور `key` (حروف إنجليزي وأرقام و `-` `_`، لحد 40، مش متكرر في القايمة)، `name.ar` و `name.en` (الاتنين إجباري، 2–60)، و `permissions` (من الـ 12 بتاعة المتجر، ممكن تبقى فاضية).
- **أسماء صلاحيات المتجر:** من `GET /platform/store-permissions` (صلاحية `settings`): نفس شكل `GET /admin/permissions` بالظبط (`key` و `label.ar` و `label.en`)، فما تكتبش الأسماء في الكود.
- `key` بيتحط على الدور كـ `preset_key`. ولّده من الاسم الإنجليزي لما الدور يتضاف، وما تخلّيهوش يتغيّر بعدها في الفورم.
- **الحفظ بيبعت القايمة كلها**: `PATCH { "roles": { "store_presets": [ … ] } }`، والجديدة **بتستبدل القديمة كلها**. (`[]` = المتاجر الجديدة تبدأ من غير أدوار.)
- اكتب فوق الشاشة: **"الأدوار دي بتتعمل لكل متجر جديد وقت التسجيل، باسم لغة المتجر. المتاجر الموجودة ما بتتأثرش: أدوارها بتاعتها."**
- أخطاء: `422 validation_failed` على `roles.store_presets.N.key` / `.name.ar` / `.name.en` / `.permissions.M`، أو `roles.store_presets` لو أكتر من 20.

#### أخطاء لوحة المنصة

| HTTP | `code` | إمتى | `errors` | اعرض |
|---|---|---|---|---|
| 403 | `forbidden` | مسار محتاج صلاحية مش معاك | `{ requires: [...] }` | "دورك ما بيشملش ده." + refresh لـ `/auth/me` |
| 403 | `forbidden` | إدّاء أكتر من اللي معاك (دور أو مسؤول) | `{ permissions: [...] }` | "ما تقدرش تدّي صلاحيات مش معاك: {الأسماء}" |
| 403 | `forbidden` | غير مسؤول عام بيعمل أو يعدّل مسؤول عام | — | "المسؤول العام بس يقدر يعمل أو يغيّر مسؤول عام" |
| 403 | `forbidden` | تعديل مسؤول معاه أكتر منك | — | "ما تقدرش تعدّل مسؤول معاه صلاحيات مش معاك" |
| 403 | `forbidden` | تغيير "عام" أو الإيقاف على نفسك | — | "ما تقدرش توقف نفسك أو تغيّر صلاحية المسؤول العام بتاعتك" |
| 409 | `last_super_admin` | إيقاف أو شيل "عام" من آخر مسؤول عام شغّال | — | "لازم يفضل مسؤول عام واحد شغّال على الأقل. خلّي حد تاني مسؤول عام الأول." |
| 409 | `role_in_use` | حذف دور حد شايله | `{ admins: [{ id, name }] }` | "الدور ده شايله: {الأسماء}. اديهم دور تاني الأول." |
| 403 | `account_disabled` | دخول بحساب موقوف (بعد كلمة مرور صح)، أو أي نداء بـ token قديم لحساب اتوقف | — | امسح الـ token وفي شاشة الدخول: "حسابك موقوف. كلّم مسؤول عام." |
| 403 | `two_factor_setup_required` | (من 20 نوفمبر) أي مسار غير `auth/me` (GET، ومن 20 نوفمبر PATCH كمان) و `auth/logout` و `auth/2fa/setup` و `auth/2fa/confirm` من مسؤول لسه ما شغّلش الدخول بخطوتين والمنصة طالباه | — | ودّيه على شاشة "فعّل الدخول بخطوتين" (قسم 16.9) |
| 409 | `two_factor_required_by_platform` | (من 20 نوفمبر) مسؤول بيقفل الدخول بخطوتين بتاعه والمنصة طالباه | — | "المنصة طالبة الدخول بخطوتين. لو ضاع موبايلك اطلب من مسؤول عام يعيد ضبطه." — واخفي زرار القفل أصلًا |
| 403 | `forbidden` | (من 20 نوفمبر) إعادة ضبط الخطوتين من غير مسؤول عام، أو على نفسك | — | "المسؤول العام بس يقدر يعيد ضبط الخطوتين لمسؤول تاني" |
| 401 / 422 | `invalid_credentials` | دخول غلط (401)، أو كلمة المرور الحالية غلط في التغيير (**422**) | تغيير كلمة المرور: `{ current_password: [...] }` | "الإيميل أو كلمة المرور غلط" / تحت خانة كلمة المرور الحالية |
| 422 | `validation_failed` | كلمة مرور أقل من 12، إيميل متكرر، دور مش موجود، اسم دور متكرر | على الحقل | تحت الحقل |

**في `types.ts` و `api-client.ts`:** `PermissionDefinition`, `RoleRef`, `StaffInput` (`role_ids` و `permissions` اختياريين), `StaffUpdateInput`, `StoreRole`, `StoreRoleInput`, `StoreRoleInUseErrors`, `BeyondPermissionsErrors`, `User` (`direct_permissions`, `roles`), `PlatformPermission`, `PlatformAdmin` (اتوسّع), `PlatformAdminInput`, `PlatformAdminUpdateInput`, `PlatformRole`, `PlatformRoleInput`, `PlatformRoleInUseErrors`, `PlatformForbiddenErrors`, `PlatformChangePasswordInput`, `StoreRolePreset`, `RolesPlatformSettings`, و `PlatformSettings` / `PlatformSettingsInput` فيهم `roles`؛ وأكواد `role_in_use`, `last_super_admin`, `account_disabled`. وفي الـ client: `admin.permissions`، `admin.roles.*` (list, create, update, delete)، `admin.staff.update` (بقت تاخد `StaffUpdateInput`)؛ `platform.auth.changePassword`، `platform.permissions`، `platform.roles.*`، `platform.admins.*` (list, get, create, update, disable, enable, resetPassword)، و `platform.settings.updateStorePresets`.

---

## 15. تغييرات الفحص التالت (19–20 نوفمبر) — راجعها لو بدأت تبني قبله

مفيش endpoints جديدة (لسه 164). الجديد حقول وأكواد أخطاء وإعدادات وسلوك. أغلبها مكتوب برضه في مكانه (أقسام 2 و 5 و 5.7 و 9 و 13)؛ ودي القايمة كاملة.

**خلّي بالك — تغييرات في السلوك:**

| فين | اللي اتغيّر | تعمل إيه |
|---|---|---|
| التقييم من رابط التتبع | الـ `tracking_token` بيوصل **لتقييمات طلبه هو بس**. ولو عميل الطلب **عنده حساب** (كلمة مرور)، أي استخدام للرابط في التقييمات (كتابة، `reviewable`، صور، تعديل، حذف) ← `401 review_sign_in_required` | **ما تعملش logout** وما تعرضش صفحة خطأ: اعرض "ادخل حسابك عشان تكمّل" بزرار دخول، وارجع لنفس العنوان بعد الدخول (سيب `?review=1`)، ونادي تاني **بـ token العميل ومن غير** `tracking_token`. ده بيشمل رابط التذكير: صاحب الحساب اللي يفتحه لازم يدخل حسابه |
| التصويت والبلاغات | الضيف صوت واحد لكل عنوان IP (نوع المتصفح مابقاش بيتحسب)؛ والعميل الداخل بحسابه. البلاغات **الموثوقة** بس (عميل داخل بحسابه، أو ضيف باعت `tracking_token` بتاع طلبه) هي اللي بتتحسب في إخفاء التقييم تلقائيًا، واللي بعد آخر تعديل بس. البلاغات المجهولة لسه بتتقبل وبتتسجّل | ابعت `tracking_token` مع "تبليغ" من صفحة التتبع |
| التقييمات مقفولة | `helpful` و `report` ← `403 reviews_disabled` | اخفي الزرارين لو `store.reviews.enabled` بـ `false` |
| تعديل تقييم مرفوض أو مخفي | بيرجع `pending` بـ `held_reason: resubmitted` الجديد ومستني المتجر، مهما كانت قواعده التانية. التقييم اللي كان مستني أصلًا (موافقة أو بلاغات) بيفضل مستني؛ والتعديل اللي ما غيّرش حاجة ما بيغيّرش حاجة | نص التاجر: "اتعدّل بعد الرفض أو الإخفاء — راجعه"؛ وزوّده في فلتر `held_reason` |
| نقط التقييم | بس لما يتنشر فعلًا، وبس لمشتري موثّق، وعمرها ما تتدّى لعميل ممنوع | ما توعدش بـ "اكسب N نقطة" لو مش مشتري موثّق |
| عميل ممنوع | رفع صورة ← `403 review_not_allowed` | نفس معاملة الكتابة |
| `/storefront/me/orders` | الطلبات اللي رقمها **اتثبت** بس (اتعملت والعميل داخل بحسابه، أو بكود متأكد، أو التاجر دخّلها)؛ ونفس الكلام في `/me/orders/{number}` و `reorder` (وإلا `404`). طلبات الواجهة القديمة ما اتسجّلش ليها إثبات، فمابقتش بتظهر في الحساب | مفيش حاجة تتبني. رابط التتبع والبحث برقم الطلب والموبايل لسه بيلاقوها |
| بيانات عميل موجود | طلب من الواجهة من غير إثبات (مش داخل بحسابه ومن غير كود) مابقاش بيغيّر إيميل العميل الموجود ولا موافقته على التسويق ولا عناوينه؛ والطلب بيحتفظ بالإيميل اللي اتكتب فيه. وتذكيرات التقييم بتروح لإيميل الطلب نفسه | في صفحة الطلب اعرض `customer.email` من الطلب، مش من ملف العميل |
| الأرقام المدموجة | الرقم اللي اتدمج في عميل تاني لسه بيوصّل للعميل ده: الشراء، التسجيل، الدخول، الأكواد، استرجاع كلمة المرور، التتبع برقم الطلب والموبايل، الاستيراد. و"عميل جديد" بالرقم ده ← `422` على `phone` | اعرض الرسالة تحت الرقم |
| التسليم التلقائي | الطلب اللي السيستم قفله بعد مدة القفل عليه `delivered_automatically: true` و **ما بيتعلّمش** `paid` إلا لو مفيش حاجة كانت فاضلة تتحصّل. ولو رجع بعدها، `refund_due_amount` هو اللي اتدفع مقدمًا بس | الشارة اللي تحت، واطلب من التاجر يأكّد الفلوس |
| الطلبات المستنية | الطلب اللي عليه فلوس مدفوعة مقدمًا عمره ما بيتلغي تلقائيًا | ما تعرضش عليه ميعاد الإلغاء |
| مفيش حاجة تتحصّل | الطلب اللي `due_amount` بتاعه 0 وقت ما اتعمل (خصم كامل، أو كله مدفوع مقدمًا أو من الرصيد) بيبقى `payment_status: "paid"` على طول | — |
| سعر التوصيل باليد | `shipping_amount` في "طلب جديد" بيتجاهل (0) لو مفيش حاجة في الطلب بتتشحن | اخفي الخانة لو الحساب قال `requires_shipping: false` |
| حجم الطلب | السطور في الطلب والقطع في السطر بقوا إعدادات منصة (`orders.max_lines` 100، `orders.max_line_quantity` 1000) ← `422` على `items` / `items.N.quantity` | اعرض الرسالة؛ ما تثبّتش الأرقام في الكود |
| الأقسام (الواجهة) | القسم اللي تحت أب مقفول (في أي مستوى) بيستخبى هو وفرعه؛ و `products_count` بيشمل القسم وكل الأقسام الفرعية الظاهرة تحته | استخدم `products_count` زي ما بييجي |
| فلتر وترتيب التقييم | لو التقييمات مقفولة: `min_rating` بيتجاهل و `sort=top_rated` بيبقى `newest` | اخفي الاتنين (زي الأول) |
| أرقام الفلاتر | ممكن تبقى قديمة لحد `catalog.filters_cache_minutes` (10) دقايق؛ أي تغيير في منتج أو قسم أو حقل بيحدّثها على طول | — |
| تغيير قسم المنتج | الحقول المخصصة الإجبارية في القسم الجديد بتتطلب ← `422` على `custom_fields.{key}` | اعرض حقول القسم الجديد أول ما القسم يتغيّر |
| حدود الحقول المخصصة | `rules.min_length` > `rules.max_length` أو `rules.min` > `rules.max` أو `rules.min_date` > `rules.max_date` ← `422` على الأدنى (`rules.min_length`، `rules.min`، `rules.min_date`) | افحصها في الفورم: "الحد الأدنى لازم يكون أقل من أو يساوي الحد الأقصى" |
| الأنواع (variants) | بحد أقصى `catalog.max_variants` (100) للمنتج ← `422` على `variants` | — |
| استيراد العملاء | حجم الملف `data.import_max_kb` (2048 كيلوبايت)، والصفوف `data.import_max_rows` (بقت 10000 بالكتير، وبيترفض قبل التحميل)؛ بيتقري أول شيت بس؛ وإيميل صاحب الحساب عمره ما بيتغيّر | اعرض الحدّين جنب الرفع |
| الدخول | غير القفل لكل إيميل وعنوان، **الحساب الواحد** بيتقفل بعد `accounts.login.max_attempts_per_account` (20) محاولة غلط من أي عنوان، لمدة `account_lockout_seconds` (900) — للتاجر والعميل وأدمن المنصة. نفس `429 too_many_attempts` ومعاه `errors.retry_after` | نفس العدّاد |
| أكواد التأكيد | بحد أقصى `messaging.otp.max_per_phone_platform_per_hour` (10) أكواد للرقم في الساعة في كل المتاجر ← `429 otp_limit_reached` ومعاه `errors.retry_after` | عدّاد |
| الإيميلات | إيميل التأكيد عند التسجيل واسترجاع كلمة المرور وترحيب الموظف بيتبعتوا بعد الحفظ وعمرهم ما بيوقّعوا الطلب؛ `forgot-password` دايمًا بيرد `200`؛ و `POST /auth/email/resend` بس هو اللي بيرد `503 email_not_sent` | زرار إعادة محاولة على "إعادة الإرسال" |
| جلسات التاجر | كل token بيخلص عند `expires_at` بتاعه؛ وتغيير `accounts.sessions.merchant_days` بيطبّق على الدخول الجديد وما بيقطعش الجلسات المفتوحة | كمّل اعتمد على `expires_at` |
| الأدوار | تعديل دور (متجر أو منصة) شايله حد عنده صلاحيات **أكتر** من اللي بيعدّل ← `403 forbidden` (إلا لو اللي بيعدّل هو المالك / مسؤول عام). وأسماء أدوار المتاجر الجاهزة لازم تختلف في كل لغة ← `422` | اعرض الرسالة |
| `/me/orders` وكوبونات اللوحة | `per_page` أقل من 1 ← `422` | — |

**حقول وشارات جديدة:**

| الحقل | فين | المعنى | الواجهة |
|---|---|---|---|
| `phone_proven` | `AdminOrder` | `true` = اتثبت إن الرقم بتاع اللي عمل الطلب (داخل بحسابه، أو بكود متأكد، أو التاجر دخّله). طلبات الواجهة القديمة `false` (مفيش إثبات اتسجّل)، وطلبات التاجر القديمة `true` | لو `false`: شارة رمادي "رقم غير مؤكَّد"، وتلميح "الطلب ده اتعمل من غير ما صاحبه يثبت إن الرقم بتاعه، فبياناته ما اتحفظتش في ملف العميل ومش ظاهر في حساب العميل". بُصّ عليها مع `requires_review` قبل الشحن |
| `delivered_automatically` | `AdminOrder` | `true` = السيستم علّمه اتسلّم بعد مدة القفل، مش شخص: محدش أكّد إن الفلوس اتحصّلت | شارة كهرماني "اتقفل تلقائيًا — اتأكد من التحصيل"، وفي التايملاين السطر اللي `by: null` |
| `use_credit` | `POST /admin/orders` | ادفع أكبر قدر ممكن من رصيد **العميل** في المتجر. محتاج صلاحية `loyalty` (`403 forbidden` من غيرها). حساب اللوحة ما بيعرضوش مقدمًا: الطلب بعد ما يتعمل بيرجّع `credit_amount` و `due_amount` | مفتاح "ادفع من رصيد العميل" لأصحاب `loyalty` بس، ومعاه الرصيد من ملف العميل |
| `held_reason: "resubmitted"` | `AdminReview`، `?held_reason=` | اتعدّل بعد ما المتجر رفضه أو أخفاه | النص اللي فوق |
| `reports[].trusted` | `AdminReview` (التقييم الواحد) | `true` = عميل داخل بحسابه أو حامل رابط طلب (بيتحسب في الإخفاء)؛ `false` = مجهول (بيتسجّل بس) | "موثوق" / "مجهول" جنب كل بلاغ |
| `tracking_token` | `POST /storefront/reviews/{id}/report` | اختياري: بيخلّي بلاغ الضيف موثوق | ابعته من صفحة التتبع |
| `scheduler` | `GET /health` (عام) | `{ last_run_at, failed[] {command, at, exit_code} }`: آخر مرة أمر مجدول اشتغل فيها، والأوامر اللي آخر تشغيل ليها فشل. حالة الـ HTTP بتفضل `200` | في لوحة المنصة كارت "الجدولة": "آخر تشغيل من N دقيقة"، أحمر لو `null` أو أقدم من ساعة ("الجدولة مش شغّالة")، والأوامر اللي فشلت |

**صفحة الفوترة ("باقتي" وفوترة المتجر في المنصة):**

- **تفاصيل سطور الفاتورة** في `meta` (قسم 5.7): النسبة بسقفها (`uncapped_amount` ← `capped_amount`)، مرتجعات الفواتير اللي فاتت (`earlier_returns_amount`) والترحيل (`carried_in_amount` / `carried_out_amount`)؛ والطلبات الزيادة **لكل باقة** بـ `plan_key` و `from` و `to` لو الباقة اتغيّرت في نص الدورة (مابقتش بتتشال).
- **الفاتورة اللي إجماليها صفر** بتطلع كسجل وبتبقى `paid` على طول (`payment.method: "credit"`)، من غير إيميل: اعرضها "مدفوعة — مفيش مبلغ مستحق".
- **الترقية اللي ما اتدفعتش بتسقط** لما المدة المدفوعة تخلص؛ وتجديد الباقة الحالية بيتفوتر من آخر المدة المدفوعة. التحويل المتبلّغ عنه (`claim`) بيأجّل التجديد لحد ما المنصة ترد.
- **الترقية اللي اتدفعت متأخر** أول فترة فيها بتبقى أقصر بدل رسوم زيادة: اعرض التاريخ من `subscription.paid_through` بعد الدفع.
- التشغيل اللي فات بيطلّع فاتورة لكل دورة فاتت؛ وبلاغ التحويل المستني بيوقّف ساعة التأخير مؤقتًا بدل ما يصفّرها.

**لوحة المنصة — شاشة الإعدادات:** المفاتيح الجديدة `billing.renewal_restart_after_days`، `accounts.login.max_attempts_per_account`، `accounts.login.account_lockout_seconds`، `accounts.passwords.email_verification_minutes`، `messaging.otp.max_per_phone_platform_per_hour`، `messaging.mail_timeout_seconds`، `catalog.max_variants`، `catalog.filters_cache_minutes`، `data.import_max_kb`، والتاب الجديدة **`orders`** (`max_lines`، `max_line_quantity`) و `jobs.timezone` (قايمة مناطق زمنية). حدود اتغيّرت: `messaging.otp.verified_for_days` 1–365، `data.import_max_rows` 100–10000، وأحجام الصور محدودة بالسيرفر. والفحص المشترك `auto_deliver_after_days` ≥ `alert_after_days` (`422`). الجداول في قسم 9.

**في `types.ts` و `api-client.ts`:** `AdminOrder` (`phone_proven`، `delivered_automatically`)، `AdminOrderInput` (`use_credit`)، `HeldReason` (`resubmitted`)، `AdminReviewReport` (`trusted`)، `ReviewReportInput` (`tracking_token`)، `CommissionLineMeta`، `OverageLineMeta`، `PlanFeeLineMeta`، `AddonLineMeta`، `HealthStatus`، `SchedulerSummary`، `OrdersPlatformSettings`، والمفاتيح الجديدة في `BillingSettings` و `AccountsPlatformSettings` و `MessagingPlatformSettings` و `CatalogPlatformSettings` و `DataPlatformSettings` و `JobsPlatformSettings` (`timezone`)، والأكواد `review_sign_in_required` و `order_status_changed` و `email_not_sent`. وفي الـ client: `health()`.

---

## 16. قرارات المالك — الدفعة الأولى

المالك قرر يوم 20 نوفمبر يطبّق كل التوصيات اللي كانت مفتوحة في قسم 22.4 من سجل القرارات. الدفعة الأولى اتبنت: **18 endpoint جديد** (الإجمالي بقى 182)، صلاحية متجر جديدة (`payments`، فبقوا 11)، حقول جديدة، وإعدادات جديدة. أغلبها مكتوب برضه في مكانه (أقسام 2 و 3 و 4 و 5.6 و 5.7 و 6 و 9 و 14)؛ هنا الشاشات والتدفقات كاملة. الدفعة التانية **اتبنت** هي كمان: قسم 17.

**القاعدة اللي جت مع القرارات دي:** كل حقل صريح و**موجود دايمًا** في الرد (حتى لو صفر أو `null`)، وكل تغيير بيتسجّل (مين، إمتى، إزاي، وليه). ابني الشاشات على إن الحقول الجديدة موجودة دايمًا، واعرض الصفر صفر.

### 16.1 الجديد في سطور

| الموضوع | الـ API | الشاشة |
|---|---|---|
| فلوس الطلب | `GET/POST /admin/orders/{id}/payments` و `…/payments/{paymentId}/reverse`؛ صلاحية `payments` | جدول "الفلوس" في صفحة الطلب (16.2) |
| الردود المتأخرة | `refunds_overdue` في الرئيسية، و `?refund_status=` و `?refund_overdue=1` | كارت + فلتر (16.3) |
| إيقاف عضو الفريق | `DELETE /admin/staff/{id}` بقى إيقاف، و `POST …/reactivate` | badge "موقوف" + زرار "رجّعه" (16.4) |
| المخزون | `stock_adjustment`، أو `stock_quantity` + `expected_stock_quantity` | خانة "+ / −" ونافذة "المخزون اتغيّر" (16.5) |
| المرتجع والحد الشهري | `409 return_window_passed`؛ و `402 order_limit_reached` على التأكيد | رسايل (16.6) |
| ديون العميل | `credit_debt` و `points_debt`؛ و `debt_change` و `debt_after` في الكشف | سطر "عليه" في ملف العميل (16.7) |
| حدود الواجهة | هيدر `X-Device-Id` | ولّده مرة واحدة واحفظه (16.8) |
| الدخول بخطوتين | `/auth/2fa/*` و `/platform/auth/2fa/*` و `/platform/admins/{id}/2fa/reset` | شاشات التفعيل والكود (16.9) |
| دفع فواتير المنصة | `pay` بالمبلغ، و `…/payments/{paymentId}/reverse` | نافذة الدفعة وجدول الدفعات (16.10) |
| فوترة المتجر من المنصة | `reason` وصلاحية `billing`، و `billing_changes`، و `order_limit_policy_ends_at` | خانة "السبب" وسجل الفوترة (16.11) |
| تقليل الباقة | `confirm` و `dry_run` و `409 confirmation_required` | نافذة "الأثر" (16.12) |
| صحة المتاجر | `GET /platform/reports/stores` | شاشة تقرير (16.13) |
| إعدادات المنصة | `dry_run` و `GET /platform/settings/history` | معاينة قبل الحفظ وسجل (16.14) |

### 16.2 فلوس الطلب: المستلم والمردود

كل مبلغ التاجر استلمه على الطلب أو ردّه للعميل بقى **سطر في سجل** بالمبلغ والطريقة والمرجع ومين سجّله وإمتى. السطر **ما بيتعدّلش ولا بيتمسح**: الغلط بيتصلّح بسطر "عكس" بسبب. أرقام الطلب (`prepaid_amount`، `refund_due_amount`، `refunded_amount`، `refund_status`، `payment_status`) بتمشي ورا السجل لوحدها.

| Method | Path | الصلاحية | Body ← الرد |
|---|---|---|---|
| GET | `/admin/orders/{id}/payments` | `orders` | ← `{ order, payments }` |
| POST | `/admin/orders/{id}/payments` | `orders` **و** `payments` | `{ kind: "received" \| "refunded", amount, method, reference?, note? }` ← `201 { payment, order, payments }` |
| POST | `/admin/orders/{id}/payments/{paymentId}/reverse` | `orders` **و** `payments` | `{ reason }` (لحد 500 حرف) ← `201 { payment, order, payments }` |

- `order` = `{ id, number, total_amount, credit_amount, prepaid_amount, due_amount, payment_status, refund_due_amount, refunded_amount, refund_outstanding_amount, refund_status }`: حدّث ملخص الطلب منه بعد كل تسجيل.
- `amount` بأصغر وحدة وأكبر من صفر. `method` إجباري: نفس قايمة `prepaid_method` (`instapay` · `wallet` · `bank_transfer` · `cash` · `card` · `other`). `reference` لحد 120 حرف، و `note` لحد 500.
- **السطر (`OrderPayment`):** `{ id, kind, amount, method, reference, note, on_delivery, reverses_id, reason, reversed, reversed_by_payment_id, recorded_by: { id, name }, at }`. `on_delivery: true` = اتحصّل عند الباب لما شخص علّم الطلب "تم التسليم". `recorded_by.name` = اسم الموظف وقت التسجيل، أو `"system"` (السيستم) أو `"migrated"` (اتنقل من البيانات القديمة).
- **`received` (استلام):** بس والطلب `pending` / `confirmed` / `processing` (وإلا `409 payment_not_allowed` ومعاه `errors.status`)، وبحد أقصى `due_amount` (وإلا `422 payment_exceeds_due` ومعاه `errors.due_amount`). بيقلّل `due_amount`، ولما يوصل صفر الطلب بيبقى `paid`. ومن 22 نوفمبر كمان على طلب `delivered` طول ما `due_amount` أكبر من صفر (الفلوس بعد التسليم التلقائي)، و `payment_not_allowed` بقى فيه `errors.due_amount` كمان: قسم 21.2.
- **`refunded` (رد):** بحد أقصى `refund_outstanding_amount` (وإلا `422 refund_exceeds_due` ومعاه `errors.refund_outstanding_amount`)؛ يعني عمليًا على طلب ملغي أو مرتجع لسه عليه فلوس بس.
- **العكس:** سطر `reversed` بنفس المبلغ بيشاور على الأصلي (`reverses_id`) ومعاه السبب، والأصلي بيبقى `reversed: true`. سطر اتعكس قبل كده ← `409 payment_already_reversed`. سطر عكس، أو استلام على طلب اتسلّم، أو استلام لو اتعكس المردود هيبقى أكبر من المستلم ← `409 payment_not_reversible` (في الأخيرة اعكس الرد الأول). ومن 22 نوفمبر كمان السطر اللي طريقته `exchange` (قسم 21.2).
- **صفحة الطلب — جدول "الفلوس":** لكل سطر: التاريخ، النوع (الأسماء في 16.15)، المبلغ (`dir="ltr"`)، الطريقة، المرجع، مين سجّله، والملاحظة أو السبب. السطر المعكوس بخط مشطوب وجنبه "اتعكس". تحت الجدول: "استلمت مقدمًا X · مطلوب تحصيله Y"، وفي الطلب الملغي أو المرتجع: "مطلوب رده X · اترد Y · باقي Z" ومعاه badge `refund_status`.
- **الأزرار (لأصحاب `payments` بس):** "سجّل فلوس استلمتها" (لحد الشحن، والمبلغ الافتراضي `due_amount`)، "سجّل رد للعميل" (لما `refund_outstanding_amount` > 0، وهو الافتراضي)، و"اعكس" على كل سطر مش معكوس ومش عكس (نافذة فيها السبب إجباري: "اكتب ليه بتعكس السطر ده"). من غير `payments` الجدول للقراءة بس.
- **الدفع عند الاستلام:** لما **شخص** يعلّم الطلب "تم التسليم"، السيستم بيسجّل سطر `received` بـ `on_delivery: true` و `method: "cash"` بالمبلغ اللي كان فاضل. التسليم التلقائي ما بيسجّلش حاجة (محدش أكّد إن الفلوس اتحصّلت).
- **الإلغاء أو الإرجاع:** `refund_due_amount` = كل اللي اتستلم ومش معكوس، و `refund_status` بيبقى `due`؛ ومع الردود بيبقى `partly_refunded` ثم `refunded`.
- **فورم الطلب** (`prepaid_*` في الإنشاء والتعديل) لسه شغّال، بس محتاج `payments` وبيكتب سطور (قسم 4). البيانات القديمة اتنقلت: سطر `received` لكل عربون قديم، وسطر عند الباب لكل طلب اتسلّم بإيد شخص (`recorded_by.name: "migrated"`).
- **كل حقل جديد موجود دايمًا** في `AdminOrder`: `refunded_amount` (0)، `refund_outstanding_amount` (0)، `refund_status` (`none`)، و `confirmed_at` و `delivered_at` (`null` لو ما حصلش). و `timeline[]` بقى فيه `user_id` و `user_name` (اسم الموظف وقتها؛ `null` = مش موظف)، و `by` بقى بنفس الاسم ده.

### 16.3 الردود المتأخرة

- الرئيسية: `refunds_overdue` (عدد) و `refund_overdue_days` (الإعداد). كارت أحمر لو أكبر من صفر ← `GET /admin/orders?refund_overdue=1`.
- "متأخر" = `refund_status` بـ `due` أو `partly_refunded`، والطلب اتلغى أو اترجع من أكتر من `settings.orders.refund_overdue_days` يوم (الافتراضي 3، 1–60، التاجر بيغيّره من إعدادات الطلبات).
- فلاتر قايمة الطلبات: `?refund_status=none|due|partly_refunded|refunded` و `?refund_overdue=1`. اعمل تاب "مطلوب رده" (`refund_status=due`) جنب "محتاج قفل".

### 16.4 إيقاف عضو الفريق بدل حذفه

- `DELETE /admin/staff/{id}` بقى **إيقاف**: بيخرّجه من كل أجهزته، بيشيل أدواره وصلاحياته، بيفضّي مكانه في حد الباقة، والحساب بيفضل (اسمه بيفضل على كل اللي عمله). الرد `User` بـ `status: "disabled"` و `disabled_at`. تكراره على عضو موقوف ما بيغيّرش حاجة.
- الزرار اسمه "إيقاف" مش "حذف"، والتأكيد: "هيخرج من كل أجهزته وما يقدرش يدخل. اسمه هيفضل على الطلبات والعمليات اللي عملها. تقدر ترجّعه بعدين."
- `GET /admin/staff` بيرجّع الموقوفين كمان: badge رمادي "موقوف من {disabled_at}" وزرار "رجّعه".
- `POST /admin/staff/{id}/reactivate`: بيرجع `active` **من غير أدوار ولا صلاحيات** (زي عضو جديد) — افتح فورم التعديل بعدها على طول. لو الباقة مليانة ← `402 plan_limit_reached` (`entitlement: "max_staff"`).
- الموقوف لو دخل بكلمة مرور صح ← `403 account_disabled`: "حسابك موقوف. كلّم صاحب المتجر." (`user.status` موجود دايمًا: `active` أو `disabled`.)

### 16.5 تعديل المخزون من غير ما يضيع بيع

في `PATCH /admin/products/{id}` (ونفس الكلام لكل variant موجود جوه `variants[]` بالـ `id` بتاعه)، المخزون **المتتبّع** بيتغيّر بطريقتين بس:

| الطريقة | تبعت | إمتى | الأخطاء |
|---|---|---|---|
| **تعديل بالفرق** (الأفضل) | `stock_adjustment` (+5 وصل، −2 تالف؛ مش صفر) | بضاعة وصلت، تالف، فرق جرد | `409 stock_insufficient` لو هينزل تحت الصفر (`errors.current_stock_quantity`)؛ على مخزون مش متتبّع ← `422` |
| **رقم جديد** | `stock_quantity` + `expected_stock_quantity` (الرقم اللي كان قدام التاجر لما فتح الفورم) | جرد كامل | `409 stock_changed` لو الرقم اتغيّر من ساعتها (طلب جه، أو حد تاني عدّل)، ومعاه `errors.current_stock_quantity` |

- `stock_quantity` لوحده على مخزون متتبّع ← `422` على `stock_quantity` (إلا لو نفس الرقم الحالي: مفيش تغيير). على مخزون **مش** متتبّع، رقم لوحده بيبدأ التتبّع. والاتنين مع بعض (`stock_adjustment` و `stock_quantity`) ← `422`. ولإيقاف التتبّع: `stock_quantity: null` مع `expected_stock_quantity`.
- variant جديد (من غير `id`) بيبدأ من `stock_quantity` بس.
- **في الشاشة:** خانة "+ / −" جنب المخزون (الافتراضي)، واختيار "جرد: اكتب الرقم الصح" بيبعت `stock_quantity` و `expected_stock_quantity` = الرقم اللي كان معروض. على `409 stock_changed`: نافذة "المخزون اتغيّر وانت بتعدّل: بقى {current_stock_quantity}. تحب تخليه {الرقم الجديد}؟"، والتأكيد بيبعت تاني بـ `expected_stock_quantity` = الرقم الحالي. على `stock_insufficient`: "المخزون دلوقتي {current_stock_quantity} بس".

### 16.6 مهلة المرتجع وعدّ الطلبات في الحد الشهري

- **المرتجع بعد التسليم** مسموح لحد `billing.return_window_days` يوم من `delivered_at` (إعداد منصة، الافتراضي 30؛ ومن الدفعة التانية بيوصل اللوحة في `store.return_window_days`). بعدها `returned` ← `409 return_window_passed` ومعاه `{ delivered_at, return_window_days, window_closed_at }`: "عدّت مهلة المرتجع ({return_window_days} يوم من التسليم؛ خلصت يوم {window_closed_at})". سيب زرار "مرتجع" ظاهر واعتمد على الرد.
- **الحد الشهري بيعدّ الطلبات اللي اتأكدت** في الدورة (`confirmed_at`)، مش اللي اتعملت: المعلّق عمره ما بيتعدّ، والملغي أو المرتجع قبل فاتورة دورته ما بيتعدّش. `order_limit.counting_rule_text` في "باقتي" بيشرح القاعدة.
- تحت سياسة `block_storefront` (طلبات الواجهة) أو `block_all` (أي طلب)، **تأكيد** طلب بعد ما الدورة توصل الحد ← `402 order_limit_reached` ومعاه `{ limit, used, policy }`: نفس نافذة "خلّصت طلبات باقتك" (قسم 5.7). وإيميلات التنبيه والوصول للحد بقت بتتبعت ساعة التأكيد.

### 16.7 ديون العميل (رصيد ونقط)

- لما حاجة لازم تتسحب من العميل (نقط طلب رجع أو اتلغى، مكافأة إحالة اتسحبت، مكافأة تقييم اتسحبت، إحالة لنفسه بعد دمج) وهو صرفها خلاص: اللي يتسحب من الرصيد بيتسحب، والباقي **بيتسجّل دين** بدل ما يضيع. أي رصيد أو نقط تتضاف بعد كده بتسدّد الدين الأول.
- `Customer.credit_debt` (بأصغر وحدة) و `Customer.points_debt` (نقط): موجودين دايمًا، 0 = مفيش. في ملف العميل جنب الرصيد: "عليه {credit_debt}" / "عليه {points_debt} نقطة" بلون التحذير لو أكبر من صفر، وتلميح "هيتخصم من أول رصيد أو نقط تتضاف له".
- سطر الكشف: `debt_change` (موجب = دين اتسجّل، سالب = اتسدّد) و `debt_after`. السببين الجداد `debt_recorded` و `debt_settled` (الأسماء في 16.15). سطر `debt_settled` بييجي على طول بعد الإضافة، وبالسالب في `amount` / `points`.
- رد `POST /admin/customers/{id}/credit` بقى فيه `credit_debt`، و `…/points` فيه `points_debt`. ودمج عميلين بينقل الديون.

### 16.8 واجهة المتجر: `X-Device-Id` والحدود الجديدة

- أول مرة الواجهة تفتح: ولّد معرّف عشوائي (مثلًا `crypto.randomUUID()`، 36 حرف) واحفظه في `localStorage` (واحد للجهاز). ابعته في `X-Device-Id` مع **كل** نداء `/storefront/*`. ما تولّدوش من جديد مع كل زيارة، وما تبنيهوش من بيانات العميل.
- الشكل: 16–128 حرف من حروف إنجليزي وأرقام و `-` `_`. أي شكل تاني (أو من غيره) = الحدود بتتعد على عنوان الـ IP زي الأول، ومن غير أي خطأ.
- الحدود في الدقيقة (إعدادات منصة `limits.*`، لكل متجر): الطلبات 20 لكل جهاز و 10 لكل رقم و 100 لكل عنوان؛ أكواد التأكيد 3 لكل جهاز و 3 لكل رقم و 15 لكل عنوان؛ التسجيل والدخول وفحص الكود 20 لكل جهاز و 10 لكل رقم و 100 لكل عنوان؛ التقييمات 30 لكل جهاز و 150 لكل عنوان. الرقم بيتقري من الـ body (`customer.phone` في الطلب، و `phone` في الأكواد والدخول) بأي شكل اتكتب.
- بعد الحد ← `429 too_many_requests` زي الأول. مفيش أكواد أخطاء جديدة هنا؛ بس عملاء كتير على نفس شبكة الموبايل ما بقوش بيتقفلوا مع بعض.

### 16.9 الدخول بخطوتين (لوحة التاجر ولوحة المنصة)

كود من 6 أرقام من تطبيق Authenticator (TOTP، بيتغيّر كل 30 ثانية) بعد كلمة المرور، وأكواد استرداد للطوارئ. **للتاجر وفريقه اختياري**؛ **ولمسؤولين المنصة إجباري** طول ما `accounts.platform_two_factor_required` شغّال (الافتراضي). نفس المسارات في اللوحتين: `/auth/2fa/*` للتاجر، و `/platform/auth/2fa/*` للمنصة.

| Method | Path | Body | الرد |
|---|---|---|---|
| POST | `…/2fa/setup` | — | `{ secret, otpauth_uri, status: "pending", two_factor }` |
| POST | `…/2fa/confirm` | `{ code }` | `{ recovery_codes: string[], two_factor }` — **بتظهر مرة واحدة بس** |
| POST | `…/2fa/verify` (من غير token) | `{ challenge, code }` أو `{ challenge, recovery_code }` | `Session` / `PlatformSession` |
| POST | `…/2fa/disable` | `{ password, code }` أو `{ password, recovery_code }` | `{ two_factor }` |
| POST | `…/2fa/recovery-codes` | `{ password, code }` أو `{ password, recovery_code }` | `{ recovery_codes, two_factor }` (القديمة بتبطل) |

`two_factor` = `{ enabled, status: "disabled" | "pending" | "active", confirmed_at, recovery_codes_left }` — موجود دايمًا في `GET /auth/me` (جنب `user` و `store`)، وفي `GET /platform/auth/me`، ولكل مسؤول في `/platform/admins`.

**الشاشات:**

1. **حسابي ← الأمان:** الحالة من `two_factor`. "مش مفعّل": زرار "فعّل الدخول بخطوتين". "مفعّل": تاريخ التفعيل، و"باقي {recovery_codes_left} كود استرداد" (تحذير لو 2 أو أقل)، وزرارين "أكواد استرداد جديدة" و "اقفل الدخول بخطوتين" (الاتنين بنافذة كلمة المرور + كود).
2. **التفعيل:** `setup` ← اعرض QR من `otpauth_uri` (ارسمه في الفرونت بأي مكتبة QR) وتحته `secret` للكتابة باليد، وخانة "اكتب الكود اللي ظاهر في التطبيق" ← `confirm`. كود غلط ← `422 invalid_two_factor_code`: "الكود مش صح. اتأكد إن ساعة موبايلك مظبوطة وجرّب أحدث كود". `setup` تاني قبل التأكيد بيبدّل السر (امسح الـ QR القديم).
3. **أكواد الاسترداد:** بعد `confirm` (و `recovery-codes`) اعرض الأكواد (8 افتراضيًا، شكلها `abcde-12345`) مرة واحدة مع "انسخ" و "نزّل" وتحذير "مش هتشوفهم تاني. كل كود بيشتغل مرة واحدة". ما تقفلش الشاشة غير بعد checkbox "حفظتهم".
4. **الدخول:** `login` ← لو `two_factor_required: true` افتح شاشة "اكتب الكود من تطبيق الـ Authenticator" (عدّاد لحد `challenge_expires_at`، 5 دقايق افتراضيًا) ومعاها رابط "استخدم كود استرداد" ← `2fa/verify`. خزّن الـ `challenge` في الذاكرة بس. كود غلط ← `401 invalid_two_factor_code` (بيتحسب في قفل الدخول، وبعد كتير ← `429 too_many_attempts`)؛ و `401 two_factor_challenge_expired` ← ارجع لكلمة المرور: "الوقت خلص، ادخل تاني".
5. **المنصة — إجباري:** لو رد الدخول فيه `two_factor_setup_required: true`، الـ token ده بيوصل لـ `auth/me` و `auth/logout` و `auth/2fa/setup` و `auth/2fa/confirm` بس (غيرهم ← `403 two_factor_setup_required`): ودّيه على طول لشاشة التفعيل من غير القايمة الجانبية، وبعد `confirm` كمّل للوحة بنفس الـ token. وزرار "اقفل" ما يظهرش (`409 two_factor_required_by_platform`).
6. **المسؤول العام — إعادة ضبط مسؤول تاني:** في شاشة المسؤولين زرار "إعادة ضبط الخطوتين" ← نافذة بالسبب (إجباري 3–500) ← `POST /platform/admins/{id}/2fa/reset` ← المسؤول بعد التعديل (`two_factor.status: "disabled"`). اكتب في النافذة: "هيخرج من كل أجهزته، ولو المنصة طالبة الخطوتين هيفعّلها تاني أول ما يدخل".

| الكود | HTTP | إمتى | اعرض |
|---|---|---|---|
| `invalid_two_factor_code` | 401 (الدخول) / 422 (التفعيل، القفل، الأكواد الجديدة) | كود غلط، أو اتستخدم قبل كده، أو كود استرداد اتستخدم | "الكود مش صح" تحت الخانة |
| `two_factor_challenge_expired` | 401 | الـ challenge خلص أو اتستخدم (من 22 نوفمبر كمان: أكواد غلط كتير، كلمة مرور جديدة، خروج من كل الأجهزة، حساب اتعطّل: 21.3) | ارجع لكلمة المرور |
| `invalid_credentials` | 422 | كلمة المرور غلط في القفل أو الأكواد الجديدة (`errors.password`) | تحت الخانة |
| `two_factor_already_enabled` | 409 | `setup` وهو مفعّل | حدّث الحالة |
| `two_factor_not_pending` | 409 | `confirm` من غير `setup` (أو وهو مفعّل) | ابدأ التفعيل من الأول |
| `two_factor_not_enabled` | 409 | أكواد استرداد جديدة وهو مش مفعّل | حدّث الحالة |
| `two_factor_setup_required` · `two_factor_required_by_platform` | 403 · 409 | (المنصة) شوف رقم 5 فوق | — |
| `account_disabled` | 403 | الحساب اتوقف بين الخطوتين | زي الدخول |

### 16.10 لوحة المنصة: دفع الفواتير

- **نافذة "تأكيد دفعة"** (`billing`): المبلغ **إجباري** (الافتراضي `balance_amount`؛ ولو `claim.amount_stated` اعرض "التاجر قال إنه حوّل {claim.amount}")، الطريقة، المرجع (الافتراضي مرجع بلاغ التاجر)، وملاحظة ← `POST …/invoices/{invoiceId}/pay`.
- أكبر من `balance_amount` ← `422 payment_exceeds_balance` ومعاه `errors.balance_amount`. أقل ← الفاتورة `partly_paid` والباقي في `balance_amount`؛ **الدفع الكامل بس** هو اللي بيقفل الفاتورة ويبدأ الترقية ويرجّع الباقة ويفتح المتجر الموقوف. فاتورة ترقية مدفوع جزء منها بتتعامل كإنها متبلّغ عنها (ما بتسقطش لوحدها، والتاجر ما يقدرش يلغيها).
- **مرجع متكرر:** لو المرجع على دفعة تانية (أي متجر، أي فاتورة، ومش معكوسة) ← `409 duplicate_payment_reference` ومعاه `{ reference, used_on: [{ store_id, invoice_id, invoice_number, payment_id }] }`: نافذة "المرجع ده اتسجّل قبل كده على فاتورة {invoice_number}. اتأكد إنه مش نفس التحويل." وزرار "سجّلها برضه" بيبعت نفس الطلب بـ `confirm_duplicate: true` (وبيتسجّل على الدفعة `duplicate_reference_confirmed` و `duplicate_of`).
- **جدول الدفعات** من `invoice.payments[]`: `{ id, kind: received|reversed, amount, effect_amount, method, reference, note, reversed_payment_id, reason, is_reversed, reversed_by_payment_id, duplicate_reference_confirmed, duplicate_of, recorded_by: { type, id, name }, at }`. وفوقه "مدفوع {paid_amount} من {total_amount} — الباقي {balance_amount}".
- **عكس دفعة** (`billing`): زرار "اعكس" على كل دفعة `received` مش معكوسة ← نافذة بالسبب (3–500) ← `POST …/invoices/{invoiceId}/payments/{paymentId}/reverse`. الفاتورة بترجع `open` أو `partly_paid`، ووضع المتجر بيتحسب تاني (ولو ميعادها عدّى، المهلة بتبدأ من وقت العكس). عكس ترقية اتدفعت **ما بيرجّعش الباقة**: الفاتورة بتبقى دين عادي. دفعة اتعكست، أو سطر عكس، أو (من المرحلة (د) للثيمات) فاتورة رجع عليها فلوس ← `409 payment_not_reversible`؛ فاتورة معدومة ← `409 invoice_not_open`.
- **الإعدام:** فاتورة عليها فلوس (`paid_amount` > 0) ← `409 invoice_has_payments` ومعاه `errors.paid_amount`: "اعكس الدفعات الأول، أو سجّل الباقي".
- قايمة البلاغات (`?payment_claimed=1`): `claimed_invoices[]` فيها كمان `status` و `paid_amount` و `balance_amount` و `claimed_amount`. والدفعة الجزئية بتقفل بلاغ التاجر.

### 16.11 لوحة المنصة: تغيير اللي المتجر بيدفع عليه

- في `PATCH /platform/stores/{id}`، تغيير `plan` أو `paid_through` أو `trial_ends_at` أو `refresh_terms: true` محتاج صلاحية **`billing`** (من غيرها ← `403 forbidden` ومعاه `errors.requires: ["billing"]` و `errors.fields`) **و** `reason` (3–300؛ من غيره ← `422` على `reason`). قيمة مبعوتة زي ما هي = مش تغيير ومش محتاجة حاجة.
- في الفورم: خانة "السبب" تظهر وتبقى إجبارية أول ما أي خانة من الأربعة تتغيّر، والخانات دي مقفولة للي معهوش `billing` ("محتاجة صلاحية الفواتير").
- كل تغيير بيتسجّل في `billing_changes[]` في تفاصيل المتجر (الأحدث أولًا، لحد 200): `{ id, field: plan|terms|paid_through|trial_ends_at, from, to, reason, admin: { id, name }, at }` (`terms`: من `as_taken` لـ `as_priced_today`). اعمل تاب "سجل الفوترة" فيه جدول.
- **نهاية سياسة حد الطلبات:** `order_limit_policy_ends_at` (تاريخ في المستقبل، وإلا `422`) مع `order_limit_policy`، أو لوحده لو المتجر عنده سياسة خاصة (من غيرها ← `422`). بعد التاريخ شروط الباقة بترجع لوحدها. `order_limit` في التفاصيل والقايمة: `{ policy, store_override, ends_at, open_ended, store_override_expired, expired_override: { policy, ended_at } | null }`.

### 16.12 لوحة المنصة: تغيير باقة بيقلّل اللي المتاجر بتاخده

- `PATCH /platform/admin/plans/{id}` اللي بيقلّل حد أو بيقفل ميزة لباقة عليها متاجر (أو باقة التجربة وفيه متاجر في التجربة) ← `409 confirmation_required` ومعاه `errors.impact`، ومفيش حاجة بتتحفظ. بعد ما تعرض الأثر ابعت نفس الطلب بـ `confirm: true`.
- **معاينة من غير حفظ:** نفس الطلب بـ `dry_run: true` ← `200 { dry_run: true, saved: false, impact }` (حتى لو مفيش تقليل). استخدمه لزرار "شوف الأثر" قبل الحفظ.
- `impact` = `{ plan_key, stores_on_plan, is_trial_plan, stores_on_trial_of_plan, stores_affected, requires_confirmation, changes[] }`، وكل `change` = `{ key, type: feature|limit, change: feature_off|limit_lowered, from, to, measure, stores_above_new_limit, stores_using_feature, usage_rule, stores_kept_by_addon_or_override }`.
- **النافذة:** "التعديل ده هيوصل {stores_affected} متجر فورًا"، وجدول لكل مفتاح: الاسم (من `/platform/entitlements`)، من ← لـ، و"{stores_above_new_limit} متجر فوق الحد الجديد" أو "{stores_using_feature} متجر بيستخدم الميزة" (`usage_rule`: `setting` = مفعّلها في إعداداته، `records` = عنده بيانات بتعتمد عليها، `has_feature` = كل اللي عنده الميزة)، و"{stores_kept_by_addon_or_override} متجر محمي بإضافة أو استثناء". زرارين "إلغاء" و "أكّد التغيير" (`confirm: true`).

### 16.13 لوحة المنصة: صحة المتاجر

`GET /platform/reports/stores` (`stores.view`): `from` و `to` (تواريخ، إجباريين، والمدة لحد `store_health.max_range_days`) · `sort` (`orders` الافتراضي، `cancelled_rate`، `returned_rate`، `returned_after_delivery_rate`، `shipping_override_rate`، `commission_earned_amount`، `commission_reversed_amount`، `name`) · `direction` (`asc` / `desc`، الافتراضي `desc`) · `flagged_only` · `page` · `per_page` (لحد 100).

- كل صف: `store { id, name, slug, status, plan, currency }`، `orders` (اتعملت في المدة)، `delivered_orders`، `cancelled_orders`، `returned_orders`، `returned_after_delivery_orders`، `shipping_override_orders` (توصيل فوق سعر المتجر العادي)، `commission { currency, earned_amount, reversed_amount, net_amount }`، `rates`، `flagged`، `flags[]`، `counts_toward_flags`.
- `rates.{cancelled_rate|returned_rate|returned_after_delivery_rate|shipping_override_rate}` = `{ percent, platform_average_percent, threshold_percent, times_average, flagged }`. النسبة من الطلبات اللي اتعملت في المدة. بتتعلّم لما تعدّي متوسط المنصة × `store_health.anomaly_factor_percent`% (200 = الضعف)، وبس لو المتجر عنده `store_health.min_orders` طلب على الأقل (`counts_toward_flags`).
- `meta`: الصفحات، و `from` و `to` و `sort` و `direction`، و `rate_base: "orders_placed_in_range"`، و `platform { stores, orders, average_percent }`، و `settings { anomaly_factor_percent, min_orders, max_range_days }`.
- **الشاشة:** اختيار المدة (مثلًا آخر 30 يوم)، كروت متوسط المنصة، وجدول بأعمدة النسب (الخلية المتعلّمة حمرا ومعاها "×{times_average} من المتوسط")، و switch "المتعلّم بس". المتجر اللي `counts_toward_flags: false` جنبه "طلبات قليلة للحكم". مدة أطول من الحد ← `422` على `to`.
- **مجموعة إعدادات `store_health`** (صلاحية `settings`، تاب جديد): `anomaly_factor_percent` (200، 110–1000)، `min_orders` (20، 1–100000)، `max_range_days` (366، 7–1830).

### 16.14 لوحة المنصة: معاينة الإعدادات وسجلها

- **معاينة:** `PATCH /platform/settings` بنفس الـ body + `dry_run: true` ← `{ dry_run: true, changes: [{ group, key, old, new }], impact }` ومفيش حاجة بتتحفظ. اعرضها في نافذة "راجع قبل الحفظ"، وبعدها احفظ بنفس الـ body من غير `dry_run`.
- `impact` فيه دايمًا 4 أجزاء، كل واحد فيه `evaluated` (`true` لو التغيير لمسه، وإلا أرقامه أصفار): `shipped_orders` (`next_run_at`، و `auto_deliver` و `alert` كل واحد `{ old_days, new_days, orders_old, orders_new, stores_old, stores_new }`)، `billing_standing` (`next_run_at`، و `restricted` و `suspended` كل واحد `{ old, new, stores_newly_affected[], stores_no_longer_affected[] }`)، `trial` (`stores_on_trial`، `plan {old,new}`، `days {old,new}`، `stores_affected_now`، `applies_to_new_stores_only`)، و `manual_transfer` (`changes[]`).
- **النافذة:** "التشغيل الجاي ({next_run_at}): {orders_new} طلب هيتقفل تلقائيًا بدل {orders_old}"، "{restricted.new} متجر هينزل للباقة الافتراضية"، وأسماء المتاجر اللي هتتأثر جديد؛ ولو حسابات التحويل اتغيّرت: "كل التجار هيشوفوا الحسابات الجديدة على فواتيرهم".
- **السجل:** `GET /platform/settings/history` (`settings`) — `?group=` و `?key=` (زي `shipped_orders.auto_deliver_after_days`) و `?admin_id=` و `?per_page=` (لحد 100، الافتراضي 30) ← قايمة بصفحات من الأحدث: `{ id, group, key, old_value, new_value, admin_id, admin_name, changed_at }` (ومن بعدها كمان `reason`، ومن 25 نوفمبر `details`: قسم 26.3). اعمل تاب "سجل التغييرات" في شاشة الإعدادات.
- أي تغيير في مجموعة `billing` (ومنها حسابات التحويل) بيوصل إيميل لكل مسؤول عام شغّال.

### 16.15 الأسماء بالعربي

| القيمة | الاسم | خلفية / نص |
|---|---|---|
| `refund_status: none` | — (ما تعرضش حاجة) | — |
| `refund_status: due` | مطلوب رده | `#FBE3D6` / `#8A3A0E` |
| `refund_status: partly_refunded` | اترد جزء | `#FDF0D5` / `#7A4A00` |
| `refund_status: refunded` | اترد بالكامل | `#DDF2E3` / `#17603A` |
| `kind: received` (فلوس الطلب) | مستلم (ولو `on_delivery`: "اتحصّل عند الباب") | — |
| `kind: refunded` | اترد للعميل | — |
| `kind: reversed` | عكس سطر (+ السبب) | — |
| `status: active` · `disabled` (الفريق) | شغّال · موقوف | `disabled`: `#ECEEED` / `#48524F` |
| `invoice.status: open` · `partly_paid` · `paid` · `void` | مفتوحة · مدفوع جزء منها · مدفوعة · معدومة | `partly_paid`: `#FDF0D5` / `#7A4A00` |
| دفعة الفاتورة `kind: received` · `reversed` | دفعة اتأكدت · دفعة اتعكست | — |
| `two_factor.status: disabled` · `pending` · `active` | مش مفعّل · لسه بيتفعّل · مفعّل | `active`: `#DDF2E3` / `#17603A` |
| `reason: debt_recorded` · `debt_settled` (الكشف) | دين اتسجّل · سداد دين | — |
| `billing_changes.field: plan` · `terms` · `paid_through` · `trial_ends_at` | الباقة · أسعار الباقة · مدفوع لحد · نهاية التجربة | — |
| `cancelled_rate` · `returned_rate` · `returned_after_delivery_rate` · `shipping_override_rate` | نسبة الإلغاء · نسبة المرتجع · المرتجع بعد التسليم · توصيل فوق السعر العادي | المتعلّم: `#FBDADA` / `#8E1B1B` |
| `change: feature_off` · `limit_lowered` (أثر الباقة) | ميزة هتتقفل · حد هيقل | — |

### 16.16 في `types.ts` و `api-client.ts`

**الأنواع الجديدة:** `RefundStatus`, `OrderPaymentKind`, `OrderPayment`, `OrderMoneySummary`, `OrderMoney`, `OrderPaymentRecorded`, `OrderPaymentInput`, `StockChangedErrors`, `ReturnWindowPassedErrors`, `UserStatus`, `TwoFactorStatus`, `TwoFactorSummary`, `TwoFactorChallenge`, `LoginResult`, `AuthMe`, `TwoFactorSetup`, `TwoFactorRecoveryCodes`, `TwoFactorCodeInput`, `PlatformTwoFactorChallenge`, `PlatformLoginResult`, `InvoiceStatus`, `InvoicePayment`, `InvoicePaymentInput`, `DuplicatePaymentReferenceErrors`, `AllowanceUsage`, `StoreBillingChange`, `StoreOrderLimit`, `PlatformStoreUpdateInput`, `PlanImpact`, `PlanImpactChange`, `PlanDryRun`, `ConfirmationRequiredErrors`, `SettingsChange`, `SettingsImpact`, `SettingsImpactStores`, `SettingsDryRun`, `SettingsHistoryEntry`, `SettingsHistoryQuery`, `StoreHealthQuery`, `StoreHealthRateKey`, `StoreHealthRate`, `StoreHealthRow`, `StoreHealthMeta`, `StoreHealthPlatformSettings`. **حقول جديدة في:** `Permission` (`payments`)، `User`، `Session`، `AdminOrder`، `OrderTimelineEntry`، `Customer`، `LedgerEntryBase`، `CreditReason` و `PointReason`، `CreditAdjusted` و `PointsAdjusted`، `Dashboard`، `StoreSettings.orders`، `ProductInput`، `OrderLimitStatus`، `Invoice`، `ClaimedInvoice`، `CommissionLineMeta`، `OverageLineMeta`، `PlatformStore`، `PlatformStoreDetail`، `PlatformAdmin`، `PlatformSession`، `BillingSettings`، `AccountsPlatformSettings`، `LimitsPlatformSettings`، `PlatformSettings`؛ و 19 كود خطأ جديد في `ErrorCode`.

**الـ client:** `createAuthApi().login` (بيرجّع `LoginResult`) و `verifyTwoFactor`؛ `admin.me` (بيرجّع `AuthMe`)، `admin.twoFactor.*` (setup, confirm, disable, regenerateRecoveryCodes)، `admin.staff.deactivate` و `reactivate`، `admin.orders.payments` و `recordPayment` و `reversePayment`، `admin.products.adjustStock`، `admin.subscription.claimPayment` (`amount`)؛ `platform.auth.login` (بيرجّع `PlatformLoginResult`) و `verifyTwoFactor` و `twoFactor.*`، `platform.admins.resetTwoFactor`، `platform.stores.update` (`PlatformStoreUpdateInput`)، `payInvoice` (بقت تاخد `InvoicePaymentInput`) و `reverseInvoicePayment`، `platform.reports.stores`، `platform.plans.update` (`confirm`) و `previewUpdate`، `platform.settings.preview` و `history`؛ و `createStorefrontApi({ deviceId })` بيبعت `X-Device-Id` (ومعاه `getOrCreateDeviceId()` و `newDeviceId()`)؛ و `admin.staff.remove` بقت إيقاف زي `deactivate`.

---

## 17. قرارات المالك — الدفعة التانية

الدفعة التانية من قرارات 20 نوفمبر **اتبنت كلها** (العشر قرارات اللي كانت "قيد التنفيذ" في قسم 8): **26 endpoint جديد** (الإجمالي بقى 208)، حالتين جداد للمتجر (`winding_down` و `closed`)، مجموعة إعدادات منصة جديدة (`terms`، فبقوا 12)، حقول جديدة، و 26 كود خطأ جديد. أغلبها مكتوب برضه في مكانه (أقسام 2 و 3 و 4 و 5 و 5.5 و 5.7 و 6 و 7 و 9 و 14)؛ هنا الشاشات والتدفقات كاملة.

**القواعد اللي ماشية عليها:** كل حقل صريح و**موجود دايمًا** بحالة ليها اسم (`none` بدل ما الحقل يغيب)؛ كل تغيير بيتسجّل (مين بالـ id والاسم، إمتى، وليه)؛ كل رقم افتراضي إعداد ليه حدود؛ و**بيانات العميل عمرها ما بتتمسح**: الحذف بقى أرشفة في كل مكان (العناوين، العميل المدموج، طلب "امسح بياناتي").

### 17.1 الجديد في سطور

| الموضوع | الـ API | الشاشة |
|---|---|---|
| المرتجع الجزئي والاستبدال | `POST /admin/orders/{id}/returns` و `…/exchange` | نافذة "مرتجع جزء" ونافذة "استبدال" (17.2) |
| أسباب القفل | `fake_order` · `duplicate` · `exchange`؛ والسبب **إجباري** مع الإلغاء والمرتجع | نافذة السبب (17.3) |
| الكوبونات والإحالة | `max_uses_per_customer` و `first_order_only`؛ حد الإحالة الأدنى | فورم الكوبون (17.4) |
| الإجازة والمنطقة الزمنية | `settings.holiday` و `settings.timezone` | إعدادات المتجر + بانر الواجهة (17.5) |
| الزيادة عن حدود الباقة | `GET /admin/billing/over-limit` و `POST …/keep` | شاشة "اختار اللي يفضل" (17.6) |
| التجربة برقم صاحب المتجر | `POST /admin/store/owner-phone/code` و `…/verify` | كارت "أكّد رقمك وابدأ التجربة" (17.7) |
| حالات المتجر | `status`: `winding_down` · `closed`؛ `409 store_winding_down` · `410 / 403 store_closed` | بانرات (17.8) |
| شروط المنصة | `GET /platform/terms`، `accept_terms` في التسجيل، `POST /admin/store/terms/accept` | checkbox التسجيل وشاشة الموافقة (17.9) |
| قفل المتجر بطلب صاحبه | `GET · POST · DELETE /admin/store/close-request` و `…/acknowledge` | شاشة "اقفل متجري" (17.10) |
| ميزانية الرسايل | `messages` في `GET /admin/billing`، و `messaging_blocked_reason` | عدّاد الرسايل (17.11) |
| التصدير | `GET /admin/exports/orders` · `customers` · `products` | زرار "تصدير" (17.12) |
| الخصوصية من غير حذف | `/admin/privacy-requests`، `/admin/customers/{id}/privacy-*` و `consent-history`، و `/storefront/unsubscribe/{token}` | تاب "الخصوصية" وصفحة إلغاء الاشتراك (17.13) |
| العميل المدموج والعناوين | `merged*` و `archived*` في `Customer`؛ `409 customer_merged` | عرض للقراءة بس (17.14) |
| المدفوع مقدمًا ومهلة المرتجع | `422` على `prepaid_amount`؛ `store.return_window_days` | (17.15) |
| لوحة المنصة | `POST /platform/stores/{id}/owner` · `…/close` · `…/users/{userId}/2fa/reset`؛ `status_history`؛ `message_overage_amount` | (17.16) |

### 17.2 المرتجع الجزئي والاستبدال

جزء من طلب **اتسلّم** (أو كله) بيرجع من غير ما الطلب كله يبقى "مرتجع". كل مرتجع **سجل ثابت** (`returns[]` في الطلب) ما بيتعدّلش ولا بيتمسح، وكل حاجة بتتوزّع بقيمة القطع اللي رجعت.

| Method | Path | الصلاحية | Body ← الرد |
|---|---|---|---|
| POST | `/admin/orders/{id}/returns` | `orders` | `{ lines: [{ order_item_id, quantity }], reason, restock, note? }` ← `201 { return, order }` |
| POST | `/admin/orders/{id}/exchange` | `orders` (و `pricing` لو فيه خصم يدوي أو سعر توصيل) | `{ lines, restock, note?, items, shipping_amount?, manual_discount_amount?, manual_discount_reason?, shipping_address?, notes? }` ← `201 { return, difference, order, new_order }` |

- **الشروط:** الطلب لازم يكون `delivered` (غير كده ← `409 return_not_allowed` ومعاه `errors.status`؛ الطلب اللي لسه مع المندوب بيتعلّم "مرتجع" كله من زرار الحالة)، وجوه مهلة المرتجع (`409 return_window_passed` زي 16.6). `lines` من 1 لحد `orders.max_lines`، والكمية من 1 لحد `returnable_quantity` بتاع السطر؛ سطر مش في الطلب أو كمية أكبر ← `422 return_lines_invalid` ومعاه `errors.lines[]` = `{ order_item_id, reason: not_in_order | quantity, returnable_quantity? }`.
- **`reason`** إجباري في المرتجع (أي سبب قفل ما عدا `expired`؛ و `exchange` بيخلّي نوع المرتجع استبدال). **`restock`** إجباري (`true` / `false`): القطع بترجع المخزون بس في السطور اللي كانت خدت من المخزون، و `restocked_quantity` في كل سطر بيقول رجع كام فعلًا.
- **سطر الطلب** (`items[]`) بقى فيه `returned_quantity` (رجع كام) و `returnable_quantity` (لسه ممكن يرجع كام). اعرض في النافذة لكل سطر عدّاد من 0 لحد `returnable_quantity`، واخفي السطر اللي `returnable_quantity: 0`.
- **الطلب** بقى فيه `return_status` (`none` · `partial` · `full`، وكمان فلتر في القايمة `?return_status=`)، و `returned_amount` (صافي اللي رجع بعد نصيبه من الخصم)، و `exchange_for_order_id` و `exchanged_by_order_id`، و `returns[]` (في التفاصيل). المرتجع الجزئي بيسيب الطلب `delivered` وبيكتب سطر في الـ `timeline` بـ `event: "returned_partly"`؛ والمرتجع اللي بيرجّع **آخر قطعة** بيحوّل الطلب `returned` بالمسار العادي (`is_full: true`).
- **المرتجع (`OrderReturn`):** `{ id, order_id, kind: return|exchange, reason, note, restock, is_full, goods_amount, discount_amount, net_amount, refund_amount, credit_amount, credit_returned_amount, points_reclaimed, commission_reversed_amount, exchange: { order_id, applied_amount, difference: { direction, amount }, collect_amount, refund_amount }, lines[]: { order_item_id, quantity, unit_amount, goods_amount, restocked_quantity }, created_by: { id, name }, at }`.
- **الفلوس بتتوزّع بالنسبة:** `discount_amount` نصيب القطع من خصم الطلب، و `net_amount` = البضاعة − الخصم. `refund_amount` الجزء الكاش من `net_amount` بنفس نسبة اللي اتدفع كاش، **وبيتضاف لـ `refund_due_amount`** (فالطلب `delivered` ممكن يبقى عليه `refund_status: due`: سجّل الرد من جدول "الفلوس"، 16.2). `credit_amount` جزء الرصيد وبيرجع لرصيد العميل لوحده. `points_reclaimed` نقط بتتسحب (والمصروف منها بيبقى دين، 16.7). `commission_reversed_amount` نسبة المنصة اللي اترجعت. ومكافأة الإحالة بتتسحب بس مع المرتجع الكامل.
- **الاستبدال:** القطع اللي رجعت بتدفع طلب جديد بالبضاعة البديلة (`items` بنفس شكل "طلب جديد"، والعنوان من الطلب القديم لو ما اتبعتش). قيمتها بتتحط على الطلب الجديد (`exchange.applied_amount`) كسطرين في سجل الفلوس بطريقة `exchange` (رد على القديم واستلام على الجديد، والمرجع رقم الطلب التاني). `difference.direction`: `collect` = العميل يدفع `amount` على الطلب الجديد · `refund` = التاجر يرد `amount` على الطلب القديم · `none` = متساويين. الطلبين مربوطين: `exchanged_by_order_id` على القديم و `exchange_for_order_id` على الجديد، وفي الـ `timeline` سطر `exchange_created` / `exchange_placed` ومعاه `related_order_id`.
- **الشاشة:** في صفحة الطلب `delivered` (وجوه المهلة، 17.15) زرارين: "مرتجع جزء" و "استبدال". النافذة: سطور الطلب بعدّاد لكل سطر، السبب (إجباري)، "رجّعها المخزون" (switch إجباري: التاجر يختار)، وملاحظة. في الاستبدال كمان: اختيار البضاعة البديلة (نفس شاشة "طلب جديد"، وتسعيرها بـ `POST /admin/orders/quote`). بعد النجاح: "اترجع {net_amount} — مطلوب رده {refund_amount}"، وفي الاستبدال: "العميل يدفع {amount}" / "رد للعميل {amount}" / "مفيش فرق" ورابط للطلب الجديد. اعرض `returns[]` في صفحة الطلب كجدول "المرتجعات" (التاريخ، النوع، القطع، الصافي، المطلوب رده، مين).
- **في الواجهة:** `PublicOrder` فيه `return_status` و `items[].returned_quantity` و `timeline[].event`. اعرض "اترجع جزء" لما `return_status: "partial"`.
- الاستبدال بيترفض والمتجر في الإيقاف التدريجي (`409 store_winding_down`، 17.8).

### 17.3 أسباب القفل الجديدة، والسبب بقى إجباري

- `POST /admin/orders/{id}/status` بـ `cancelled` أو `returned` **من غير `reason` ← `422`** على `reason`: نافذة السبب بقت إجبارية في الـ API نفسه.
- أسباب جديدة **ما بتتحسبش على العميل**: `fake_order` (حد استخدم الرقم ده: ما بيقولش حاجة عن صاحب الرقم)، `duplicate` (نفس الطلب اتعمل مرتين)، و `exchange` (السيستم بيحطه مع الاستبدال؛ مش متاح في زرار الحالة ← `422`). الأسماء في 17.18.
- قايمة الاختيار في نافذة الإلغاء والمرتجع: `customer_changed_mind` · `customer_unreachable` · `refused_at_door` · `out_of_stock` · `merchant_error` · `fake_order` · `duplicate` · `other`. (`expired` و `exchange` بيحطهم السيستم: اعرضهم كنص بس.)
- **الـ timeline** بقى فيه `event` لكل سطر: `status_changed` (الحالة اتغيّرت) · `returned_partly` · `exchange_created` · `exchange_placed`، ومعاه `order_return_id` و `related_order_id` (`null` لو مالهمش معنى). السطور اللي مش `status_changed` بيبقى فيها `from` = `to` (الحالة ما اتغيّرتش): اعرضها بنص الـ `event` مش "من … لـ …". ومن 22 نوفمبر كمان `payment_collected` و `money_corrected` (في الداشبورد بس): قسم 21.2.

### 17.4 الكوبونات: لكل عميل وأول طلب بس، وحد الإحالة

- حقلين جداد في الكوبون (`POST` / `PATCH /admin/coupons`): `max_uses_per_customer` (0–1,000,000؛ **`0` = من غير حد** وده الافتراضي، والرد فيه كمان `max_uses_per_customer_unlimited`) و `first_order_only` (`false` افتراضيًا).
- العميل بيتعرف برقمه **والأرقام اللي اتدمجت فيه**. "أول طلب" = مالوش أي طلب غير ملغي. الاستخدام بيتعد على طلباته بالكوبون ده، من غير الملغي ولا اللي رجع قبل التسليم.
- الرفض: `422 coupon_first_order_only` (`errors.reason: "first_order_only"`) و `422 coupon_used_up_for_customer` (`errors: { reason: "used_up_for_customer", max_uses_per_customer, used }`). في الواجهة بيطلع عند **تأكيد الطلب** (الـ quote ما بيعرفش الضيف من رقمه، عشان ما يكشفش إن الرقم ده طلب قبل كده)، وللعميل الداخل بحسابه في الـ quote كمان. وفي "طلب جديد" من اللوحة بيطلع في الـ quote أول ما الرقم يتكتب.
- `starts_at` و `ends_at` بيتقروا على ساعة المتجر (`settings.timezone`) لو اتبعتوا من غير offset؛ و `ends_at` كتاريخ بس (`2026-12-31`) بيكمّل لآخر اليوم.
- **الإحالة:** الحد الأدنى لطلب الصاحب (`settings.loyalty.referrals.min_order_amount`) بقى افتراضيًا **ضعف خصم الصاحب** (10000 = 100 ج.م)، والمتاجر اللي ما حفظتهوش خدت ضعف خصمها. والحد الشهري للداعي بيتعد على شهر المتجر. وكود عميل مدموج بيترفض (`422 referral_invalid`).

### 17.5 وضع الإجازة والمنطقة الزمنية للمتجر

**المنطقة الزمنية:** `settings.timezone` (اسم منطقة، الافتراضي `Africa/Cairo`؛ اسم مش معروف ← `422`). الرئيسية (`today`، `sales_by_day`)، فلاتر `from` / `to` في الطلبات والتصدير، تواريخ الكوبونات، والحد الشهري للإحالات **كلها على يوم المتجر**. الأوقات في الردود لسه لحظات ISO-8601 بالـ offset. `GET /admin/store` و `GET /storefront/store` و `GET /admin/dashboard` بيرجّعوا `timezone`: اعرض التواريخ بيه (مش بتوقيت جهاز المستخدم). في الإعدادات: قايمة مناطق فيها بحث.

**الإجازة:** `settings.holiday` = `{ enabled, until, message: { ar, en }, stop_orders, last_ended_at }`، والتاجر بيغيّرها في أي وقت (صلاحية `settings`).

| المفتاح | المعنى | الافتراضي | الحدود |
|---|---|---|---|
| `holiday.enabled` | الإجازة شغّالة | `false` | `true` محتاج `until` |
| `holiday.until` | **تاريخ الرجوع** (يوم المتجر، `YYYY-MM-DD`): الإجازة بتخلص لوحدها **أول اليوم ده** | `null` | بعد النهارده على يوم المتجر، وإلا `422` |
| `holiday.message.ar` · `.en` | رسالة للعملاء في الواجهة | `null` | لحد 500 حرف |
| `holiday.stop_orders` | الواجهة ما تاخدش طلبات جديدة خالص طول الإجازة | `false` | — |
| `holiday.last_ended_at` | آخر إجازة خلصت إمتى (السيستم بس اللي بيكتبه؛ لو اتبعت بيتجاهل) | `null` | — |

- طول الإجازة الطلبات اللي ما اتأكدتش **ما بتتلغيش** لوحدها، ولما الإجازة تخلص (باليد أو يوم `until`) كل طلب منهم بياخد المهلة كاملة من الأول. وخلاص الإجازة لوحدها بيتسجّل في سجل العمليات (`SYSTEM holiday.ended`).
- `store.holiday` (في `GET /admin/store` و `GET /storefront/store`) = الحالة **دلوقتي**: `{ active, until, ends_at, message: { ar, en }, message_text, stop_orders }` (كلها `null` / `false` لو مش شغّالة). `message_text` بلغة الطلب.
- **الواجهة:** لو `holiday.active` اعرض بانر بـ `message_text` (أو "المتجر في إجازة لحد {until}")؛ ولو `stop_orders` اقفل زرار "تأكيد الطلب" واكتب "المتجر مش بياخد طلبات لحد {until}". الطلب برضه ← `409 store_on_holiday` ومعاه `{ until, ends_at }`. التصفح والـ quote شغّالين.
- **اللوحة:** كارت في الإعدادات: switch "إجازة"، تاريخ الرجوع (date picker بيبدأ من بكرة)، الرسالة بالعربي والإنجليزي، و switch "وقّف الطلبات الجديدة". وبانر في اللوحة طول ما `store.holiday.active`.

### 17.6 الزيادة عن حدود الباقة: اختار اللي يفضل

لما حدود المتجر تقل (التجربة خلصت، نزل لباقة أصغر، أو اتنقل للباقة الافتراضية عشان ما دفعش) وعنده أكتر من المسموح (منتجات، أعضاء فريق، حقول مخصصة)، **مفيش حاجة بتتمسح**: بتبدأ مهلة (`billing.over_limit_grace_days`، 7 أيام افتراضيًا، 0–60)، وبعدها الزيادة بتقف: المنتج `plan_status: "paused_over_limit"` (بيختفي من الواجهة وبيفضل يتعدّل في اللوحة)، العضو `status: "disabled_over_limit"` (بيخرج، ولو دخل ← `403 account_disabled` ومعاه `errors.status`)، والحقل `archived_reason: "over_limit"`. ولو المتجر ما اختارش، **الأحدث تعديلًا هو اللي بيفضل**. ولما الحد يسمح تاني كله بيرجع لوحده. صاحب المتجر بيوصله إيميل مع بداية المهلة ومع التطبيق.

| Method | Path | الصلاحية | Body ← الرد |
|---|---|---|---|
| GET | `/admin/billing/over-limit` | `settings` | ← `{ grace_days, keys, events[] }` |
| POST | `/admin/billing/over-limit/keep` | `settings` | `{ products?: uuid[], staff?: number[] }` ← `{ grace_days, keys }` |

- `keys` فيها 5 مفاتيح دايمًا: `products` · `staff` · `custom_fields.product` · `custom_fields.order` · `custom_fields.customer`. كل واحد: `{ entitlement, limit, in_play, active, over, status: none|grace|applied, started_at, deadline_at, applied_at, keep_ids, keep_source: none|merchant|automatic, choosable, stopped_ids }`.
- `events[]` (آخر 100، الأحدث أولًا، ما بيتمسحش): `{ id, key, event: grace_started|applied|restored|choice_made|resolved, limit, in_play, over, stopped_ids, restored_ids, by: { type: system|merchant, id, name }, note, at }`.
- **الاختيار** للمنتجات والفريق بس (`choosable: true`)؛ في الحقول المخصصة الأحدث هو اللي بيفضل. ابعت IDs اللي **تفضل شغّالة**، بحد أقصى `limit`. مفتاح مش فوق الحد ← `409 not_over_limit` (`errors.key`)؛ أكتر من الحد ← `422 too_many_kept` (`errors: { key, limit }`)؛ ID مش من المتجر أو مش محسوب ← `422 unknown_items` (`errors: { key, ids }`). لو المهلة خلصت الاختيار بيطبّق على طول.
- **الشاشة:** بانر في كل اللوحة طول ما فيه مفتاح `status: "grace"`: "عندك {over} فوق حد باقتك. اختار اللي يفضل قبل {deadline_at}، وإلا هيفضل الأحدث تعديلًا" + زرار "اختار" و "رقّي باقتك". صفحة الاختيار: قايمة بـ checkbox لكل عنصر، وعدّاد "{المختار} من {limit}"، والمتوقف (`stopped_ids`) عليه badge "متوقف — فوق حد الباقة". وتحتها سجل `events`.
- **أماكن تانية:** `AdminProduct.plan_status` (`active` / `paused_over_limit`) و `plan_paused_at`؛ `User.status` ممكن يبقى `disabled_over_limit`؛ `CustomField.archived_reason` (`none` / `merchant` / `over_limit`). `usage.max_products` بيعد الشغّال بس. والعضو `disabled_over_limit` لو اتعمله إيقاف (`DELETE`) بيبقى `disabled` وما بيرجعش لوحده.

### 17.7 التجربة: رقم صاحب المتجر لازم يتأكد

تجربة واحدة لكل رقم موبايل متأكد. مع `billing.trial.requires_verified_phone` (شغّال افتراضيًا) المتجر الجديد بيبدأ على الباقة الافتراضية و `trial_status: "awaiting_phone"`، والتجربة بتبدأ أول ما صاحب المتجر يأكّد رقمه بكود. الرقم اللي خد تجربة قبل كده في أي متجر ← `trial_status: "refused_used_phone"` (من غير تجربة).

| Method | Path | مين | Body ← الرد |
|---|---|---|---|
| POST | `/admin/store/owner-phone/code` | **صاحب المتجر بس** | `{ phone }` ← `{ phone, expires_in, resend_in, code_length }` |
| POST | `/admin/store/owner-phone/verify` | **صاحب المتجر بس** | `{ phone, code }` ← `{ trial_status, trial_requires_verified_phone, trial_days, owner_phone, owner_phone_verified, owner_phone_verified_at, on_trial, trial_ends_at }` |

- `GET /auth/me` و `GET /admin/store` فيهم دايمًا: `trial_status` (`none` · `awaiting_phone` · `active` · `ended` · `refused_used_phone`)، `trial_requires_verified_phone`، `trial_days`، `owner_phone`، `owner_phone_verified`، `owner_phone_verified_at`.
- الكود **المنصة هي اللي بتبعته** (`purpose: owner_phone`): ما بيتحسبش من رسايل المتجر، وما بيتفوترش، ومش محتاج إيميل متأكد. نفس حدود أكواد العملاء (`otp_too_soon` · `otp_limit_reached` · `message_not_sent`)، والكود الغلط `422 otp_invalid` / `otp_expired`. رقم مش صح ← `422 invalid_phone` (`errors.phone`)؛ نفس الرقم المتأكد ← `409 phone_already_verified`؛ موظف ← `403 owner_only`.
- **الشاشة:** لو `trial_status: "awaiting_phone"` اعرض لصاحب المتجر كارت ثابت في الرئيسية: "أكّد رقم موبايلك وابدأ تجربة {trial_days} يوم مجانًا" ← خانة الرقم ← شاشة الكود (عدّاد من `resend_in`) ← بعد النجاح: "بدأت تجربتك لحد {trial_ends_at}". لو `refused_used_phone`: "الرقم ده خد تجربة قبل كده، فمفيش تجربة للمتجر ده. تقدر تشترك في أي باقة." وللموظف الكارت للقراءة بس ("صاحب المتجر بس يقدر يأكّد").
- نسبة المنصة أثناء التجربة بتتحسب **بنسبة الباقة الافتراضية** وبتتفوتر في أول دورة بعد التجربة (التجربة للمميزات، مش لمبيعات من غير نسبة).

### 17.8 حالات المتجر: الإيقاف التدريجي والقفل

`store.status` بقى 4 قيم، وكل تغيير بيتسجّل (`status_history` في لوحة المنصة):

| `status` | الواجهة (العملاء) | لوحة التاجر |
|---|---|---|
| `active` | كله شغّال | كله شغّال |
| `winding_down` | التصفح والتتبع وحسابات العملاء شغّالين؛ **طلب جديد** (`POST /storefront/orders` و `checkout/quote` و `me/orders/{number}/reorder`) ← `409 store_winding_down`، و `store.accepting_orders: false` | بيخلّص اللي مفتوح (الطلبات، الفلوس، المرتجعات، العملاء، الفوترة)، بس **إنشاء** منتج أو كوبون أو طلب أو استبدال ← `409 store_winding_down` |
| `suspended` | `503 store_unavailable` (التتبع بس شغّال) | `403 store_suspended` (صفحات الفوترة بس لو `errors.reason: "billing"`) |
| `closed` | `410 store_closed` على كل حاجة | صاحب المتجر **يقرا بس** (أي `GET`، ومنها التصدير وتصدير الخصوصية)؛ أي تعديل وأي نداء من الفريق ← `403 store_closed` |

- **حقول جديدة في `store`** (موجودة دايمًا): `status_reason` (`none` · `billing` · `platform` · `owner_request`)، `status_changed_at`، و `wind_down_ends_at` (الإيقاف التدريجي بسبب الفواتير: هيتوقف إمتى لو ما دفعش؛ `null` غير كده). و `suspended_for_billing` بقى `true` بس لما المتجر `suspended` فعلًا.
- **التحصيل التلقائي (شغّال افتراضيًا من دلوقتي):** متأخر ← `restricted` ← بعد `auto_suspend.after_days` المتجر بيدخل `winding_down` لمدة `auto_suspend.wind_down_days` (14، و `0` = يتوقف على طول) ← `suspended`. صاحب المتجر بيوصله إيميل مع بداية الإيقاف التدريجي، والمتجر بيرجع `active` لوحده أول ما مفيش فاتورة متأخرة.
- **البانرات في اللوحة:**
  - `winding_down` + `status_reason: "billing"`: شريط أحمر ثابت "متجرك مش بياخد طلبات جديدة عشان فواتير متأخرة. ادفع قبل {wind_down_ends_at} وإلا المتجر هيتوقف." + زرار "ادفع الفواتير".
  - `winding_down` + `platform`: "المنصة وقّفت الطلبات الجديدة على متجرك. كلّم الدعم." واقفل أزرار "منتج جديد" و "كوبون جديد" و "طلب جديد" و "استبدال".
  - `closed`: صفحة واحدة لصاحب المتجر: "متجرك اتقفل يوم {status_changed_at}. بياناتك كلها محفوظة: تقدر تتفرج عليها وتنزّلها." + روابط التصدير، وكل الأزرار مقفولة. وللفريق: "المتجر ده اتقفل" وخروج.
- **في الواجهة:** `GET /storefront/store` فيه `accepting_orders` (`false` في الإيقاف التدريجي): اعرض بانر "المتجر مش بياخد طلبات جديدة دلوقتي" واقفل السلة والـ checkout، وسيب التصفح والتتبع و"طلباتي". و `410 store_closed` ← صفحة "المتجر ده اتقفل" (مش 404 ولا "غير متاح حاليًا").

### 17.9 شروط المنصة: الموافقة قبل الاستخدام

- `GET /platform/terms` (عام، من غير دخول) ← `{ version, url }`: نسخة الشروط السارية ورابطها (`url` ممكن يبقى `null`).
- **التسجيل:** `POST /auth/register` بقى محتاج `accept_terms: true` و `terms_version` = النسخة السارية. من غيرهم ← `422` على `accept_terms` / `terms_version`؛ ونسخة قديمة ← `422` على `terms_version` ("الشروط اتغيّرت: اقرا ووافق على النسخة {version}"). الفورم: checkbox إجباري "قريت شروط المنصة ووافقت عليها" وكلمة "الشروط" رابط لـ `url` (في تاب جديدة)، وابعت `terms_version` من `GET /platform/terms` اللي جبته وقت فتح الصفحة؛ ولو رجع `422` على `terms_version` هات الشروط تاني واطلب الموافقة تاني.
- **نسخة جديدة:** لما المنصة ترفع `terms.version`، **صاحب المتجر** بياخد `403 terms_acceptance_required` على كل `/admin/*` ومعاه `errors: { version, url, accepted_version }` لحد ما يوافق. `/auth/*` (الدخول، `me`، الخروج) مش مقفولة، والفريق **مش** متوقف. ومن 22 نوفمبر الموافقة مفتوحة مهما كانت حالة المتجر، والمتجر الموقوف علشان ما دفعش بيوصل لصفحات الفوترة من غير ما يوافق الأول، والمتجر المقفول مالوش شروط مستنية (قسم 21.5).
- `POST /admin/store/terms/accept` (صاحب المتجر بس، وغيره ← `403 owner_only`) بـ `{ version }` ← `{ terms_version, terms_url, terms_accepted_version, terms_accepted_at, terms_accepted_by: { id, name }, terms_pending, acceptances[] }`. نسخة غير السارية ← `422 terms_version_mismatch` ومعاه `errors.current_version`. الموافقة على نفس النسخة تاني ما بتسجّلش حاجة جديدة.
- `GET /auth/me` و `GET /admin/store` فيهم دايمًا: `terms_version` (السارية)، `terms_url`، `terms_accepted_version` (`""` = لسه)، `terms_accepted_at`، `terms_accepted_by`، و `terms_pending`.
- **الشاشة:** اعمل الفحص مرة واحدة في الـ client: أي `403 terms_acceptance_required` (أو `terms_pending: true` لصاحب المتجر في `/auth/me`) ← شاشة كاملة من غير القايمة الجانبية: "شروط المنصة اتحدّثت (النسخة {version}). اقراها ووافق عشان تكمّل." + رابط الشروط + زرار "موافق" ← `accept` ← ارجع لنفس الصفحة. وللموظف لو `terms_pending`: شريط صغير "صاحب المتجر لازم يوافق على شروط المنصة الجديدة".
- كل موافقة بتتسجّل (`acceptances[]`: `{ id, version, url, source: registration|dashboard, by: { id, name }, at }`)، ولوحة المنصة بتشوفها في `terms_acceptances`. المتاجر اللي كانت موجودة قبل كده: صاحبها بيوافق مرة واحدة بعد التحديث.

### 17.10 قفل المتجر بطلب صاحبه

صاحب المتجر بيطلب، بيشوف المتجر لسه عليه إيه، بيأكّد إنه قراه، والمنصة هي اللي بتقفل. **مفيش حاجة بتتمسح**.

| Method | Path | Body ← الرد |
|---|---|---|
| GET | `/admin/store/close-request` | ← `{ request, obligations_now }` (`request` = `null` لو مفيش طلب مفتوح) |
| POST | `/admin/store/close-request` | `{ reason }` (3–500) ← `201` الطلب؛ وفيه طلب مفتوح ← `409 close_request_open` |
| POST | `/admin/store/close-request/acknowledge` | — ← الطلب (`acknowledged`) |
| DELETE | `/admin/store/close-request` | — ← الطلب (`withdrawn`) |

- كلها **لصاحب المتجر بس** (`403 owner_only`). مفيش طلب مفتوح للتأكيد أو السحب ← `404 no_close_request`.
- **الطلب:** `{ id, status: awaiting_acknowledgement|acknowledged|confirmed|withdrawn, reason, obligations, requested_by: { id, name }, requested_at, acknowledged, acknowledged_at, acknowledged_obligations, withdrawn_at, confirmed_by: { id, name }, confirm_reason, confirmed_at }`.
- **`obligations`** (كل رقم موجود دايمًا، صفر لو مفيش): `store_credit { customers, total_amount }` · `points { customers, total_points }` · `refunds_due { orders, total_amount }` · `open_orders { orders, by_status }` · `unpaid_platform_invoices { invoices, balance_amount }` · `nothing_owed`.
- **الشاشة "اقفل متجري"** (آخر صفحة الإعدادات، بلون `--danger`): السبب ← "اطلب القفل" ← قايمة باللي عليك: "{customers} عميل عندهم رصيد {total_amount}"، "{orders} طلب مطلوب رده"، "{orders} طلب مفتوح"، "{invoices} فاتورة للمنصة لسه ما اتدفعتش"؛ أو "مفيش حاجة عليك" لو `nothing_owed`. تحتها checkbox "قريت اللي على المتجر وفهمت إن العملاء ممكن يطالبوا بيه" ← "أكّد" (`acknowledge`) ← "طلبك وصل للمنصة". وزرار "اسحب الطلب" طول ما الطلب مفتوح.
- لو حاجة اتغيّرت بعد التأكيد (طلب جديد، رد اتسجّل…) المنصة بترجّع الطلب `awaiting_acknowledgement` بالأرقام الجديدة: صاحب المتجر يأكّد تاني.
- بعد القفل: 17.8 (صاحب المتجر يقرا وينزّل بس).

### 17.11 ميزانية الرسايل

كل رسالة المتجر بيبعتها للعملاء (أكواد التأكيد وطلبات التقييم على واتساب) بتتعد في دورة الفوترة. الباقة بتدّي `max_messages_per_month` (المجانية 0، الأساسية 200، النمو 1000، الاحترافية 5000؛ `null` = من غير حد)، وسعر للرسالة الزيادة `message_overage_amount` (`0` = الزيادة مرفوضة).

- **جوه الحد:** بتتبعت. **فوق الحد وفيه سعر:** بتتبعت وبتتفوتر في سطر `messages` في فاتورة الدورة. **فوق الحد والسعر 0، أو أثناء التجربة:** بتترفض ← `402 message_allowance_reached` (للعميل رسالة عامة: "مش قادرين نبعت الكود دلوقتي، جرّب بعدين"). الرسالة اللي فشلت ما بتتحسبش.
- **أكواد العملاء محتاجة إيميل صاحب المتجر يكون متأكد:** من غيره ← `403 store_email_unverified` (للعميل نفس الرسالة العامة).
- `GET /admin/store` (و `/auth/me`): `messaging_blocked_reason` (`none` · `owner_email_unverified` · `message_allowance_reached`) و `messaging_blocked_reason_text` (`{ ar, en }` جاهز للعرض). لو مش `none` اعرض شريط تحذير بالنص ده في الرئيسية، ومع `owner_email_unverified` زرار "ابعت إيميل التأكيد تاني".
- `GET /admin/billing` فيه بلوك `messages` (دايمًا): `{ messages_used, allowance, remaining, price_per_extra_amount, currency, over_allowance_messages, over_allowance_amount, cycle_start, cycle_end, warning_percent, counting_rule: "sent_in_cycle", counting_rule_text: { ar, en }, blocked_reason, blocked_reason_text }`، ومعاه `entitlements.max_messages_per_month` و `usage.max_messages_per_month`.
- **العدّاد في "باقتي":** "{messages_used} من {allowance} رسالة" (أو "من غير حد")، بلون التحذير من `warning_percent`% وأحمر عند الحد. تحته: لو `price_per_extra_amount` > 0 "الرسالة الزيادة بـ {price}؛ لحد دلوقتي {over_allowance_messages} رسالة زيادة = {over_allowance_amount} على فاتورتك الجاية"، ولو 0 "باقتك ما بتسمحش برسايل زيادة"؛ و `counting_rule_text` زي ما هو. صاحب المتجر بيوصله إيميل مرة في الدورة عند النسبة وعند الحد.
- سطر الفاتورة `type: "messages"`: `meta` = `{ from, to, messages_counted, messages_above_allowance, allowance, price_per_extra_amount, rule: "sent_in_cycle" }`.

### 17.12 التصدير (CSV)

| Method | Path | الصلاحية | الفلاتر |
|---|---|---|---|
| GET | `/admin/exports/orders` | `orders` | فلاتر قايمة الطلبات (`search`, `status`, `payment_status`, `source`, `customer_id`, `requires_review`, `close_reason`, `refund_status`, `return_status`) + `from` / `to` (تاريخ الطلب)؛ والأعمدة فيها `return_status` وقيمة المرتجع |
| GET | `/admin/exports/customers` | `customers` | `search`, `status`, `tag`, `cod_risk`, `marketing_consent`, `archived` (`exclude` الافتراضي · `include` · `only`) + `from` / `to` (تاريخ الإضافة) |
| GET | `/admin/exports/products` | `products` | `search`, `status`, `type`, `category_id`, `fields[...]` + `from` / `to` (تاريخ الإضافة) |

- الرد **ملف** (`text/csv`، مش JSON): UTF-8 بـ BOM (الإكسل بيفتح العربي صح)، بيتبعت على أجزاء، واسمه زي `orders-2026-11-20-153000.csv`. العناوين بلغة الطلب (`Accept-Language`)، والعربي فصحى من 20 نوفمبر («الهاتف»، «المبلغ المسترد»، «حالة الاسترداد»، «رمز المنتج (SKU)»: قسم 19.4)، الفلوس بالوحدة الكبيرة (`250.00`) وجنبها عمود العملة، والأوقات بمنطقة المتجر. الخلية اللي بتبدأ بـ `=` `+` `-` `@` بتتكتب نص (أمان من المعادلات).
- **كل تحميل بيتسجّل** في سجل العمليات (مين، إيه، بأنهي فلاتر). الحد `limits.exports` (5 في الدقيقة للحساب) ← `429 too_many_requests`. الأخطاء (`422` فلتر غلط، `403`، `429`) بترجع JSON عادي.
- **الشاشة:** زرار "تصدير" فوق كل قايمة بيبعت **نفس الفلاتر المعروضة**، وبيحمّل الملف بـ `fetch` (عشان هيدر `Authorization`) وبعدين `URL.createObjectURL` (الـ client فيه `admin.exports.*` وبترجّع `{ blob, filename }`). العملاء المؤرشفين مش في الملف إلا لو اخترتهم.
- المتجر المقفول: صاحبه لسه يقدر يصدّر (17.8).

### 17.13 الخصوصية من غير حذف

بيانات العميل **عمرها ما بتتمسح** (قرار المالك): طلب "امسح بياناتي" بيوقف التسويق وبيأرشف العميل، وكل حاجة بتفضل. **ننصح بمراجعة قانونية** على قانون حماية البيانات الشخصية المصري (151 لسنة 2020) قبل الاعتماد على ده.

| Method | Path | الصلاحية | Body ← الرد |
|---|---|---|---|
| GET | `/admin/privacy-requests` | `customers` | `?status=open\|handled` · `?type=` · `per_page` ← قايمة بصفحات (المفتوح الأول) |
| GET · POST | `/admin/customers/{id}/privacy-requests` | `customers` | POST: `{ type: access\|stop_marketing\|erase_request, note? }` (لحد 2000) ← `201` الطلب |
| POST | `/admin/customers/{id}/privacy-requests/{requestId}/handle` | `customers` | `{ note? }` ← الطلب (`handled`)؛ اتعمل قبل كده ← `409 privacy_request_handled` |
| GET | `/admin/customers/{id}/consent-history` | `customers` | ← كل تغييرات الموافقة، الأحدث أولًا |
| GET | `/admin/customers/{id}/privacy-export` | `customers` | ← كل اللي متخزّن عن العميل (JSON)، وبيتسجّل في سجل العمليات |
| GET · POST | `/storefront/unsubscribe/{token}` | من غير دخول | GET: الحالة بس · POST: يوقف التسويق ← `{ marketing_consent, marketing_consent_source, marketing_consent_changed_at }`؛ رابط غلط ← `404 unsubscribe_link_invalid` |

- **الطلب (`PrivacyRequest`):** `{ id, customer_id, type, status: open|handled, outcome: none|access_provided|marketing_stopped|archived, note, recorded_by_user_id, recorded_by_name, recorded_at, handled_by_user_id, handled_by_name, handled_at, handling_note }`. **الأثر بيحصل وقت "اتعمل":** `access` ← `access_provided` (نزّل `privacy-export` وابعته للعميل)؛ `stop_marketing` ← الموافقة بتتقفل (`marketing_stopped`)؛ `erase_request` ← الموافقة بتتقفل **والعميل بيتأرشف** (`archived`، `archive_reason: "erase_request"`). مفيش endpoint يرجّع العميل من الأرشيف.
- **الموافقة على التسويق** في `Customer`: `marketing_consent_source` (`shopper` العميل نفسه · `merchant` سجّلها الفريق · `import` · `legacy` قبل ما المصدر يتسجّل · `none` عمرها ما اتغيّرت)، و `marketing_consent_changed_at`. اكتب جنب الـ switch "سجّلها المتجر" لو `merchant`، و"من قبل تسجيل المصدر" لو `legacy`. تغييرها من اللوحة بيتسجّل `merchant` باسم الموظف.
- **سجل الموافقة** (ما بيتعدّلش): `{ id, from, to, source, channel, changed_by_user_id, changed_by_name, note, changed_at }`؛ و `channel`: `shopper` (الافتراضي) · `checkout` (موافقة اتدّت في الـ checkout: `source: shopper` و `channel: checkout`) · `sign_up` · `account` · `unsubscribe_link` · `dashboard` · `privacy_request` · `merge` · `import`.
- **رابط إلغاء الاشتراك:** `Customer.unsubscribe_token` (موقّع، ما بيتخمّنش). الرابط في الواجهة `{storefront}/unsubscribe/{token}`: صفحة بتعمل `GET` وتعرض الحالة، وزرار "وقّف الرسايل التسويقية" بيعمل `POST` ← "مش هتوصلك رسايل تسويقية من المتجر ده تاني". الصفحة ما تعرضش أي بيانات شخصية (الرابط ممكن يتبعت لحد تاني)، والـ `GET` لوحده عمره ما يغيّر حاجة.
- **العملاء المؤرشفين:** `Customer.archived` و `archived_at` و `archive_reason` (`none` · `erase_request` · `merged`). القايمة والتصدير بيخبّوهم افتراضيًا (`?archived=exclude`)، وفلتر "المؤرشفين" = `?archived=only`. ملف العميل المؤرشف بيفتح عادي ومعاه شريط رمادي "مؤرشف ({السبب}) من {archived_at}".
- **الشاشة:** تاب "الخصوصية" في ملف العميل: سجل الموافقة، وطلبات الخصوصية بزرار "سجّل طلب" (نوع + ملاحظة) و "اتعمل" على المفتوح (بتأكيد بيشرح الأثر: "هيتأرشف العميل ويتقفل التسويق — مفيش حاجة هتتمسح")، وزرار "نزّل كل بياناته (JSON)". وصفحة "طلبات الخصوصية" في القايمة الجانبية تحت العملاء بعدّاد المفتوح.

### 17.14 العميل المدموج والعناوين المؤرشفة

- **الدمج ما بيمسحش:** بعد `POST /admin/customers/{id}/merge` السجل التاني بيفضل، **مؤرشف** بسبب `merged` وللقراءة بس: `merged: true`، `merged_into_id`، `merged_at`، `merged_by: { user_id, name }` (الأربعة موجودين دايمًا في `Customer`؛ `false` / `null` لو مش مدموج). فتحه بـ `GET /admin/customers/{id}` **شغّال** (مابقاش `404`).
- **الشاشة:** ملف العميل المدموج: شريط "السجل ده اتدمج في {اسم} يوم {merged_at} بإيد {merged_by.name}" ورابط لـ `merged_into_id`، وكل أزرار التعديل مقفولة. أي تعديل (البيانات، الدمج، العناوين، الرصيد والنقط، طلب باسمه) ← `409 customer_merged` ومعاه `errors.merged_into_id`: "السجل ده اتدمج — افتح السجل الأساسي".
- رقم السجل المدموج بيوصّل للسجل الأساسي في كل حتة (الدخول، التسجيل، الأكواد، الشراء، التتبع، إضافة عميل، الاستيراد، "طلب جديد"). رصيده ونقطه وديونه اتنقلت بسطر في كشفه بيقول راحت فين (`reason: merged`)، وكود الإحالة بتاعه بيترفض. و `privacy-export` بتاع السجل الأساسي فيه `merged_records`.
- **العناوين:** `DELETE /admin/customers/{id}/addresses/{addressId}` و `DELETE /storefront/me/addresses/{addressId}` بقوا **أرشفة** (الرد `"Address removed."` و `data: null`): العنوان بيختفي من دفتر العناوين وبيفضل متخزّن مع مين شاله (`archived_by`: `merchant` · `shopper` · `system`، واسم الموظف) وليه (`archive_reason`: `removed` · `merged_duplicate`). لو كان الافتراضي، اللي بعده بيبقى الافتراضي. الطلبات بتحتفظ بنسختها من العنوان. المؤرشف ما بيرجعش في أي قايمة (بيظهر في `privacy-export` بس)، ولو نفس المكان اتكتب تاني بيتضاف كعنوان جديد. سمّي الزرار "شيل" مش "امسح".

### 17.15 المدفوع مقدمًا أكبر من المطلوب، ومهلة المرتجع في اللوحة

- `prepaid_amount` أكبر من `total_amount − credit_amount` في "طلب جديد" أو التعديل **بيترفض** (مابقاش بيتقص): `422` على `prepaid_amount` والرسالة فيها الحد ("… The most allowed is {max}"، بأصغر وحدة). اعرض الحد جنب الخانة واعمل نفس الفحص في الفورم.
- `GET /auth/me` و `GET /admin/store` فيهم `return_window_days` (إعداد المنصة `billing.return_window_days`): اعرض "المرتجع متاح لحد {delivered_at + return_window_days}" في صفحة الطلب المسلّم، واخفي "مرتجع" و "مرتجع جزء" و "استبدال" بعدها (والـ API بيرفض برضه).
- الدور الجاهز "مدير المتجر" (`store_manager`) بقى فيه `payments`، والمتاجر الموجودة اتضافت لدورها (لو لسه فيه `orders`).

### 17.16 لوحة المنصة: الملكية والقفل وخطوتين التاجر والسجل وسعر الرسالة

| Method | Path | الصلاحية | Body ← الرد |
|---|---|---|---|
| POST | `/platform/stores/{id}/owner` | `stores.manage` | `{ email, name?, reason }` ← تفاصيل المتجر |
| POST | `/platform/stores/{id}/close` | `stores.manage` | `{ reason }` (3–500) ← تفاصيل المتجر |
| POST | `/platform/stores/{id}/users/{userId}/2fa/reset` | `stores.manage` | `{ reason }` (3–500) ← `{ user_id, two_factor }` |
| GET | `/platform/stores/{id}/capabilities` | `stores.view` | ← `PlatformStoreCapabilities` (قسم 28.2) |
| PATCH | `/platform/stores/{id}/capabilities` | `stores.manage` | `{ capabilities, reason }` (3–300) ← `PlatformStoreCapabilitiesUpdated` (قسم 28.2) |

- **نقل الملكية:** `email` لعضو في فريق المتجر **أو** إيميل جديد (ساعتها `name` إجباري 2–120، والحساب الجديد بيوصله رابط "اعمل كلمة مرور"). `reason` إجباري (3–500). المالك القديم بيبقى عضو فريق **من غير صلاحيات** لحد ما المالك الجديد يدّيله. رقم صاحب المتجر المتأكد بيتشال (المالك الجديد يأكّد رقمه، والرقم القديم بيفضل في سجل العمليات). أخطاء: إيميل حساب متجر تاني ← `409 email_taken`؛ هو المالك أصلًا ← `409 already_owner`. كل نقل في `ownership_changes[]`: `{ id, from: { id, name }, to: { id, name, email }, method: existing_staff|new_account, reason, admin: { id, name }, at }`.
- **القفل:** بس بعد ما صاحب المتجر يطلب ويأكّد (17.10). أخطاء: `409 close_not_requested` · `409 close_not_acknowledged` · `409 close_obligations_changed` (اللي على المتجر اتغيّر بعد تأكيده: الطلب رجع لصاحب المتجر، و `errors.obligations` = الأرقام الجديدة) · `409 store_closed` (مقفول أصلًا). النافذة: `obligations` و `close_request.acknowledged_obligations` جنب بعض، وخانة السبب، وتحذير "المتجر هيتقفل: الواجهة هتختفي وصاحبه هيقدر يقرا وينزّل بس. مفيش حاجة هتتمسح."
- **إعادة ضبط الخطوتين لتاجر:** للتاجر أو عضو الفريق اللي ضيّع موبايله وأكواد الاسترداد. بيقفل الخطوتين وبيخرّجه من كل أجهزته، وبيتسجّل في سجل عمليات المتجر (`auth.2fa.reset_by_platform` بالسبب واسم المسؤول). عضو مش في المتجر ده ← `404`. في تفاصيل المتجر: زرار "إعادة ضبط الخطوتين" جنب كل عضو، ونافذة بالسبب: "هيدخل بكلمة المرور بس لحد ما يفعّلها تاني. اتأكد من شخصيته الأول."
- **`PATCH /platform/stores/{id}` والحالة:** `status` بقى `active` · `winding_down` · `suspended` (`closed` ← `422`: القفل من `…/close` بس)، و `reason` (3–300) بيتسجّل مع الحالة. وفلتر القايمة `?status=` بياخد الأربعة.
- **المتجر في القايمة والتفاصيل** فيه كمان: `status_reason`، `status_changed_at`، `wind_down_ends_at`، `trial_status`، `owner_phone`، `owner_phone_verified_at`، `terms_accepted_version`، `terms_accepted_at`، `terms_accepted_by`، `terms_pending`؛ والتفاصيل فيها `status_history[]` (`{ id, from, to, reason_code: billing|platform|owner_request|payment|wind_down_ended, reason, by: { type: system|platform_admin|merchant, id, name }, at }`، الأحدث أولًا لحد 200)، `over_limit` (شكل 17.6 من غير `events`)، `close_request` (آخر طلب أو `null`)، `obligations`، `ownership_changes[]`، و `terms_acceptances[]`. اعمل تابات: "سجل الحالة"، "الملكية"، "الشروط"، و"القفل".
- **سعر الرسالة الزيادة:** حقل الباقة `message_overage_amount` (بأصغر وحدة، 0–100,000,000؛ `0` = الرسايل الزيادة مرفوضة) ومفتاح `max_messages_per_month` في `entitlements`. في فورم الباقة: خانة "سعر الرسالة فوق الحد" جنب "رسايل في الشهر". السعر بيتقري من الباقة **السارية دلوقتي** (مش متثبّت في شروط اشتراك المتجر).
- **إعدادات جديدة:** `billing.auto_suspend.wind_down_days`، `billing.trial.requires_verified_phone`، `billing.over_limit_grace_days`، `messaging.allowance_warning_percent`، `messaging.daily_alert_threshold`، `limits.exports`، ومجموعة **`terms`** (`version`، `url`) — الجداول في قسم 9. و `auto_suspend.enabled` بقى **`true` افتراضيًا**، ومعاينة الإعدادات (16.14) بقى فيها `billing_standing.winding_down`. المسؤولين العامين بيوصلهم إيميل مرة في اليوم لما رسايل كل المتاجر تعدّي `daily_alert_threshold`.

### 17.17 الأخطاء والنصوص المقترحة

> **من 20 نوفمبر النصوص المقترحة تحت مرجع بس:** `message` من الـ API بييجي بلغة الطلب أصلًا (والعربي فصحى)، فاعرضه زي ما هو واعتمد على `code` / `errors.reason` في المنطق. خلّي نص من عندك بس لو الشاشة محتاجة حاجة الرسالة ما بتقولهاش (قسم 18).

| HTTP | `code` | إمتى | `errors` | النص المقترح |
|---|---|---|---|---|
| 409 | `return_not_allowed` | مرتجع جزئي أو استبدال لطلب مش `delivered` | `{ status }` | "المرتجع الجزئي للطلبات اللي اتسلّمت بس. الطلب اللي مع المندوب علّمه «مرتجع»." |
| 422 | `return_lines_invalid` | سطر مش في الطلب، أو كمية أكبر من اللي ممكن يرجع | `{ lines: [{ order_item_id, reason, returnable_quantity? }] }` | تحت السطر: "الكمية دي أكبر من اللي ممكن يرجع ({returnable_quantity})" |
| 422 | `coupon_first_order_only` | الكوبون لأول طلب والعميل طلب قبل كده | `{ reason }` | "الكوبون ده لأول طلب بس" |
| 422 | `coupon_used_up_for_customer` | العميل استخدم الكوبون العدد المسموح | `{ reason, max_uses_per_customer, used }` | "استخدمت الكوبون ده قبل كده ({used} من {max_uses_per_customer})" |
| 409 | `store_on_holiday` | طلب من الواجهة والإجازة موقّفة الطلبات | `{ until, ends_at }` | "المتجر في إجازة ومش بياخد طلبات لحد {until}" |
| 409 | `store_winding_down` | طلب جديد من الواجهة، أو منتج / كوبون / طلب / استبدال من اللوحة، والمتجر في الإيقاف التدريجي | — | الواجهة: "المتجر مش بياخد طلبات جديدة دلوقتي" · اللوحة: "متجرك مش بياخد طلبات جديدة دلوقتي — شوف الشريط فوق" |
| 410 | `store_closed` | الواجهة: المتجر اتقفل | — | صفحة "المتجر ده اتقفل" |
| 403 | `store_closed` | اللوحة: تعديل في متجر مقفول، أو أي نداء من الفريق | — | صاحب المتجر: "المتجر مقفول: تقدر تقرا وتنزّل بس" · الفريق: "المتجر ده اتقفل" |
| 409 | `store_closed` | المنصة: قفل متجر مقفول | — | حدّث الصفحة |
| 403 | `terms_acceptance_required` | صاحب المتجر وفيه نسخة شروط جديدة | `{ version, url, accepted_version }` | شاشة الموافقة (17.9) |
| 422 | `terms_version_mismatch` | موافقة على نسخة غير السارية | `{ version: [...], current_version }` | "الشروط اتحدّثت تاني — اقرا النسخة {current_version}" وهات الشروط تاني |
| 403 | `owner_only` | (كان موجود) وكمان: الشروط، رقم صاحب المتجر، طلب القفل | — | "صاحب المتجر بس يقدر يعمل ده" |
| 422 | `invalid_phone` | رقم صاحب المتجر مش صح | `{ phone: [...] }` | تحت الخانة: "رقم الموبايل ده مش صح" |
| 409 | `phone_already_verified` | نفس الرقم متأكد أصلًا | — | "الرقم ده متأكد خلاص" |
| 409 | `close_request_open` | طلب قفل وفيه طلب مفتوح | — | افتح الطلب المفتوح |
| 404 | `no_close_request` | تأكيد أو سحب ومفيش طلب مفتوح | — | حدّث الشاشة |
| 409 | `close_not_requested` · `close_not_acknowledged` · `close_obligations_changed` | (المنصة) القفل قبل طلب صاحب المتجر، أو قبل تأكيده، أو اللي على المتجر اتغيّر | `close_obligations_changed`: `{ obligations }` | "صاحب المتجر لسه ما طلبش القفل" · "صاحب المتجر لسه ما أكّدش" · "الأرقام اتغيّرت: صاحب المتجر لازم يأكّد تاني" |
| 409 | `email_taken` · `already_owner` | (المنصة) نقل الملكية | — | "الإيميل ده تبع حساب متجر تاني" · "ده المالك أصلًا" |
| 409 | `not_over_limit` | اختيار لمفتاح مش فوق الحد | `{ key }` | حدّث الشاشة |
| 422 | `too_many_kept` | اخترت أكتر من حد الباقة | `{ key, limit }` | "تقدر تختار {limit} بس" |
| 422 | `unknown_items` | ID مش من المتجر أو مش محسوب | `{ key, ids }` | حدّث القايمة |
| 403 | `account_disabled` | (كمان) عضو متوقف عشان فوق حد الباقة | `{ status: "disabled_over_limit" }` | "حسابك متوقف مؤقتًا عشان باقة المتجر. كلّم صاحب المتجر." |
| 402 | `message_allowance_reached` | رسايل الدورة خلصت والزيادة مرفوضة (أو تجربة) | — | العميل: "مش قادرين نبعت الكود دلوقتي، جرّب بعدين" · اللوحة: `messaging_blocked_reason_text` |
| 403 | `store_email_unverified` | كود لعميل وإيميل صاحب المتجر مش متأكد | — | العميل: نفس الرسالة العامة · اللوحة: `messaging_blocked_reason_text` |
| 409 | `customer_merged` | أي تعديل على عميل مدموج | `{ merged_into_id }` | "السجل ده اتدمج — افتح السجل الأساسي" + رابط |
| 409 | `privacy_request_handled` | "اتعمل" على طلب اتعمل قبل كده | — | حدّث الطلب |
| 404 | `unsubscribe_link_invalid` | رابط إلغاء الاشتراك غلط | — | "الرابط ده مش صالح" |
| 422 | `validation_failed` | `reason` ناقص مع الإلغاء أو المرتجع؛ `accept_terms` / `terms_version` في التسجيل؛ `prepaid_amount` أكبر من المطلوب؛ `settings.holiday.until`؛ قيمة فلتر `return_status` | الحقل | تحت الحقل |

### 17.18 الأسماء والألوان

| القيمة | الاسم | خلفية / نص |
|---|---|---|
| `return_status: none` · `partial` · `full` | — · اترجع جزء · اترجع كله | `partial`: `#FDF0D5` / `#7A4A00` · `full`: `#FBE3D6` / `#8A3A0E` |
| `kind: return` · `exchange` (المرتجع) | مرتجع · استبدال | — |
| `difference.direction: collect` · `refund` · `none` | العميل يدفع · رد للعميل · مفيش فرق | — |
| `close_reason: fake_order` · `duplicate` · `exchange` | طلب وهمي · طلب مكرر · استبدال | نص ثانوي (`--muted`) |
| `event: status_changed` · `returned_partly` · `exchange_created` · `exchange_placed` | الحالة اتغيّرت · اترجع جزء · اتعمل استبدال (طلب #) · طلب استبدال لطلب # | — |
| `event: payment_collected` · `money_corrected` | اتحصّل مبلغ · اتصحّحت الفلوس (في الداشبورد بس) | — |
| `store.status: active` · `winding_down` · `suspended` · `closed` | شغّال · إيقاف تدريجي · موقوف · مقفول | `winding_down`: `#FDF0D5` / `#7A4A00` · `suspended`: `#FBDADA` / `#8E1B1B` · `closed`: `#ECEEED` / `#48524F` |
| `status_reason: none` · `billing` · `platform` · `owner_request` | — · فواتير متأخرة · قرار المنصة · بطلب صاحبه | — |
| `reason_code: billing` · `platform` · `owner_request` · `payment` · `wind_down_ended` | فواتير متأخرة · قرار المنصة · بطلب صاحبه · اتدفع · مدة الإيقاف التدريجي خلصت | — |
| `trial_status: none` · `awaiting_phone` · `active` · `ended` · `refused_used_phone` | من غير تجربة · مستني تأكيد الرقم · تجربة شغّالة · التجربة خلصت · الرقم خد تجربة قبل كده | `awaiting_phone`: `#FDF0D5` / `#7A4A00` · `active`: `#DDF2E3` / `#17603A` |
| `plan_status: paused_over_limit` (المنتج) · `status: disabled_over_limit` (العضو) | متوقف — فوق حد الباقة | `#ECEEED` / `#48524F` |
| `archived_reason: merchant` · `over_limit` (الحقل المخصص) | أرشفته إنت · فوق حد الباقة | — |
| over-limit `status: none` · `grace` · `applied` · `keep_source: merchant` · `automatic` | — · في المهلة · اتطبّق · اختيارك · تلقائي (الأحدث تعديلًا) | `grace`: `#FDF0D5` / `#7A4A00` |
| طلب القفل `status: awaiting_acknowledgement` · `acknowledged` · `confirmed` · `withdrawn` | مستني تأكيدك · مستني المنصة · اتقفل · اتسحب | `acknowledged`: `#DCEBFB` / `#0B4A8F` |
| `messaging_blocked_reason: owner_email_unverified` · `message_allowance_reached` | أكّد إيميلك · رسايل الباقة خلصت | `#FDF0D5` / `#7A4A00` |
| `marketing_consent_source: shopper` · `merchant` · `import` · `legacy` · `none` | العميل · سجّلها المتجر · استيراد · قبل تسجيل المصدر · — | — |
| `archive_reason: erase_request` · `merged` (العميل) | طلب مسح · اتدمج | `#ECEEED` / `#48524F` |
| طلب الخصوصية `type: access` · `stop_marketing` · `erase_request` | اطلاع على البيانات · وقف التسويق · طلب مسح (أرشفة) | — |
| طلب الخصوصية `status: open` · `handled` · `outcome: access_provided` · `marketing_stopped` · `archived` | مفتوح · اتعمل · اتسلّمت البيانات · التسويق اتوقف · اتأرشف | `open`: `#FDF0D5` / `#7A4A00` |
| العنوان `archived_by: merchant` · `shopper` · `system` | المتجر · العميل · السيستم | — |
| نقل الملكية `method: existing_staff` · `new_account` | عضو في الفريق · حساب جديد | — |
| سطر الفاتورة `type: messages` | رسايل فوق حد الباقة | — |

### 17.19 في `types.ts` و `api-client.ts`

**الأنواع الجديدة:** `TenantStatus`, `StoreStatusReason`, `TrialStatus`, `MessagingBlockedReason`, `HolidaySettings`, `HolidayStatus`, `CustomFieldArchivedReason`, `ProductPlanStatus`, `PlatformTerms`, `TermsAcceptance`, `TermsAccepted`, `TermsAcceptanceRequiredErrors`, `TermsVersionMismatchErrors`, `OwnerPhoneCodeSent`, `OwnerPhoneVerified`, `StoreObligations`, `CloseRequestStatus`, `StoreCloseRequest`, `CloseRequestOverview`, `TimelineEvent`, `OrderPaymentMethod`, `ReturnStatus`, `ReturnKind`, `ExchangeDifference`, `OrderReturnLine`, `OrderReturn`, `ReturnLineInput`, `OrderReturnInput`, `OrderExchangeInput`, `OrderReturnRecorded`, `OrderExchangeRecorded`, `ReturnLinesInvalidErrors`, `MarketingConsentSource`, `CustomerArchiveReason`, `ArchivedFilter`, `CouponInput`, `CouponUsedUpErrors`, `StoreOnHolidayErrors`, `CustomerMergedErrors`, `PrivacyRequestType`, `PrivacyRequestStatus`, `PrivacyRequestOutcome`, `PrivacyRequest`, `PrivacyRequestInput`, `ConsentChannel`, `ConsentChange`, `CustomerPrivacyExport`, `UnsubscribeState`, `OrderExportQuery`, `CustomerExportQuery`, `ProductExportQuery`, `FileDownload`, `MessageAllowance`, `OverLimitKey`, `OverLimitKeyState`, `OverLimitEvent`, `OverLimitOverview`, `OverLimitDetail`, `OverLimitKeepInput`, `OverLimitErrors`, `MessagesLineMeta`, `TermsPlatformSettings`, `StoreStatusChange`, `StoreOwnershipChange`, `OwnershipTransferInput`, `MerchantTwoFactorReset`. **حقول جديدة في:** `ErrorCode` (26 كود)، `CloseReason`، `CustomField`، `StoreSettings` (`timezone`، `holiday`، و `loyalty.referrals.min_order_amount`)، `User` و `UserStatus`، `Store`، `RegisterInput`، `AdminProduct`، `OrderItem`، `OrderTimelineEntry`، `OrderPayment`، `AdminOrder`، `Customer`، `Coupon`، `Dashboard`، `PublicStore`، `PublicOrder`، `OrderStatusInput`، `OrderPrepayment`، `Entitlements`، `Plan` و `Addon`، `Usage`، `Billing`، `InvoiceLineType` و `InvoiceLine`، `BillingSettings` و `BillingSettingsInput`، `MessagingPlatformSettings`، `LimitsPlatformSettings`، `PlatformSettings` و `PlatformSettingsInput`، `SettingsImpact`، `PlatformStore`، `PlatformStoreDetail`، `PlatformStoreUpdateInput`، `PlanInput` و `AddonInput`.

**الـ client:** `createAuthApi().terms` (و `register` محتاج `accept_terms` و `terms_version`)؛ `admin.store.acceptTerms`، `admin.store.ownerPhone.sendCode` و `verify`، `admin.store.closeRequest.get` و `create` و `acknowledge` و `withdraw`؛ `admin.overLimit.get` و `keep`؛ `admin.exports.orders` و `customers` و `products` (بترجّع `FileDownload`)؛ `admin.privacyRequests`؛ `admin.orders.returnGoods` و `exchange`، وفلتر `return_status` في `admin.orders.list`؛ `admin.customers.privacy.*` (requests, record, handle, consentHistory, export) وفلتر `archived`؛ `admin.coupons.create` و `update` (`CouponInput`)؛ `storefront.unsubscribe.get` و `confirm`؛ `platform.stores.transferOwner` و `close` و `resetUserTwoFactor`، وفلتر `status` بالأربع قيم؛ وفي الـ core `http.download` (ملف بدل JSON).

---

## 18. اللغة: كل رسالة بلغة المستخدم (20 نوفمبر)

من 20 نوفمبر الـ API بيكتب كل `message` (نجاح وخطأ)، وكل رسالة تحقق (باسم الحقل)، وكل إيميل **بالعربي الفصحى أو بالإنجليزي**. **أكواد الأخطاء ما اتغيرتش**، فمفيش حاجة هتبوظ؛ اللي اتغير النصوص، وقاعدة عرضها. الإجمالي بقى 209 مسار API (واحد جديد: `PATCH /platform/auth/me`).

### 18.1 الرد بييجي بأنهي لغة

أول واحدة تنطبق هي اللي بتكسب:

| # | المصدر | ملاحظات |
|---|---|---|
| 1 | `Accept-Language` | `ar` أو `en`؛ `ar-EG,ar;q=0.9,en;q=0.8` ← `ar` (الأكواد الإقليمية وترتيب التفضيل مفهومين)؛ واللغة اللي الـ API ما بيتكلمهاش بتتجاهل |
| 2 | `locale` بتاع الحساب الداخل | `user.locale` (التاجر وفريقه) أو `admin.locale` (لوحة المنصة). بعد الدخول بس؛ والمتسوقين مالهمش لغة خاصة بيهم |
| 3 | `default_locale` بتاع المتجر | طلبات الواجهة واللوحة |
| 4 | إعداد المنصة `accounts.default_locale` | `ar` في الأول؛ وأدمن المنصة بيغيّره (مجموعة `accounts`، قسم 9) |

- كل رد، والأخطاء كمان (حتى `404` لمسار مش موجود)، معاه `Content-Language: ar` أو `en`.
- **ابعت `Accept-Language` بلغة الواجهة مع كل طلب.** `api-client.ts` بيعمل كده لوحده: ادّيله `locale` كـ function بترجّع اللغة اللي على الشاشة (لو مفيش بيبعت `ar`). كده الرسايل دايمًا شبه الشاشة، و `locale` المتسجّل في الحساب بيحدد إيميلاته بس، فاحفظه كل ما الشخص يغيّر اللغة (18.2).

### 18.2 زرار اللغة (اللوحة ولوحة المنصة)

- **لوحة التاجر:** لما الشخص يغيّر اللغة، غيّر الواجهة، وبعدين نادِ `PATCH /auth/me` بـ `{ locale }` (`admin.updateProfile({ locale })`) عشان إيميلاته تمشي معاه. القيمة الحالية هي `user.locale` في `/auth/me`. الرد بنفس شكل `/auth/me` برسالة "تم حفظ إعداداتك."؛ والتغيير بيتسجّل في سجل عمليات المتجر (`auth.locale_changed`، ومعاه `{ from, to }`).
- **لوحة المنصة:** نفس الكلام بـ `PATCH /platform/auth/me` و `{ locale }` (`platform.auth.updateProfile({ locale })`)؛ هنا `locale` إجباري، والطلب شغال وهو لسه بيشغّل الدخول بخطوتين المطلوب. القيمة الحالية `admin.locale` (وموجودة لكل مسؤول في `/platform/admins` كمان). بيتسجّل في سجل عمليات المنصة.
- حساب التاجر الجديد بيبدأ بلغة متجره (`locale` في `RegisterInput`، وإلا إعداد المنصة)؛ والمسؤول الجديد بيبدأ بـ `accounts.default_locale`.
- **واجهة المتجر** مفيهاش لغة حساب: ابعت اللغة اللي على الشاشة. وإيميلات المتسوقين (طلب التقييم والرد عليه) بتروح بلغة **المتجر** (`default_locale`)، لغة واحدة في الإيميل.
- كل إيميل بقى مكتوب بلغة واحدة، لغة اللي هيستلمه (كانت بتجمع العربي والإنجليزي مع بعض). وكل مسؤول عام بياخد نسخته من تنبيهات المنصة بلغته هو.

### 18.3 عرض الرسايل

- **اعرض `message` اللي جاية من السيرفر زي ما هي**، ورسالة التحقق بتاعة كل حقل زي ما هي تحت الحقل (`errors["customer.phone"][0]`): جمل كاملة باسم الحقل، بلغة الطلب.
- **اعتمد على `code`** (وعلى `errors.reason` و `errors.status` وباقي التفاصيل)، **وعمرك ما تعتمد على النص**: النص ممكن تتغير صياغته في أي وقت، والكود لأ.
- النصوص المقترحة في الدليل ده (13.9 و 17.17 والنصوص اللي بين علامات التنصيص في الجداول) بقت **مرجع**: العربي بييجي من السيرفر، بالفصحى. اكتب نص من عندك بس لو الشاشة محتاجة أكتر من اللي الرسالة بتقوله (عنوان، زرار).
- رفض الـ framework نفسه بقى مترجم كمان، برسالة ثابتة لكل status: مسار مش موجود (`404`)، method مش مسموحة (`405`)، حجم كبير (`413`)، صفحة انتهت (`419`)، طلبات كتير (`429`)، `503`، وجملة عامة لأي حاجة تانية؛ و `code` بتاعهم زي ما هو.
- **مش بيتترجم:** اللي الناس كتبوه واللي اتخزّن (منتج باللغة اللي اتكتب بيها، سبب كتبه التاجر، الملاحظة الأوتوماتيك "Closed automatically" في تاريخ الطلب: قسم 4)؛ والـ objects اللي فيها `{ ar, en }` (`label` و `message_text` وغيرهم) زي ما هي: اختار منها بلغة الواجهة.

### 18.4 في `types.ts` و `api-client.ts`

**الأنواع:** `locale: Locale` في `User` و `PlatformAdmin`؛ و `ProfileUpdateInput` جديد (`{ name?, phone?, locale? }`) و `PlatformProfileUpdateInput` (`{ locale }`). **الـ client:** `Accept-Language` مع كل طلب (`ar` لو مفيش `locale`، وفي `verifyEmail` كمان)، و `admin.updateProfile(ProfileUpdateInput)` بيرجّع `AuthMe`، و `platform.auth.updateProfile` الجديد.

---

## 19. توثيق الـ API: /docs/api و Postman و curl (20 نوفمبر)

من 20 نوفمبر الباك إند بينشر وصف كامل للـ API، متولّد من الكود نفسه: كل الـ 236 عملية من المرحلة (أ) للثيمات (209 في الأول)، في 29 مجموعة، بالإنجليزي وبالعربي. هو جنب الدليل ده ومش بديل عنه.

### 19.1 في المتصفح

| العنوان | ده إيه |
|---|---|
| `http://localhost:8000/docs/api` | الصفحة التفاعلية (العربي: `?lang=ar`): كل endpoint بالـ parameters والـ body والرد والأخطاء، وزرار "Try It" |
| `http://localhost:8000/docs/api.json` | ملف OpenAPI 3.1 نفسه (و `?lang=ar` برضه) |

- **"Try It" بيبعت requests حقيقية:** حط token من `POST /auth/login` (لوحة التحكم)، أو دخول المنصة، أو دخول العميل في خانة الـ authentication، وابعت `X-Store` للواجهة.
- **مين يفتحه:** مفتوح افتراضيًا على السيرفر المحلي بس (`APP_ENV=local`). في أي مكان تاني العنوانين بيردّوا `404` لحد ما الباك إند يحط `API_DOCS_ENABLED=true`: اطلبه من الباك إند لو محتاجه على سيرفر مشترك.

### 19.2 Postman و curl وأدوات تانية

نفس الملف متسجّل في `docs/api/`، وينفع يتستخدم من غير ما السيرفر يشتغل:

| الملف | استخدامه |
|---|---|
| `souqly.postman_collection.en.json` · `.ar.json` | Postman ← Import: فولدر لكل مجموعة، وكل request بالهيدرز ومثال للـ body |
| `souqly.postman_environment.json` | الـ environment "Souqly (local)": غيّر فيه `base_url` و `store` و `locale` |
| `curl.en.md` · `curl.ar.md` | أمر curl جاهز لكل endpoint، نفس السطور باللغتين |
| `openapi.en.json` · `openapi.ar.json` | Swagger Editor أو Insomnia أو Hoppscotch، أو client متولّد: `npx @openapitools/openapi-generator-cli generate -i docs/api/openapi.en.json -g typescript-fetch -o client` |

- **متغيرات الـ collection:** `{{base_url}}` و `{{token}}` و `{{platform_token}}` و `{{customer_token}}` و `{{store}}` و `{{locale}}` و `{{device_id}}`.
- **ادخل مرة واحدة:** طلبات الدخول ("Sign in" للوحة، و"Administrator sign-in" للمنصة، و"Shopper sign-in" للواجهة) بتحفظ الـ token في `{{token}}` أو `{{platform_token}}` أو `{{customer_token}}`، وباقي الطلبات بتستخدمه. والطلبات اللي token العميل فيها اختياري فيها هيدر `Authorization` مقفول: شغّله لما تكون داخل.
- التعليمات كاملة: [`docs/api/README.md`](../api/README.md).

### 19.3 اللي فاضل في الدليل ده وفي `types.ts`

- **حوالي 50 رد** بيتبنوا في methods مساعدة المولّد ما بيقراهاش، فالـ `data` بتاعتهم متعلّم عليها "not inferred". دول المرجع لشكلهم لسه `types.ts` (والمرجع المكتوب بالإيد `docs/technical/ar/03-api-reference.md`).
- **أكواد الأخطاء اللي بتطلع من جوه الـ services** (الـ checkout والفواتير) مش متكتوبة مع كل endpoint: كلها في جدول أكواد الأخطاء في مقدمة الملف، وفي جداول الدليل ده.
- الشاشات والخطوات والتصميم هنا بس: الملف المتولّد بيوصف الـ requests والردود، مش الشاشات.
- **الباك إند هو اللي بيحدّثه:** بعد أي تغيير في endpoint الباك إند بيشغّل `php artisan api-docs:export` ويضيف العربي اللي بيطلبه؛ وفيه اختبار بيفشل لو الملفات المتسجّلة متأخرة عن الكود. لو `/docs/api` والـ API مختلفين، قول للباك إند.

### 19.4 الأسماء بالعربي الفصحى

- أسماء `{ ar, en }` اللي الـ API بيرجّعها (صلاحيات المتجر، صلاحيات المنصة، `label` بتاع مميزات الباقة، أنواع المتاجر، أسماء الأدوار الجاهزة، وصف سطور الفاتورة، `blocked_reason_text`، و `rule_text` و `counting_rule_text`) وعناوين ملفات الـ CSV بقت جاية من ملفات اللغة في الباك إند، والعربي فصحى. **الأشكال ما اتغيّرتش.**
- أمثلة: `payments` بقت «تسجيل المبالغ المستلمة والمستردة» و `pricing` «تعديل سعر الطلب»؛ وعناوين الـ CSV بالعربي «الهاتف» و«المبلغ المسترد» و«حالة الاسترداد» و«رمز المنتج (SKU)». والإنجليزي ما اتغيّرش.
- اللي اتحفظ قبل كده بيفضل بكلامه: سطور الفواتير اللي طلعت، وأسماء الأدوار الجاهزة اللي اتعملت في متجر (دي بيانات المتجر). اعرضهم زي ما بييجوا.

---

## 20. الثيمات، المرحلة (أ): مكتبة التصميم وإعدادات الثيم ومكتبة الوسائط (20 نوفمبر)

من 20 نوفمبر (commit `45c1be4`) تصميم واجهة المتجر بقى **ثيم** مبني على **قالب** من كتالوج المنصة. المرحلة (أ) فيها الكتالوج، ومكتبة ثيمات لكل متجر، وإعدادات الثيم بمراجعات، ومكتبة الوسائط، و `GET /storefront/theme`؛ وقوالب الصفحات والمحرر المرئي جايين في المرحلة (ب)، وشراء القوالب المدفوعة في المرحلة (د) (اتبنى من commit `f095d16`: 20.30)، وتحديث الثيم لنسخة أحدث في المرحلة (هـ) (اتبنى من commit `9095523`: 20.42). **27 endpoint جديد** (الإجمالي ساعتها كان 236؛ و 288 من المرحلة (د)، و 292 من المرحلة (هـ)) و **484 اختبار**. الخطة كاملة: [`docs/themes-plan/ar/plan.md`](../themes-plan/ar/plan.md).

### 20.1 الجديد في سطور

- **كل متجر عنده ثيم منشور من دلوقتي:** القالب المجاني الافتراضي `souqly-basic` 1.0.0 (17 سكشن، و 10 أنواع قوالب صفحات، و 5 خطوط، و 2 presets). المتاجر الموجودة اتنقلت عليه من الهوية بتاعتها (اللوجو، متسجّل في مكتبة الوسائط، واللون الأساسي)؛ والمتاجر الجديدة بتاخده وهي بتتعمل (من المرحلة (هـ) على 1.1.0، ومعاه `logo_source`: 20.46).
- **صلاحية متجر جديدة `themes`** (التصميم): المكتبة وإعدادات الثيم ومكتبة الوسائط. موجودة في الدور الجاهز "مدير المتجر"، وأدوار مدير المتجر الموجودة اللي معاها `products` خدتها. **صلاحية منصة جديدة `themes.manage`**: كتالوج القوالب. بقوا 12 صلاحية في المتجر و 9 في المنصة.
- **حد جديد في الباقة `max_store_themes`:** الثيمات اللي في المكتبة بره الأرشيف، والمنشور منهم (المجانية 2، الأساسية 5، النمو 10، الاحترافية 20). المؤرشف ما بيتحسبش. لو المتجر عدّى الحد بعد نزول الباقة، المنشور بيفضل دايمًا، والباقي بيتأرشف بـ `archived_reason: over_limit` (`store_themes` في شاشة تجاوز الحدود، قسم 17.6).
- **مفيش حاجة بتتمسح:** الثيم بيتأرشف، والنسخة بتتسحب، والقالب بيتقاعد، والصورة بتتأرشف؛ وكل تغيير بيتسجّل مع اللي عمله.
- **رفع الصور زي ما هو:** `POST /admin/media` لسه بيرجّع `url` و `path`، ودلوقتي بيرجّع كمان عنصر الوسائط كله بالـ `id` بتاعه.

### 20.2 الـ endpoints

| Method | المسار | الصلاحية | بيعمل إيه |
|---|---|---|---|
| GET | `/admin/theme-catalog` | `themes` | القوالب المنشورة اللي ليها نسخة مطروحة، بصفحات `{ items, meta }` (من المرحلة (ج): فلاتر وترتيب وصفحات، قسم 20.23؛ ومن المرحلة (د) حالة الشراء، 20.33) |
| GET | `/admin/theme-catalog/{key}` | `themes` | قالب واحد: نسخه المطروحة، والسكشنز ومجموعات الإعدادات والـ presets بتاعته |
| GET · POST | `/admin/themes` | `themes` | المكتبة (`role`: published، unpublished، archived، all) ومعاها `meta: { limit, used }` · إضافة قالب `{ theme_key, name? }` |
| GET · PATCH | `/admin/themes/{id}` | `themes` | ثيم واحد ومعاه `events` و `publications` · تغيير الاسم `{ name }` |
| POST | `/admin/themes/{id}/duplicate` · `/publish` · `/archive` · `/restore` | `themes` | نسخ (`{ name? }`)، نشر (`{ note? }`)، أرشفة، استرجاع |
| GET · PUT | `/admin/themes/{id}/settings` | `themes` | شاشة الإعدادات · حفظ المسودة `{ settings, note? }` |
| POST | `/admin/themes/{id}/settings/publish` | `themes` | المسودة بتبقى القيم المنشورة (`{ note? }`) |
| GET · POST | `/admin/media` | `products` أو `settings` أو `themes` | مكتبة الوسائط (`status`، `search`، `page`، `per_page`) · الرفع (زي الأول، ودلوقتي بـ `id`) |
| GET · PATCH | `/admin/media/{id}` | نفسها | صورة واحدة بتاريخها · النص البديل `{ alt: { ar?, en? } }` |
| POST | `/admin/media/{id}/archive` · `/restore` | نفسها | أرشفة · استرجاع |
| GET | `/storefront/theme` | من غير (`X-Store`) | الثيم المنشور: قسم 20.6 |
| GET · POST | `/platform/themes` | `themes.manage` | القوالب (`status`؛ ومن المرحلة (ج) كمان `pricing` و `tag` و `search`، بصفحات `{ items, meta }`: 20.27) · إنشاء قالب (مسودة) |
| GET · PATCH | `/platform/themes/{id}` | `themes.manage` | قالب واحد ومعاه `versions` و `history` · البيانات والسعر والحالة والافتراضي (بـ `reason`) |
| POST | `/platform/themes/{id}/versions` | `themes.manage` | رفع نسخة `{ manifest, changelog, migrates_from? }` (مسودة) |
| GET | `/platform/themes/{id}/versions/{versionId}` | `themes.manage` | نسخة واحدة بالـ manifest بتاعها |
| POST | `/platform/themes/{id}/versions/{versionId}/release` · `/withdraw` | `themes.manage` | الطرح (قسم 20.7) · السحب `{ reason }` |

### 20.3 شاشة المكتبة (التصميم ← الثيمات)

- `admin.themes.list()`: الثيم المنشور الأول، في كارت لوحده ("المنشور")، وبعدين الباقيين. اعرض `meta.used` من `meta.limit` ("2 من 5 ثيمات")؛ و `limit` بـ null = من غير حد.
- كل كارت: `name`، واسم القالب `theme.name`، و `version.version`، وشارة "تجربة" لما `license_status` يبقى `trial`، و"تغييرات مش منشورة" لما `settings_has_unpublished_changes`، و `update_available` ومعاه "فيه تحديث" (من المرحلة (هـ) بيفتح شاشة التحديث: 20.44).
- الزراير: تخصيص (فورم الإعدادات)، نشر، نسخ، تغيير الاسم، أرشفة (مش على المنشور)، واسترجاع في تاب "المؤرشفة". `archived_reason: over_limit` = اتأرشف بسبب نزول الباقة: قول كده على الكارت.
- "إضافة ثيم" بيفتح الكتالوج (`admin.themeCatalog.list()`، بصفحات `{ items, meta }`: 20.23): القالب المجاني بيتضاف على طول (`addable`)؛ والمدفوع بيبيّن سعره، وينفع يتضاف تجربة، ومن المرحلة (د) بيتشرى بزرار "شراء" لما `purchasable` يبقى true (20.32 و 20.33).
- `402 theme_library_full` (الإضافة أو النسخ أو الاسترجاع): اقترح أرشفة ثيم أو ترقية الباقة (`errors.limit`، `errors.used`).

### 20.4 فورم الإعدادات (تخصيص)

- `admin.themes.settings(id)` بيدّي كل حاجة: `groups` (تاب لكل مجموعة، وحقولها بالترتيب)، و `presets`، و `draft` (القيم اللي بتتعدّل)، و `published`، و `has_unpublished_changes`، و `media` (الصور بالـ id).
- **ابني كل input من `type` بتاع الحقل:** `text` و `richtext` باللغتين (`{ ar, en }`)، و `number` و `range` (بـ `min` و `max` و `step` و `unit`)، و `checkbox`، و `select` و `font` (من `options`)، و `color` (`#RRGGBB`)، و `image` (اختيار من الوسائط)، و `product` و `category` و `page` (`{ type, id }`)، و `link`. الاسم من `label` بلغة الواجهة، و `info` نص مساعدة.
- **الصور ids مش عناوين:** القيمة `{ "mediaId": "<id>" }` أو `null`. اختار من `admin.media.list()`، أو ارفع بـ `admin.uploadImage()` واستخدم الـ `id` اللي راجع. اعرض الصورة من `media[id].url`؛ والصورة اللي `status: archived` لسه بتيجي: اعرض مكانها صورة بديلة.
- **حفظ** = `admin.themes.saveSettings(id, { settings })` (ابعت الحقول اللي اتغيّرت؛ الباقي بيفضل بقيمته في المسودة): مراجعة "saved"، والواجهة ما بتتغيّرش. **نشر** = `admin.themes.publishSettings(id)`: على الثيم المنشور الواجهة بتعرضها على طول.
- `422 theme_document_invalid` أو `theme_reference_invalid`: `errors` بالمسار (`"settings.color_primary"`)؛ اعرض كل رسالة تحت حقلها.
- الـ preset بيملا الفورم بس؛ مفيش حاجة بتتحفظ لحد ما التاجر يدوس حفظ.

### 20.5 نشر ثيم

- `admin.themes.publish(id)` بيبدّل الثيم المنشور على طول؛ والقديم بيفضل في المكتبة مش منشور. اطلب تأكيد ("ده هيغيّر التصميم اللي عملاءك شايفينه دلوقتي").
- **ثيم التجربة ما ينفعش يتنشر:** `402 theme_license_required` (قالب مدفوع المتجر ماعندوش ترخيص فعّال ليه؛ اشتريه: 20.32). ينفع يتعدّل عادي: اعرض شارة "تجربة" وعطّل زرار النشر؛ وبيبقى `licensed` أول ما الترخيص يتفعّل.
- أرشفة الثيم المنشور: `409 theme_is_published` (انشر ثيم تاني الأول).
- كل نشر بيتسجّل (`publications` في صفحة الثيم، ومعاه `reason`: `merchant`، `migration`، `store_created`، و `license_fallback` من المرحلة (د)، لما السيستم يحوّل متجر ترخيصه خلص للقالب الافتراضي: 20.34).

### 20.6 الواجهة: `GET /storefront/theme` وتحديث الكاش

- `storefront.theme()` بيرجّع الثيم المنشور بس: `theme.key`، و `version`، و `settings` (القيم المنشورة، عمره ما بيرجّع مسودة)، و `header` و `footer` (المستندات المنشورة بتاعتهم)، و `media` و `revision` (ومن المرحلة (هـ) كمان `logo_source` و `brand`: ارسم اللوجو واللون الأساسي من `brand`، 20.46). اعرض كل صفحة بيه. `404 theme_not_available` = المتجر مالوش ثيم منشور (المفروض ما يحصلش): اعرض شكل بسيط بديل.
- **الكاش** بالمتجر و `revision` (أحدث رقم مراجعة منشورة في الرد).
- **التحديث:** لما ثيم أو إعداداته يتنشروا، الباك إند بيبعت لـ `POST /api/revalidate` بتاع الواجهة (إعداد المنصة `themes.storefront_revalidate_url`) الـ body ده `{ id, event, store_id, tags, payload, sent_at }`: الـ `event` يا `theme_published` يا `theme_settings_published`، و `tags` زي `store:{id}` و `theme:{id}` (`StorefrontRevalidateBody` في `types.ts`).
- **اتأكد من التوقيع الأول:** الهيدرز `X-Souqly-Timestamp` (ثواني Unix) و `X-Souqly-Signature: sha256=<hex>`، والـ hex = HMAC-SHA256(secret، `"{timestamp}.{body}"`) بالسر المشترك `STOREFRONT_REVALIDATE_SECRET` (نفس القيمة عند الطرفين). احسبه على الـ body الخام زي ما وصل، وقارن بوقت ثابت، وارفض الـ timestamp القديم (أقدم من 5 دقايق مثلًا). رد بـ `2xx` لما تخلص؛ أي حاجة تانية بتتعاد، لحد `themes.revalidate_max_attempts`.
- من غير العنوان أو السر مفيش حاجة بتتبعت (كل إشعار بيتسجّل `skipped_not_configured`): لحد ما الاتنين يتحطوا، خلي الكاش قصير.

### 20.7 لوحة المنصة: القوالب والنسخ (`themes.manage`)

- القالب بيبدأ مسودة: `key` (ثابت على طول)، و `name`، و `description`، و `pricing_type`، وللمدفوع `price_amount` بالوحدات الصغيرة و `currency` (**سعر واحد وعملة واحدة لكل قالب، زي الباقات**)، و `preview_images` (من المرحلة (ج) معرّفات صور المنصة، والرد بيرجّعها `[{ media_id, url, width, height, alt }]`: 20.27) و `tags`.
- تغيير السعر أو الحالة أو الافتراضي محتاج `reason` (3 حروف أو أكتر) وبيتسجّل في `history`. الحالات: مسودة ← مراجعة ← منشور ← متقاعد (ومن المراجعة يرجع مسودة، ومن المتقاعد يرجع منشور)؛ والنشر محتاج نسخة مطروحة. القالب الافتراضي مجاني ومنشور، ولازم يبقى فيه واحد دايمًا.
- **رفع نسخة:** الـ manifest بـ JSON (`schemaVersion` 1)، وبيتراجع على الـ JSON Schema الرسمي؛ `422 theme_document_invalid` والمشاكل بالمسار: اعرضها كقايمة.
- **الطرح:** لو `themes.storefront_capabilities_url` متحط، كل سكشن بيتراجع على الواجهة المنشورة: `409 theme_version_unsupported_sections` (`errors.sections`) أو `502 storefront_capabilities_unavailable`. من غيره: `409 theme_compatibility_unchecked` لحد ما يتبعت بـ `confirm_unchecked: true` و `reason`؛ اعرض تأكيد فيه خانة للسبب. النسخة بتسجّل `checked` أو `unchecked_confirmed`.
- **السحب:** بسبب، وبس طول ما مفيش متجر عنده ثيم عليها (`409 theme_version_in_use`). والنسخة المطروحة عمرها ما بتتغيّر.

### 20.8 هوية المتجر ولوجو الثيم: اختيار `logo_source`

- هوية المتجر (`PATCH /admin/store`: `branding.logo_url`، `branding.primary_color`) دايمًا للإيميلات والفواتير ولوحة التحكم. **ومن المرحلة (هـ) الثيم هو اللي بيختار** الواجهة تعرض إيه بإعداده `logo_source`: `store_branding` (لوجو هوية المتجر ولونها، وماشيين معاها: تغيير الهوية بيعمل تحديث للواجهة) أو `custom` (الـ `logo` و `color_primary` بتوع الثيم نفسه، وده الافتراضي؛ والثيمات اللي قبل 1.1.0 فضلت عليه). وتعديل واحد عمره ما بيكتب في التاني.
- في اللوحة: "بيظهر في الإيميلات والفواتير، وفي واجهة متجرك لما الثيم يستخدم هوية المتجر" جنب الهوية؛ واختيار `logo_source` جنب لوجو الثيم، مع لينك بين الشاشتين. والواجهة بترسم `brand`، عمرها ما بترسم `settings.logo` (20.46).

### 20.9 الأخطاء

| `code` | HTTP | إمتى | تعمل إيه |
|---|---|---|---|
| `theme_license_required` | 402 | نشر ثيم تجربة | سيبه مش منشور؛ واعرض "شراء" (20.32) |
| `theme_library_full` | 402 | الإضافة أو النسخ أو الاسترجاع فوق `max_store_themes` | اقترح أرشفة ثيم أو ترقية |
| `theme_is_published` | 409 | أرشفة الثيم المنشور، أو نشره تاني | انشر ثيم تاني الأول |
| `theme_is_archived` · `theme_not_archived` | 409 | عملية على ثيم مؤرشف · استرجاع ثيم مش مؤرشف | استرجعه الأول · اعمل reload |
| `theme_not_available` | 409 · 404 | قالب مش في الكتالوج · مفيش ثيم منشور في الواجهة | اعمل reload للكتالوج · اعرض شكل بديل |
| `theme_document_invalid` · `theme_reference_invalid` | 422 | إعدادات مش مظبوطة · id مش بتاع المتجر | اعرض `errors` تحت كل حقل |
| `media_state` | 409 | أرشفة صورة مؤرشفة، أو استرجاع صورة شغّالة | اعمل reload |
| `theme_version_*`، `theme_compatibility_unchecked`، `invalid_theme_status_transition`، `theme_default_required` | 409 | المنصة: النسخ والحالات | اعرض الرسالة؛ والتفاصيل في `errors` |
| `storefront_capabilities_unavailable` | 502 | طرح في المنصة: الواجهة ما ردّتش | جرّب تاني بعدين |

### 20.10 في `types.ts` و `api-client.ts`

**Types جديدة:** `MediaAsset`، `MediaAssetEvent`، `MediaAssetDetail`، `MediaQuery`، `MediaAltInput`، `MediaSource`، `MediaStatus`، `MediaVariantsStatus`، `MediaEventName`، `Bilingual`، `PlatformActor`، `StoreActor`، `ThemePricingType`، `ThemeStatus`، `ThemeVersionStatus`، `ThemeCompatibilityStatus`، `StoreThemeRole`، `ThemeLicenseStatus`، `StoreThemeOrigin`، `StoreThemeArchivedReason`، `ThemeRevisionKind`، `ThemePublicationReason`، `StoreThemeEventName`، `ThemeTemplateType`، `StorefrontNotificationStatus`، `ThemeVersionSummary`، `ThemeCatalogEntry`، `ThemeCatalogDetail`، `ThemeRevisionSummary`، `StoreTheme`، `StoreThemeListMeta`، `StoreThemeEvent`، `StoreThemePublication`، `StoreThemeDetail`، `StoreThemeQuery`، `ThemeFieldType`، `ThemeSettingField`، `ThemeSettingGroup`، `ThemePreset`، `MediaRef`، `ThemeEntityRef`، `ThemeLinkValue`، `ThemeSettingValue`، `ThemeSettingValues`، `ThemeMediaEntry`، `ThemeSettingsScreen`، `ThemeSettingsInput`، `ThemeTemplateDocument`، `StorefrontThemeGroup`، `StorefrontTheme`، `StorefrontRevalidateBody`، `PlatformTheme`، `ThemeVersion`، `ThemeStatusChange`، `PlatformThemeDetail`، `PlatformThemeInput`، `PlatformThemeUpdateInput`، `ThemeVersionInput`، `ThemeReleaseInput`، `ThemesPlatformSettings`. **حقول جديدة في:** `MediaUpload` (بقى `MediaAsset` كله)، و `Permission` (`themes`)، و `PlatformPermission` (`themes.manage`)، و `Entitlements` و `Usage` (`max_store_themes`)، و `OverLimitKey` (`store_themes`)، و `PlatformSettings` و `PlatformSettingsInput` (`themes`، 14 مفتاح)، و 19 كود خطأ جديد في `ErrorCode`.

**الـ client:** `admin.themeCatalog.list` و `get`؛ و `admin.themes.list` (بالـ `meta`) و `get` و `add` و `duplicate` و `rename` و `publish` و `archive` و `restore` و `settings` و `saveSettings` و `publishSettings`؛ و `admin.media.list` و `get` و `updateAlt` و `archive` و `restore` (و `admin.uploadImage` بقى بيرجّع الـ `id`)؛ و `storefront.theme`؛ و `platform.themes.list` و `get` و `create` و `update` و `versions.upload` و `get` و `release` و `withdraw`؛ وفي الأساس `http.listWithInfo` (قايمة الـ `meta` بتاعتها مش أرقام صفحات).

### 20.11 المرحلة (ب) في سطور (commit `eb15d27`)

- **قوالب الصفحات:** كل ثيم ليه قالب لكل نوع صفحة (`index`، `product`، `category`، `page`، `cart`، `search`، `account`، `not_found`، ومجموعتين `header` و `footer`)، وكل واحد ليه مسودة ومراجعة منشورة. **القوالب البديلة** (`product.offer`) موجودة بس لـ `product` و `category` و `page`، ومحتاجة ميزة الباقة `alternate_templates` (مقفولة في المجانية).
- **المراجعات والرجوع:** كل حفظ ونشر ورجوع مراجعة مترقّمة؛ وفوق `themes.revisions_kept` لكل هدف الأقدم بيتنقل للأرشيف، عمره ما بيتمسح، والمنشورة عمرها ما بتتأرشف.
- **روابط المعاينة:** token عمره قصير بيعرض مسودات ثيم على الواجهة الحقيقية، وعمره ما بيتكاش ولا بيتأرشف في محركات البحث.
- **الصفحات الحرة** (من نحن، سياسة الاستبدال): مسودة ومنشورة ومؤرشفة؛ وحد جديد في الباقة `max_pages` (المجانية 5، الأساسية 20، النمو 50، الاحترافية 200).
- **`GET /storefront/render`:** نداء واحد لكل صفحة في الواجهة، فيه القالب ومستنده وكل حاجة بيشاور عليها. و**إشعارات** للمنتجات والأسعار والمخزون والأقسام والقوالب والصفحات، والمتجر والمنصة يقدروا يعرضوها ويعيدوا إرسالها.
- **25 endpoint جديد** (الإجمالي بقى 261) و **508 اختبار**. و `template_suffix` على المنتجات والأقسام والصفحات؛ و `image_media_ids` على المنتج في اللوحة.

### 20.12 الـ endpoints (المرحلة (ب))

| Method | المسار | الصلاحية | بيعمل إيه |
|---|---|---|---|
| GET · POST | `/admin/themes/{id}/templates` | `themes` | قوالب الثيم (`status`: active، archived، all) ومعاها `meta: { alternate_templates, alternate_types }` · قالب بديل جديد `{ template_type, suffix, copy_from_template_id? }` |
| GET · PUT | `/admin/themes/{id}/templates/{templateId}` | `themes` | قالب واحد للمحرر · حفظ المسودة `{ document, note? }` |
| POST | `/admin/themes/{id}/templates/{templateId}/publish` · `/archive` · `/restore` | `themes` | نشر (`{ note? }`) · أرشفة قالب بديل · استرجاعه |
| GET | `/admin/themes/{id}/revisions` | `themes` | المراجعات (`target`، `template_id`، `status`، `kind`، `page`، `per_page`)، و `meta.revisions_kept` |
| GET · POST | `/admin/themes/{id}/revisions/{revisionId}` · `/restore` | `themes` | مراجعة واحدة بمستندها · الرجوع ليها (`{ note? }`) |
| POST | `/admin/themes/{id}/preview-token` | `themes` | token معاينة (قسم 20.15) |
| GET · POST | `/admin/pages` | `themes` | الصفحات (`status`، `search`، `page`، `per_page`) ومعاها `meta: { limit, used }` · صفحة جديدة (مسودة) |
| GET · PATCH | `/admin/pages/{id}` | `themes` | صفحة واحدة ومعاها `events` · تعديلها |
| POST | `/admin/pages/{id}/publish` · `/unpublish` · `/archive` · `/restore` | `themes` | نشر · رجوع لمسودة · أرشفة · استرجاع كمسودة |
| GET · POST | `/admin/storefront-notifications` · `/{id}/retry` | `themes` | إشعارات المتجر (`status`، `event`) · إعادة إرسال واحد فشل |
| GET | `/storefront/render` | من غير (`X-Store`) | مسار في الواجهة، بيترسم من رد واحد: قسم 20.16 |
| GET | `/storefront/pages/{slug}` | من غير (`X-Store`) | صفحة منشورة |
| GET · POST | `/platform/stores/{id}/storefront-notifications` · `/{notificationId}/retry` | `themes.manage` | إشعارات متجر واحد · إعادة إرسال واحد فشل |

### 20.13 قوالب الصفحات والقوالب البديلة (التصميم ← الصفحات والقوالب)

- `admin.themes.templates.list(themeId)`: الافتراضية الأول، بالنوع، وبعدين البدائل بتاعة كل نوع. كل سطر: `handle`، و"تغييرات مش منشورة" لما `has_unpublished_changes`، و `used_by_count` (كام منتج أو قسم أو صفحة اختاروه)، و `status`.
- **المحرر** (`templates.get`): `draft` للتعديل، و `published` للمقارنة، و `editor.sections` و `editor.blocks` (اللي ينفع يتحط على النوع ده، بإعداداته)، و `editor.locked_sections` (موجودة مرة واحدة كل واحدة: عمرها ما بتتشال ولا تتكرر)، و `editor.limits`، و `media` بالـ id. ابني inputs الإعدادات بالظبط زي 20.4.
- **حفظ** = `templates.save(themeId, templateId, { document })` بالمستند كله: مراجعة "saved"، والواجهة ما بتتغيّرش. **نشر** = `templates.publish(...)`: على الثيم المنشور الواجهة بتعرضه على طول.
- **قالب بديل جديد** (`templates.create`): `template_type` يا product يا category يا page، و `suffix` (حروف صغيرة وأرقام و `_` و `-`). **بيتنشر على طول** كنسخة من الافتراضي (أو من `copy_from_template_id`)، عشان المنتجات تقدر تشاور عليه من أول لحظة. من غير الميزة: `402 feature_not_in_plan`؛ خبّي الزرار لما `meta.alternate_templates` يبقى false، مع تلميح للترقية.
- **الأرشفة** (للبدائل بس): `falls_back` في الرد فيه المنتجات أو الأقسام أو الصفحات اللي بقت بتتعرض بالافتراضي؛ اعرضها "دول هيستخدموا القالب الافتراضي". والاسترجاع بيرجّعه (لازم الباقة تسمح بالبدائل).
- **اختيار القالب** في فورم المنتج أو القسم أو الصفحة: select اسمه "القالب" فيه `default` والبدائل الشغّالة في الثيم **المنشور** للنوع ده؛ ابعت `template_suffix`. أي حاجة تانية: 422 على `template_suffix`.

### 20.14 المراجعات والرجوع

- `admin.themes.revisions.list(themeId, { target, template_id })`: الأحدث الأول، وكل واحدة فيها `number`، و `kind` (created، saved، published، restored، migrated)، و `note`، و `by`، و `at`، و `status`. تاب "المؤرشفة" بـ `status: 'archived'`، وقول "بيتحفظ آخر `meta.revisions_kept` لكل هدف".
- **عاين المراجعة** بـ `revisions.get` (الـ `document` و `media` بتوعها) قبل الرجوع.
- **الرجوع** = `revisions.restore(themeId, revisionId)`: مستندها بيبقى **المسودة**، كمراجعة "restored" جديدة؛ و**مفيش حاجة بتتنشر**. بعدها اعرض "اترجعت كمسودة: انشرها عشان تظهر" مع زرار نشر. والمراجعة المؤرشفة ينفع ترجعلها برضه.

### 20.15 روابط المعاينة

- في اللوحة، "معاينة" بتنادي `admin.themes.previewToken(themeId)` (أي ثيم مش مؤرشف، حتى لو تجربة) وتفتح `{storefront}/?preview_token={token}` في تاب جديد. الـ token بيعيش `expires_in_minutes` (الإعداد `themes.preview_token_minutes`).
- **الواجهة** بتقرا `preview_token` في أول طلب، وتحفظه في **cookie للمعاينة بس** (HttpOnly، SameSite=Lax، بتخلص عند `expires_at`)، وتشيله من العنوان، ومن بعدها تبعته في هيدر **`X-Preview-Token`** لـ `/storefront/theme` و `/storefront/render` و `/storefront/pages/{slug}` (`createStorefrontApi({ previewToken })`). اعرض شريط "معاينة: مش منشور" وزرار "خروج من المعاينة" بيمسح الـ cookie.
- **عمرك ما تكاش رد معاينة** (`preview: true`؛ والرد كمان فيه `Cache-Control: no-store` و `X-Robots-Tag: noindex, nofollow`): اعرضه dynamic، بره الكاش المشترك.
- `401 preview_token_invalid` ومعاه `errors.reason` (`malformed`، `signature`، `expired`، `other_store`، `unknown`، `theme_archived`): امسح الـ cookie، واعرض "رابط المعاينة خلص: افتحه تاني من اللوحة"، وبعدها اعرض الواجهة المنشورة.
- في المعاينة، `render(path, template)` يقدر يعرض قالب بديل باسمه قبل ما أي حاجة تشاور عليه.

### 20.16 الواجهة: `GET /storefront/render` والكاش والتحديث

- **نداء واحد لكل صفحة:** `shop.render(path)` بيرجّع `{ status, data }`. اقرا `data.type` (index، product، category، page، cart، search، account، not_found)، و `data.template`، و `data.document` (السكشنز بالترتيب)، و `data.entity` (المنتج بسعره ومخزونه اللحظي، أو القسم، أو الصفحة)، و `data.data`. ارسم الهيدر والفوتر من `shop.theme()` (بقى فيه `data` و `cache_tags` هو كمان).
- **404:** مسار مش معروف، أو منتج أو قسم أو صفحة مش معروضين للبيع أو ظاهرين أو منشورين، بيرد **HTTP 404 بنفس الـ body** (النوع `not_found` وقالب `not_found`). الـ client بيرجّعه كبيانات (`status: 404`): اعرضه وابعت 404 للمتصفح.
- **القالب:** `template.fallback` بـ true معناه إن الافتراضي بيتعرض مكان البديل المطلوب؛ و `fallback_reason` يا `not_found` (الثيم مالوش بديل شغّال بالاسم ده) يا `not_in_plan` (البدائل مقفولة في الباقة). اعرض عادي؛ ده للـ logs واللوحة، مش للمشتري.
- **المراجع:** الإعدادات بتشاور على المنتجات والأقسام والصفحات والصور بالـ id (`{ type, id }`، `{ mediaId }`)؛ دوّر على كل واحد في `data.products` و `data.categories` و `data.pages` و `data.media`. **المرجع اللي مش موجود هناك مش متاح دلوقتي** (مؤرشف، مسودة، مخفي، فوق الباقة): اعرض البديل الآمن بتاع السكشن، عمره ما يبقى error. وشبكات المنتجات وقوايم الأقسام متحلولة جاهزة في `data.sections[sectionId]` (`products` أو `categories`، ids بالترتيب).
- **الكاش:** خلّي مفتاح الرد بالمتجر و `path` واللغة (نصوص المنتجات بتيجي بلغة الطلب) و `theme.settings_revision` و `revision.number`؛ وعلّمه بالـ **`cache_tags`** (`store:{id}`، `theme:{id}`، `template:{id}`، `product:{id}`، `category:{id}`، `page:{id}`). وعمرك ما تكاش `preview: true`.
- **التحديث:** الإشعار الموقّع لـ `POST /api/revalidate` (اتأكد من التوقيع الأول، زي 20.6: `X-Souqly-Timestamp`، و `X-Souqly-Signature: sha256=<hex>` والـ hex = HMAC-SHA256 لـ `"{timestamp}.{body}"` بالسر المشترك) بقى فيه الأحداث `template_published`، `template_archived`، `template_restored`، `page_published`، `page_updated`، `page_unpublished`، `page_archived`، `product_created`، `product_updated`، `product_price_changed`، `product_stock_changed` (ومعاها الطلبات والإلغاء والمرتجعات)، `product_archived`، `product_deleted`، `category_changed`. **امسح كل رد متكاش الـ `cache_tags` بتاعته فيها أي tag من `tags` اللي في الـ body**؛ واسم الحدث للـ logs بس. والإشعارات بتتبعت بس بعد ما التغيير يتثبّت، مرة واحدة في الطلب.
- `shop.page(slug)` بيرجّع صفحة منشورة واحدة (ومعاها `cache_tags`) للموقع اللي عايز الصفحات بره render.

### 20.17 الصفحات الحرة (التصميم ← الصفحات)

- `admin.pages.list()`: تابات الكل، المسودات، المنشورة، المؤرشفة؛ وخانة بحث؛ و"3 من 5 صفحات" من `meta.used` و `meta.limit` (null = من غير حد).
- **الفورم:** `slug` (حروف صغيرة وأرقام بينهم `-`؛ والعنوان بيبقى `/pages/{slug}`)، و `title` باللغتين (واحدة على الأقل)، و `body` نص منسّق باللغتين، و `template_suffix` (`default` أو بديل للصفحات)، و `seo` (العنوان والوصف باللغتين).
- **المحتوى:** بس الـ tags اللي النص المنسّق في الثيم بيسمح بيها؛ أي حاجة تانية **بتترفض بـ 422، مش بتتنضف**، فاستخدم محرر بيطلّع الـ tags دي بس. وأطول محتوى `themes.page_body_max_chars` حرف لكل لغة (50,000 افتراضيًا).
- **الدورة:** بتتعمل مسودة · `publish` · `unpublish` (ترجع مسودة) · `archive` (بتنزل من الواجهة وتخرج من العدّ؛ والـ slug بيفضل محجوز) · `restore` (ترجع **مسودة**). وكل تغيير في `events` في شاشة الصفحة، مع اللي عمله.
- `archived_reason: over_limit` = اتأرشفت بسبب نزول الباقة (الأحدث تعديلًا فضلت)؛ وبترجع لوحدها، بالحالة اللي كانت عليها، لما الباقة يبقى فيها مكان. قول كده على السطر.
- الأخطاء: `422 page_slug_reserved` (مسارات الواجهة نفسها، `errors.reserved_paths`)، و `409 page_slug_taken` (`errors.page_id`، ممكن تكون مؤرشفة: اقترح فتحها)، و `402 plan_limit_reached`.

### 20.18 إشعارات الواجهة (اللوحة والمنصة)

- شاشة "تحديث الواجهة" تحت التصميم: `admin.storefrontNotifications.list({ status, event })`، الأحدث الأول، وكل واحد فيه `event`، و `tags`، و `status` (pending، sent، failed، skipped_not_configured)، و `attempts`، و `response_status`، و `last_error`، وكل إعادة إرسال في `retries`.
- `meta.configured` بـ false: اعرض تنبيه "عنوان الواجهة أو السر مش متحطين في المنصة: التغييرات هتظهر لما الكاش يخلص".
- **إعادة الإرسال:** زرار على سطر `failed` بس (`storefrontNotifications.retry(id)`)؛ غير كده `409 notification_not_failed`. المحاولات بتبدأ من الأول، وإعادة الإرسال بتتسجّل مع اللي طلبها.
- **لوحة المنصة** (`themes.manage`): نفس القايمة لكل متجر في صفحة المتجر (`platform.storefrontNotifications.list(storeId)`)، مع إعادة الإرسال، للدعم لما واجهة تعرض حاجة قديمة.

### 20.19 الأخطاء (المرحلة (ب))

| `code` | HTTP | إمتى | تعمل إيه |
|---|---|---|---|
| `feature_not_in_plan` | 402 | إنشاء أو استرجاع قالب بديل من غير `alternate_templates` | اقترح الترقية |
| `plan_limit_reached` | 402 | إنشاء أو استرجاع صفحة فوق `max_pages` | اقترح أرشفة صفحة أو الترقية |
| `template_suffix_taken` | 409 | فيه بديل من النوع ده بالاسم ده (ممكن مؤرشف) | اقترح استرجاع `errors.template_id` |
| `template_is_default` · `template_is_archived` · `template_not_archived` | 409 | أرشفة قالب افتراضي · تعديل قالب مؤرشف · استرجاع قالب شغّال | خبّي الزرار · استرجعه الأول · اعمل reload |
| `preview_token_invalid` | 401 | token معاينة غلط أو خلص (`errors.reason`) | امسح الـ cookie واعرض الواجهة المنشورة |
| `page_slug_reserved` · `page_slug_taken` | 422 · 409 | مسار محجوز · slug مستخدم | اعرضه تحت خانة الـ slug |
| `page_is_archived` · `page_not_archived` · `page_state` | 409 | تعديل صفحة مؤرشفة · استرجاع صفحة شغّالة · نشر صفحة منشورة (أو إلغاء نشر مسودة) | اعمل reload |
| `notification_not_failed` | 409 | إعادة إرسال إشعار ما فشلش | اعمل reload للقايمة |
| `validation_failed` على `template_suffix` | 422 | منتج أو قسم أو صفحة اتدّالها بديل مش في الثيم المنشور | اعرض اختيارات الـ select بس |

### 20.20 في `types.ts` و `api-client.ts` (المرحلة (ب))

**Types جديدة:** `ThemeRevisionStatus`، `StorefrontNotificationEvent`، `ThemeTemplateStatus`، `AlternateTemplateType`، `ThemeTemplateSummary`، `ThemeTemplateListMeta`، `ThemeTemplateDetail`، `ThemeTemplateArchived`، `ThemeTemplateInput`، `ThemeTemplateSaveInput`، `ThemeRevisionQuery`، `ThemeRevision`، `ThemeRevisionListMeta`، `PreviewToken`، `PreviewTokenInvalidReason`، `PageStatus`، `PageArchivedReason`، `PageEventName`، `StorePage`، `PageEvent`، `StorePageDetail`، `StorePageListMeta`، `StorePageQuery`، `StorePageInput`، `StorefrontPage`، `StorefrontRenderType`، `TemplateFallbackReason`، `StorefrontRenderData`، `StorefrontRender`، `StorefrontNotificationRetry`، `StorefrontNotification`، `StorefrontNotificationQuery`، `StorefrontNotificationListMeta`. **حقول جديدة في:** `Category` و `StorefrontProduct` و `ProductInput` (`template_suffix`)، و `AdminProduct` (`template_suffix`، `image_media_ids`)، و `ThemeRevisionSummary` (`status`، `archived_at`)، و `StorefrontTheme` (`preview`، `data`، `cache_tags`)، و `StorefrontRevalidateBody` (كل الأحداث)، و `StoreThemeEventName` (7 أحداث)، و `Entitlements` (`alternate_templates`، `max_pages`)، و `Usage` (`max_pages`)، و `OverLimitKey` (`pages`)، و `ThemesPlatformSettings` (`page_body_max_chars`)، و 11 كود خطأ جديد في `ErrorCode`.

**الـ client:** `admin.themes.templates.list` و `create` و `get` و `save` و `publish` و `archive` و `restore`؛ و `admin.themes.revisions.list` و `get` و `restore`؛ و `admin.themes.previewToken`؛ و `admin.pages.list` و `get` و `create` و `update` و `publish` و `unpublish` و `archive` و `restore`؛ و `admin.storefrontNotifications.list` و `retry`؛ و `platform.storefrontNotifications.list` و `retry`؛ و `storefront.render` و `page`، واختيار `previewToken` في `createStorefrontApi`؛ و `template_suffix` في `admin.categories`؛ وفي الأساس `http.getWithStatus` (رد الـ 404 بتاعه لسه فيه بيانات).

### 20.21 المرحلة (ج) في سطور (commit `ac67787`)

- **الكتالوج كِبر:** فلاتر (`pricing`، `tag`، `search`)، وترتيب (`featured`، `newest`، `name`)، وصفحات من 24؛ وكل كارت بيقول حالة ترخيص المتجر نفسه، وهل ينفع يتضاف دلوقتي، ولو لأ ليه؛ و `meta.library` بيوضح استهلاك المكتبة قصاد الباقة.
- **المعاينة قبل الإضافة:** token معاينة للكتالوج بيعرض الإعدادات الافتراضية لإصدار منشور بمنتجات المتجر وأقسامه وصفحاته المنشورة على الواجهة الحقيقية. ومفيش حاجة بتتضاف للمكتبة.
- **روابط المعاينة بقت بتتعرض وتتلغي** (للثيمات ولمعاينات الكتالوج): اللي يتلغي بيقف على طول، ومتسجّل مرة واحدة بمين وليه.
- **النشر بينبّه على البدائل الناقصة:** لو منتجات أو أقسام أو صفحات طالبة بدائل مش موجودة في الثيم، النشر بيترفض لحد ما التاجر يأكد؛ واللي هيرجع للافتراضي بيتسجّل.
- **لوحة المنصة:** فلاتر وصفحات للقوالب، وعدد الإصدارات، وكام متجر بيستخدم كل قالب ومين هم، والسجل، ومكتبة صور للمنصة لصور الكتالوج (`preview_images` بقت objects صور، مش عناوين).
- **قالب مجاني تاني، `souqly-fashion` 1.0.0** (tag `fashion`): ألوان داكنة ورملي، وخطوط Almarai و Tajawal، وواجهة تحريرية كبيرة، وإطلالات، والإعدادين الجاهزين Noir و Blush. **9 endpoints جديدة** (الإجمالي بقى 270) و **521 اختبار**.

### 20.22 الـ endpoints (المرحلة (ج))

| Method | Path | الصلاحية | بيعمل إيه |
|---|---|---|---|
| GET | `/admin/theme-catalog` | `themes` | بقى بفلاتر وترتيب وصفحات: قسم 20.23 (الرد صفحة فيها `meta`، مش قايمة عريانة) |
| POST | `/admin/theme-catalog/{key}/preview-token` | `themes` | token معاينة للكتالوج `{ version? }` (قسم 20.24) |
| GET | `/admin/theme-catalog/{key}/preview-tokens` | `themes` | tokens معاينة الكتالوج اللي المتجر طلعها للقالب (`status`، `page`، `per_page`) |
| POST | `/admin/theme-catalog/{key}/preview-tokens/{tokenId}/revoke` | `themes` | إلغاء واحد `{ reason }` |
| GET · POST | `/admin/themes/{id}/preview-tokens` · `/{tokenId}/revoke` | `themes` | tokens معاينة الثيم · إلغاء واحد `{ reason }` |
| POST | `/admin/themes/{id}/publish` | `themes` | زي الأول، ومعاه `{ confirm_fallback? }` (قسم 20.26) |
| GET | `/platform/themes` | `themes.manage` | بقى بفلاتر (`status`، `pricing`، `tag`، `search`) وصفحات، ومعاه الأعداد والسجل |
| GET | `/platform/themes/{id}/stores` | `themes.manage` | المتاجر اللي بتستخدم قالب (`usage`: in_library، published، any) |
| GET · POST | `/platform/media` | `themes.manage` | صور المنصة (`page`، `per_page`) · رفع صورة (`file`، `alt[ar]`، `alt[en]`) |
| GET | `/platform/media/{id}` | `themes.manage` | صورة واحدة بسجلها |

### 20.23 شاشة الكتالوج (التصميم ← الثيمات ← إضافة ثيم)

- `admin.themeCatalog.list({ pricing, tag, search, sort, page, per_page })` بترجع `{ items, meta }`: **بقت بصفحات** (`themes.catalog_per_page`، 24، في الصفحة افتراضيًا، لحد `themes.max_per_page`، 100، من المرحلة (د): 20.39)، فاقرا `meta.last_page` وحط ترقيم أو "اعرض أكتر". اعرض الترتيب في select (مميّز · الأحدث · الاسم؛ و `name` بيرتّب بلغة الطلب).
- **الفلاتر:** chips مجاني / مدفوع (`pricing`)، والـ tags كـ chips (`tag`، زي `fashion`)، وخانة بحث (`search`، في الاسم بأي لغة).
- **كل كارت:** أول صورة في `preview_images` كغلاف (`url`، و `alt` بلغة الواجهة؛ واحجز المساحة بـ `width` و `height` لما مايكونوش null)، و `name`، والسعر أو "مجاني"، وشارة من `license_status`: `not_required` ولا حاجة، `trial` "بتجرّبه"، `licensed` "ملكك" (من المرحلة (د) من ترخيص فعّال)، `none` ولا حاجة. ولو `in_library_count` أكبر من 0: "في مكتبتك (2)".
- **زرار "إضافة"** ماشي على `addable`؛ ولو false اشرح السبب من `add_blocked_reason`: `library_full` "مكتبتك مليانة (`meta.library.used` من `meta.library.limit`): أرشف ثيم أو رقّي الباقة"، `not_available` "مابقاش في الكتالوج". وفي القالب المدفوع، زرار "شراء" ماشي على `purchasable` و `purchase_blocked_reason` من المرحلة (د) (20.33).
- **صفحة التفاصيل** (`admin.themeCatalog.get(key)`): الصور كمعرض، و `versions` المنشورة بالتغييرات بتاعتها (الأحدث الأول)، و `sections` بالـ `name` (عمره ما بيبقى فاضي: اسم الـ manifest، وإلا اسم المنصة لنوع السكشن، وإلا النوع نفسه)، و `setting_groups` و `presets`، ومعاها "معاينة" (20.24) و "إضافة".
- اعرض `meta.library` فوق الشبكة ("3 من 5 ثيمات"؛ و `limit` بـ null = من غير حد).

### 20.24 المعاينة قبل الإضافة

- "معاينة" على الكارت أو في صفحة التفاصيل بتنادي `admin.themeCatalog.previewToken(key)` (آخر إصدار منشور؛ و `{ version: '1.0.0' }` لإصدار أقدم) وتفتح `{storefront}/?preview_token={token}` في تاب جديد، بالظبط زي معاينة الثيم (20.15): نفس الـ cookie، ونفس هيدر `X-Preview-Token`، ونفس قاعدة "عمرك ما تكاشه".
- **الواجهة بتعرض إيه:** الإعدادات والهيدر والفوتر وقوالب الصفحات **الافتراضية** للإصدار، بمنتجات المتجر وأقسامه وصفحاته **المنشورة** (المسودات بتاعة ثيمات المتجر نفسه). والردود فيها `preview_kind: 'catalog_version'` و `store_theme_id: null`، وفي الـ render `document_source: 'catalog_default'` و `template.id: null` و `revision: null`.
- **البدائل:** الإصدار مالوش بدائل، فالمنتج اللي طالب `product.offer` بيظهر بالافتراضي (`template.fallback: true`، `fallback_reason: 'not_found'`). ده متوقع في المعاينة دي.
- **شريط المعاينة** لازم يسمّي اللي بيتعاين: "بتعاين القالب {theme.name} {version.version}: لسه ما اتضافش"، ومعاه "أضِفه للمكتبة" (بيرجع للوحة) و "خروج من المعاينة".
- `401 preview_token_invalid` ومعاه `errors.reason` بـ `version_unavailable` (الإصدار اتسحب أو القالب خرج من الكتالوج) أو `revoked`: امسح الـ cookie واعرض الواجهة المنشورة، زي 20.15.

### 20.25 روابط المعاينة: العرض والإلغاء

- في صفحة الثيم (`admin.themes.previewTokens(themeId)`) وفي صفحة قالب الكتالوج (`admin.themeCatalog.previewTokens(key)`): قايمة "روابط المعاينة"، الأحدث الأول، بتابات الكل، شغّالة، خلصت، اتلغت (`status`). وكل صف: مين طلّعه (`issued_by.name`)، و `issued_at`، و `expires_at`، ولـ token الكتالوج الإصدار (`theme_version_id`). والـ token نفسه عمره ما بيظهر تاني.
- **الإلغاء** (للصفوف الشغّالة بس): اطلب سبب (من 3 لـ 500 حرف)، وبعدها `revokePreviewToken(…, tokenId, reason)`. بيقف على طول، لكل اللي معاه الرابط. والصف الملغي بيعرض `revocation.reason` و `revocation.by.name` و `revocation.at`.
- `409 preview_token_already_revoked`: حد لغاه قبلك؛ اعمل reload للقايمة. والإلغاء عمره ما بيترجع: طلّع رابط جديد بدله.
- الإلغاء هو الطريقة لإنهاء رابط معاينة متشارك قبل ما يخلص (قبل المرحلة (ج)، أرشفة الثيم بس هي اللي كانت بتنهيه).

### 20.26 النشر والبدائل ناقصة

- `admin.themes.publish(id)` ممكن دلوقتي يرد **`409 theme_missing_alternates`** ومعاه `errors.missing` (`[{ type, suffix, count }]`، زي `category.sale (1)`) و `errors.requires: ['confirm_fallback']`: منتجات أو أقسام أو صفحات طالبة بدائل مالهاش قالب شغّال في الثيم.
- اعرض تأكيد فيه كل واحد ("3 منتجات بتستخدم القالب `product.offer`، والثيم ده مافيهوش: هيظهروا بالقالب الافتراضي")، ومعاه "انشر برضه" و "إلغاء"؛ ولينك لقوالب الثيم يخلّي التاجر يعمل البدائل الأول.
- "انشر برضه" = `admin.themes.publish(id, { confirm_fallback: true })`. وساعتها ملاحظة النشر بتسجّل اللي رجع للافتراضي ("تظهر بالقالب الافتراضي: …" بلغة اللي نشر)، وكمان حدث `published` بتاع الثيم (`fallback_to_default`).
- نشر التاجر بس هو اللي بيتشيك على ده؛ تغيير الباقة أو النقل عمرهم ما بيقفوا عنده.

### 20.27 لوحة المنصة: القوالب، والمتاجر اللي بتستخدمها، والصور

- **قايمة القوالب** (`platform.themes.list({ status, pricing, tag, search, page, per_page })`): بقت بصفحات (`themes.list_per_page`، 30، افتراضيًا من المرحلة (د)). الأعمدة: الاسم والـ key، والحالة، والسعر، و `versions_count` / `released_versions_count`، والمتاجر: `stores.published` (منشور عليه)، و `stores.in_library` (في مكتبة)، و `stores.ever` (أي وقت، حتى المؤرشف).
- **تاب المتاجر** في القالب (`platform.themes.stores(id, { usage })`): في المكتبة (الافتراضي)، أو منشور، أو أي حاجة؛ وكل صف فيه المتجر (الاسم، والـ slug، والحالة، والباقة)، و `library_count`، و `archived_count`، ومنشور ولا لأ وعلى أنهي إصدار، و `first_added_at` و `last_changed_at`.
- **تاب السجل:** `history` بقى بيسجّل كمان تغييرات `preview_images` (من وإلى: معرّفات الصور بالترتيب)، كل واحد بسببه ومين.
- **الصور:** شاشة "صور المنصة" (`platform.media.list()`، بصفحات `{ items, meta }`، و `upload(file, { ar, en })`، و `get(id)` بسجلها؛ والنص البديل والأرشفة والاسترجاع من المرحلة (د): 20.38). الصور بتتنضّف ويتعاد ترميزها وقت الرفع؛ و `source: 'migrated'` معناها عنوان كان قالب بيستخدمه قبل المرحلة (ج) (`width` و `height` بتوعه null).
- **صور الكتالوج في القالب:** اختار صور المنصة وابعت **معرّفاتها** في `preview_images` (لحد 12، بترتيب العرض). ومعرّف مش لصورة منصة شغّالة: `422` تحت `preview_images.{i}`. والرد بيرجّع كل صورة كـ `{ media_id, url, width, height, alt }`.
- الأعداد جاية من جدول عدّادات بيتحدّث مع كل تغيير في المكتبة؛ مفيش حاجة تعملها refresh في اللوحة.

### 20.28 الأخطاء (المرحلة (ج))

| `code` | HTTP | إمتى | تعمل إيه |
|---|---|---|---|
| `theme_missing_alternates` | 409 | نشر ثيم ناقصه بدائل مستخدمة (`errors.missing`) | اعرض القايمة؛ وابعت تاني بـ `confirm_fallback: true` بعد التأكيد |
| `preview_token_already_revoked` | 409 | إلغاء رابط معاينة مرتين | اعمل reload للقايمة |
| `preview_token_invalid` (`revoked`، `version_unavailable`) | 401 | رابط ملغي · إصدار كتالوج اتسحب أو خرج من الكتالوج | امسح الـ cookie واعرض الواجهة المنشورة |
| `validation_failed` على `preview_images.{i}` | 422 | المنصة: معرّف مش لصورة منصة شغّالة | ارفعها الأول بـ `POST /platform/media` |
| `not_found` | 404 | معاينة كتالوج لإصدار مش منشور، أو قالب مش في الكتالوج | اعمل reload للكتالوج |

### 20.29 في `types.ts` و `api-client.ts` (المرحلة (ج))

**Types جديدة:** `ThemeCatalogLicenseStatus`، `ThemeCatalogAddBlockedReason`، `ThemeCatalogSort`، `ThemePreviewImage`، `ThemeCatalogQuery`، `ThemeCatalogListMeta`، `ThemeCatalogSection`، `PreviewKind`، `PreviewTokenKind`، `PreviewTokenStatus`، `CatalogPreviewToken`، `CatalogPreviewTokenInput`، `PreviewTokenRecord`، `PreviewTokenQuery`، `PreviewTokenListMeta`، `MissingAlternate`، `StoreThemePublishInput`، `ThemeStoreStats`، `PlatformThemeListItem`، `PlatformThemeQuery`، `ThemeStoreUsageFilter`، `ThemeStoreUsageRow`، `ThemeStoreUsageQuery`، `ThemeStoreUsageListMeta`، `PlatformMediaSource`، `PlatformMediaStatus`، `PlatformMediaAsset`، `PlatformMediaAssetEvent`، `PlatformMediaAssetDetail`. **اتغيّر:** `ThemeCatalogEntry` (`license_status` بـ `trial` و `licensed`، و `add_blocked_reason`، و `preview_images` كـ `ThemePreviewImage[]`)، و `ThemeCatalogDetail` (`sections` بـ `name` و `templates`)، و `StorefrontTheme` (`store_theme_id` ممكن null، و `preview_kind`)، و `StorefrontRender` (`document_source` بـ `catalog_default`، و `preview_kind`، و `store_theme_id` و `template.id` ممكن null)، و `PreviewTokenInvalidReason` (`revoked`، `version_unavailable`)، و `PlatformTheme` (`preview_images`)، و `PlatformThemeDetail` (`versions_count`، `released_versions_count`، `stores`)، و `ThemeStatusChange` (`field` بـ `preview_images`)، و `PlatformThemeInput` (`preview_images` كمعرّفات)، و 2 كود خطأ جديد في `ErrorCode`.

**الـ client:** `admin.themeCatalog.list` (بقت `{ items, meta }` ومعاها query)، و `previewToken` و `previewTokens` و `revokePreviewToken`؛ و `admin.themes.previewTokens` و `revokePreviewToken`؛ و `admin.themes.publish(id, { note, confirm_fallback })` (الملاحظة كـ string لسه شغّالة)؛ و `platform.themes.list` (بقت `{ items, meta }` ومعاها query) و `stores`؛ و `platform.media.upload` و `list` و `get`.

### 20.30 المرحلة (د) في سطور (commit `f095d16`)

- **القوالب المدفوعة بقت بتتباع:** صاحب المتجر بيطلب الشراء، وفاتورة بتطلع على طول وبتتدفع زي أي فاتورة (تحويل، وبعدين "حوّلت"؛ والدفع الجزئي بيتحسب). ولما تتدفع كلها، الترخيص بيبقى فعّال وثيمات التجربة اللي على القالب في المتجر بتبقى مرخّصة، فينفع تتنشر. والترخيص مدى الحياة، ومعاه كل تحديثات القالب.
- **الطلبات اللي ما اتدفعتش بتخلص لوحدها:** صاحب المتجر يقدر يلغي الطلب، واللي لسه ما اتدفعش بعد ميعاد استحقاقه بيسقط (فاتورته بتتلغي، والطلب بيتلغي من السيستم). ولا ده ولا ده دين: الشراء اللي مستني الدفع عمره ما بيخلّي المتجر متأخر.
- **المنصة هي اللي بتتصرف في التراخيص:** استرداد خلال `themes.refund_window_days` (14) من التفعيل، وسحب، ومنح، ونقل لمتجر تاني، وإلغاء طلب، كل واحد بسبب مكتوب ومتسجّل. والاسترداد بيتسجّل على الفاتورة؛ والفلوس نفسها بترجع بره السيستم.
- **لما الترخيص يخلص** (اتسترد أو اتسحب أو اتنقل) ثيماته بترجع تجربة على طول، وبعد `themes.license_fallback_days` (7) المتجر اللي لسه بيعرض القالب بيتحوّل للقالب الافتراضي من السيستم. وصاحب المتجر بيوصله إيميل في كل خطوة، بلغته.
- **لوحة المنصة:** التراخيص في كل المتاجر، وتراخيص متجر واحد، وتقرير مبيعات واستخدام لكل قالب، وروابط معاينة المتجر مع إلغائها، والنص البديل لصور المنصة وأرشفتها واسترجاعها.
- **أحجام الصفحات بقت إعدادات:** `themes.catalog_per_page` (24)، و `themes.list_per_page` (30)، و `themes.max_per_page` (100). **18 endpoint جديدة** (الإجمالي بقى 288) و **538 اختبار**.

### 20.31 الـ endpoints (المرحلة (د))

| Method | المسار | الصلاحية | بيعمل إيه |
|---|---|---|---|
| GET | `/admin/theme-licenses` | `themes` | تراخيص المتجر، كل واحد بسجله (`status`، `theme`، `page`، `per_page`) |
| POST | `/admin/theme-licenses` | صاحب المتجر | الشراء `{ theme_key }`: بيرد بـ `{ license, invoice }` (قسم 20.32) |
| GET | `/admin/theme-licenses/{id}` | `themes` | ترخيص واحد: `{ license, invoice }` |
| POST | `/admin/theme-licenses/{id}/cancel` | صاحب المتجر | سحب طلب ما اتدفعش `{ reason? }` |
| GET | `/platform/theme-licenses` | `themes.manage` | التراخيص في كل المتاجر (`status`، `source`، `theme`، `store_id`، `fallback_status`، `page`، `per_page`) |
| GET | `/platform/theme-licenses/{id}` | `themes.manage` | ترخيص واحد: `{ store, license, invoice }` |
| POST | `/platform/theme-licenses/{id}/refund` · `/revoke` · `/transfer` · `/cancel` | `themes.manage` (والاسترداد والسحب كمان `billing` من المرحلة (هـ): 20.49) | استرداد `{ reason, amount? }` · سحب `{ reason }` · نقل `{ to_store_id, reason }` · إلغاء `{ reason }` (قسم 20.36) |
| GET · POST | `/platform/stores/{id}/theme-licenses` | `themes.manage` | تراخيص متجر (من غير صفحات، و `meta.store`) · منح ترخيص `{ theme_key, reason }` |
| GET | `/platform/reports/themes` | `themes.manage` | المبيعات والاستخدام لكل قالب (`from`، `to`، `theme`، `pricing`): قسم 20.37 |
| GET · POST | `/platform/stores/{id}/theme-preview-tokens` · `/{tokenId}/revoke` | `themes.manage` | روابط معاينة متجر (`kind`، `status`، `page`، `per_page`) · إلغاء واحد `{ reason }` |
| PATCH | `/platform/media/{id}` | `themes.manage` | النص البديل لصورة منصة `{ alt: { ar?, en? } }` |
| POST | `/platform/media/{id}/archive` · `/restore` | `themes.manage` | أرشفة · استرجاع `{ reason? }` |
| GET | `/admin/theme-catalog` · `/platform/media` | `themes` · `themes.manage` | زي الأول، وزيادة `license` و `purchasable` و `purchase_blocked_reason` في كل كارت · فلتر `status` |

### 20.32 شراء قالب (صاحب المتجر)

- **مين:** صاحب المتجر بس هو اللي بيشتري أو يلغي (`403 owner_only`): خبّي "شراء" عن الموظفين واكتب "اطلب من صاحب المتجر". والموظفين اللي معاهم `themes` بيشوفوا التراخيص وفواتيرها.
- **الشراء** = `admin.themeLicenses.buy(key)`، بعد ملخص للسعر (الاسم، و `price_amount` بالـ `currency`، و"ترخيص مدى الحياة ومعاه كل تحديث"). الرد `{ license, invoice }`: الترخيص `pending_payment`، والفاتورة (kind `theme_license`، وسطر `theme_license` واحد، ومستحقة بعد `billing.due_days`) فيها `pay`. اعرض الفاتورة بتعليمات الدفع على طول.
- **الدفع** هو مسار فواتير المتجر العادي: تحويل، وبعدين "حوّلت" (`admin.subscription.claimPayment(invoice.id, { reference, amount? })`)؛ والمنصة بتسجّل الدفعة، على أجزاء لو لزم. الدفع الجزئي بيسيب الترخيص `pending_payment`؛ و **الدفع كامل بس هو اللي بيفعّله** (`activated_at`، وإيميل لصاحب المتجر). ساعتها كل ثيم تجربة في المتجر على القالب بيبقى `licensed`: فعّل زرار النشر.
- **قبل كده:** القالب ينفع يتضاف تجربة ويتعدّل ويتعاين (القالب المدفوع بيتضاف تجربة، أو مرخّص لو المتجر عنده ترخيص فعّال)؛ ونشر ثيم التجربة بيفضل `402 theme_license_required`.
- **الإلغاء** (صاحب المتجر، و `pending_payment` بس) = `admin.themeLicenses.cancel(id, reason?)`: الترخيص بيبقى `cancelled` وفاتورته بتتلغي. وطول ما فيه تحويل متبلّغ عنه بيتراجع، أو اتدفع جزء: `409 payment_being_confirmed`؛ اكتب "المنصة بتأكد دفعتك" وخبّي الزرار.
- **السقوط:** الطلب اللي فاتورته لسه ما اتدفعتش (مفيش حاجة اتدفعت، ومفيش تحويل بيتراجع) بعد `due_at` بيتلغي من السيستم في أول مراجعة لفواتير المتجر، وفاتورته بتتلغي ("Not paid in time."). وصاحب المتجر يقدر يطلب تاني.
- **الرفض:** `409 billing_overdue` (سدّد الفواتير المتأخرة الأول: حط لينك ليها)، و `theme_not_purchasable` (مجاني: ضيفه بدل كده)، و `theme_not_available`، و `license_already_active`، و `license_request_open` (`errors.license_id`، `errors.invoice_id`: افتح الفاتورة دي بدل ما تطلب تاني).

### 20.33 كارت الكتالوج في المرحلة (د)

- `purchasable` بقى true للقالب المدفوع المنشور اللي المتجر يقدر يشتريه؛ و `purchase_blocked_reason` بيقول ليه لأ: `free` (من غير زرار، "مجاني")، و `not_published` ("مابقاش في الكتالوج")، و `already_licensed` ("ملكك")، و `request_open` ("مستني الدفع"، بلينك للفاتورة `license.invoice_id`).
- `license` هو الترخيص المفتوح للمتجر (`{ id, status, invoice_id, activated_at }`، و `status` يا `pending_payment` يا `active`) أو null؛ و `license_status` بيبقى `licensed` طول ما هو فعّال، حتى قبل ما يبقى للمتجر ثيم على القالب.
- **الزراير:** "شراء" (`purchasable`، لصاحب المتجر بس)، و"جرّب" = ضيفه تجربة (`addable`)، و"معاينة" (20.24). وفي القالب المرخّص "إضافة" بتضيف ثيم مرخّص.

### 20.34 شاشة التراخيص (التصميم ← الثيمات ← التراخيص)

- `admin.themeLicenses.list({ status, theme })`: بصفحات `{ items, meta }`، الأحدث الأول. كل صف: القالب (`theme.name`)، و `source` (purchase، grant، transfer)، و `status` كشارة (`pending_payment` "مستني الدفع"، `active` "فعّال"، `refunded`، `revoked`، `transferred` "اتنقل لمتجر تاني"، `cancelled`)، والسعر و `refunded_amount`، والفاتورة (`invoice.number`، `status`، `balance_amount`، `due_at`، `is_overdue`).
- **السجل:** `events` الأقدم الأول (`requested`، `cancelled`، `activated`، `refunded`، `revoked`، `transferred_out`، `transferred_in`، `granted`، `fallback_scheduled`، `fallback_applied`، `fallback_not_needed`، ومن المرحلة (هـ) `payment_overdue`: 20.49)، وكل واحد بـ `amount` و `reason` (ومن المرحلة (هـ) معاه `reason_code` و `reason_label`) و `actor` (merchant أو platform_admin أو system) و `at`. اعرضه كخط زمني.
- **بعد ما يخلص** (`refunded`، `revoked`، `transferred`): `end_reason` (من المرحلة (هـ) اعرض `end_reason_label`، بلغة القارئ: 20.49)، وبانر من `fallback_status`: `scheduled` "متجرك هيتحوّل للقالب الافتراضي يوم {fallback_at} لو لسه بيعرض القالب ده: انشر ثيم تاني قبلها"؛ `applied` "متجرك بيعرض القالب الافتراضي دلوقتي" (`fallback_store_theme_id` هو الثيم اللي اتنشر)؛ `not_needed` ولا حاجة. ولو `themes.license_fallback_days` بـ 0 التحويل بيحصل على طول.
- ثيماته بترجع `trial` (كل تغيير event من نوع `license_changed` على الثيم). والتحويل بينشر ثيم القالب الافتراضي بتاع المتجر (واحد مش منشور عنده، أو واحد جديد حتى لو فوق `max_store_themes`، وده بيتسجّل) بسبب النشر `license_fallback`؛ والثيم القديم بيفضل في المكتبة بإعداداته.
- `refundable_until` لشاشة المنصة؛ وشاشة التاجر ممكن تقول "لطلب استرداد، كلّم الدعم قبل {refundable_until}".

### 20.35 الفواتير في المرحلة (د)

- `kind` بـ `theme_license` جنب `cycle` و `plan_change`؛ وسطر `theme_license` (`meta`: `theme_id`، `theme_key`، `theme_version`، `theme_license_id`)؛ و `theme_key` و `theme_license_id` على الفاتورة (null في الأنواع التانية).
- **`purchase_pending`** بيبقى true طول ما الترخيص مستني الفاتورة دي: **مش دين** (عمره ما بيخلّي المتجر متأخر أو موقوف)، فاكتب "شراء ما اتدفعش: بيسقط يوم {due_at}"، مش "متأخرة". وبيبقى false أول ما الترخيص يبدأ.
- **الدفعة اللي تتلغي بعد التفعيل** بتسيب الترخيص فعّال؛ والفاتورة ساعتها بتبقى دين عادي (متأخرة، وبعدين العواقب المعتادة)، زي فاتورة الترقية.
- **الاسترداد:** `refunded_amount` على الفاتورة، وسطر في `payments` من نوع `refunded` (`effect_amount` بـ 0، و method بـ `outside_system`، ومعاه `reason`): الفاتورة بتفضل `paid` والفلوس رجعت بره السيستم. اعرضه كـ "اتسترد {amount} يوم {at}". وأول ما فلوس ترجع، دفعات الفاتورة ما ينفعش تتلغي تاني (`409 payment_not_reversible` في المنصة).

### 20.36 لوحة المنصة: التراخيص (`themes.manage`)

- **التراخيص** (`platform.themeLicenses.list({ status, source, theme, store_id, fallback_status, payment_state })`، و `payment_state` من المرحلة (هـ): 20.49): بصفحات، الأحدث الأول، من نسخة المنصة (من غير سجل في الصفوف). الأعمدة: المتجر، والقالب، والمصدر، والحالة، والسعر، والمسترد، و `activated_at`، و `fallback_status` و `fallback_at`. وعرض "تحويلات جاية" = `fallback_status: 'scheduled'`.
- **ترخيص واحد** (`get(id)`): `{ store, license, invoice }`، بالسجل كله والفاتورة (الدفعات والاستردادات).
- **الاسترداد** (شراء فعّال، لحد `license.refundable_until`): فورم فيه السبب (من 3 لـ 500 حرف) والمبلغ (السعر المدفوع افتراضيًا؛ وبالكتير اللي اتدفع وما رجعش). اكتب "ده بيسجّل إن الفلوس رجعت: السيستم مش بيبعت حاجة". الأخطاء: `409 refund_window_passed` (مفيش تجاوز: اعرض `errors.refundable_until`)، و `license_not_refundable` (مش فعّال، أو منح أو نقل: اسحبه بدل كده)، و `invoice_not_paid` (دفعة اتلغت)، و `422 refund_exceeds_paid` (`errors.refundable_amount`).
- **السحب** (احتيال أو نزاع؛ ومفيش حاجة بترجع)، و **النقل** (`to_store_id` من قايمة المتاجر؛ والرد `{ from, to }`؛ و `422 license_transfer_same_store`، و `409 license_already_active` أو `license_request_open` في المتجر التاني)، و **إلغاء** طلب (`409 invoice_has_payments` أول ما يتدفع جزء: ألغِ الدفعات الأول). كل واحد بيطلب سبب؛ والاسترداد والسحب والنقل بيبيّنوا ميعاد التحويل اللي بعدهم.
- **صفحة المتجر:** تاب "التراخيص" (`forStore(storeId)`: كل ترخيص بسجله، و `meta.store`) ومعاه "منح ترخيص" (`grant(storeId, { theme_key, reason })`: فعّال على طول، ومن غير أي تحصيل؛ و `409 license_request_open`: ألغِ الطلب الأول).
- طلبات الشراء الجديدة بتتبعت بالإيميل لكل أدمن شغّال معاه `themes.manage`، كل واحد بلغته؛ وبعدين الدفعة بتتسجّل من فواتير المتجر زي العادة.

### 20.37 لوحة المنصة: تقرير القوالب

- `platform.reports.themes({ from, to, theme, pricing })` (التواريخ `YYYY-MM-DD`، شاملة؛ ومن غير صفحات): صف لكل قالب، الافتراضي الأول. `licenses.activated` و `purchased` و `granted` و `transferred_in` بيعدّوا التراخيص اللي بدأت في المدة؛ و `refunded` و `revoked` و `transferred_out` و `cancelled` اللي خلصت فيها؛ و `active_now` و `pending_now` و `stores` (منشور، في مكتبة، أي وقت) بحالها دلوقتي.
- `revenue`: سطر لكل عملة، `sales_amount` (المشتريات اللي اتفعّلت في المدة) ناقص `refunded_amount` (التراخيص اللي اتستردت في المدة) = `net_amount`؛ و `meta.totals` بيجمعهم لكل عملة. والدفعة اللي تتلغي بعد التفعيل مش بتتخصم (الفاتورة ساعتها دين). وعمرك ما تجمع مبالغ بعملات مختلفة.

### 20.38 لوحة المنصة: روابط معاينة المتجر وصور المنصة

- **روابط المعاينة** في صفحة المتجر (`platform.previewTokens.list(storeId, { kind, status })`، بصفحات): نفس صفوف 20.25؛ و **الإلغاء** بيطلب سبب وبيوقف الرابط على طول، والإلغاء بيبيّن `by.type: 'platform_admin'` باسم الأدمن. والتاجر بيشوف نفس الإلغاء في قايمته.
- **صور المنصة:** فلتر `status` (active، archived، أو الاتنين لو ما اتبعتش)، و `used_by` في التفاصيل (القوالب اللي صور الكتالوج بتاعتها فيها الصورة). **النص البديل** (`updateAlt(id, { ar, en })`): اللغة اللي ما اتبعتتش بتفضل بنصها، وكل قالب بيعرض الصورة بياخد النص الجديد. **الأرشفة** (`archive(id, reason?)`): ما ينفعش تتختار لـ `preview_images` تاني، بس القوالب اللي بتعرضها بتفضل بيها (`still_shown_by` في الـ event: اقترح تبديلها هناك)؛ و **الاسترجاع** بيرجّعها. و `409 media_state` لو هي أصلًا مؤرشفة أو شغّالة. Events جديدة: `alt_changed`، `archived`، `restored`.

### 20.39 أحجام الصفحات بقت إعدادات

- كل قايمة في الثيمات بتاخد `per_page` لحد `themes.max_per_page` (100 افتراضيًا، من 10 لـ 500)؛ وفوقه `422` على `per_page`. ومن غيره: الكتالوج بيستخدم `themes.catalog_per_page` (24)، وأي قايمة تانية في الثيمات `themes.list_per_page` (30). اقرا `meta.per_page` و `meta.last_page` بدل ما تفترض حجم.
- **اتغيّر:** قوايم الصفحات الحرة والمراجعات وإشعارات الواجهة كانت افتراضيًا 20؛ ودلوقتي ماشية على `themes.list_per_page` (30).
- في فورم إعدادات المنصة، ضيف التلات مفاتيح لمجموعة `themes`، و `jobs.theme_license_fallbacks_at` (التحويل اليومي، "04:30" افتراضيًا) جنب مواعيد المهام التانية.

### 20.40 الأخطاء (المرحلة (د))

| `code` | HTTP | إمتى | تعمل إيه |
|---|---|---|---|
| `owner_only` | 403 | شراء أو إلغاء من موظف | خبّي الزراير عن الموظفين |
| `billing_overdue` | 409 | شراء والفواتير متأخرة | حط لينك للفواتير المتأخرة |
| `theme_not_purchasable` · `theme_not_available` | 409 | شراء قالب مجاني · قالب مش في الكتالوج | اعرض "إضافة" · اعمل reload للكتالوج |
| `license_already_active` · `license_request_open` | 409 | المتجر عنده القالب أصلًا · طلب مستني الدفع (`errors.invoice_id`) | اعرض "ملكك" · افتح الفاتورة دي |
| `license_not_pending` | 409 | إلغاء طلب مابقاش مستني | اعمل reload للترخيص |
| `payment_being_confirmed` | 409 | صاحب المتجر بيلغي وفيه تحويل بيتراجع أو اتدفع جزء | استنى المنصة |
| `license_not_active` · `license_not_refundable` | 409 | المنصة: سحب أو نقل ترخيص خلص · استرداد ترخيص مش شراء فعّال | اعمل reload؛ واسحب المنح أو النقل بدل كده |
| `refund_window_passed` · `invoice_not_paid` | 409 | المنصة: بعد مدة الاسترداد (`errors.refundable_until`) · الفاتورة مش مدفوعة | مفيش استرداد: اسحب لو لزم · اعمل reload للفاتورة |
| `refund_exceeds_paid` · `license_transfer_same_store` | 422 | المنصة: أكتر من اللي اتدفع وما رجعش (`errors.refundable_amount`) · نقل لنفس المتجر | اعرضه تحت الحقل |
| `payment_not_reversible` | 409 | المنصة: إلغاء دفعة على فاتورة رجع عليها فلوس | مفيش حاجة تتلغي |
| `invoice_has_payments` | 409 | المنصة: إلغاء طلب اتدفع جزء منه | ألغِ الدفعات الأول |
| `validation_failed` على `per_page` | 422 | حجم صفحة فوق `themes.max_per_page` | اطلب أقل |

### 20.41 في `types.ts` و `api-client.ts` (المرحلة (د))

**Types جديدة:** `ThemeCatalogPurchaseBlockedReason`، `ThemeCatalogLicense`، `ThemeLicenseState`، `ThemeLicenseSource`، `ThemeLicenseFallbackStatus`، `ThemeLicenseEventName`، `ThemeLicenseEvent`، `ThemeLicense`، `ThemeLicenseDetail`، `ThemeLicenseQuery`، `ThemeLicenseStore`، `PlatformThemeLicenseDetail`، `ThemeLicenseTransferResult`، `PlatformThemeLicenseRow`، `PlatformThemeLicenseQuery`، `StoreThemeLicensesMeta`، `ThemeLicenseGrantInput`، `ThemeLicenseRefundInput`، `ThemeLicenseTransferInput`، `ThemeReportQuery`، `ThemeReportRevenue`، `ThemeReportRow`، `ThemeReportMeta`، `ThemeLicenseLineMeta`، `PlatformPreviewTokenQuery`، `PlatformMediaQuery`، `PlatformMediaAltInput`. **اتغيّر:** `ThemeCatalogEntry` (`license`، و `purchasable` كـ boolean، و `purchase_blocked_reason`)، و `StoreThemeEventName` (`license_changed`)، و `PreviewTokenRecord` (`revocation.by.type` بـ `platform_admin`)، و `PlatformMediaAssetEvent` (تلات events)، و `PlatformMediaAssetDetail` (`used_by`)، و `Invoice` (`kind` بـ `theme_license`، و `theme_key`، و `theme_license_id`، و `purchase_pending`، و `refunded_amount`)، و `InvoiceLineType` و `InvoiceLine.meta`، و `InvoicePayment` (`kind` بـ `refunded`)، و `JobsPlatformSettings` (`theme_license_fallbacks_at`)، و `ThemesPlatformSettings` (أحجام الصفحات التلاتة)، وملاحظات `per_page` في queries الثيمات، و 10 أكواد أخطاء جديدة في `ErrorCode` (ومعاها حالات جديدة لـ `owner_only` و `billing_overdue` و `payment_being_confirmed` و `payment_not_reversible`).

**الـ client:** `admin.themeLicenses.list` و `get` و `buy` و `cancel`؛ و `platform.themeLicenses.list` و `get` و `refund` و `revoke` و `transfer` و `cancel` و `forStore` و `grant`؛ و `platform.reports.themes`؛ و `platform.previewTokens.list` و `revoke`؛ و `platform.media.updateAlt` و `archive` و `restore`، وفلتر `status` على `list`.

### 20.42 المرحلة (هـ) في سطور (commit `9095523`)

- **تحديث ثيم لنسخة أحدث من قالبه:** التاجر بيشوف النسخ المطلقة الأحدث بسجل تغييراتها، ويعاين اللي التحديث هيعمله (تجربة من غير تنفيذ)، وبعدين ينفّذه. **التحديث ثيم جديد مش منشور** (origin `updated`) على النسخة الأحدث؛ والثيم اللي اتحدّث بيفضل في المكتبة زي ما هو بالظبط لحد ما التاجر ينشر الجديد.
- **كل حاجة بتتنقل:** الإعدادات وكل قوالب الصفحات، والبدائل معاهم بحالتها، والمستند المنشور والمسودة كل واحد لوحده، عن طريق خطوات الترحيل التعريفية بتاعة النسخة، وبعدين بتتظبط على النسخة الجديدة. واللي ما ينفعش يتنقل بيتشال **ويتكتب بسببه** في تقرير الترحيل، عمره ما بيختفي من غير ما يتقال.
- **التراخيص:** القالب المجاني بيتحدّث ببلاش؛ والمدفوع محتاج ترخيص المتجر الفعّال (ترخيص مدى الحياة بكل تحديثاته)، وحد الباقة `max_store_themes` بيتطبق (التحديث ثيم جديد).
- **إشعارات الإطلاق:** لما المنصة تطلق نسخة، صاحب كل متجر عنده ثيم على نسخة أقدم ويقدر يحدّث بيوصله إيميل مرة واحدة، بلغته.
- **`souqly-basic` 1.1.0:** إعداد جديد `logo_source` (`store_branding` أو `custom`، والافتراضي `custom`) والهيدر بالإصدار 2 بخيار `transparent`؛ والثيمات الموجودة بتحتفظ بلوجوها ولونها (ترحيل من 1.0.0). ورد الواجهة بقى فيه `logo_source` و `brand`، وتغيير الهوية بيبلّغ الواجهة تعمل تحديث.
- **ثغرات التراخيص اتقفلت:** الطلب المدفوع جزء منه وعدّى ميعاد استحقاقه بيستنى قرار المنصة (`payment_state` `overdue_partly_paid`، وتذكير واحد لصاحب المتجر) وممكن يترد اللي اتدفع ويتلغي؛ والاسترداد والسحب محتاجين صلاحية `billing` كمان؛ وسبب نهاية الترخيص بييجي كود ومعاه نصه بلغة القارئ. **4 endpoints جديدة** (الإجمالي بقى 292) و **555 اختبار**.

### 20.43 الـ endpoints (المرحلة هـ)

| Method | Path | الصلاحية | بيعمل إيه |
|---|---|---|---|
| GET | `/admin/themes/{id}/updates` | `themes` | النسخ المطلقة الأحدث، والتحديث رايح فين، وإيه اللي مانعه (قسم 20.44) |
| POST | `/admin/themes/{id}/update` | `themes` | تحديث `{ version?, name?, dry_run? }`: ثيم جديد مش منشور والتقرير، أو التقرير لوحده (20.44، 20.45) |
| GET | `/admin/themes/{id}/update-reports/{reportId}` | `themes` | تقرير ترحيل تحديث واحد (من الثيم اللي اتحدّث أو اللي اتعمل منه) |
| POST | `/platform/theme-licenses/{id}/refund-and-cancel` | `themes.manage` و `billing` | رد اللي اتدفع على طلب وإلغاؤه `{ reason }` (20.49) |
| GET | `/storefront/theme` | من غير (`X-Store`) | زي الأول، وزيادة `logo_source` و `brand` (20.46) |
| GET | `/platform/theme-licenses` | `themes.manage` | زي الأول، وزيادة فلتر `payment_state`، و `payment_state` و `invoice_due_at` و `payment_overdue_at` و `end_reason_code` و `end_reason_label` في كل صف |
| POST | `/platform/theme-licenses/{id}/refund` · `/revoke` | `themes.manage` و `billing` | زي الأول؛ ومن غير `billing`: `403 forbidden` ومعاه `errors.requires` |
| POST | `/platform/themes/{id}/versions` · `/{versionId}/release` | `themes.manage` | زي الأول؛ و `migrations` بتاعة المانيفست و `migrates_from` بيتراجعوا (20.47) |

### 20.44 شاشة التحديث (التصميم ← الثيمات ← تحديث)

- على كارت المكتبة اللي فيه `update_available`، اعرض "فيه تحديث" بزرار بيفتح شاشة التحديث: `admin.themes.updates(id)`.
- **الشاشة:** `current_version` و `latest_version` (`1.0.0 → 1.1.0`)، وبعدين كل نسخة من `versions` (الأحدث الأول) بـ `changelog` بلغة الواجهة، و `released_at`، و `chain` بتاعتها (`1.0.0 → 1.1.0 → 1.2.0`) أو "ما ينفعش توصل لها من نسختك" لما `chain` تبقى null (`blocked_reason: no_migration_path`).
- **`update_blocked_reason`** هو اللي بيحدد الزرار: `none` شغّال؛ `no_newer_version` "إنت على آخر نسخة"؛ `no_migration_path` "النسخة دي ما ينفعش توصل لها من نسختك"؛ `license_required` "اشتري القالب عشان تحدّثه: وبعدها كل تحديث ببلاش" بزرار "شراء" (20.32)؛ `library_full` "مكتبتك مليانة (`library.used` من `library.limit`): أرشف ثيم أو رقّي الباقة".
- **عاين الأول:** "إيه اللي هيتغيّر" = `admin.themes.update(id, { version, dry_run: true })`: التقرير لوحده (`report.id` بـ null)، ومفيش حاجة بتتعمل؛ والترخيص والمكتبة ما بيتراجعوش هنا، فاقرا `update_blocked_reason` من الرد برضه. اعرض التقرير زي 20.45.
- **التحديث** = `admin.themes.update(id, { version, name? })` (من غير version: `latest_version`). الرد (201، `store_theme_updated`) فيه `store_theme`، الثيم الجديد **مش منشور** واسمه "{name} ({version})" افتراضيًا، و `report`. قول "اتضاف لمكتبتك كثيم مش منشور: راجعه وبعدين انشره"، بزراير لإعداداته وقوالبه والمعاينة (20.15) والنشر.
- **الثيم القديم ما بيتلمسش:** بيفضل منشور (أو مكان ما كان) لحد ما التاجر ينشر الجديد؛ وسجله بيتضاف له حدث `update_created` (`changes.update_store_theme_id`، `changes.update_report_id`). وحدث `added` بتاع الثيم الجديد فيه `origin` `updated`، و `parent_store_theme_id` هو الثيم اللي اتحدّث.
- `reports` فيها التحديثات اللي اتعملت من الثيم ده قبل كده: كل واحد بيتفتح بـ `admin.themes.updateReport(id, reportId)`.

### 20.45 تقرير الترحيل

- `report`: `from_version`، و `to_version`، و `chain`، و `totals` (`carried`، `renamed`، `defaulted`، `removed`، `dropped`، `added_sections`) و `targets`، واحد لكل مستند: الإعدادات (`target: 'settings'`) وكل قالب صفحة (`template_type`، `suffix`، `template_status`)، وكل واحد بـ `document` `published` و `draft` منفصلين.
- **اعرض ملخص الأول** ("42 اتنقلوا، 2 اتغيّر اسمهم، 1 خد قيمة افتراضية، 0 اتشالوا")، وبعدين لكل مستند، واجمع المنشور والمسودة بتوع نفس القالب مع بعض. والقالب اللي مسودته زي المنشور ممكن يتعرض مرة واحدة.
- `renamed` (`kind`: setting، value، section_type، section_version، section_setting، block_type، ومعاه `from` و `to`)، و `defaulted` (`why`: step، new_field، replaced_invalid، locked، unlocked؛ ومعاه `value`)، و `removed` (`reason: removed_by_version`: النسخة شالته قصدًا)، و `added_sections` (`position` start أو end أو `after:<id>`؛ و `reason` step أو `locked_required`).
- **`dropped` هو أهم حاجة:** كل واحد بـ `path` و `reason`: `unknown_field`، `invalid_value`، `unknown_section`، `section_not_allowed`، `section_version_unsupported`، `limit_sections`، `limit_max_per_page`، `limit_blocks`، `duplicate_id`، `block_not_allowed`، `locked_duplicate`، `locked_id_taken`، و `details` (الـ `value` القديمة، و `type`، و `max` …). ترجم كل سبب لجملة في اللوحة ("سكشن 'صور إنستجرام' مش موجود في 1.1.0 وما اتنقلش")، واعرض القيمة القديمة عشان التاجر يعيدها بإيده.
- تقرير التجربة فيه `id: null` ومن غير `by` ولا `at`؛ والتقرير الحقيقي بيتحفظ على طول (بيتضاف بس) وبيتفتح تاني من أي ثيم من الاتنين.

### 20.46 الواجهة: `logo_source` و `brand`

- **هوية المتجر ولوجو الثيم ما بقوش حاجتين مالهمش علاقة ببعض:** من `souqly-basic` 1.1.0 الثيم فيه إعداد `logo_source`: `store_branding` (الواجهة بتعرض لوجو هوية المتجر ولونه الأساسي، من `PATCH /admin/store`) أو `custom` (الـ `logo` و `color_primary` بتوع الثيم نفسه، وده الافتراضي؛ والثيمات الموجودة فضلت عليه).
- `storefront.theme()` (ومعاينة الكتالوج) بقى بيرجّع `logo_source` و `brand`: `brand.logo` `{ source, media_id, url }`، و `brand.color_primary` `{ source, value }` و `brand.logo_source_setting` (false على نسخة مفيهاش الإعداد، زي 1.0.0: دايمًا `custom`).
- **ارسم اللوجو واللون الأساسي من `brand`، مش من `settings.logo` ولا `settings.color_primary`:** `settings` بتفضل قيم الثيم نفسه (فورم الإعدادات بيعدّلها). و `brand.logo.url` بـ null = مفيش لوجو: اعرض اسم المتجر. والمتجر اللي هويته مفيهاش لون صحيح بيفضل على لون الثيم (`color_primary.source` بـ `custom`).
- **التحديث:** تغيير `branding.logo_url` أو `branding.primary_color` بتوع المتجر بيبعت إشعار `store_branding_changed` (tags `store:{id}`، و payload `{ branding: { logo_url, primary_color } }`): امسح الردود المتخزنة للمتجر، زي أي حدث تاني.
- **في فورم الإعدادات:** `logo_source` حقل `select` عادي؛ ولما يبقى `store_branding`، خلّي حقل `logo` باهت ومكتوب "بيستخدم لوجو متجرك ولونه (الإعدادات ← الهوية)" ولينك ليها.

### 20.47 لوحة المنصة: ترحيلات النسخ (`themes.manage`)

- **مانيفست النسخة ممكن دلوقتي يبقى فيه `migrations`:** `[{ from, steps }]`، واحد لكل نسخة أقدم (`schemaVersion` بيفضل 1). الخطوات تعريفية، عمرها ما بتبقى كود: `rename_setting`، و `set_default`، و `remove_setting`، و `map_value` للإعدادات؛ و `rename_section_type`، و `upgrade_section`، و `add_section_to_template` (`position` start أو end أو `after:<id>`) و `remove_section_type` للقوالب. و `steps` الفاضية = متوافقة زي ما هي.
- **الرفع:** كل خطوة بتتراجع على المانيفست اللي جاية منه وعلى ده؛ و `422 theme_document_invalid` بالمشاكل حسب المسار (`migrations.0.steps.1.from` …): اعرضها كقايمة. وأقصى عدد خطوات في الترحيل الواحد `themes.max_migration_steps` (200).
- **`migrates_from`:** النسخ الأقدم اللي المتاجر تقدر تحدّث منها؛ وكل واحدة محتاجة سلسلة ترحيلات لحد النسخة دي (الأقصر، وبحد أقصى `themes.max_migration_chain` نسخ، 10). من غيرها = كل نسخة أقدم السلسلة بتوصل منها. وصفحة النسخة بتعرضها.
- **الإطلاق:** السلسلة بتتراجع تاني، عن طريق النسخ **المطلقة** بس (نسخة مش مطلقة في السكة: `422 theme_document_invalid` على `migrations.{i}.from` أو `migrates_from.{i}`). وبعد الإطلاق أصحاب المتاجر بيتبلّغوا (20.48).
- في فورم إعدادات المنصة، ضيف `max_migration_steps` (10–1000) و `max_migration_chain` (1–50) لمجموعة `themes`.

### 20.48 إشعارات الإطلاق

- إطلاق نسخة بيحط في الطابور إيميل، بلغة صاحب المتجر، لكل متجر عنده ثيم برّه الأرشيف على نسخة أقدم من القالب و **يقدر يحدّث**: قالب مجاني، أو مدفوع بترخيص فعّال، ومتجر شغّال. والباقيين بيتسجّلوا متخطّيين (`skipped_no_license`، `skipped_store_inactive`) ومش بيتبلّغوا.
- **مرة واحدة لكل متجر ونسخة:** الإطلاق عمره ما بيتعلن مرتين لنفس المتجر. ومفيش شاشة للسجلات دي في المرحلة دي؛ والإيميل فيه لينك لمكتبة الثيمات.

### 20.49 التراخيص: الطلبات المتأخرة المدفوع جزء منها، والرد مع الإلغاء، وأكواد الأسباب

- **`payment_state`** على كل ترخيص: `none`، و `awaiting` (لسه ما استحقش)، و `overdue_unpaid` (عدّى ميعاده ومفيش حاجة اتدفعت: بيسقط في مراجعة الفوترة الجاية للمتجر، زي الأول) و `overdue_partly_paid` (عدّى ميعاده واتدفع جزء: **عمره ما بيسقط لوحده**؛ و `payment_overdue_at` بيتحط، وحدث `payment_overdue` بيتسجّل، وصاحب المتجر بيوصله إيميل تذكير واحد).
- **شاشة التراخيص عند التاجر:** لـ `overdue_partly_paid` اعرض "عدّى ميعاده: وصل {paid}، وفاضل {balance}. ادفع الباقي عشان الترخيص يتفعّل، أو كلّمنا" (`paid_amount` و `balance_amount` بتوع الفاتورة).
- **لوحة المنصة:** عرض "مستني قرار" = `platform.themeLicenses.list({ payment_state: 'overdue_partly_paid' })`. وفيه طريقين: تسجيل باقي الدفع من فوترة المتجر (الترخيص بيتفعّل)، أو **"رد وإلغاء"** = `refundAndCancel(id, reason)`: اللي اتدفع بيتسجّل إنه رجع (برّه السيستم)، والفاتورة بتتعدم والطلب بيتلغي (`end_reason_code` بـ `paid_refunded_cancelled`، و `refunded_amount`). ولو مفيش حاجة اتدفعت: `409 invoice_nothing_paid` (استخدم الإلغاء).
- **الصلاحيات:** الاسترداد والسحب والرد مع الإلغاء محتاجين `billing` جنب `themes.manage`؛ ومن غيرها `403 forbidden` ومعاه `errors.requires`. خبّي التلات زراير عن الأدمنز اللي مامعهمش `billing`.
- **أكواد الأسباب:** `end_reason_code` (lapsed_unpaid، cancelled_by_owner، cancelled_by_platform، invoice_voided، paid_refunded_cancelled، refunded، revoked، transferred) ومعاه **`end_reason_label` بلغة القارئ: اعرض الـ label**؛ و `end_reason` بيحتفظ بالنص اللي اتكتب ساعتها (للسجل). وكل حدث فيه `reason_code` و `reason_label` بنفس الطريقة.

### 20.50 الأخطاء (المرحلة هـ)

| `code` | HTTP | إمتى | تعمل إيه |
|---|---|---|---|
| `theme_license_required` | 402 | تحديث ثيم قالب مدفوع من غير ترخيص فعّال (`errors.reason: license_required`) | اعرض "شراء" (20.32) |
| `theme_library_full` | 402 | التحديث والمكتبة مليانة (التحديث ثيم جديد) | اقترح أرشفة ثيم أو ترقية |
| `theme_no_newer_version` | 409 | مفيش نسخة مطلقة أحدث، أو النسخة المطلوبة مش مطلقة أو مش أحدث (`errors.current`، `errors.version`) | اعمل reload لشاشة التحديث |
| `theme_migration_missing` | 409 | مفيش سلسلة ترحيلات من نسخة الثيم (`errors.from`، `errors.to`) | اعرض "ما ينفعش توصل لها من نسختك" |
| `theme_is_archived` | 409 | تحديث ثيم مؤرشف | استرجعه الأول |
| `theme_document_invalid` | 422 | المنصة: ترحيلات المانيفست أو `migrates_from` مش مظبوطة (حسب المسار) | اعرض `errors` كقايمة |
| `invoice_nothing_paid` · `invoice_not_purchase` | 409 | رد وإلغاء من المنصة: مفيش حاجة اتدفعت · مش شراء مستني | استخدم الإلغاء · اعمل reload للترخيص |
| `forbidden` (`errors.requires`) | 403 | استرداد أو سحب أو رد وإلغاء من المنصة من غير `billing` | خبّي الزراير |

### 20.51 في `types.ts` و `api-client.ts` (المرحلة هـ)

**أنواع جديدة:** `ThemeUpdateBlockedReason`، `ThemeUpdateLicense`، `ThemeUpdateVersion`، `ThemeUpdateTotals`، `ThemeUpdateReportSummary`، `ThemeUpdates`، `ThemeUpdateInput`، `ThemeMigrationRenameKind`، `ThemeMigrationDefaultReason`، `ThemeMigrationDropReason`، `ThemeMigrationTarget`، `ThemeUpdateReport`، `ThemeUpdatePreviewReport`، `ThemeUpdateResult`، `ThemeLogoSource`، `StorefrontBrand`، `ThemeLicensePaymentState`، `ThemeLicenseEndReasonCode`. **اتغيّر:** `StoreThemeEventName` (`update_created`)، و `StoreTheme.update_available` (ملاحظته)، و `StorefrontTheme` (`logo_source`، `brand`)، و `StorefrontNotificationEvent` (`store_branding_changed`)، و `ThemeLicenseEventName` (`payment_overdue`)، و `ThemeLicenseEvent` (`reason_code`، `reason_label`)، و `ThemeLicense` (`end_reason_code`، `end_reason_label`، `payment_state`، `payment_overdue_at`)، و `PlatformThemeLicenseRow` (نفسهم ومعاهم `invoice_due_at`)، و `PlatformThemeLicenseQuery` (`payment_state`)، و `ThemeVersionInput` (ملاحظة `migrates_from`)، و `ThemesPlatformSettings` (`max_migration_steps`، `max_migration_chain`)، و 4 أكواد أخطاء جديدة في `ErrorCode` (ومعاها حالات جديدة لـ `theme_license_required` و `theme_library_full` و `theme_is_archived`).

**الـ client:** `admin.themes.updates` و `update` و `updateReport`؛ و `platform.themeLicenses.refundAndCancel` (وملاحظة `billing` على `refund` و `revoke`).

---

## 21. الدفعة صفر من المراجعة: الفلوس، والدخول بخطوتين، والنص المنسّق، وحالة المتجر، وسجلات الفوترة (22 نوفمبر)

المالك وافق على المراجعة الشاملة وخطة الإصلاح يوم 22 نوفمبر 2026، ومعاها الـ 30 قرار زي ما اترشّحوا (سجل القرارات قسم 32). الدفعة صفر، commit `1674e6c`، بتصلّح كل الملاحظات الحرجة والعالية. **2 endpoints جداد** (الإجمالي بقى 294) و **594 اختبار**. راجع القسم ده لو كنت بدأت تبني قبله.

### 21.1 الجديد في سطور

- **الاستبدال:** جزء الرصيد في الاستبدال بيفضل رصيد: هو `credit_amount` بتاع الطلب الجديد (بيرجع رصيد لو الطلب الجديد اتلغى أو اترجع، وما بيكسبش نقط)؛ والجزء الكاش بس هو اللي بيبقى سطر `received` (طريقته `exchange`) على الطلب الجديد. وسطور الاستبدال ما بقتش تتعكس.
- **الكاش بعد التسليم التلقائي:** الطلب اللي اتسلّم و `due_amount` بتاعه أكبر من صفر بقى ياخد `kind: received`. وفيه حقل جديد `collected_amount`.
- **`payment_status` من سجل الفلوس:** قاعدة واحدة لكل حالة.
- **الدخول بخطوتين:** الأكواد الغلط بتتعدّ لكل حساب لوحدها؛ والـ challenge بيتقفل بعد 3 أكواد غلط (إعداد)؛ وكلمة المرور الجديدة أو الخروج من كل الأجهزة أو تعطيل الحساب بيقفلوا الـ challenges المفتوحة.
- **النص المنسّق:** بيتفحص بـ tokenizer حقيقي لـ HTML5، وبيترفض وعمره ما بيتنضّف، ومعاه رسائل جديدة فيها السطر والعمود.
- **الحقول المخصصة:** عمرها ما بتتمسح نهائي. **الشروط:** عمرها ما بتمنع الدفع، ولا القراءة في المتجر المقفول.
- **لوحة المنصة:** المتجر المقفول بيفضل مقفول إلا لو super admin فتحه تاني، وكل تغيير حالة ليه سبب؛ والاستثناءات والإضافات عمرها ما بتتكتب فوقها أو تتمسح؛ والإضافات والاستثناءات على الحدود اللي بتتفوتر وسياسة حد الطلبات والإعفاء من الإيقاف التلقائي محتاجين `billing` وسبب؛ وسعر الإضافة ومميزاتها بيتثبتوا لكل متجر.

### 21.2 فلوس الطلب: الاستبدال، والكاش اللي اتحصّل، وحالة الدفع

- **حقل جديد `collected_amount`** في `AdminOrder` و `PublicOrder` وملخص الفلوس (`order` في `GET /admin/orders/{id}/payments`): الفلوس اللي اتاستلمت عند التسليم أو بعده (الكاش على الباب لما حد علّم الطلب اتسلّم، أو اتسجّل بعدين). **`due_amount` = `total_amount − credit_amount − prepaid_amount − collected_amount`** (ما ينزلش عن صفر). لو أكبر من صفر اعرض سطر «اتحصّل عند التسليم: X».
- **تسجيل الكاش بعد التسليم التلقائي:** `POST /admin/orders/{id}/payments` بـ `kind: received` مسموح والطلب `pending` / `confirmed` / `processing` (مقدمًا، زي الأول) **أو `delivered` و `due_amount` أكبر من صفر**. على الطلب اللي اتسلّم السطر بيبقى `on_delivery: true` والـ timeline بياخد سطر `payment_collected` (`from` = `to`، ومعاه الملاحظة ومين). بحد أقصى `due_amount` (`422 payment_exceeds_due`).
- **الزرار:** على طلب اتسلّم و `due_amount` أكبر من صفر (غالبًا `delivered_automatically: true`) اعرض «سجّل التحصيل»، والمبلغ الافتراضي `due_amount`. أول ما يتسجّل الطلب بيبقى `paid`.
- **`409 payment_not_allowed`** بقى فيه `errors: { status, due_amount }`: طلب اتشحن أو اتلغى أو اترجع، أو اتسلّم ومفيش عليه حاجة تتحصّل.
- **`payment_status`** بيتحسب من حقول فلوس الطلب بس، بنفس الطريقة لكل حالة: الطلب الملغي أو المرتجع بيبقى `refunded` لو اتدفع فيه أي حاجة (مستلم وما اتعكسش، أو رصيد) و `unpaid` لو عمره ما اتدفع فيه حاجة؛ وأي طلب تاني بيبقى `paid` لو `due_amount` صفر، وإلا `unpaid`. وهل الفلوس اترجعت فعلًا ولا لأ ده `refund_status`. يعني طلب الدفع عند الاستلام اللي اتسلّم تلقائي بيفضل `unpaid` لحد ما الكاش بتاعه يتسجّل.
- **الاستبدال:** `exchange` في `OrderReturn` بقى فيه `credit_applied_amount` (جزء الرصيد، وهو دلوقتي `credit_amount` بتاع الطلب الجديد) و `cash_applied_amount` (سطر `received` اللي طريقته `exchange` على الطلب الجديد)؛ و `applied_amount` مجموعهم. كشف رصيد العميل بيبيّن جزء الرصيد راجع على الطلب القديم ومتصرف على الجديد (حركتين، والرصيد زي ما هو). وإلغاء الطلب الجديد أو إرجاعه بيرجّع جزء الرصيد رصيد مش كاش.
- **سطور الاستبدال ما بتتعكسش:** `POST …/payments/{paymentId}/reverse` على سطر `method` بتاعه `exchange` ← `409 payment_not_reversible` ومعاه `errors.reference`. اخفي «اعكس» على السطور دي.
- **المدفوع مقدمًا على طلب استبدال:** الجزء اللي جه من الطلب القديم (طريقته `exchange`) محسوب في `prepaid_amount` وما ينفعش يتغيّر من الفورم: `prepaid_amount` أقل منه ← `422` على `prepaid_amount` ("… أقل مبلغ مسموح {min}"). اعرض الحد الأدنى ده جنب الحقل.
- **الاستبدالات القديمة اتصلّحت:** المنصة بتشغّل إصلاح مرة واحدة على الاستبدالات اللي اتعملت قبل التصليح؛ وكل طلب بيتصلّح بياخد سطر `money_corrected` في الـ timeline والملاحظة بتقول إيه اللي اتغيّر. بيظهر في الداشبورد بس (عمره ما بيظهر في صفحة طلب العميل): اعرضه بملاحظته.

### 21.3 الدخول بخطوتين (داشبورد التاجر ولوحة المنصة)

- **الأكواد الغلط بتتعدّ لكل حساب، بعيد عن كلمات المرور الغلط، ومفيش حاجة بتصفّرها غير كود صح:** كتابة كلمة المرور الصح تاني ما بقتش بتبدأ العدّ من الأول. بعد الحدود (نفس أرقام `accounts.login.*`)، `POST …/login` لحساب مفعّل عليه الخطوتين و `…/2fa/verify` بيرجعوا `429 too_many_attempts` ومعاه `errors.retry_after` (بالثواني): اعرض العدّاد واقفل الزرار.
- **الـ challenge الواحد بياخد بالكتير `accounts.two_factor_challenge_max_attempts` كود غلط** (3 افتراضيًا، من 1 لـ 10، إعداد في المنصة): بعد آخر واحد بيتقفل، والمحاولة اللي بعدها بترجع `401 two_factor_challenge_expired`. اعرض «الكود غلط» مع كل غلطة وارجع لكلمة المرور لما الـ challenge يتقفل.
- **الـ challenge بيتقفل كمان** لو كلمة المرور اتغيّرت أو اتعمل لها reset، ومع الخروج من كل الأجهزة، ولو الحساب اتعطّل: `401 two_factor_challenge_expired`. اتعامل معاه دايمًا بالرجوع لخطوة كلمة المرور.
- في فورم إعدادات المنصة ضيف `two_factor_challenge_max_attempts` لمجموعة `accounts`، جنب `two_factor_challenge_minutes`.

### 21.4 النص المنسّق والروابط (إعدادات الثيم والصفحات)

- النص المنسّق (محتوى الصفحات وإعدادات الثيم من نوع `richtext`) بيتفحص بـ tokenizer حقيقي لـ HTML5 قصاد نفس القايمة المسموحة. **القيمة يا تتقبل زي ما اتبعتت بالظبط يا تترفض؛ عمرها ما بتتنضّف.** بيترفض: tag أو attribute برة القايمة، و `href` ما بيعدّيش قاعدة الروابط (بيتحكم عليه بعد فك الـ character references)، والتعليقات والـ doctype، و**`<` ما بيفتحش tag** (اكتبه `&lt;`)، وعنصر اتفتح وما اتقفلش، و tag قفل مش مطابق، و `/>` على عنصر مش void (الـ void الوحيد `br`).
- **رسائل جديدة**، على مسار الحقل (`422 theme_document_invalid` لمستندات الثيم، و `validation_failed` على `body` للصفحة): `<` لوحده (السطر والعمود)، و HTML مش سليم (السطر والعمود)، و tag اتفتح وما اتقفلش، و tag قفل مش مطابق. اعرضها تحت الحقل؛ السطر والعمود بيساعدوا تلاقي المكان في المحرر.
- **قاعدة الروابط:** `https://` أو `http://` أو `/` (بس مش `//` ولا `/\`) أو `mailto:` أو `tel:`، و**مفيش backslash في أي حتة**. في المحرر، ابعت الـ `<` المكتوب كنص على إنه `&lt;` واقفل كل tag.
- **الـ storefront لازم برضه ينضّف النص المنسّق وهو بيعرضه:** فحص الباك إند هو الطبقة الأولى مش الوحيدة. القيم اللي اتحفظت قبل 22 نوفمبر ممكن يكون فيها اللي بقى مرفوض (المنصة عندها فحص للقراءة بس بيطلّعها)؛ وحفظها تاني بيطلب تصليحها.

### 21.5 الحقول المخصصة وشروط المنصة

- **الحقل المخصص عمره ما بيتمسح نهائي:** `DELETE /admin/custom-fields/{id}?force=1` ← `422 custom_field_purge_not_allowed`، ومفيش حاجة بتتغيّر. شيل أي زرار "مسح نهائي": سيب الأرشفة والاسترجاع بس.
- **الموافقة على الشروط عمرها ما بتتقفل:** `POST /admin/store/terms/accept` شغال مهما كانت حالة المتجر (ولسه لصاحب المتجر بس).
- **المتجر الموقوف علشان ما دفعش** بيوصل لصفحات الفوترة (`/admin/billing*`) من غير ما يوافق على الشروط الجديدة الأول: الدفع عمره ما بيتمنع. وباقي صفحاته لسه بتطلب الموافقة.
- **المتجر المقفول مالوش شروط مستنية** (`terms_pending: false`): صاحبه بيفضل يقرا وينزّل. ولو اتفتح تاني، الشروط بترجع مستنية لحد ما يوافق.

### 21.6 لوحة المنصة: حالة المتجر وفتحه تاني

- **كل تغيير حالة محتاج `reason`** (من 3 لـ 300 حرف): `PATCH /platform/stores/{id}` بـ `status` بيتغيّر من غير سبب ← `422` على `reason`. خلّي السبب إجباري في ديالوج الحالة.
- **المقفول بيفضل مقفول:** `PATCH` بيغيّر حالة متجر مقفول ← `409 store_closed`. اخفي اختيار الحالة على المتجر المقفول.
- **الفتح تاني:** `POST /platform/stores/{id}/reopen { reason }` (3–300)، **للـ super admin بس** (غير كده `403 forbidden`؛ والـ route محتاج `stores.manage` كمان)، ولمتجر مقفول بس (`409 store_not_closed`). الرد هو تفاصيل المتجر. المتجر بيبقى `active` والتغيير بيتسجّل في `status_history`.
- **الفتح بيسجّل إيه:** طلب القفل اللي قفله بيبقى `reopened`، ومعاه `reopened_by { id, name }` و `reopen_reason` و `reopened_at`؛ والفوترة بتبدأ تاني من اليوم ده (الرسوم الثابتة اللي مدتها المدفوعة خلصت بتتفوتر من يوم الفتح، والوقت اللي قضاه مقفول مافيهوش رسوم إضافات).
- **الزرار:** «افتح المتجر تاني»، للـ super admin على متجر مقفول، بديالوج للسبب وملاحظة إن الفوترة بتبدأ تاني النهارده.

### 21.7 لوحة المنصة: الاستثناءات والإضافات وقرارات الفوترة

- **مفيش حاجة بتتكتب فوقها أو تتمسح.** `overrides` في تفاصيل المتجر بتعرض كل صف اتدّى في أي وقت (حسب المفتاح، الأحدث الأول)، ومعاه `state` (`active` · `expired` · `ended`) و `starts_at` و `created_by { id, name }` و `ended_at` و `ended_by` و `end_reason`. لو اتحط نفس المفتاح تاني الصف الشغال بيخلص ("Replaced: …") وبيتضاف واحد جديد.
- `addons` بتعرض كل إضافة المتجر خدها في أي وقت، ومعاها `state` (`active` · `expired` · `ended`) و `terms` و `reason` و `given_by` و `given_at` و `ended_at` و `ended_by` و `end_reason`. اعرض الصفوف اللي خلصت باهتة تحت الشغالة، ومعاها مين وليه.
- **الشيل محتاج سبب:** `DELETE …/overrides/{overrideId}?reason=…` و `DELETE …/addons/{tenantAddonId}?reason=…` (3–300؛ من غيره `422`). بيخلص دلوقتي والصف بيفضل. لو خلص قبل كده ← `409 entitlement_ended`.
- **قرارات الفوترة** محتاجة صلاحية `billing` (`403 forbidden` ومعاه `errors: { requires: ['billing'], fields }`) وسبب، وكل واحد بيتسجّل في `billing_changes`: إدّاء إضافة (`addon_given`، أو `addon_gift` مع `billable: false`) وشيلها (`addon_removed`)؛ واستثناء على `max_orders_per_month` أو `max_messages_per_month` (`override_set`، `override_removed`)؛ و `order_limit_policy` و `order_limit_policy_ends_at` و `auto_suspend_exempt` في `PATCH /platform/stores/{id}`. و `POST …/addons` بقى محتاج `reason`. اخفي الحاجات دي عن الأدمنز اللي ما عندهمش `billing`.
- **`billing_changes[].field`** بقى ممكن يكون `plan` أو `terms` أو `paid_through` أو `trial_ends_at` أو `order_limit_policy` أو `order_limit_policy_ends_at` أو `auto_suspend_exempt` أو `addon_given` أو `addon_gift` أو `addon_removed` أو `addon_terms_refreshed` أو `override_set` أو `override_removed`. للإضافات والاستثناءات `from` و `to` وصف قصير ("extra_seats x1 5000 EGP/month"، "max_orders_per_month=100")؛ وللإعفاء "true" أو "false".
- **شروط الإضافة بتتثبت لكل متجر:** سعرها وعملتها ومدتها ومميزاتها بيتحفظوا على نسخة المتجر وقت ما بتتدّى (`terms`، وموجودة كمان على إضافات `GET /admin/billing` بتاع التاجر). تغيير سعر الإضافة أو اللي بتديه بيوصل للي هياخدها بعد كده بس. اعرض سعر المتجر نفسه من `terms` مش من `addon.price_amount`.
- **تعديل إضافة:** `PATCH /platform/admin/addons/{id}` بياخد `dry_run: true` (← `{ dry_run, saved: false, impact }`، ومفيش حاجة بتتحفظ)، ولو بيشيل حاجة من اللي الإضافة بتديها وفيه متاجر عندها، بيرجع `409 confirmation_required` ومعاه `errors.impact` لحد ما يتبعت بـ `confirm: true` (نفس طريقة الباقات، 16.12).
- **الأثر:** `addon_key` و `stores_holding` و `holders_keep_their_terms` (دايمًا `true`) و `price` (`from` و `to` و `currency_from` و `currency_to` و `interval_from` و `interval_to`) و `changes[]` (كل واحد `key` و `type` و `change` و `from` و `to` و `stores_losing_it` و `stores_above_new_limit` و `stores_using_feature`) و `requires_confirmation`.
- **نقل اللي عندهم الإضافة لشكلها النهارده:** `POST /platform/admin/addons/{id}/refresh-holders { reason, confirm?, dry_run? }` (محتاج `billing` كمان): `dry_run` بيدّي الأثر؛ ولو بياخد حاجة من أي متجر، `409 confirmation_required` لحد `confirm: true`. الرد: `{ stores_refreshed, addons_refreshed, impact }`، وتغيير كل متجر بيتسجّل في `billing_changes` بتاعته (`addon_terms_refreshed`).
- **الفواتير:** `meta` بتاع سطر العمولة بقى فيه `cap_segments` (واحد لكل باقة كان عليها المتجر في الدورة: `plan_key` و `until` و `uncapped_amount` و `capped_amount` و `cap_amount`، و null = من غير سقف) و `commission_bps_list` (كل النسب اللي العمولات اتكسبت بيها؛ و `commission_bps` أقلهم). و `meta` بتاع سطر الإضافة بقى فيه `price_amount` و `currency` و `interval` (الشروط المتثبتة). ومفيش سطر إضافة ولا رسائل بيطلع لدورة جوه التجربة أو قضاها المتجر برة الخدمة.
- **`confirmation_required`** بيفضل بنفس الكود للباقات والإضافات؛ الرسالة بس هي اللي بتقول أنهي فيهم.

### 21.8 الأخطاء والنصوص المقترحة

| `code` | HTTP | إمتى | تعمل إيه |
|---|---|---|---|
| `payment_not_reversible` | 409 | عكس سطر طريقته `exchange` (`errors.reference`) | اخفي «اعكس» على السطور دي |
| `payment_not_allowed` | 409 | استلام على طلب اتشحن أو اتلغى أو اترجع، أو اتسلّم ومفيش عليه حاجة (`errors: { status, due_amount }`) | اخفي الزرار |
| `validation_failed` على `prepaid_amount` | 422 | المدفوع مقدمًا أقل من الجزء اللي جه من الطلب المستبدل (الرسالة فيها أقل مبلغ) | اعرض الحد الأدنى |
| `too_many_attempts` | 429 | أكواد خطوتين غلط كتير على الحساب (`errors.retry_after`) | عدّاد، وبعدين جرّب تاني |
| `two_factor_challenge_expired` | 401 | الـ challenge خلص، أو خد أكواد غلط كتير، أو اتقفل بكلمة مرور جديدة أو خروج من كل الأجهزة أو حساب اتعطّل | ارجع لكلمة المرور |
| `theme_document_invalid` · `validation_failed` | 422 | نص منسّق أو رابط اترفض (`theme_richtext_lt`، `theme_richtext_malformed`، `theme_richtext_unclosed`، `theme_richtext_close`، `theme_link_url`) | تحت الحقل، ومعاه السطر والعمود |
| `custom_field_purge_not_allowed` | 422 | `DELETE …?force=1` على حقل مخصص | أرشفه بدل كده |
| `store_closed` | 409 | المنصة: تغيير حالة متجر مقفول | اعرض «افتح المتجر تاني» (للـ super admin) |
| `store_not_closed` | 409 | المنصة: فتح متجر مش مقفول | حدّث الصفحة |
| `forbidden` | 403 | المنصة: الفتح من غير ما تكون super admin؛ قرار فوترة من غير `billing` (`errors: { requires, fields }`) | اخفي الحاجات دي |
| `entitlement_ended` | 409 | المنصة: شيل استثناء أو إضافة خلصوا قبل كده | حدّث المتجر |
| `confirmation_required` | 409 | المنصة: تعديل إضافة أو تحديث اللي عندهم بياخد حاجة (`errors.impact`) | ديالوج الأثر، وبعدين `confirm: true` |
| `validation_failed` على `reason` | 422 | المنصة: تغيير حالة أو شيل أو قرار فوترة من غير سبب (3–300) | تحت الحقل |

### 21.9 في `types.ts` و `api-client.ts`

**أنواع جديدة:** `OwnedAddonTerms`، `EntitlementRowState`، `StoreBillingChangeField`، `CommissionCapSegment`، `AddonImpactChange`، `AddonImpact`، `AddonDryRun`، `AddonUpdateInput`، `AddonRefreshHoldersInput`، `AddonHoldersRefreshed`، `PaymentNotAllowedErrors`. **اتغيّر:** `AdminOrder` و `PublicOrder` و `OrderMoneySummary` (`collected_amount`، وملاحظة `due_amount`)، و `TimelineEvent` (`payment_collected`، `money_corrected`)، و `OrderPayment.on_delivery` (ملاحظته)، و `OrderReturn.exchange` (`credit_applied_amount`، `cash_applied_amount`)، و `OrderPaymentInput` (ملاحظته)، و `CloseRequestStatus` و `StoreCloseRequest` (`reopened`، `reopened_by`، `reopen_reason`، `reopened_at`)، و `EntitlementOverride` (`state`، `starts_at`، `created_by`، `ended_at`، `ended_by`، `end_reason`)، و `OwnedAddon` (`terms`، `state`، `reason`، `given_by`، `given_at`، `ended_*`)، و `StoreBillingChange.field`، و `PlatformStoreUpdateInput` (ملاحظاته)، و `CommissionLineMeta` (`cap_segments`، `commission_bps_list`)، و `AddonLineMeta` (الشروط المتثبتة)، و `ConfirmationRequiredErrors` (أثر الإضافة)، و `AccountsPlatformSettings` (`two_factor_challenge_max_attempts`)، وفي `ErrorCode` 3 أكواد جديدة (`custom_field_purge_not_allowed`، `store_not_closed`، `entitlement_ended`) ومعاها حالات جديدة لـ `payment_not_allowed` و `payment_not_reversible` و `store_closed` و `too_many_attempts` و `two_factor_challenge_expired` و `forbidden` و `confirmation_required`.

**الـ client:** `platform.stores.reopen`، و `platform.stores.removeOverride` و `removeAddon` بـ `reason` إجباري، و `addAddon` بـ `reason`؛ و `platform.addons.update` بـ `confirm`، و `platform.addons.dryRun` و `platform.addons.refreshHolders`؛ و `admin.customFields.deletePermanently` اتشال (أرشفة بس).

---

## 22. الدفعة الأولى من المراجعة: الكتابات المتكررة، والحالات بأسامي، والأسباب بلغتك، والإعدادات بحدود (22 نوفمبر)

الدفعة الأولى من المراجعة، commit `cba8e98`، بتحط الأساس اللي الدفعات الجاية هتبني عليه. **مفيش endpoints جديدة** (الإجمالي فاضل 294)؛ و **660 اختبار** على SQLite و 680 على PostgreSQL. أغلب التغييرات حقول جديدة، لكن **فيه 3 قيم اتغيّرت في مكانها** (22.2): اقرا الجزء ده الأول لو كنت بدأت تبني قبله.

### 22.1 الجديد في سطور

- **`Idempotency-Key` على كتابات الفلوس والحالة في الداشبورد:** لو اتبعت مرتين، الفعل بيتعمل مرة واحدة والنداء التاني بياخد الرد الأول تاني (22.3).
- **أخطاء جديدة:** `409 conflict` لما طلبين يتسابقوا يعملوا نفس الحاجة، و `404 not_found` (عمره ما بقى 500) لـ id مش مظبوط في الـ URL، و `422 out_of_range` لرقم أكبر من اللي يتخزّن، و `409 theme_version_exists` كمان لما رفعتين لنفس رقم النسخة يتسابقوا (22.4).
- **حالات بأسامي، عمرها ما بقت null:** `close_reason` و `prepaid_method` و `held_reason` بقوا بيقولوا `none` / `not_recorded`؛ وحقول حالة جديدة كتير: `claim_status`، `payable`، `pending_change_status`، `renewal_status`، `stock_tracking`، `price_source`، و `status` بتاع الكوبون، و `reply_status`، و `points.expiry_status` وغيرهم.
- **الأسباب بلغة القارئ:** كل سبب متخزّن بقى كود ومعاه اسم: `void_reason_text` على الفواتير، و `note_text` على الـ timeline بتاع الطلب، و `reason_text` على تاريخ حالة المتجر، و `reason_label` على سطور الرصيد والنقط، و `status_label` على الإحالات والكوبونات وأدمنز المنصة.
- **إعدادات المتجر اللي كان معناها "null = مقفول" بقت وضع ومعاه رقم** (`free_shipping`، `pending_expiry`، `reviews.window`، `points.expiry`)؛ والمفاتيح القديمة لسه شغالة لمدة إصدار واحد (22.7).
- **لوحة المنصة:** كل رقم بقى إعداد بحدود، والحدود جاية في `meta.bounds`؛ ومجموعة جديدة `pagination` ومفاتيح جديدة في 5 مجموعات (22.10). وفيه أحجام صفحات اتغيّرت (22.11).
- **الإيميلات:** الإيميلات العربي بقت من اليمين للشمال، وبقى فيه إيميلات أمان للحساب (22.12).
- **الردود الخاصة عمرها ما بتتخزّن (cache):** كل رد على نداء فيه token، والداشبورد، و `/auth/*`، ولوحة المنصة (ما عدا الباقات والـ blueprints والشروط وفحص الـ slug)، ونداءات العميل الخاصة في الـ storefront، كلهم معاهم `Cache-Control: no-store`. ما تخزّنهمش في service worker كمان.

### 22.2 تغيير بيكسر: قيم كانت null

> **3 حقول كانت `null` بقى فيها قيمة باسم.** الكود اللي بيختبر `=== null` (أو `!value`) عليهم هيمشي في الفرع الغلط:
>
> | الحقل | كان | بقى | فين |
> |---|---|---|---|
> | `close_reason` | `null` (ما خلصش، أو من غير سبب) | `none` (الطلب ما خلصش) · `not_recorded` (اتلغى أو اترجع قبل ما الأسباب تتطلب؛ بيتحسب على العميل زي الأول) | `AdminOrder`، و `close_reason` الجديد على كل سطر في الـ timeline |
> | `prepaid_method` | `null` (مفيش حاجة اتاستلمت مقدمًا) | `none` | `AdminOrder` |
> | `held_reason` | `null` (مش مستني) | `none` | `AdminReview` |
>
> - `none` و `not_recorded` عمرهم ما يتختاروا: لو اتبعتوا كـ `reason` لتغيير حالة ← `422`. شيلهم من قايمة الأسباب (`ChoosableCloseReason` في `types.ts`)؛ واعرضهم "—" / «مش متسجّل».
> - `prepaid_method: "none"` مقبول كمدخل ومعناه زي `null`، يعني القيمة اللي قريتها تتبعت زي ما هي.
> - الفلاتر `close_reason` و `held_reason` بتقبل القيم الجديدة كمان.
> - **لسه `null` عن قصد** ("من غير حد"): `starts_at` و `ends_at` و `min_subtotal_amount` بتوع الكوبون.
> - **وبقوا موجودين دايمًا:** `customer.status` و `customer.cod_risk` على كل طلب (في القوايم كمان)، و `pay` بتاع الفاتورة (`null` لما ما تتدفعش؛ زمان كان بيتشال).

### 22.3 `Idempotency-Key` على كتابات الفلوس والحالة في الداشبورد

- **الـ routes:** `POST /admin/orders/{id}/status` و `POST /admin/orders/{id}/returns` و `POST /admin/orders/{id}/exchange` و `POST /admin/orders/{id}/payments` و `POST /admin/orders/{id}/payments/{paymentId}/reverse` و `POST /admin/products`. (`POST /admin/orders` والـ checkout في الـ storefront فاضلين بالمفتاح بتاعهم اللي كان شغال بالطلب: قسم 6.)
- **الـ header اختياري:** من غيره مفيش حاجة بتتغيّر. ومعاه:
  - أول رد **ناجح** بيتحفظ؛ ونفس المفتاح على نفس الـ route خلال `data.retention.idempotency_hours` (24 افتراضي) بياخد **نفس الرد بالظبط**، ومعاه header **`Idempotent-Replayed: true`**، والفعل **ما بيتعملش تاني** (مفيش دفعة تانية، ولا تغيير حالة تاني). والرد المتكرر بلغة الطلب الأول.
  - **نفس المفتاح بطلب مختلف** (طلب تاني، body تاني) ← `409 idempotency_key_conflict`.
  - **نفس المفتاح والطلب الأول لسه شغّال** ← `409 idempotency_key_in_progress`: استنى لحظة وجرّب تاني بنفس المفتاح (أو حدّث الصفحة).
  - **الرد اللي ما نجحش** (`422`، `409`، `402` …) ما بيتحفظش: صلّح المشكلة وابعت تاني بنفس المفتاح.
  - **مفتاح مش مظبوط** ← `422 validation_failed` على `Idempotency-Key`. المفتاح من 8 لـ 100 حرف: حروف وأرقام و `_` و `-` و `:` و `.`؛ والـ UUID ينفع.
- **تستخدمه إزاي:** اعمل **مفتاح واحد لكل فعل من المستخدم** (ضغطة على «سجّل الدفعة» أو «اشحن» أو «إرجاع»)، واستخدم **نفس المفتاح في كل إعادة محاولة** للفعل ده: بعد timeout، أو اتصال وقع، أو ضغطتين ورا بعض. والضغطة الجديدة فعل جديد ومفتاح جديد. في `api-client.ts`: `withIdempotencyKey((key) => admin.orders.recordPayment(id, input, key))` بيعمل المفتاح ويعيد بيه (خطأ شبكة، `idempotency_key_in_progress`، 502/503/504).
- **الرد المتكرر شكله نجاح:** اتعامل معاه بنفس الطريقة (حدّث الطلب). ولو عايز تعرف، `createAdminApi({ onIdempotentReplay })` بيتنادى مع كل رد متكرر؛ وممكن تعرض ملاحظة صغيرة «اتسجّل قبل كده».
- وبرضه اقفل الزرار والطلب شغّال: المفتاح بيحمي من التكرار، والزرار المقفول بيحمي من اللخبطة.

### 22.4 أخطاء جديدة: التعارض، والـ ids المش مظبوطة، والأرقام اللي برا الحدود

- **`409 conflict`:** طلبين اتقالهم إن حاجة فاضية (slug، صف لازم يبقى فريد) والتاني خسر. رسالة السيرفر: «سبقك طلب آخر فأنشأ هذا العنصر أو غيّره للتو. أعد تحميل البيانات ثم حاول مرة أخرى.» حدّث الشاشة؛ وعمرك ما تعرضه كخطأ سيرفر.
- **فين السباق بقى بيرد `422` على الحقل بدل كده:** التسجيل بإيميل حد خده قبلها بلحظة ← `422` على `email`؛ و slug انت بعته ← `422` على `slug` (الـ slug اللي السيرفر بيختاره بيتختار تاني)؛ وإضافة عضو في الفريق وإضافة أدمن للمنصة ← `422` على `email`. والـ slug بتاع المنتج أو التصنيف اللي السيرفر بيعمله بياخد اللاحقة الفاضية اللي بعدها.
- **حدود الباقة تحت قفل:** إنشاءين في نفس الوقت والعدد ناقص واحد عن الحد (منتجات، حقول مخصصة، أعضاء فريق، صفحات، ثيمات): واحد بينجح والتاني بياخد `402` زي العادة. والاسترجاع أو إعادة التفعيل بيتعدّوا بنفس الطريقة.
- **`404 not_found` لـ id مش مظبوط:** id ما ينفعش يبقى id ("abc" مكان UUID) معناه "مش موجود"، عمره ما بقى 500. والـ route param `requestId` بيقبل UUID بس.
- **`422 out_of_range`:** رقم أكبر من اللي العمود بتاعه يشيله. اعرض الرسالة؛ مفيش حاجة اتحفظت. وحدود جديدة بتمنع أغلبها: `settings.shipping.flat_rate_amount` و `free_shipping.over_amount` بحد أقصى 100,000,000,000.
- **`409 theme_version_exists`** (المنصة): كمان لما رفعتين لنفس رقم النسخة يتسابقوا.
- **حفظ إعدادات المتجر من تابين:** `PATCH /admin/store` بقى بيدمج في الصف زي ما هو وقت الحفظ، يعني حفظين لأقسام مختلفة الاتنين بيتسجّلوا، والإجازة اللي السيستم بيقفلها في النص ما بترجعش تتفتح.

### 22.5 الطلبات: الـ timeline، وسبب القفل، والمدفوع مقدمًا، والعميل

- **سطور الـ timeline** بقى فيها:
  - `close_reason`: الطلب خلص ليه، على السطر اللي خلّصه؛ و `none` على أي سطر تاني.
  - `note_code`: `none` (كلام شخص، أو مفيش ملاحظة) · `expired_unconfirmed` · `closed_after_shipping` · `exchanged_to` · `exchange_for`، ومعاه `note_params` (`{ hours }`، `{ days }`، `{ number }`؛ و `{}` مع none).
  - `note_text`: **الملاحظة اللي تتعرض**، بلغة الطلب: ملاحظة السيستم من الكود بتاعها (وبعدها أي كلام شخص زوّده)، أو كلام الشخص. `''` = مفيش ملاحظة.
  - `note` فاضل لمدة إصدار واحد: بقى نفس نص `note_text` بلغة الطلب (`null` لو فاضي).
- **ملاحظات السيستم باللغتين:** «لم يُؤكَّد خلال {hours} ساعة.» (Not confirmed within {hours} hours.)، «أُغلق تلقائيًا: مرّ {days} يومًا على الشحن دون تحديث.» (Closed automatically: {days} days after shipping with no update.)، «استُبدل: الطلب الجديد رقم {number}» (Exchanged: new order #{number})، «استبدال للطلب رقم {number}» (Exchange for order #{number}). على `exchanged_to` / `exchange_for` خلّي `#{number}` لينك للطلب التاني (`related_order_id`).
- `close_reason` و `prepaid_method`: شوف 22.2. و `customer.status` و `customer.cod_risk` بقوا موجودين دايمًا على كل طلب، في القوايم كمان.
- **لسه بالإنجليزي (دفعة جاية):** ملاحظة المحفظة "Exchange: applied from order #…" وملاحظات إصلاح الاستبدالات اللي اتعمل مرة واحدة (`money_corrected`).

### 22.6 الفوترة: الفواتير، والاشتراك، و `money_visible`

- **الفواتير** (`/admin/billing/invoices*` ولوحة المنصة):
  - `void_reason_code`: `none` · `lapsed_unpaid` · `period_ended_unpaid` · `plan_change_withdrawn` · `licence_request_cancelled` · `paid_refunded_cancelled` · `written_off`؛ و `void_reason_note`: الكلام اللي كتبه اللي ألغاها (`''` لأسباب السيستم)؛ و `void_reason_text`: **السبب اللي يتعرض**، بلغة الطلب، وبعده الكلام ده (`''` لو ما اتلغتش). و `void_reason` فاضل لمدة إصدار واحد بنفس نص `void_reason_text`.
  - `claim_status`: `none` · `reported` (مستني المنصة) · `rejected` (ما لقوهاش: الفاتورة رجعت مش مدفوعة؛ والسبب في `claim_rejection`) · `answered` (دفعة اتأكدت، أو اتسوّت أو اتلغت وهي مستنية). اعمل بادج «حوّلت» منه؛ و `claim` / `claim_rejection` فيهم التفاصيل.
  - `payable`: ينفع تتدفع دلوقتي (مفتوحة أو مدفوعة جزئيًا). و `pay` بقى **موجود دايمًا**، `null` لما `payable` يبقى false. اعرض بوكس «تدفع إزاي» لما `payable` بس.
- **`subscription`** (في `GET /admin/billing` ولوحة المنصة) بقى فيه:
  - `pending_change_status`: `none` · `upgrade_awaiting_payment` · `upgrade_payment_reported` · `downgrade_scheduled`. استخدمه بدل ما تجمع `pending_plan_key` و `pending_invoice_id`.
  - `renewal_status`: `normal` · `held_for_upgrade` (ومعاه `renewal_held_since`): التجديد مستني عشان التاجر قال إنه دفع ترقية.
  - `lapsed_plan_status`: `none` · `remembered` (ومعاه `lapsed_plan { plan_key, terms, pending_plan_key }`): المتجر اتنقل للباقة الافتراضية عشان ما دفعش، وباقته بترجع لو اللي هيدفعه لسه بيغطي وقت قدام.
  - `order_limit_override_status`: `none` (شروط الباقة هي اللي ماشية) · `active` · `ended`، ومعاه `order_limit_policy` و `order_limit_policy_ends_at`.
  - و `fee_invoice_id` و `fee_anchor` و `cycle_anchor` و `plan_changed_at` و `plan_history[]` (`{ until, plan_key, terms, allowance, entitlements }`، الأقدم الأول) و `commission_carry_amount` (صفر أو أقل) و `past_due_paused_at` (عدّاد التأخير وقف وبلاغ الدفع مستني).
- **`GET /admin/billing` ← `money_visible`:** `false` لأعضاء الفريق اللي ما عندهمش صلاحية `settings`؛ وساعتها `balance_due_amount` و `accrued` و `pay` بيبقوا `null`: **مخفيين، مش صفر**. اعتمد على `money_visible` واعرض «المبالغ بتظهر لصاحب الصلاحية بس» بدل 0.
- **ملفات CSV:** المبالغ بعدد الكسور بتاع كل عملة (KWD `25.000`، EGP `250.00`)، ونعم/لا بلغة الطلب.

### 22.7 إعدادات المتجر: وضع بدل "null معناها مقفول"

| المفتاح الجديد (object) | الأوضاع | الرقم | المفتاح القديم (فاضل إصدار واحد) | الافتراضي |
|---|---|---|---|---|
| `settings.orders.pending_expiry` | `after_hours` · `never` | `hours` 1–720 | `pending_expires_after_hours` (null = أبدًا) | `{ mode: "after_hours", hours: 48 }` |
| `settings.shipping.free_shipping` | `over_amount` · `none` | `over_amount` 0–100,000,000,000 | `free_over_amount` (null = مفيش) | `{ mode: "none", over_amount: 0 }` |
| `settings.reviews.window` | `days` · `always` | `days` 1–3650 | `window_days` (null = دايمًا) | `{ mode: "days", days: 90 }` |
| `settings.loyalty.points.expiry` | `after_inactivity` · `never` | `months` 1–120 | `expire_after_months` (null = أبدًا) | `{ mode: "after_inactivity", months: 12 }` |

- **القراءة:** `GET /admin/store` (و `shipping` في `GET /storefront/store`) فيهم الاتنين: الـ objects الجديدة، والمفاتيح القديمة محسوبة منها. انقل للمفاتيح الجديدة دلوقتي؛ القديمة هتمشي بعد إصدار واحد.
- **الكتابة:** ابعت الـ object الجديد (`{ mode }` لوحده، أو `{ hours }` لوحده، أو الاتنين). المفاتيح القديمة لسه مقبولة (`null` = الوضع المقفول)؛ ولو اتبعت الاتنين الجديد هو اللي بيكسب. والرقم بيفضل محفوظ والوضع مقفول، فلما ترجع تفتحه بيرجع.
- **الفورم:** radio أو switch للوضع، وخانة الرقم شغالة في وضع "مفتوح" بس («بعد X ساعة» / «أبدًا»، «فوق مبلغ X» / «مفيش»، «X يوم بعد التسليم» / «دايمًا»، «بعد X شهر من غير نشاط» / «أبدًا»).
- **مدة تقييم أقصر من `request_after_days`** ← `422` على `settings.reviews.window.days` (وعلى `settings.reviews.window_days` لو بعت المفتاح القديم).
- **فحوصات جديدة:** `contact.phone` و `contact.whatsapp` لازم يبقوا أرقام تليفون حقيقية (بتتقري ببلد المتجر لو اتكتبت من غير كود الدولة)، وإلا `422`.

### 22.8 المنتجات والكوبونات

- **المنتجات:** `stock_tracking`: `tracked` · `not_tracked` (`stock_quantity` بـ null: متاح دايمًا) · `per_variant` (المنتج ليه أنواع). وكل نوع (variant) فيه `stock_tracking` (`tracked` · `not_tracked`) و `price_source` (`own` · `product`: `price_amount` بـ null معناه سعر المنتج)؛ وفي الداشبورد `effective_price_amount`: السعر اللي بيتباع بيه فعلًا. وفي الـ storefront المنتج وأنواعه فيهم `stock_tracking`، والأنواع فيها `price_source` (و `price_amount` بتاعها هو السعر الفعلي أصلًا). اعرض «المخزون مش متتبّع» / «حسب النوع» من دول بدل ما تقرا null.
- **الكوبونات:** `max_uses_unlimited` (`true` = مفيش حد إجمالي؛ و `max_uses` ساعتها `null`، فاضل إصدار واحد)، و `status`: `inactive` (مقفول) · `scheduled` · `expired` · `used_up` · `active`، محسوبة بنفس فحوصات الـ checkout، ومعاها `status_label` بلغة الطلب. اعمل بادج الكوبون من `status`.

### 22.9 الأسامي: حالة المتجر، والولاء، والتقييمات، وأدمنز المنصة

- **تاريخ حالة المتجر** (`status_history[]` في لوحة المنصة): `reason_label` (اسم الكود: «فواتير غير مدفوعة»، «قرار المنصة» …) و `reason_text` (**السبب اللي يتعرض**: سبب السيستم من الكود بتاعه، أو كلام الشخص، بلغة الطلب). و `reason` (زي ما اتكتب وقتها، وأسباب السيستم بالإنجليزي) فاضل إصدار واحد. و `reason_code` ممكن كمان يبقى `reopened` (من 22 نوفمبر).
- **الولاء:** كل سطر رصيد ونقط (الداشبورد والـ storefront) فيه `reason_label`؛ وكل إحالة فيها `status_label`. و `GET /storefront/me/loyalty` ← `points.expiry_status`: `disabled` (النقط مقفولة) · `never` (نقط المتجر ده عمرها ما بتنتهي) · `no_balance` (مفيش حاجة تنتهي) · `scheduled` (بتنتهي في `expires_at`، اللي بيتملي في الحالة دي بس). اعرض «نقطك بتنتهي يوم …» مع `scheduled` بس.
- **التقييمات (الداشبورد):** `held_reason` بقى `none` لما التقييم مش مستني (22.2)، و `reply_status`: `none` · `replied` (وساعتها `reply` فيه الرد).
- **أدمنز المنصة:** `status` (`active` · `disabled`، وبقى متخزّن) ومعاه `status_label`؛ و `permissions` و `direct_permissions` دايمًا arrays (`[]`).

### 22.10 لوحة المنصة: `meta.bounds` والإعدادات الجديدة

- **`GET` و `PATCH /platform/settings` بيرجّعوا `meta.bounds`:** لكل مجموعة ومفتاح (المفتاح كمسار بنقط جوه مجموعته، مثلًا `accounts` ← `login.max_attempts`) `{ type, min, max }` (`int`، `string`، `text`، `list`) أو `{ type, options }` (`choice`، `locale`)، أو `{ type }` بس (`bool`، `time`، `timezone`، `url`، `plan`). **ابني الـ min والـ max والاختيارات في الفورم منها** بدل ما تكتبهم ثابتين (`settings.getWithBounds()` في `api-client.ts`).
- **فحوصات جديدة:** الافتراضي ما ينفعش يبقى أكبر من الحد الأقصى بتاعه (`422` على الافتراضي: «لا يجوز أن يزيد … على … (قيمته الآن X).»)، لأحجام الصفحات، وأحجام صفحات الثيمات، وشبكة المنتجات، ومهلة إعادة إبلاغ الواجهة؛ والإيقاف التلقائي شغال وأيام السماح والأيام اللي بعدها وأيام التصفية كلهم 0 ← `422` (المتجر كان هيتوقف أول ما فاتورة تتأخر).
- **التغيير المحفوظ بيعيد تشغيل الـ queue workers** (مش مع dry run)، فالإيميلات والـ jobs بتستخدم القيم الجديدة على طول.
- **مجموعة `pagination` الجديدة:** `default_per_page` 20 (1–100)، `max_per_page` 100 (10–500)، `audit_per_page` 30، `media_per_page` 30، `storefront_products_per_page` 24، `storefront_per_page` 10، `storefront_max_per_page` 60 (10–200)، `detail_history_limit` 200 (10–1000)، `dashboard_low_stock_limit` 10 و `dashboard_recent_orders_limit` 5 (1–50). وقوايم الثيمات فاضلة بأحجامها (`themes.catalog_per_page` …).
- **مفاتيح جديدة في مجموعات تانية:**

| المجموعة | المفتاح | الافتراضي · الحدود |
|---|---|---|
| `accounts` | `login.failed_audit_per_hour` (محاولات الدخول المرفوضة اللي بتتكتب في سجل الحساب في الساعة) | 10 · 1–100 |
| `accounts` | `passwords.merchant_min_length` · `platform_min_length` · `shopper_min_length` | 8 · 8–64 · 12 · 12–64 · 8 · 8–64 |
| `accounts` | `passwords.reset_throttle_seconds` (بين إيميلين استرجاع لنفس التاجر) | 60 · 0–3600 |
| `data` | `retention.idempotency_hours` (22.3) | 24 · 1–720 |
| `jobs` | `daily_overlap_minutes` · `frequent_overlap_minutes` | 120 · 30–1440 · 50 · 5–1440 |
| `themes` | `revalidate_backoff_base_seconds` · `revalidate_backoff_max_seconds` | 10 · 1–600 · 900 · 10–86400 |
| `themes` | `grid_default_limit` · `grid_max_limit` (شبكة المنتجات) | 8 · 1–200 · 48 · 4–200 |
| `themes` | `text_max_chars` · `richtext_max_chars` · `link_max_chars` | 1000 · 100–10000 · 20000 · 1000–200000 · 2000 · 200–8000 |
| `billing` | `max_fee_intervals` (فترات الرسوم اللي التشغيلة الواحدة بتفوترها) · `plan_history_kept` · `cache_seconds` | 36 · 1–120 · 50 · 10–500 · 300 · 0–3600 |

- **فورمات كلمة المرور:** أقل طول بقى إعداد؛ خد الرقم من رسالة الـ `422` بدل ما تكتب 8 أو 12 ثابت.
- **سجلات المراجعة** (المتجر والمنصة) بقت بتبيّن محاولات الدخول المرفوضة على حسابات موجودة كـ `auth.login_failed` (`details.reason`: `wrong_password` · `locked_out`؛ و `capped: true` على آخر واحدة اتكتبت في الساعة دي). وسجل المنصة فيه كمان `platform.admin_created_cli`.
- **إيميل تغيير الإعدادات** بيسمّي كل إعداد والمفتاح بتاعه، ونعم/لا بلغة اللي بيقرا.

### 22.11 أحجام الصفحات اللي اتغيّرت

| القايمة | قبل | دلوقتي |
|---|---|---|
| كشوف العميل (`/storefront/me/wallet` و `/me/points`) | افتراضي 20 · أقصى 50 | افتراضي 10 · أقصى 60 (اللي برا الحدود بيترجع جواها، مش بيترفض) |
| «تقييماتي» (`/storefront/me/reviews`) | 20 دايمًا | افتراضي 10 · و `per_page` لحد 60 |
| «أقيّم إيه» (`/storefront/reviews/reviewable`) | افتراضي 20 · أقصى 50 | افتراضي 10 · أقصى 60 |
| تقييمات المنتج، وطلبات الحساب | أقصى 50 | أقصى 60 (الافتراضي 10 زي ما هو) |
| تاريخ الملكية والشروط في شاشات التفاصيل (وقبولات الشروط عند التاجر) | 50 صف | 200 صف |
| الفواتير في شاشة فوترة المتجر في المنصة، وأحداث الزيادة عن الباقة | 100 صف | 200 صف |

كلهم بقوا ماشيين على إعدادات `pagination`، فاقرا `meta.per_page` بدل ما تفترض رقم.

### 22.12 الإيميلات (للعلم)

- **الإيميلات العربي بقت من اليمين للشمال** (الـ layout بيحط `lang` و `dir` من اللغة).
- **إيميلات أمان الحساب** بتتبعت بعد ما التغيير يتحفظ، بلغة اللي بيقرا: كلمة المرور اتغيّرت (الداشبورد والمنصة)، كلمة المرور اترجعت (الداشبورد)، الدخول بخطوتين اتفتح أو اتقفل، أكواد الاسترجاع اتعملت من جديد، الخطوتين اتعملهم reset (من المنصة، أو من super admin)، كلمة مرور حطها أدمن، وخسارة أو كسب ملكية متجر. والتغييرات اللي المنصة بتعملها بتتمضي «فريق المنصة» (الأدمن ما بيتسمّاش). مفيش حاجة تتبني؛ بس توقّعها في أسئلة الدعم.
- كل الإشعارات (وإيميلات التفعيل والاسترجاع) بقت في queue: بتوصل بعد الفعل بلحظة.

### 22.13 حقول هتتشال (فاضلة لمدة إصدار واحد)

| الحقل | استخدم بداله |
|---|---|
| `Invoice.void_reason` | `void_reason_text` (و `void_reason_code`) |
| `OrderTimelineEntry.note` | `note_text` (و `note_code` و `note_params`) |
| `StoreStatusChange.reason` | `reason_text` (و `reason_label`) |
| `Coupon.max_uses: null` بمعنى "من غير حد" | `max_uses_unlimited` |
| `settings.orders.pending_expires_after_hours` و `settings.shipping.free_over_amount` و `settings.reviews.window_days` و `settings.loyalty.points.expire_after_months` (قراية وكتابة) | `pending_expiry` و `free_shipping` و `window` و `points.expiry` (22.7) |

### 22.14 الأخطاء والنصوص المقترحة

| `code` | HTTP | إمتى | تعمل إيه |
|---|---|---|---|
| `idempotency_key_conflict` | 409 | نفس الـ `Idempotency-Key` على نفس الـ route بطلب مختلف | bug: مفتاح اتستخدم تاني لفعل جديد. اعمل مفتاح جديد لكل ضغطة |
| `idempotency_key_in_progress` | 409 | الطلب الأول بالمفتاح ده لسه شغّال | «الطلب لسه بيتنفّذ، استنى ثانية»، وبعدين أعد بنفس المفتاح أو حدّث |
| `validation_failed` على `Idempotency-Key` | 422 | مفتاح مش مظبوط (8–100 من حروف وأرقام و `_ - : .`) | ابعت UUID |
| `conflict` | 409 | طلب تاني عمل أو غيّر نفس الحاجة قبلها بلحظة | «حد تاني لسه عامل ده حالًا. حدّث الصفحة وجرّب تاني» |
| `not_found` | 404 | كمان id مش مظبوط في الـ URL | صفحة 404 |
| `out_of_range` | 422 | رقم أكبر من اللي يتخزّن | «في رقم أكبر من المسموح» |
| `validation_failed` على `email` / `slug` | 422 | التسجيل، أو إضافة عضو فريق أو أدمن منصة، بإيميل (أو slug انت بعته) اتاخد قبلها بلحظة | تحت الحقل |
| `theme_version_exists` | 409 | المنصة: رقم النسخة ده مرفوع قبل كده (وكمان لما رفعتين يتسابقوا) | اطلب رقم تاني |
| `validation_failed` على إعداد | 422 | المنصة: افتراضي أكبر من الحد الأقصى بتاعه، أو إيقاف من غير أي إنذار | تحت الحقل |
| `validation_failed` على `settings.contact.phone` / `whatsapp` / `reason` | 422 | مش رقم حقيقي؛ أو `none` / `not_recorded` اتبعتوا كسبب قفل | تحت الحقل |

### 22.15 في `types.ts` و `api-client.ts`

**أنواع جديدة:** `PrepaidMethodState`، `ChoosableCloseReason`، `OrderNoteCode`، `FreeShippingSetting`، `PendingExpirySetting`، `ReviewWindowSetting`، `PointsExpirySetting`، `ProductStockTracking`، `VariantStockTracking`، `VariantPriceSource`، `CouponStatus`، `PointsExpiryStatus`، `ReviewReplyStatus`، `PlatformAdminStatus`، `InvoiceVoidReason`، `InvoiceClaimStatus`، `PendingChangeStatus`، `RenewalStatus`، `LapsedPlanStatus`، `OrderLimitOverrideStatus`، `SubscriptionPlanHistoryEntry`، `PaginationPlatformSettings`، `SettingBound`، `PlatformSettingsBounds`، `PlatformSettingsWithBounds`. **اتغيّر:** `ErrorCode` (3 أكواد جديدة: `out_of_range`، `idempotency_key_conflict`، `idempotency_key_in_progress`؛ وحالات جديدة لـ `conflict` و `not_found` و `theme_version_exists`)، و `CloseReason` (`none`، `not_recorded`)، و `HeldReason` (`none`)، و `AdminOrder` (`prepaid_method`، `close_reason`، و `customer.status` و `cod_risk` بقوا إجباريين)، و `OrderTimelineEntry` (`close_reason`، `note_code`، `note_params`، `note_text`)، و `OrderPrepayment` و `OrderStatusInput`، و `StoreSettings` (الـ 4 objects بتوع الأوضاع، والمفاتيح القديمة `@deprecated`)، و `ReviewSettings` (`window`)، و `AdminProduct` و `AdminVariant`، و `StorefrontProduct` و `StorefrontVariant`، و `Coupon`، و `StoreStatusChange` (`reason_label`، `reason_text`، `reopened`)، و `CreditEntry` و `PointEntry` (`reason_label`)، و `Referral` (`status_label`)، و `LoyaltySummary` (`points.expiry_status`)، و `AdminReview` (`reply_status`)، و `PlatformAdmin` (`status_label`)، و `Billing` (`money_visible`)، و `Subscription`، و `Invoice` (`void_reason_*`، `claim_status`، `payable`، و `pay` موجود دايمًا)، و `AccountsPlatformSettings` و `DataPlatformSettings` و `JobsPlatformSettings` و `ThemesPlatformSettings`، و `BillingSettings` و `BillingSettingsInput`، و `PlatformSettings` و `PlatformSettingsInput` (`pagination`)، وحدود التاريخ في `PlatformStoreDetail` و `PlatformStoreBilling` و `OverLimitDetail` وقبولات الشروط.

**الـ client:** `withIdempotencyKey(run, { key?, attempts?, delayMs? })` (مفتاح واحد لكل فعل، وبيعيد بنفس المفتاح) و `IDEMPOTENT_REPLAYED_HEADER`؛ وآخر argument اختياري `idempotencyKey` على `admin.orders.setStatus` و `returnGoods` و `exchange` و `recordPayment` و `reversePayment` و `admin.products.create`؛ و `createAdminApi({ onIdempotentReplay })`؛ و `platform.settings.getWithBounds()`؛ و `per_page` على `storefront.me.reviews`؛ و `reason` بتاع `setStatus` بقى `ChoosableCloseReason`؛ وفي الأساس `http.getWithMeta`.

---

## 23. تصميم الواجهات: 69 شاشة جاهزة (23 نوفمبر)

التصميم البصري الكامل موجود في [`docs/design/`](../design/README.md): افتح `docs/design/index.html` في المتصفح. فيه 31 شاشة للوحة التاجر، و12 لواجهة المتجر، و10 للدخول والتسجيل والأسعار، و16 للوحة المنصة. كل الشاشات باللغتين وبالوضع الفاتح والغامق، وكل شاشة في آخرها مربع بالـ API اللي بيغذّيها وبالحالات الخاصة المرسومة.

- **نظام التصميم المشترك:** في `docs/design/assets/souqly.css`. فيه الألوان والخطوط والمسافات والمكونات، ومكتوب بخصائص منطقية فبيشتغل في الاتجاهين من غير تعديل.
- **الخصائص اللي الـ CSS ما يقدرش يبدّلها:** `placeholder` و`aria-label` و`title` بتتبدّل باللغة عن طريق `data-l10n` في `souqly.js`.
- **لون المتجر:** بييجي من إعداد الثيم `brand.color_primary` لـ `--shop-accent`.
- **الأجزاء المكتوب عليها «اقتراح»:** مش موجودة في الـ API لسه. القايمة في `docs/design/README.md`.

---

## 24. الموجة التانية من المراجعة: مفيش حاجة بتتمسح، وكل تغيير بيتسجّل (23 نوفمبر)

الموجة التانية من المراجعة، commit `53d5c9f`. **13 endpoint جديد** (الإجمالي بقى 307). القاعدة ورا كل ده: **مفيش حاجة بتتمسح تاني**: الـ DELETE بيأرشف، والـ restore بيرجّع، وكل تغيير بيتسجّل في تاريخ append-only فيه مين وإمتى وليه. **اقرا 24.2 الأول** لو بدأت تبني قبلها: فيه ردود اتغيّرت في مكانها.

### 24.1 الجديد في سطور

- **الـ DELETE بيأرشف:** المنتجات والأقسام والكوبونات والتقييمات والباقات والإضافات بتتأرشف (أو بتتقاعد)، عمرها ما بتتمسح؛ والمنتجات والأقسام بقى ليهم `restore` و `history` (24.4).
- **تواريخ في كل حتة، بشكل واحد:** تاريخ المنتج والقسم والحقل المخصص والعميل، وحركات المخزون، وتصحيحات الطلب، وتاريخ التقييم والإحالة، وخطوات طلب القفل، وتغييرات الباقات والإضافات: كلهم `ChangeRecord` (`id, event, from, to, by { type, id, name }, reason, details, at`)، وكل حقل موجود دايمًا.
- **دفتر مخزون:** `GET /admin/products/{id}/stock-movements`: كل تغيير في المخزون بسببه؛ ومجموع الفروق بيساوي المخزون دلوقتي (24.4).
- **الحقول المخصصة بتراجع الصفوف المتخزّنة:** قاعدة أشد، أو "إلزامي"، أو restore بيرد بـ `409 rules_violated_by_existing` بالأعداد لحد ما تأكّد (24.5).
- **المرتجعات:** `restock` بقى إلزامي وانت بتعلّم الطلب مرتجع، والقطع ممكن ترجع للمخزون بعدين، مرة واحدة (24.6).
- **العملاء:** إرجاع عميل طلب مسح بياناته من الأرشيف، وتاريخ كامل، والعنوان اللي بيتعدّل بياخد id جديد (24.7).
- **المنصة:** المنصة تقدر تقفل متجر بقرارها، وتشغيل الفوترة بيرجّع كل الفواتير، وأثر تغيير الباقة بيتحسب في job في الطابور، والباقات والإضافات ليهم تاريخ تغييرات (24.9).
- **حد للتخزين:** حد جديد في الباقة `max_media_storage_mb` (24.4).
- **واجهة المتجر:** tags أضيق للكاش (D-11) واختيار البلاد اللي بتروح لها أكواد التحقق (24.11).

### 24.2 تغيير بيكسر: اللي اتغيّر في مكانه

> | إيه | قبل | دلوقتي |
> |---|---|---|
> | `DELETE /admin/products/{id}` | بيتمسح (soft) | **بيتأرشف** (`status: "archived"`، `archived_at`، `archived_by`، `archived_note`)؛ بيرد `200` بالمنتج و `product_archived`. القوايم بتسيب المؤرشف بره إلا مع `status=archived` أو `include_archived=1` |
> | `DELETE /admin/categories/{id}` | بيتمسح | **بيتأرشف** (`status: "archived"`)، وبيرد بالقسم؛ بيستخبى عن العملاء هو وفرعه كله؛ القوايم بتسيبه بره إلا مع `include_archived=1`؛ وما ينفعش يتختار كـ `category_id` / `parent_id` (422 `fields.category_archived`) |
> | `DELETE /admin/coupons/{id}` | بيتمسح | **بيتأرشف** (`archive_status`، `status: "archived"`)، وبيرد بالكوبون؛ الكود بيفضل محجوز (422 `fields.coupon_code_archived` على كوبون جديد)؛ والـ `PATCH` ← `409 coupon_archived` |
> | `DELETE /admin/reviews/{id}` (بتاع المتجر) والمسح من العميل | بيتمسح | **بيتأرشف** (`archive_status`، `archive.reason`): بره كل قايمة وكل تقييم بالنجوم، والصور محفوظة |
> | `DELETE /platform/admin/plans/{id}` و `/addons/{id}` | بيتمسح | **بيتقاعد** (`is_active` و `is_public` بـ false)، وبيرد بالباقة / الإضافة؛ و `plan_in_use` بقى كمان لما اشتراك بيشاور عليها (`subscriptions_referencing`) |
> | `PATCH` لعنوان (الاسم أو المكان) | بيتعدّل في مكانه | القديم **بيتأرشف** والرد **عنوان جديد بـ id جديد**: بدّل الـ id اللي معاك. `is_default` لوحده لسه بيتعدّل في مكانه |
> | `POST /admin/orders/{id}/status` بـ `status: "returned"` | `restock` اختياري | **`restock` إلزامي** (422 من غيره): اسأل «ترجّع القطع للمخزون؟» |
> | `POST /admin/orders/{id}/returns` بـ `reason: "exchange"` | مقبول | **422**: استخدم `/exchange` |
> | `variants` في PATCH المنتج | الاختيارات اللي مش مبعوتة بتتمسح | بتتأرشف (D-29)؛ الاختيار من غير `id` بيتطابق باختياراته (والمؤرشف بيرجع)؛ و `id` مش بتاع المنتج ← 422 على `variants.N.id` |
> | `note` في سطور الدفتر (`CreditEntry`، `PointEntry`) | النص المتخزّن | **بلغة القارئ**، من `note_code` + `note_params` (ملاحظات السيستم)، أو كلام الشخص |
> | `OrderPayment.reason` | النص المتخزّن | بلغة القارئ (`reason_code`: `none` · `data_repair`) |
> | `ReferralStatus` | `pending` · `rewarded` · `void` | وكمان **`cancelled`** و **`superseded`** (عمرها ما بتتمسح) |
> | `CouponStatus` | خمس قيم | وكمان **`archived`** (أول واحدة بتتشيّك) |
> | `TimelineEvent` / `OrderNoteCode` | — | وكمان `restocked`، `restock_skipped` / `restocked_later`، `restock_skipped`، `repair_*` |
> | رد `runBilling` | `{ invoice, billing_status }` | `{ invoices[], invoices_count, invoice, billing_status, store_status, forced }` (`invoice` باقي إصدار واحد) |
> | `AdminReview.product.deleted` | المنتج اتمسح | **deprecated**: استخدم `product_status` / `product_archived` |
>
> - الكود اللي بيعمل switch على الـ unions دي من غير فرع `default` هيفوّت القيم الجديدة: ضيفها.
> - القيم اللي بقت بأسامي بدل null قبل كده (`prepaid_method: "none"` …) و `pay` الموجود دايمًا زي ما هما في 22.2.

### 24.3 الـ endpoints الجديدة

| الـ Method والمسار | الصلاحية | بيعمل إيه |
|---|---|---|
| `POST /admin/products/{id}/restore` | `products` | بيرجع **مسودة**؛ وبياخد مكان في الباقة تاني (402). `reason` اختياري. بياخد `Idempotency-Key` |
| `GET /admin/products/{id}/history` | `products.view` | `created` · `status_changed` · `archived` · `restored` · `variant_archived` · `variant_restored`، الأحدث الأول، بصفحات |
| `GET /admin/products/{id}/stock-movements` | `products.view` | حركات المخزون، الأحدث الأول، بصفحات؛ `?variant_id=` لاختيار واحد |
| `POST /admin/categories/{id}/restore` | `products` | بيظهر تاني (لو الأقسام اللي فوقه شغالة) |
| `GET /admin/categories/{id}/history` | `products` | `created` · `moved` · `archived` · `restored` |
| `GET /admin/custom-fields/{id}/history` | `custom_fields` | `created` · `updated` · `archived` · `restored` (بـ `system` لحد الباقة) |
| `POST /admin/orders/{id}/returns/{returnId}/restock` | `orders` | ترجيع قطع مرتجع للمخزون بعدين، مرة واحدة. بياخد `Idempotency-Key`. بيرد `{ return, order }` |
| `POST /admin/customers/{id}/unarchive` | `customers` | إرجاع عميل اتأرشف بطلب مسح؛ `reason` إلزامي |
| `GET /admin/customers/{id}/history` | `customers` | كل تغيير في السجل، ومعاه `event_label` |
| `GET /platform/admin/plans/{id}/changes` | `catalog` أو `stores.*` | كل حقل اتغيّر، بمين وليه |
| `GET /platform/admin/addons/{id}/changes` | `catalog` أو `stores.*` | نفس الكلام للإضافة |
| `GET /platform/admin/plans/{id}/impact-runs/{runId}` | `catalog` | حساب أثر تغيير الباقة وصل لفين |
| `POST /platform/stores/{id}/billing/run` (اتغيّر) و `/close` (اتغيّر) | `billing` / `stores.manage` | `force` + `reason` لمتجر موقوف؛ `basis: "platform"` للقفل من غير طلب المالك |

### 24.4 المنتجات والاختيارات والمخزون والأقسام وحد التخزين

- **أرشفة وإرجاع (D-24):** المنتج المؤرشف بيخرج من واجهة المتجر ومن عدّ الباقة؛ و `restore` بيرجّعه مسودة (انشره تاني بـ `PATCH status: "active"`). إرجاع منتج مش مؤرشف ما بيغيّرش حاجة. شاشة الأرشيف هي `list({ status: 'archived' })`.
- **أسامي التاريخ** (الـ API لسه ما بيبعتش `event_label` هنا؛ سمّيها عندك): `created` «اتعمل» · `status_changed` «الحالة اتغيّرت» · `archived` «اتأرشف» · `restored` «رجع» · `variant_archived` «اختيار اتأرشف» · `variant_restored` «اختيار رجع» · `moved` «اتنقل».
- **حركات المخزون:** `event`: `opening_balance` «المخزون أول ما السجل بدأ» · `count` «جرد» · `manual_adjustment` «تعديل من المتجر» · `order_placed` «طلب أخده» · `order_cancelled` «رجع من طلب ملغي» · `order_returned` «رجع من مرتجع»؛ ومعاها `delta`، و `quantity_before` / `quantity_after` (null = مش متتبّع)، و `order_id`، و `reason`.
- **المخزون اتغيّر ليه:** ابعت `stock_reason` (نص) مع تغيير المخزون في الـ PATCH؛ بيظهر على الحركة. وفي الإنشاء، `stock_adjustment` / `expected_stock_quantity` ← 422 `fields.new_product_stock` (ابعت `stock_quantity` بس).
- **فحوصات جديدة:** `compare_at_amount` لازم يبقى أكبر من السعر (`fields.compare_at_above_price`)؛ اختيارين بنفس الاختيارات (`fields.variant_options_duplicate`)؛ والمخزون والأسعار والترتيب ليهم حدود (`fields.stock_out_of_range` لو التعديل هيطلّعه بره الحد). والمخزون عمره ما ينزل تحت 0.
- **الاختيارات (D-29):** عمرها ما بتتمسح؛ الطلب الملغي أو المرتجع لسه بيرجّع القطع على اختيار مؤرشف؛ ولو الاختيار مش موجود فعلًا الـ timeline بيقول `restock_skipped`.
- **الأقسام:** `status` (`active` · `archived`)، و `archived_at`، و `archived_by`، و `archived_note`. القسم المؤرشف بيتعامل زي المقفول عند العملاء (فرعه بيستخبى).
- **حد التخزين (D-26):** الميزة `max_media_storage_mb` (القيم الأولى: free 500، basic 5000، growth 20000، pro 100000)؛ و `GET /admin/billing` ← `usage.max_media_storage_mb` (الميجا المستخدمة، والمرفوعات المؤرشفة محسوبة). بعد الحد الرفع ← `402 plan_limit_reached` ومعاه `errors { entitlement, limit, used, used_bytes, upload_bytes, plan }`: «مساحة الصور خلصت في باقتك». مفيش حاجة بتتمسح أو بتتوقف.
- **عناوين صور أأمن:** URL فيه `..` أو backslash أو `%2e %2f %5c` ← 422 `fields.safe_url_path`؛ والعنوان على التخزين بتاعنا لازم يبقى جوه فولدر المتجر ده (`fields.safe_url_own_storage`).
- **تقييمات المنتجات المؤرشفة:** `AdminReview.product.product_status` و `product_archived`.
- **أحدث (الموجة التالتة من المراجعة، قسم 25):** تاريخ المنتج وحركات المخزون وتاريخ القسم بقوا بيبعتوا `event_label`: اعرضه بدل التسميات المحلية.

### 24.5 الحقول المخصصة: الصفوف المتخزّنة قبل كده

- **الحقول الإلزامية في الـ PATCH:** حقل إلزامي مبعوت `null` أو `''` أو `[]` ← 422 (إنك ما تبعتهوش عادي).
- **قواعد أشد، أو "إلزامي"، أو أقسام أكتر لحقل إلزامي** والصفوف المتخزّنة هتخالفها ← `409 rules_violated_by_existing` ومعاه `errors.violations`: `rules` (صفوف قيمتها مخالفة للقواعد) و `required_missing` (صفوف في أقسام الحقل من غير قيمة). **المفتاح بيظهر بس لو العدد أكبر من 0.** ابعت نفس الـ PATCH تاني بـ `confirm_existing_violations: true` عشان يتحفظ برضه.
- **الإرجاع (قاعدة وافق عليها المالك):** الـ restore بيراجع كل قيمة متخزّنة على الحقل زي ما هو دلوقتي: قواعده، و**لو الحقل إلزامي الصفوف اللي مالهاش قيمة** (`required_missing` جنب `rules`). لحد ما يتبعت `confirm_existing_violations: true` بيرد `409 rules_violated_by_existing`؛ والإرجاع المؤكَّد بيحفظ الأعداد في تاريخه (`details.confirmed_existing_violations`).
- **`errors.missing_filter`:** لحقول المنتجات، قايمة المنتجات اللي بتلاقي الصفوف الناقصة: `/api/v1/admin/products?missing_field={key}` (null لحقول العملاء). اعرض «اعرض المنتجات الناقصة» كلينك لشاشة المنتجات بالفلتر ده.
- **فلتر جديد `GET /admin/products?missing_field={key}`:** المنتجات اللي الحقل بيخصها (أقسامه، والمؤرشفة معاها) ومالهاش قيمة فيه؛ مفتاح مش معروف ← 422 على `missing_field`.
- الرسالة المقترحة: «في {rules} منتج قيمته مخالفة للقواعد، و{required_missing} من غير قيمة. تكمّل برضه؟»
- **الأرشفة / الإرجاع** بياخدوا `reason` اختياري؛ والحقل بيوري `archived_by` و `archived_note`. التاريخ: `GET /admin/custom-fields/{id}/history`.
- **أحدث (الموجة التالتة من المراجعة، قسم 25):** `errors.violations` بقى فيه دايمًا `rules` و `required_missing` الاتنين (0 لو مفيش).

### 24.6 الطلبات والمرتجعات والفلوس

- **التعليم كمرتجع:** `restock` إلزامي مع `status: "returned"` (`markReturned()` في الـ client). الطلبات اللي اترجعت قبل كده مرتجعها عليه `can_restock: true`.
- **ترجيع المخزون بعدين:** `POST /admin/orders/{id}/returns/{returnId}/restock`، مرة واحدة، والسطور اللي أخدت من المخزون بس؛ المرتجع بياخد `restocked_later { at, by }` و `can_restock: false`، والـ timeline سطر `restocked` بملاحظة «القطع المرتجعة رجعت للمخزون: {pieces}». اعرض الزرار بس طول ما `can_restock`.
- **`corrections[]` على الطلب** (التفاصيل): تغييرات `customer_name` أو `shipping_address` أو `notes` بعد ما الطلب اتعمل، الأقدم الأول؛ و `from` / `to` فيهم الحقول اللي اتغيّرت بس. اعرضها تحت الـ timeline.
- **ملاحظات الدفتر بلغتك:** `note_code`: `exchange_applied` · `returned_goods` · `repair_exchange` · `settles_debt` · `used_before_taken_back`، ومعاها `note_params`؛ و `note` هو النص اللي يتعرض.
- **المدفوعات:** `reason_code` (`none` · `data_repair`) و `reason` بلغة القارئ.
- **الاستبدال الكامل** بينقل الإحالة للطلب الجديد (حدث التاريخ `moved`، والسبب `order_exchanged`).
- **العمولة وتقرير صحة المتاجر** بيقروا سعر التوصيل العادي اللي اتحفظ على الطلب وقت ما اتعمل (مش ظاهر في ردود الطلب أو الـ quote).

### 24.7 العملاء والعناوين

- **طلب المسح (D-30):** العميل بيتأرشف، والتسويق بيتقفل، و `marketing_consent_lock: "erase_request"`؛ ولو الفريق شغّل التسويق ← `409 marketing_consent_locked`. موافقة العميل نفسه بس هي اللي بتفكّه. العميل بيرجع لوحده لما يعمل طلب بيثبته (`unarchived_by_order`) أو يدخل حسابه (`unarchived_by_sign_in`)؛ والتسويق بيفضل مقفول.
- **الإرجاع من الأرشيف:** `POST /admin/customers/{id}/unarchive` بـ `reason`؛ مش مؤرشف بطلب مسح ← `409 customer_not_archived` (`errors.archive_reason`)؛ مدموج ← `409 customer_merged`.
- **التاريخ:** `GET /admin/customers/{id}/history`: `status_changed` · `trust_changed` · `archived` · `unarchived` · `unarchived_by_order` · `unarchived_by_sign_in` · `merged` · `details_changed` · `marketing_consent_locked`، وكل واحد معاه `event_label`.
- **حقول جديدة:** `marketing_consent_lock`، و `previous_archive_reason` (اتأرشف ليه قبل ما الدمج يأرشفه).
- **دمج** سجل عليه رصيد أو نقط محتاج صلاحية `loyalty` (403 `forbidden`، والرسالة بتقول ليه).
- **العناوين:** تعديل الاسم أو المكان بيرد بـ id جديد (24.2).

### 24.8 الكوبونات والتقييمات والولاء

- **الكوبونات:** `?archived=exclude|only|include`؛ و `archive_status`، و `archived_at`، و `archived_by`؛ و `PATCH { is_active }` بيشتغل من غير ميزة الكوبونات (باقي الحقول 402). وفي الـ checkout الكود المؤرشف "مش موجود".
- **التقييمات:** `?archived=exclude|only|include`؛ و `archive_status` و `archive { reason, reason_label, at, by }` (`withdrawn_by_customer` · `merged_duplicate` · `discarded_by_store`)؛ و `history[]` في التفاصيل؛ و `moderated_by` و `reply.by` بيحفظوا الاسم وقتها.
- **روابط تقييم الضيف** بتكتب وترفع وتبلّغ بس بعد ما الطلب يتسلّم أو التليفون يتثبت ← غير كده `403 review_order_unproven`.
- **الشراء المرتجع** بيسحب مكافأة تقييمه (وكمان مع `keep_unverified` و `hide`).
- **إعداد متجر جديد `settings.reviews.reports_count_from`:** `delivered_customers` (الافتراضي) · `verified_customers`.
- **الإحالات:** عمرها ما بتتمسح؛ `cancelled` و `superseded` مش بيتحسبوا لا في `invited_count` ولا في الحد الشهري؛ وكل إحالة ليها `history[]` (الأقدم الأول) بـ `event_label` و `reason_label`. و `PATCH /admin/store` بيرفض `referrals.min_order_amount` أقل من ضعف خصم الصديق (422 `fields.referral_minimum_too_low`).

### 24.9 المنصة: المتاجر والفوترة والباقات والإضافات

- **القفل (D-04):** `POST /platform/stores/{id}/close { reason, basis }`: `owner_request` (الافتراضي) زي الأول؛ و `platform` بيقفله من غير طلب، في أي حالة غير المقفول. وقبل القفل، اللي لسه ما اتفوترش بيروح على فاتورة أخيرة. المالك يقدر يطلب القفل في كل الحالات ما عدا المقفول؛ طلب واحد مفتوح لكل متجر (`409 close_request_open`)؛ والسحب بياخد سبب اختياري (`withdraw_reason`)؛ و `events[]` فيها كل خطوة.
- **اللي على المتجر** زاد عليه `uninvoiced_platform_charges { commission_amount, order_overage_amount, message_overage_amount, fee_due_amount, total_amount, currency }`، ومحسوب في `nothing_owed`.
- **تشغيل الفوترة:** مقفول ← `409 store_not_operating` (`can_force: false`)؛ موقوف ← نفس الكود بـ `can_force: true`: اعرض «فوتر برضه» واطلب سبب، وبعدين ابعت `force: true, reason`.
- **الحالة:** `PATCH /platform/stores/{id}` يا كله يا مفيش؛ والدفع ما بقاش بيفتح متجر المنصة ماسكاه.
- **نقل الملكية:** للمشرف العام بس (`403 forbidden`)؛ مالك واحد لكل متجر (`409 ownership_transfer_conflict`). الحساب الجديد اللي بقى مالك بيوصله إيميل "حط كلمة السر" ويقدر يدخل من `access_starts_at` (`403 account_not_yet_active`، `errors.starts_at`). وإعادة تعيين التحقق بخطوتين للمالك محتاجة مشرف عام.
- **الباقات والإضافات:** سبب (3+) إلزامي لما السعر أو العملة أو المدة أو العمولة أو سياسة تتغيّر (422 على `reason`)؛ وكل حقل اتغيّر في `changes`. والـ DELETE بيقاعد. أثر تقليل حد بيتحسب في الطابور: `impact.status` `queued` · `running` · `completed` · `failed`، و `counts_ready`، و `run { id, stores_total, stores_done … }`؛ اسأل `impact-runs/{runId}` كل شوية لحد `completed` قبل ما تعرض الأعداد.
- **الفواتير:** `voided_by { type, id, name }` (`none` · `platform_admin` · `merchant` · `system` · `unrecorded`)، و `settled_by_name`، و `claims[]` (كل بلاغ ونتيجته؛ `escalated` بعد `billing.claim_max_pause_days`). والاسترداد على فاتورة ترخيص قالب بس (`409 refund_not_allowed`).
- **عناوين واجهة المتجر (`themes.storefront_*_url`):** https وعناوين عامة بس؛ والمشرف العام بس اللي يغيّرها، بـ `reason` في أول البودي (3–300)؛ وتاريخ الإعدادات بقى فيه `reason`.
- **الثيمات:** سحب آخر نسخة مُصدرة ← `409 theme_version_last_released`؛ نسخة المتاجر بتتحدّث عن طريقها ← `409 theme_version_in_chain` (`errors.update_paths`).
- **`GET /health` على الإنتاج** بيرد `503 misconfigured` ومعاه `errors.problems` طول ما الإعدادات غلط.

### 24.10 تقرير صحة المتاجر (D-25)

- بيتقرا من أرقام يومية بتتحسب الساعة `jobs.store_health_at`؛ الأيام بتوقيت `jobs.timezone` (`meta.timezone`)؛ وآخر `store_health.settle_days` يوم بيتحسبوا تاني، والأقدم نهائي (`meta.settled_through`).
- **فلاتر جديدة:** `base=placed|closed`، و `status` (مفصولة بفاصلة)، و `plan`، و `currency`، و `search`. والمقارنة دايمًا مع باقي المتاجر الشغالة (`in_comparison`).
- **نسب جديدة:** `returned_goods_rate` (نفس العملة بس)، و `expired_rate` و `exchanged_rate` (بتظهر، وعمرها ما بتتعلّم: `flaggable: false`)؛ وكل نسبة ليها `median_percent`.
- **حقول صف جديدة:** `open_orders`، `closed_orders`، `exchange_created_orders`، `expired_orders`، `exchanged_orders`، `partial_return_orders`، `goods_amount`، `returned_goods_amount`، `in_comparison`، `computed_at`؛ و `meta`: `timezone`، `rate_base`، `filters`، `computed_at`، `settled_through`، `commission_sort` (بالعملة وبعدين المبلغ)، `platform.median_percent`، `settings.settle_days`.

### 24.11 واجهة المتجر: tags الكاش (D-11) وأكواد التحقق

- **tags التحديث بقت أضيق:** `store:{id}` بس لأحداث المتجر كله (ثيم أو إعداداته أو الهيدر أو الفوتر اتنشر، الهوية). المنتج بيبعت `product:{id}` و `grid:store` و `grid:category:{id}` لقسمه وكل قسم فوقه؛ وتغيير القسم بيبعت `categories:top` و grids بتاعته؛ والنقل بيبعت القسم أو الأب القديم كمان. `GET /storefront/render` بيقول كل صفحة معتمدة على أنهي tags: علّم الكاش بيها وامسح بس اللي يوصلك.
- **أكواد التحقق:** المتجر بيختار الأكواد تروح فين (`settings.otp.destinations`: `store_country` · `listed` مع `allowed_countries`)؛ بلد تاني ← `422 otp_destination_not_allowed` («مش بنبعت أكواد لأرقام البلد ده»). طلبين لنفس الرقم في نفس اللحظة ← `429 otp_too_soon`.

### 24.12 إعدادات جديدة

| فين | المفتاح | الافتراضي · الحدود |
|---|---|---|
| المتجر | `settings.otp.destinations` · `allowed_countries` · `alert_per_hour` | `store_country` · `[]` (≤ 20 ISO) · 50 (5–100000) |
| المتجر | `settings.reviews.reports_count_from` | `delivered_customers` · `verified_customers` |
| المنصة `accounts` | `passwords.new_owner_invite_minutes` · `ownership.new_owner_delay_hours` | 4320 (60–20160) · 24 (0–168) |
| المنصة `orders` | `holiday.max_days` (أجازة المتجر: `until` إلزامي، بعد النهارده، ومش أبعد من كده؛ 422 `fields.holiday_too_long`) | 90 (1–365) |
| المنصة `data` | `retention.password_reset_days` · `failed_jobs_days` · `preview_token_days` | 2 (1–30) · 30 (1–365) · 90 (7–3650) |
| المنصة `jobs` | `store_health_at` · `over_limit_sync_every_minutes` | "01:30" · 60 (15 / 20 / 30 / 60) |
| المنصة `store_health` | `settle_days` | 60 (7–365) |
| المنصة `billing` | `claim_max_pause_days` (D-22) | 14 (1–90) |
| المنصة `messaging` | `sending_timeout_minutes` | 60 (5–1440) |

### 24.13 `Idempotency-Key` على الـ routes الجديدة

- **اتضاف على:** `POST /admin/products/{id}/restore` و `POST /admin/orders/{id}/returns/{returnId}/restock`. نفس قواعد 22.3: مفتاح لكل ضغطة، ونفس المفتاح في كل إعادة (`withIdempotencyKey`).
- باقي الكتابات الجديدة آمنة لو اتكررت بطبيعتها (إرجاع حاجة شغالة، أرشفة حاجة مؤرشفة، unarchive: يا مفيش حاجة بتتغيّر يا `409` بيقول كده).

### 24.14 الأخطاء والنصوص المقترحة

| `code` | HTTP | إمتى | النص المقترح |
|---|---|---|---|
| `rules_violated_by_existing` | 409 | تغيير أو إرجاع حقل مخصص على صفوف متخزّنة | الرسالة اللي في 24.5، ولينك من `missing_filter` |
| `coupon_archived` | 409 | تعديل كوبون مؤرشف | «الكوبون ده متأرشف. اعمل كوبون جديد بكود تاني» |
| `customer_not_archived` | 409 | unarchive لعميل مش مؤرشف بطلب مسح | «العميل ده مش متأرشف» |
| `marketing_consent_locked` | 409 | تشغيل التسويق بعد طلب مسح | «العميل طلب مسح بياناته؛ هو بس اللي يقدر يرجّع الرسايل» |
| `return_already_restocked` | 409 | المخزون اترجّع قبل كده | «القطع رجعت للمخزون قبل كده» |
| `return_nothing_to_restock` | 409 | مفيش حاجة تترجّع | «مفيش حاجة ترجع للمخزون» |
| `review_order_unproven` | 403 | رابط تقييم ضيف قبل التسليم أو تثبيت التليفون | «تقدر تقيّم بعد ما الطلب يوصلك» |
| `otp_destination_not_allowed` | 422 | كود لبلد مش مسموح | شوف 24.11 |
| `account_not_yet_active` | 403 | المالك الجديد بيدخل بدري | «تقدر تدخل من {starts_at}» |
| `ownership_transfer_conflict` | 409 | نقلين في نفس اللحظة | «حصل نقل ملكية في نفس اللحظة. حدّث الصفحة» |
| `store_not_operating` | 409 | تشغيل فوترة لمتجر مقفول أو موقوف | `can_force` بيحدد تعرض «فوتر برضه» ولا لأ |
| `refund_not_allowed` | 409 | استرداد على فاتورة مش ترخيص | رسالة السيرفر |
| `theme_version_last_released` / `theme_version_in_chain` | 409 | سحب نسخة لسه محتاجينها | رسالة السيرفر؛ واعرض `errors.update_paths` |
| `plan_limit_reached` (التخزين) | 402 | رفع بعد `max_media_storage_mb` | شوف 24.4 |
| `forbidden` (حالات جديدة) | 403 | دمج محتاج `loyalty`؛ نقل ملكية أو إعادة تحقق المالك من غير مشرف عام؛ اختيار تخطي الحد من غير `staff`؛ عناوين واجهة المتجر من غير مشرف عام | رسالة السيرفر |
| `misconfigured` | 503 | `GET /health` على إنتاج إعداداته غلط | للمراقبة بس |
| `validation_failed` | 422 | `restock` ناقص؛ `reason: exchange` على المرتجعات؛ `missing_field` مش معروف؛ `fields.category_archived`، `coupon_code_archived`، `holiday_too_long`، `referral_minimum_too_low`، `safe_url_*`، `compare_at_above_price`، `variant_options_duplicate`، `new_product_stock`، `stock_out_of_range` | تحت الحقل |

### 24.15 في `types.ts` و `api-client.ts`

**أنواع جديدة:** `ChangeActor`، `ChangeRecord`، `ProductHistoryEntry`، `StockMovement`، `StockMovementEvent`، `CategoryStatus`، `CategoryHistoryEntry`، `CustomFieldHistoryEntry`، `RulesViolatedErrors`، `CustomFieldRestoreInput`، `ProductListQuery`، `CustomerChangeEvent`، `CustomerHistoryEntry`، `MarketingConsentLock`، `OrderPaymentReasonCode`، `OrderReturnRestocked`، `LedgerNoteCode`، `ReviewArchiveReason`، `StorageQuotaErrors`، `InvoiceClaimRecord`، `CatalogChangeRecord`، `PlanImpactRunStatus`، `PlanImpactRunInfo`، `PlanImpactRun`، `BillingRunInput`، `BillingRunResult`، `StoreCloseInput`، `StoreOtpSettings`، `ProductionProblem`، `StorefrontCacheTag`. **اتغيّر:** `ErrorCode` (15 كود جديد)، `AdminProduct`، `ProductInput` (`stock_reason`)، `Category`، `CustomField`، `OrderNoteCode`، `TimelineEvent`، `OrderPayment`، `OrderReturn`، `OrderReturnInput`، `AdminOrder` (`corrections`)، `CustomerAddress`، `Customer`، `Coupon`، `CouponStatus`، `ReferralStatus`، `Referral` (`history`)، سطور الرصيد والنقط (`note_code`، `note_params`)، `AdminReview` و `AdminReviewFilters`، `Invoice`، `StoreObligations`، `StoreCloseRequest`، `Entitlements` و `Usage` (`max_media_storage_mb`)، `PlanImpact`، `StoreHealthRateKey`، `StoreHealthQuery`، `StoreHealthRate`، `StoreHealthRow`، `StoreHealthMeta`، `StoreSettings` (`otp`)، `ReviewSettings`، مجموعات إعدادات المنصة و `PlatformSettingsInput` (`reason`)، `SettingsHistoryEntry` (`reason`).

**الـ client:** `admin.products.restore`، `history`، `stockMovements`، `delete(id, reason)` (بيرجّع المنتج)، `list(ProductListQuery)`، `adjustStock(id, n, reason)`؛ `admin.categories.restore`، `history`، `list(includeArchived)`، `delete(id, reason)`؛ `admin.customFields.history`، `restore(id, { reason, confirm_existing_violations })`، `archive(id, reason)`، `update(…, confirmExistingViolations)`؛ `admin.orders.markReturned`، `restockReturn`، `setStatus(…, restock)`؛ `admin.customers.unarchive`، `history`؛ `admin.coupons.list({ archived })`، `delete` (بيرجّع الكوبون)؛ `platform.stores.close(id, reason, basis)`، `runBilling(id, { force, reason })`؛ `platform.plans.changes`، `impactRun`، `delete(id, reason)`؛ `platform.addons.changes`، `delete(id, reason)`.

---

## 25. الموجة التالتة من المراجعة: شكل واحد للسجلات، وملاحظة الفريق الخاصة، والمهام المجدولة (24 نوفمبر)

الموجة التالتة من المراجعة، commit `66dbbb7`. **3 endpoints جداد** (الإجمالي بقى 309، شوف `docs/api/openapi.en.json`). بتقفل باقي الملاحظات الصغيرة: أشكال بقت صريحة، والتعارض بيتقال بدل ما يتغيّر في السكوت، والمنصة بقت شايفة مهامها المجدولة. **اقرا 25.1 الأول** لو بدأت تبني قبلها: فيه ردود اتغيّرت في مكانها.

### 25.1 تغيير بيكسر: اللي اتغيّر في مكانه

> | إيه | قبل | دلوقتي |
> |---|---|---|
> | `notes` بتاعة الطلب | `notes` واحدة الكل شايفها والفريق يقدر يعدّلها | **`customer_notes`** (اللي كتبه المشتري: بتظهر له في التتبّع وفي حسابه) و **`internal_notes`** (ملاحظة الفريق الخاصة، في اللوحة بس). ابعت `customer_notes` بدل `notes` في الـ checkout وفي طلب أو استبدال من اللوحة (و `internal_notes` كمان من اللوحة؛ بتتجاهل لو جاية من المشتري). `PATCH /admin/orders/{id}` بيعدّل **`internal_notes` بس** (في أي حالة، وبتتسجّل في `corrections`)؛ و `notes` مبقتش بتتقري. `PublicOrder` فيه `customer_notes` بس، و `AdminOrder` فيه الاتنين، وملف CSV للطلبات فيه العمودين `customer_notes` و `internal_notes`. الملاحظات المتخزّنة اتنقلت: ملاحظة محدّش صحّحها ← `customer_notes`؛ ملاحظة الفريق صحّحها ← الأصل في `customer_notes` ونص الفريق في `internal_notes` |
> | `sku` بتاع الاختيار في واجهة المتجر | بيتبعت | **اتشال** (ده كود التاجر نفسه؛ `AdminVariant.sku` في اللوحة فاضل زي ما هو) |
> | سجلّين التدقيق | المتجر: `user`؛ المنصة: `admin_id` و `admin_name` و `created_at`؛ و `details` ممكن تبقى null أو تتقص عند 4000 بايت | الاتنين `{ id, action, subject_id, actor { type, id, name }, details, ip, at }`: `actor.type` `merchant` · `platform_admin` · `system`، و `actor.id` نص أو null؛ و `details` دايمًا object (`{}` لو مفيش حاجة اتبعتت)، كاملة، والأسرار متشالة في أي عمق. الحقول القديمة فاضلة **إصدار واحد** |
> | `GET /storefront/theme` ← `brand.logo` | `{ source, media_id, url }`، و `url` موجود حتى لصورة متأرشفة | بقى فيه **`status`** `none` · `active` · `archived` · `missing`؛ و **`url` بيبقى null إلا لو `active`**: ساعتها متعرضش لوجو |
> | `GET /health` | `{ status, time, scheduler }` لأي حد | `{ status, time, scheduler, problems }`، وكل حقل موجود دايمًا: من غير `X-Health-Token` الـ `scheduler` و `problems` بيبقوا `"hidden"`؛ وبيه تشغيلات الـ scheduler و `problems: []`. لو الإعداد غلط: 503 `misconfigured` و `errors.problems` بتبقى `"hidden"` أو القايمة. ومحدود لكل عنوان (`limits.health`) |
> | `slug` المنتج أو القسم اللي التاجر بيبعته | لو مستخدم ← بيتغيّر في السكوت (`-2`) | بيتحفظ زي ما هو، أو **`409 product_slug_taken` / `category_slug_taken`** مع `errors { product_id أو category_id, status }` (الصفوف المتأرشفة بتفضل ماسكة الـ slug بتاعها). الـ slug اللي بيتعمل من الاسم بس هو اللي بياخد `-2` و `-3` |
> | `PATCH /platform/settings` على `billing` أو `terms` | `reason` اختياري | **`reason` (3–300) إلزامي** لما قيمة تتغيّر بجد (422 `fields.settings_reason_required`)؛ القيم اللي متغيّرتش والمجموعات التانية و `dry_run` مش محتاجينه |
> | `PATCH /platform/admins/{id}` ومعاه `password` | أي مشرف عنده `admins` | **المشرف العام بس** (403 `forbidden`)، ومعاه `password_reason` (3–500) |
> | `errors.violations` في `409 rules_violated_by_existing` | المفتاح بيظهر بس لو أكبر من 0 | **`rules` و `required_missing` الاتنين دايمًا** (0 لو مفيش) |
>
> - الكود اللي بيقرا `notes` أو `variant.sku` أو `user` / `admin_name` أو `brand.logo.url` لوحده لازم يتنقل دلوقتي؛ وفي `types.ts` الحقول القديمة اتشالت أو بقت `@deprecated`.
> - تاريخ المنتج والقسم والمخزون بقى بيبعت `event_label` (24.4 كان بيقول سمّيهم عندك): اعرضه.

### 25.2 الـ endpoints الجديدة

| الطريقة والمسار | الصلاحية | بيعمل إيه |
|---|---|---|
| `GET /admin/store/settings-history?key=&per_page=` | `settings` | كل إعداد في المتجر اتغيّر بـ `PATCH /admin/store`، الأحدث الأول، بصفحات: `{ id, key, event: "changed", from, to, by { type, id, name }, reason, details, at }`؛ و `key` مسار بنقط (`settings.timezone`)، ومطابق بالظبط |
| `GET /platform/system/jobs` | `system.view` | كل مهمة مجدولة: `key` و `description` و `schedule { cron, timezone, every_minutes, daily_at }` و `last_started_at` و `last_finished_at` و `last_status` (`never_ran` · `running` · `succeeded` · `failed`) و `status_label` و `last_error` ('' إلا لو فشلت) و `duration_ms` و `next_due_at` و `due_at` و `overdue`. من غير صفحات |
| `GET /platform/system/jobs/{key}/runs?per_page=` | `system.view` | تشغيلات مهمة واحدة، الأحدث الأول، بصفحات: `run_id` و `status` و `status_label` و `started_at` و `finished_at` و `duration_ms` و `exit_code` و `error`؛ ومفتاح مش معروف ← 404. اعمل URL-encode للمفتاح (فيه `:` ومسافات) |
| `GET /platform/audit-log` (اتغيّر) | `audit` | فلاتر جديدة `action` (بيحتوي، زي ما اتكتب: `%` و `_` حروف عادية) و `from` و `to` (تواريخ، شاملة) |

### 25.3 حقول جديدة

- **`StorefrontProduct.rating_status`:** `enabled` · `disabled`؛ و `rating` بيبقى null وهو disabled. اعتمد على `rating_status`.
- **`compare_at_amount` لكل اختيار** (واجهة المتجر): السعر القديم بتاع المنتج بس لو أعلى من سعر الاختيار ده، وإلا null. اعرض السعر المشطوب للاختيار اللي المشتري اختاره.
- **`normal_shipping_amount` و `normal_shipping_source`** في الـ quote (المتجر واللوحة؛ دايمًا `checkout`) وفي `AdminOrder` (`checkout` · `backfilled_from_settings` · `none`): رسوم التوصيل العادية بتاعة المتجر، جنب الرسوم المتفق عليها باليد في `shipping_amount`.
- **الـ quote من اللوحة مع `use_credit`** محتاج `loyalty` (403 `forbidden`)؛ و `credit_amount` و `credit_balance` بيبقوا بتوع العميل اللي اتلاقى بـ `customer.phone`، نفس اللي هيتاخد وقت الطلب.
- **`password_change_required`** في رد دخول المنصة (وكمان في رد التحقق بخطوتين قبل الكود، علشان اللوحة تقول بدري)، و `PlatformAdmin.password_status` (`chosen` · `must_change`): بعد ما المشرف العام يحط كلمة سر، التوكن بيوصل لـ `auth/me` و `auth/logout` و `auth/change-password` بس لحد ما تتغيّر (403 `password_change_required`). افتح شاشة تغيير كلمة السر على طول.
- **أول سطر في حالة المتجر** بقى `created` (`from: "none"` ← `active`، «أُنشئ المتجر.» / "The store was created.")؛ والمتاجر الموجودة اتعمل لها سطر كمان. وهو آخر سطر في `status_history` (الأحدث الأول).
- **`event_label`** في تاريخ المنتج وحركات المخزون وتاريخ القسم.
- **صلاحية المنصة `system.view`** (بقوا 10 صلاحيات)، وموجودة في الأدوار الجاهزة support و operations للتثبيتات الجديدة.
- **مش في الـ API:** `review_request_outcome` (ليه طلب التقييم اتبعت أو لأ) داخلي؛ مفيش حاجة تتعرض.

### 25.4 المتجر يقدر يعمل إيه في حالات معيّنة

- **موقوف علشان مدفعش (D-20):** بيقرا كل صفحات الفوترة، و `POST /admin/billing/invoices/{id}/claim` (يبلّغ عن تحويل) و `POST` / `DELETE /admin/billing/plan-change`. و `POST billing/over-limit/keep` ← `409 over_limit_keep_waits` (بيستنى لحد ما المتجر يرجع نشط)؛ وأي كتابة تانية ← `403 store_suspended`. اخفي باقي الأزرار وسيب صفحة الدفع مفتوحة.
- **بيقفل:** إضافة منتجات وكوبونات لسه ممنوعة؛ تعديل الموجود وتفعيله مسموح. شرا ترخيص قالب ← `409 store_winding_down` (`errors.store_status`).
- **موقوف أو مقفول:** شرا ترخيص ← `409 store_not_active`. وفي المنصة الترخيص بيتمنح أو يتنقل لمتجر نشط بس (`409 store_not_active`، `errors { store_id, store_status }`).
- **مقفول (المنصة):** `POST /platform/stores/{id}/addons` و `/overrides` ← `409 store_closed` (الإزالة لسه شغالة). افتحه الأول.
- **طلبات الاستبدال (D-15):** الطلب الجديد بتاع الاستبدال (`exchange_for_order_id`) عمره ما بيترفض بسياسة حد الطلبات وعمره ما بيتحسب في `max_orders_per_month` ولا في الزيادة عليه. متحذّرش من الحد في فورم الاستبدال.

### 25.5 الفورمز والتحقق

- **تواريخ الكوبون:** التاريخ من غير وقت بينتهي آخر اليوم ده، فكوبون يوم واحد بيبقى نفس التاريخ في الخانتين. بيتراجع الزوج اللي هيشتغل (اللي بتبعته على اللي متخزّن)؛ ونهاية في نفس وقت البداية أو قبلها ← 422 `fields.coupon_ends_before_start` على الخانة اللي اتبعتت. والنهاية المفتوحة مسموحة.
- **أرقام التليفون** بتقبل الأرقام الفارسي (۰–۹) زي العربي واللاتيني: متشيلهاش في الفورم.
- **العنوان الافتراضي:** واحد بالظبط طول ما فيه عناوين. `is_default: false` على الافتراضي الحالي ← 422 `fields.address_default_required`: اعرض "خلّي عنوان تاني هو الافتراضي" بدل مفتاح بيقفله.
- **تعديل المنتج من تابين:** الـ PATCH بيتدمج على المنتج زي ما هو وقت القفل؛ ابعت `expected_updated_at` (الـ `updated_at` اللي حمّلته) علشان يتقال لك بدل كده (`409 product_changed`، `errors.updated_at`). البيع وتغيير المخزون بيحرّكوا `updated_at` كمان.
- **أقسام الثيم المقفولة:** القسم المقفول مينفعش يتعطّل (422 `fields.theme_locked_disabled` على `sections.N.disabled`)؛ ارسم مفتاحه متعطّل ومعاه السبب. والمستند الكبير زيادة (قالب أو إعدادات) بيرد بغلطة الحجم بس.
- **فلاتر واجهة المتجر:** قيم مفتاح الحقل المخصص الواحد بيتشال منها المكرر ومحدودة بـ `catalog.custom_fields.max_options` (422 `fields.too_many_filter_values` على `fields.{key}`).
- **شاشات الترخيص:** الفاتورة كاملة (`license.invoice`، و `invoice` في التفاصيل) للمالك أو `settings` بس؛ الباقي بياخد `{ id, number, status }` (`InvoiceRef`): اعرض الرقم والحالة واخفي المبالغ.
- **البحث:** بحث القوالب (الكتالوج والمنصة) وفلتر `action` في سجل التدقيق بيعاملوا `%` و `_` كحروف عادية.
- **تصدير الطلبات:** `GET /admin/exports/orders` بقى بياخد كمان `needs_closing` و `refund_overdue`، زي القايمة.

### 25.6 إعدادات جديدة

| فين | المفتاح | الافتراضي · الحدود |
|---|---|---|
| المنصة `limits` | `health` (طلبات GET /health لكل عنوان في الدقيقة) | 60 (1–10000) |
| المنصة `catalog` | `media_register_tries` · `media_register_backoff_seconds` | 3 (1–10) · 60 (1–3600) |
| المنصة `data` | `retention.job_runs_days` | 90 (7–3650) |
| المنصة `jobs` | `overdue_grace_minutes` · `watch_every_minutes` | 30 (1–1440) · 5 (5 / 10 / 15 / 30 / 60) |

### 25.7 الأخطاء والنصوص المقترحة

| `code` | HTTP | إمتى | النص المقترح |
|---|---|---|---|
| `product_slug_taken` | 409 | slug منتج اتبعت ومستخدم (ممكن يكون متأرشف) | «الرابط ده مستخدم لمنتج تاني. اختار رابط غيره» (This address is used by another product. Choose another) |
| `category_slug_taken` | 409 | نفس الكلام لقسم | «الرابط ده مستخدم لقسم تاني. اختار رابط غيره» (This address is used by another category. Choose another) |
| `product_changed` | 409 | `expected_updated_at` أقدم من المنتج | «حد عدّل المنتج بعد ما فتحته. حمّله تاني وكرّر تعديلك» (Someone changed it since you opened it. Reload and repeat your change) |
| `over_limit_keep_waits` | 409 | اختيار اللي يفضل شغال والمتجر موقوف علشان مدفعش | «الاختيار ده هيتاح لما المتجر يرجع نشط» (You can choose once the store is active again) |
| `forbidden` (`admin_set_password`) | 403 | حط كلمة سر لمشرف تاني من غير ما تكون مشرف عام | «المشرف العام بس هو اللي يحط كلمة سر لمشرف تاني» (Only a super administrator sets another administrator's password) |
| `forbidden` (`credit_needs_loyalty`) | 403 | quote أو طلب من اللوحة مع `use_credit` من غير `loyalty` | «الدفع من رصيد العميل محتاج صلاحية الولاء» (Paying from the customer's credit needs the loyalty permission) |
| `password_change_required` | 403 | أي طلب للمنصة غير me و logout و change-password بعد ما اتحطت لك كلمة سر | «غيّر كلمة السر اللي اتحطت لك الأول» (Change the password that was set for you first) |
| `store_closed` (`entitlements`) | 409 | إضافة أو استثناء لمتجر مقفول | «المتجر مقفول: افتحه الأول» (The store is closed: reopen it first) |
| `store_not_active` | 409 | ترخيص بيتشترى أو يتمنح أو يتنقل لمتجر مش نشط | «المتجر مش نشط دلوقتي، فمينفعش ترخيص قالب» (The store is not active, so no template licence now) |
| `store_winding_down` (`theme_license`) | 409 | شرا ترخيص والمتجر بيقفل | «المتجر بيقفل: مينفعش تشتري قالب دلوقتي» (The store is winding down: no template purchase now) |
| `validation_failed` | 422 | `fields.coupon_ends_before_start` و `address_default_required` و `settings_reason_required` و `theme_locked_disabled` و `too_many_filter_values` و `domain_under_platform`؛ و `password_reason` ناقص؛ و `expected_updated_at` في الإنشاء | تحت الخانة (رسالة السيرفر) |

### 25.8 في `types.ts` و `api-client.ts`

**أنواع جديدة:** `AuditActor`، `PlatformAuditQuery`، `SlugTakenErrors`، `ProductChangedErrors`، `NormalShippingSource`، `StorefrontLogoStatus`، `RatingStatus`، `ScheduledJobStatus`، `ScheduledJobRunStatus`، `ScheduledJob`، `ScheduledJobRun`، `StoreSettingsChangeEntry`، `StoreSettingsHistoryQuery`، `PlatformAdminPasswordStatus`، `InvoiceRef`. **اتغيّر:** `ErrorCode` (6 أكواد جديدة)، `AuditLogEntry`، `PlatformAuditEntry`، `AdminOrder` (`customer_notes`، `internal_notes`، `normal_shipping_*`)، `PublicOrder`، `PlaceOrderInput`، `OrderExchangeInput`، `OrderUpdateInput`، `AdminQuoteInput`، `Quote`، `StorefrontVariant` (من غير `sku`، و `compare_at_amount`)، `StorefrontProduct` (`rating_status`)، `StorefrontBrand` (`logo.status`)، `HealthStatus`، `ProductInput` (`expected_updated_at`)، `ProductHistoryEntry`، `StockMovement` و `CategoryHistoryEntry` (`event_label`)، `RulesViolatedErrors`، `CustomerAddress`، `CouponInput`، `ThemeLicense` و `ThemeLicenseDetail` (`InvoiceRef`)، `PlatformPermission` (`system.view`)، `PlatformAdmin` (`password_status`)، `PlatformAdminUpdateInput` (`password_reason`)، `PlatformSession` و `PlatformTwoFactorChallenge` (`password_change_required`)، `StoreStatusChange` (`created`)، `OrderExportQuery`، ومجموعات الإعدادات `LimitsPlatformSettings` و `CatalogPlatformSettings` و `DataPlatformSettings` و `JobsPlatformSettings`.

**الـ client:** `admin.store.settingsHistory`؛ `admin.orders.updateNotes(id, internalNotes)` (بيبعت `internal_notes`) و `quote(…, { customerPhone, useCredit })`؛ `platform.system.jobs`، `jobRuns(key)`؛ `platform.auditLog(PlatformAuditQuery)`؛ `platform.admins.resetPassword(id, password, reason)`؛ `platform.settings.updateBilling(billing, reason)`.

---

## 26. المرحلة صفر من خطة النشر: ملفات الاستيراد المحفوظة، ولينكات الملفات الموقّعة، وقايمة عناوين المنصة (25 نوفمبر)

المرحلة صفر من خطة النشر (`docs/deployment-plan/`)، اتبنت يوم 25 نوفمبر 2026. **2 endpoints جداد** (الإجمالي بقى 311، شوف `docs/api/openapi.en.json`). أغلب المرحلة على السيرفر (صورة الـ container، والتخزين السحابي، والطابور الطويل، والـ logs بـ JSON)؛ اللي الفرونت إند بيشوفه تحت. مفيش حاجة اتغيّرت في مكانها: كل field موجود فاضل بنفس شكله.

### 26.1 الجديد في سطور

- **الاستيراد الحقيقي للعملاء بيحتفظ بملف الإكسل** على disk خاص، زي ما اتبعت (عمره ما بيتمسح ولا بيتعدّل: بيانات العملاء عمرها ما بتتخفى، قرار صاحب المشروع 15). رد الاستيراد بقى فيه `file`، واللوحة تقدر تعرض الملفات المحفوظة وتطلب لينك جديد لأي واحد.
- **الملفات الخاصة بتتفتح بلينكات موقّعة** بتخلص بعد `security.signed_url_minutes` (15 افتراضيًا).
- **لوحة المنصة ممكن تتقفل على عناوين معيّنة** (`security.platform_allowed_cidrs`)، إعداد منصة ما يغيّروش غير المشرف العام.
- **عناوين الصور شكلها زي ما هو:** كل field `url` / `image` لسه عنوان كامل. الصفوف بقت بتحتفظ بالمسار والسيرفر بيزوّد عنوان الوسائط وهو بيرد، فالـ host ممكن يتغيّر (CDN) من غير ما تعمل حاجة. عمرك ما تخزّن أو تقارن جزء الـ host.
- **سجل الإعدادات** بقى فيه `details` في كل صف.

### 26.2 Endpoints جديدة

| الـ Method والمسار | الصلاحية | إيه |
|---|---|---|
| `GET /admin/customers/import-files?per_page=` | `customers` | ملفات الإكسل اللي الاستيرادات الحقيقية احتفظت بيها، من الأحدث، بصفحات: `CustomerImportFile` `{ id, original_name, size_bytes, rows_total, rows_imported, rows_skipped, status, uploaded_by_user_id, uploaded_by_name, uploaded_at }`. `status` هو `kept` (الحالة الوحيدة)؛ و `uploaded_by_user_id` بـ null = النظام. مفيش حذف |
| `POST /admin/customers/import-files/{id}/link` | `customers` | من غير body. لينك موقّع جديد `{ id, url, expires_at }` (`PrivateFileLink`)، لما لينك الاستيراد نفسه يكون خلص. كل طلب بيتسجّل في سجل نشاط المتجر. ملف متجر تاني ← 404 |

### 26.3 Fields جديدة

- **`CustomerImportReport.file`** (`POST /admin/customers/import`): `{ id, status, url, expires_at }`. `status`: `kept` (ومعاه `url` موقّع شغال لحد `expires_at`) · `dry_run` (معاينة: مفيش حاجة اتحفظت) · `storage_failed` (الـ disk رفضه؛ الاستيراد نفسه تمّ، فما تعيدش الاستيراد). `id` و `url` و `expires_at` بـ null إلا لو `kept`. والملف المحفوظ كمان بيتسجّل في سجل النشاط `customers.import_file_kept`.
- **`SettingsHistoryEntry.details`** (`GET /platform/settings/history`): `{ source: "api" | "cli", … }`؛ ولـ `security.platform_allowed_cidrs` المحفوظ من اللوحة كمان `confirm_own_ip_excluded` و `saved_from_ip` و `saved_from_ip_in_list`؛ ومن السيرفر (`admin_name` بـ `system/cli`) `command` و `os_user` و `host`. الصفوف القديمة `{}`. اعرض "من السيرفر" لما `source` يبقى `cli`.

### 26.4 اللينكات الموقّعة للملفات الخاصة

- **العنوان:** `GET /files/{path}?expires=…&signature=…`، برّه `/api`، من غير token ولا `X-Store`: التوقيع هو المفتاح. افتحه في تاب جديد أو كلينك تحميل (`<a href={url}>`)؛ ما تجيبوش بالـ API client وما تزوّدش headers.
- **بيشتغل لحد `expires_at`** (`security.signed_url_minutes`، 15، من 1 لـ 120). ما تحتفظش باللينك: اطلب واحد جديد بـ `POST /admin/customers/import-files/{id}/link` لما التاجر يدوس "تحميل".
- **الرفض** (نفس غلاف الـ API، بلغة الطلب، و `Cache-Control: no-store`): 403 `forbidden` برسالة `forbidden.signed_url_expired` (لينك قديم: اعرض "اطلب لينك جديد") أو `forbidden.signed_url_invalid` (لينك اتغيّر أو اتقطع)؛ و 404 `not_found` لو الملف مش موجود.

### 26.5 لوحة المنصة: قايمة العناوين المسموحة

- **الإعداد:** `security.platform_allowed_cidrs`، عناوين IPv4 / IPv6 أو نطاقات CIDR (`203.0.113.0/24`، `2001:db8::/32`)، من 0 لـ 50، و `[]` = من أي مكان. `meta.bounds` بيديله `type: "cidr_list"`. لما يتبعت بيستبدل القايمة كلها.
- **مين يغيّره:** المشرف العام بس (403 `forbidden`، `forbidden.platform_allow_list_super_only`)، ومعاه `reason` من 3 لـ 300 حرف (422 `fields.platform_allow_list_reason` على `reason`). كل عنوان بيتفحص (422 `fields.cidr`).
- **ما تقفلش على نفسك:** القايمة اللي مش فيها العنوان اللي إنت بتحفظ منه بترد 422 على `security.platform_allowed_cidrs` (`fields.platform_allow_list_excludes_you`، والرسالة فيها عنوانك). اعرضها مع تأكيد؛ ولو وافق، ابعت نفس الـ body ومعاه `confirm_own_ip_excluded: true`.
- **اللوحة المرفوضة:** أي طلب للمنصة (حتى الدخول) من عنوان برّه القايمة بيرد 403 `forbidden` برسالة `forbidden.platform_ip_not_allowed` (ومعاها `errors.ip`)؛ وطول ما السيرفر مش قادر يقرا إعدادات المنصة، 403 `forbidden.platform_settings_unreadable`. اعرض صفحة كاملة برسالة السيرفر، مش غلطة دخول؛ وفي التانية جرّب تاني بعد شوية. قراءات صفحة التسجيل العامة (`plans` و `blueprints` و `terms` و `slug-availability`) عمرها ما بتترفض. والفريق اللي اتقفل عليه بيتفتح له من السيرفر (`php artisan souqly:platform-allow-list`)، وده بيظهر في السجل كـ `system/cli`.

### 26.6 إعدادات جديدة

| فين | المفتاح | الافتراضي · الحدود |
|---|---|---|
| المنصة `security` (مجموعة جديدة) | `platform_allowed_cidrs` | `[]` (من 0 لـ 50؛ المشرف العام بسبب) |
| المنصة `security` | `signed_url_minutes` | 15 (1–120) |
| المنصة `security` | `allow_list_refusal_log_seconds` (في log السيرفر بس) | 60 (1–3600) |

### 26.7 الأخطاء والنصوص المقترحة

| `code` | HTTP | إمتى | النص المقترح |
|---|---|---|---|
| `forbidden` (`signed_url_expired`) | 403 | لينك ملف خاص عدّى `expires_at` | «اللينك ده خلص. اطلب لينك جديد» (This link has expired. Ask for a new one) |
| `forbidden` (`signed_url_invalid`) | 403 | لينك اتغيّر أو اتقطع | «اللينك ده مش صحيح» (This link is not valid) |
| `forbidden` (`platform_ip_not_allowed`) | 403 | لوحة المنصة من عنوان برّه القايمة | رسالة السيرفر، في صفحة كاملة (فيها العنوان) |
| `forbidden` (`platform_settings_unreadable`) | 403 | السيرفر مش قادر يقرا إعدادات المنصة | «لوحة المنصة مقفولة دلوقتي. جرّب كمان شوية» (The console is closed for now. Try again shortly) |
| `forbidden` (`platform_allow_list_super_only`) | 403 | تغيير قايمة العناوين من غير ما تكون مشرف عام | «المشرف العام بس هو اللي يغيّر العناوين المسموحة» (Only a super administrator changes the allowed addresses) |
| `validation_failed` | 422 | `fields.platform_allow_list_reason` و `platform_allow_list_excludes_you` و `cidr` | تحت الخانة (رسالة السيرفر)؛ و `excludes_you` بتأكيد |

### 26.8 في `types.ts` و `api-client.ts`

**أنواع جديدة:** `CustomerImportFile`، `PrivateFileLink`، `SecurityPlatformSettings`، `SettingsChangeDetails`. **اتغيّر:** `CustomerImportReport` (`file`)، `SettingsHistoryEntry` (`details`)، `PlatformSettings` و `PlatformSettingsInput` (`security`، `confirm_own_ip_excluded`)، `SettingBound` (`cidr_list`)، `ProductionProblem` (`db_role_bypasses_rls`، `media_url_missing`). `ErrorCode` زي ما هو (الرسايل الجديدة تحت `forbidden`).

**الـ client:** `admin.customers.importFiles.list(query)` و `admin.customers.importFiles.link(id)`؛ وقايمة العناوين بتتبعت بـ `platform.settings.update({ security: { platform_allowed_cidrs }, reason, confirm_own_ip_excluded })`.

---

## 27. الـ JSON المتخزّن: ترتيب المفاتيح والمحرف NUL (25 نوفمبر)

قاعدة البيانات بقت بتخزّن كل قيمة JSON في الـ API (الأسامي المترجمة، والإعدادات، وقيم الحقول المخصصة، ومستندات الثيمات، والصلاحيات، وسجلات التغيير) في النوع `jsonb` بتاع PostgreSQL (قرار صاحب المشروع يوم 25 نوفمبر 2026، سجل القرارات قسم 39). مفيش endpoint ولا field ولا type اتغيّر؛ وفيه حاجتين باينين من الفرونت إند.

### 27.1 المفاتيح جوه الـ object ممكن ترجع بترتيب تاني

- الـ object بيرجع بنفس المفاتيح والقيم اللي بعتها، بس **مش دايمًا بنفس الترتيب**: `jsonb` بيرتّب مفاتيح الـ object، الأقصر الأول، وبعدين بالـ bytes بتاعتها. `{ "en": "Shirt", "ar": "قميص" }` بيرجع `{ "ar": "قميص", "en": "Shirt" }`؛ و `{ "colour": "red", "size": "L" }` بيرجع `{ "size": "L", "colour": "red" }`.
- **اقرا المفاتيح بأساميها**، وعمرك ما تقراها بمكانها (`Object.keys(x)[0]`، `Object.values(x)[0]`، أو destructuring بالترتيب).
- **قارن بالمحتوى:** فحص "هل الفورم اتغيّرت؟" قصاد اللي رجع لازم يقارن مفتاح مفتاح (أو بعد ترتيب المفاتيح)، وعمره ما يكون `JSON.stringify(a) === JSON.stringify(b)`.
- **اعرض القوايم بترتيب إنت اللي تختاره:** قيم الحقول المخصصة، أو اختيارات الـ variant، أو مجموعة إعدادات طالعة من object، لازم تترتّب بـ `position` بتاع التعريف أو أي field تاني في إيدك، مش بترتيب مفاتيح الـ object.
- **الـ arrays مش متأثرة:** القايمة (`images`، `items`، أقسام الثيم) بتفضل بالترتيب اللي اتحفظت بيه.
- المفتاح المتكرر في object واحد بتبعته بيفضل منه آخر قيمة بس (عمره ما كان ليه معنى؛ ما تبعتوش).

### 27.2 المحرف NUL مرفوض بـ 422

- أي نص فيه المحرف NUL (الرمز 0؛ `\u0000` في الـ JSON، و `%00` في الـ URL) بيترفض قبل ما الطلب يعمل أي حاجة: **`422 validation_failed`**، و `errors` بتسمّي كل حقل بالمسار بتاعه (`name.en`، `custom_fields.colour`، `items.0.note`) وتحته الرسالة `fields.nul_character`؛ و `message` هي `validation_failed.nul_character`، بلغة الطلب. قبل كده الطلب ده كان ممكن يفشل بـ `500 server_error`.
- بيتدوّر عليه في الـ query string، وجسم الـ JSON، وحقول الفورم، في كل المستويات، في المفاتيح والقيم. والـ NUL اللي في أول القيمة أو آخرها بالظبط بيتشال مع المسافات اللي حواليه وبيعدّي. ومحتوى الملفات المرفوعة مش بيتفحص (الصورة بيانات binary)؛ إنما اسم الملف بيتفحص.
- والـ NUL في مسار الـ URL نفسه (slug منتج مثلًا) ما بيسمّيش حاجة: `404 not_found`.
- **تعمل إيه:** بييجي من نص ملصوق من برنامج تاني. شيل محارف التحكم (`/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g`) قبل ما تبعت، واعرض رسالة السيرفر تحت الحقل لو لسه وصلت.

### 27.3 في `types.ts` و `api-client.ts`

مفيش جديد: `validation_failed` كان موجود في `ErrorCode` من الأول، والتعليق بتاعه بقى بيذكر رفض الـ NUL.

---

## 28. المرحلة 1أ: خصائص المتجر وتغيير نوع النشاط (26 نوفمبر)

الميزة F-1 من خطة أنواع الأنشطة (`docs/verticals-plan/`)، اتبنت يوم 26 نوفمبر 2026. نوع نشاط المتجر (الـ blueprint) بقى مجموعة **خصائص** (capabilities) السيرفر بيطبّقها، كل واحدة مفتوحة أو مقفولة لكل متجر. **6 endpoints جداد** (ومع قسم 29 الإجمالي بقى 319، شوف `docs/api/openapi.en.json`). قفل خاصية عمره ما بيمسح حاجة ولا بيخبّي حاجة من التصدير أو سجل النشاط؛ ولما تتفتح تاني كل حاجة بترجع تبان.

### 28.1 الجديد في سطور

- **كل متجر ليه قايمة خصائص** (`CapabilityKey`، 23 مفتاح: `variants`، `coupons`، `offers`، `shipping_zones`، …). المتجر الجديد بيبدأ بالإعداد المبدئي بتاع نوع نشاطه؛ والمتجر اللي كان موجود قبل كده خد الإعداد المبدئي بتاع نوعه وزيادة عليه أي حاجة كان بيستخدمها فعلًا (variant ← `variants`، كوبون ← `coupons`، و `source` بتاعها `migration`).
- **اتنين بس متطبّقين النهارده:** `variants` و `coupons`. الباقي `state_only` (`enforcement`): الميزة بتاعته لسه ما اتبنتش، فالحالة بتتحفظ وبتتعرض بس مش بتقفل حاجة لحد ما تتبني.
- **الخاصية والباقة سؤالين مختلفين:** الخاصية بتقول "النشاط ده بيستخدمها"، وميزة الباقة بتقول "الباقة دي مدفوع فيها". الميزة بتشتغل بس لما الاتنين يقولوا آه؛ و `blocked_by` والخطأ بيقولوا مين فيهم قال لأ.
- **الفريق بيفتح ويقفل الخصائص** (صلاحية `settings`) بسبب مكتوب، وبحد أقصى `blueprints.capability_toggle_per_day` (20) تغيير في آخر 24 ساعة.
- **صاحب المتجر بس هو اللي يغيّر نوع النشاط**، بمعاينة الأول، وسبب، ومرة واحدة بالكتير كل `blueprints.change_cooldown_days` (7) أيام.
- **المنصة** بتشوف خصائص المتجر وتفتحها وتقفلها؛ وتغييراتها مش بتتحسب من حد المتجر في الـ 24 ساعة.

### 28.2 Endpoints جديدة

| الـ Method والمسار | الصلاحية | إيه |
|---|---|---|
| `GET /admin/store/capabilities` | أي عضو في الفريق | `StoreCapabilities`: `blueprint`، و `capabilities[]` (`StoreCapabilityEntry`: `key`، `label`، `state`، `source`، `in_blueprint`، `enforcement`، `entitlement`، `entitlement_state`، `requires`، `blocked_by`، `missing_requirements`، `changed_by`، `changed_at`، `reason`)، و `toggles { used, limit }` و `blueprint_change { cooldown_days, last_changed_at, available_at, state: clear \| waiting }` |
| `PATCH /admin/store/capabilities` | `settings` | `{ capabilities: { variants: "off", … }, reason }` (3–300) ← `StoreCapabilitiesUpdated` (`changes[]` ومعاها الملخص)، والرسالة `capabilities_updated`. المفتاح اللي هو أصلًا على الحالة دي مش بيظهر في `changes` |
| `GET /admin/store/capabilities/history?kind=&capability=&per_page=` | أي عضو في الفريق | من الأحدث، بصفحات: `kind=capability` (الافتراضي) ← `CapabilityHistoryEntry` (الحدث `initial` · `switched_on` · `switched_off`، ومعاه `source`)؛ و `kind=blueprint` ← `BlueprintHistoryEntry` |
| `POST /admin/store/blueprint` | صاحب المتجر بس (403 `forbidden`، `forbidden.blueprint_owner_only`) | `{ blueprint, reason, keep_in_use?, dry_run? }` ← `BlueprintChangePreview` (`dry_run: true`، والرسالة `blueprint_change_preview`، مفيش حاجة بتتحفظ) أو `BlueprintChangeApplied` (الرسالة `blueprint_changed`) |
| `GET /platform/stores/{id}/capabilities` | `stores.view` | `PlatformStoreCapabilities`: `blueprint`، `capabilities[]` |
| `PATCH /platform/stores/{id}/capabilities` | `stores.manage` | نفس الـ body ← `PlatformStoreCapabilitiesUpdated`؛ بيتسجّل بـ `source` `platform`، ومش بيتحسب من تغييرات المتجر |

### 28.3 تغيير نوع النشاط: معاينة، وبعدين تنفيذ

- **عاين الأول دايمًا:** ابعت `dry_run: true` واعرض الخطة (`BlueprintChangePlan`): `capabilities_on`، `capabilities_off`، `kept_on` (فاضلة مفتوحة مع إن النوع الجديد مش فيه: مستخدمة، أو محتاجاها خاصية فاضلة مفتوحة)، `paused_from_view` (بيانات محفوظة بس مش ظاهرة في اللوحة طول ما خاصيتها مقفولة، ومعاها عدد السجلات)، `starter_fields_to_add` و `starter_fields_skipped` (`exists` أو `plan_limit`)، `default_product_type { from, to }` و `cooldown`.
- **`keep_in_use`** (افتراضيًا `true`) بيسيب مفتوحة الخاصية اللي النوع الجديد مش فيه طول ما المتجر عنده بياناتها. اعرضه checkbox متعلّم عليه.
- **وبعدين نفّذ** بنفس الـ body و `dry_run: false`؛ الرد فيه نفس الخطة ومعاها `blueprint_change_id` و `starter_fields_added` والـ `overview` الجديد.
- **مفيش حاجة بتتمسح:** قولها على الشاشة ("منتجاتك والمقاسات والكوبونات فاضلين؛ اللي بيتقفل بس بيستخبى لحد ما تفتحه تاني"). والحقول المخصصة المبدئية بتتضاف بس لو الباقة فيها مكان.
- **مدة الانتظار:** طول ما `blueprint_change.state` هي `waiting`، اقفل الزرار واعرض `available_at`.

### 28.4 Fields وسلوك اتغيّروا

- **`GET /storefront/store`** فيه `capabilities` (`{ key: "on" | "off" }`): اعرض المفتوح بس؛ وحقل خاصية مقفولة مالوش لازمة.
- **`GET /platform/blueprints`:** كل نوع نشاط بقى فيه `capabilities`، الإعداد المبدئي بتاعه؛ اعرضه في شاشة التسجيل على إنه "اللي هتبدأ بيه".
- **الكوبونات مقفولة:** في الواجهة الكود بيرد `422 coupon_invalid` و `errors.reason` بتاعه `unavailable` (زي باقة من غير كوبونات): خبّي خانة الكوبون. وفي اللوحة شاشات الكوبونات والكود في عرض سعر أو طلب بيردوا `409 capability_off`.
- **المقاسات (variants) مقفولة:** منتج جديد بـ variants، أو variants أو اختيارات جديدة على منتج، بيردوا `409 capability_off`. الـ variants اللي المنتج عنده أصلًا بتفضل تتباع في الواجهة، وسعرها ومخزونها والـ SKU بتاعها بيفضلوا يتعدّلوا: فضّل اعرضها.
- **`capability_off`** معاه `errors { capability, state, blocked_by: 'capability' | 'requirement', requires? }`؛ والرفض بسبب الباقة لسه `402 feature_not_in_plan`.

### 28.5 إعدادات جديدة

| فين | المفتاح | الافتراضي · الحدود |
|---|---|---|
| المنصة `blueprints` (مجموعة جديدة) | `change_cooldown_days` | 7 (0–90؛ 0 = من غير انتظار) |
| المنصة `blueprints` | `capability_toggle_per_day` | 20 (1–200، في آخر 24 ساعة) |

### 28.6 الأخطاء والنصوص المقترحة

| `code` | HTTP | إمتى | النص المقترح |
|---|---|---|---|
| `capability_off` | 409 | حركة في اللوحة على خاصية مقفولة | «الخاصية دي مقفولة في متجرك. بياناتها محفوظة، وتقدر تفتحها من الإعدادات» |
| `capability_requires` | 409 | فتح خاصية من غير اللي محتاجاها (`errors.requires`) | «لازم تفتح {requires} معاها» |
| `capability_required_by` | 409 | قفل خاصية محتاجاها خاصية تانية لسه مفتوحة (`errors.required_by`) | «اقفل {required_by} الأول» |
| `capability_toggle_limit_reached` | 429 | تغييرات أكتر من المسموح في 24 ساعة (`errors { limit, used, asked }`) | «غيّرت خصائص كتير النهارده. جرّب بعدين» |
| `blueprint_unchanged` | 409 | المتجر أصلًا على نوع النشاط ده | «ده نوع نشاطك الحالي» |
| `blueprint_change_cooldown` | 409 | اتغيّر من أقل من `cooldown_days` (`errors.available_at`) | «تقدر تغيّر نوع النشاط تاني من {available_at}» |
| `forbidden` (`blueprint_owner_only`) | 403 | عضو في الفريق حاول يغيّر نوع النشاط | «صاحب المتجر بس هو اللي يغيّر نوع النشاط» |
| `feature_not_in_plan` | 402 | فتح خاصية الباقة مش فيها | «الخاصية دي مش في باقتك»، ومعاها لينك الترقية |

### 28.7 في `types.ts` و `api-client.ts`

**Types جديدة:** `CapabilityKey`، `CapabilityState`، `CapabilitySource`، `StoreCapabilityEntry`، `CapabilityToggles`، `BlueprintCooldown`، `StoreCapabilities`، `CapabilityChange`، `CapabilitiesUpdateInput`، `StoreCapabilitiesUpdated`، `PlatformStoreCapabilities`، `PlatformStoreCapabilitiesUpdated`، `CapabilityHistoryQuery`، `CapabilityHistoryEntry`، `BlueprintHistoryEntry`، `BlueprintChangeInput`، `BlueprintChangePlan`، `BlueprintChangePreview`، `BlueprintChangeApplied`، `BlueprintsPlatformSettings`. **اتغيّر:** `Blueprint` و `PublicStore` (`capabilities`)، و `PlatformSettings` (`blueprints`). **`ErrorCode`** زاد فيه `capability_off`، `capability_requires`، `capability_required_by`، `capability_toggle_limit_reached`، `blueprint_unchanged`، `blueprint_change_cooldown`.

**الـ client:** `admin.store.capabilities()`، `admin.store.updateCapabilities(input)`، `admin.store.capabilityHistory(query)`، `admin.store.changeBlueprint(input)`؛ و `platform.stores.capabilities(id)` و `platform.stores.updateCapabilities(id, input)`.

---

## 29. المرحلة 1أ: محرّك رسايل واتساب (26 نوفمبر)

الميزة F-2 من خطة أنواع الأنشطة (`docs/verticals-plan/`)، اتبنت يوم 26 نوفمبر 2026. **2 endpoints جداد**، الاتنين لسيرفرات Meta بس (الإجمالي بقى 319). أغلب المحرّك على السيرفر: سجل قوالب WhatsApp Cloud API، وحالات التوصيل وردود الأزرار اللي بتيجي من الـ webhook الموقّع بتاع Meta، ورد أوتوماتيك على النص الحر، وحد يومي لكل متجر، ورصيد منفصل لرسايل التسويق. اللي الفرونت إند بيشوفه تحت. مفيش حاجة اتغيّرت في مكانها.

### 29.1 الجديد في سطور

- **القوالب:** كل رسالة المتجر بيبعتها بتعدّي على قالب ليه اسم عند Meta (كود التأكيد، طلب التقييم، تأكيد الطلب وتذكيره، تحديث الطلب، السلة المتسابة)، وكل قالب في فئة: authentication أو utility أو marketing. اسمه عند Meta إعداد منصة. النهارده بيتبعت كود التأكيد وطلب التقييم؛ والباقي جاهز للميزات اللي هتبعته.
- **حالات التوصيل وردود الأزرار** بترجع من Meta عن طريق `POST /webhooks/whatsapp`، موقّعة؛ والرد بيتحسب بس لو جاي من الرقم اللي الرسالة اتبعتت له. السيرفر بيحتفظ بيهم؛ ولسه مفيش endpoint في اللوحة بيعرضهم.
- **النص الحر** اللي المشتري يكتبه بيوصله رد أوتوماتيك واحد بالعربي والإنجليزي، مرة واحدة في اليوم بالكتير لكل رقم (إعداد منصة).
- **حد يومي لكل متجر:** `messaging.per_store_daily_cap` (1000) رسالة في اليوم بالكتير، مهما كان الرصيد، عشان نحمي الرقم المشترك؛ وأكواد التأكيد عمرها ما بتتحسب فيه ولا بتترفض بسببه.
- **رسايل التسويق** (تذكير السلة المتسابة) بتتعدّ لوحدها، على حد باقة جديد `max_marketing_messages_per_month` (المبدئي: المجانية 0، الأساسية 0، نمو 200، الاحترافية 1000؛ و 0 على أي باقة تانية)، وبتترفض بعده: مفيش سعر لرسايل التسويق الزيادة.

### 29.2 Endpoints جديدة

| الـ Method والمسار | مين | إيه |
|---|---|---|
| `GET /webhooks/whatsapp` | سيرفرات Meta بس | مصافحة الـ verify token وقت إعداد الـ webhook (`403 webhook_verify_token_invalid`) |
| `POST /webhooks/whatsapp` | سيرفرات Meta بس | الحالات والردود، بـ `X-Hub-Signature-256` صحيح (`401 webhook_signature_invalid`)؛ بيرد `200 { statuses, replies, auto_replies, refused, ignored, failed }`. محدود بـ `limits.messaging_webhook` (600 في الدقيقة لكل عنوان) |

عمرك ما تنادي أي واحد فيهم من الفرونت إند: مش بياخدوا token ولا `X-Store`، وكل نداء مرفوض بيتسجّل عند المنصة.

### 29.3 Fields جديدة

- **`GET /admin/billing`:** `entitlements` و `usage` زاد فيهم `max_marketing_messages_per_month` (`null` = من غير سقف)؛ و `messages` زاد فيه `marketing_messages_used` و `marketing_allowance`. اعرض رسايل التسويق سطر تاني تحت رصيد الرسايل ("رسايل التسويق: 40 من 200 في الدورة دي").
- **الباقات في لوحة المنصة:** `max_marketing_messages_per_month` حد زي الباقي وبيتعدّل بنفس الطريقة.
- **إعدادات المنصة** (`GET /platform/settings`): `messaging` زاد فيه `webhook_signed_ref_hours` و `per_store_daily_cap` و `free_text_auto_reply` و `templates.{purpose}.name`؛ و `limits` زاد فيه `messaging_webhook`. و `meta.bounds` بيدّي كل اسم قالب `type: "name"` (`{ min, max }`؛ حروف إنجليزي صغيرة وأرقام و `_`).

### 29.4 إعدادات جديدة

| فين | المفتاح | الافتراضي · الحدود |
|---|---|---|
| المنصة `messaging` | `webhook_signed_ref_hours` | 168 (24–720) |
| المنصة `messaging` | `per_store_daily_cap` | 1000 (10–100000) |
| المنصة `messaging` | `free_text_auto_reply` | `true` |
| المنصة `messaging` | `templates.{otp, review_request, order_confirmation, order_confirmation_reminder, order_update, abandoned_checkout}.name` | اسم الغرض نفسه (1–512 من `a-z` و `0-9` و `_`) |
| المنصة `limits` | `messaging_webhook` | 600 (60–100000) |
| حد الباقة | `max_marketing_messages_per_month` | المجانية 0، الأساسية 0، نمو 200، الاحترافية 1000 |

### 29.5 الأخطاء والنصوص المقترحة

| `code` | HTTP | إمتى | النص المقترح |
|---|---|---|---|
| `message_daily_cap_reached` | 429 | المتجر بعت رسايل النهارده (عمره ما بيحصل مع كود تأكيد) | «متجرك بعت رسايله المسموحة النهارده. جرّب بكرة» |
| `message_allowance_reached` | 402 | زي الأول، ودلوقتي كمان رسالة تسويق بعد `max_marketing_messages_per_month` | زي الأول (قسم 17)؛ وعدّادات الفوترة بتقول أنهي رصيد خلص |
| `webhook_signature_invalid` · `webhook_verify_token_invalid` | 401 · 403 | بين السيرفرات بس | مفيش حاجة تتعرض |

### 29.6 في `types.ts` و `api-client.ts`

**اتغيّر:** `Entitlements` و `Usage` (`max_marketing_messages_per_month`)، و `MessageAllowance` (`marketing_messages_used`، `marketing_allowance`)، و `MessagingPlatformSettings` (`webhook_signed_ref_hours`، `per_store_daily_cap`، `free_text_auto_reply`، `templates`)، و `LimitsPlatformSettings` (`messaging_webhook`)، و `SettingBound` (`name`). **`ErrorCode`** زاد فيه `message_daily_cap_reached`، `webhook_signature_invalid`، `webhook_verify_token_invalid`. **الـ client:** مفيش جديد (الـ webhook مش للفرونت إند)؛ والإعدادات والفوترة بيمشوا بالنداءات الموجودة.

---

## 30. المرحلة 1أ: مناطق الشحن بالمحافظة (26 نوفمبر)

الميزة F-4 من خطة أنواع الأنشطة (`docs/verticals-plan/`)، اتبنت يوم 26 نوفمبر 2026. **13 endpoint جديد** (الإجمالي بقى 332): 5 لمناطق المتجر، و1 لقايمة المحافظات في واجهة المتجر، و7 لمحافظات المنصة وأكواد شركات الشحن. كل متجر فاضل على طريقة `flat`، فالفرونت إند اللي مش بيبعت محافظة بيفضل شغّال زي الأول بالظبط؛ وطريقة المناطق اختيار التاجر.

### 30.1 الجديد في سطور

- **المحافظات بيانات المنصة** لكل بلد، بكود ISO 3166-2 (`EG-C` القاهرة، `EG-GZ` الجيزة …): محافظات مصر الـ 27 متزروعة، ومناطق السعودية الـ 13 بتيجي بـ `php artisan geo:seed SA`. والمتجر بيشوف ويبعت المحافظات النشطة بتاعة بلده بس.
- **المنطقة** (`ShippingZone`) مجموعة أكواد محافظات ليها `fee_amount`، و`free_shipping` {`mode` `none` · `over_amount`}، و`cod` (`allowed` · `not_allowed`)، و`eta` {`mode` `days` · `minutes`، `min`، `max`}. المحافظة في منطقة نشطة واحدة؛ و`limits.max_shipping_zones` (30) منطقة نشطة بالكتير. بتتأرشف وبترجع بسبب، عمرها ما بتتمسح.
- **الطريقة** إعداد متجر: `settings.shipping.mode` `flat` (الافتراضي) · `zones` (محتاجة قدرة `shipping_zones`، وإلا `409 capability_off`)، و`settings.shipping.unlisted_region` `flat_rate` (الافتراضي) · `refuse` للمحافظة اللي مش في أي منطقة.
- **الصلاحيات:** صلاحية المتجر `shipping` (اتدّت لدوري مسؤول الطلبات ومدير المتجر الجاهزين)؛ وصلاحية المنصة `geo`.

### 30.2 حقل المحافظة في الـ checkout

- ابعت `shipping_address.region` (كود من `GET /storefront/shipping/regions`) مع عرض السعر **ومع** الطلب الاتنين. بطريقة المناطق طلب المتجر من غيره بيرجع `422` (الحقل `shipping_address.region`)، وعرض السعر من غيره بيرد `shipping.basis: "region_required"` والشحن مش داخل في `total_amount`: اعرض «اختار محافظتك عشان تشوف الشحن»، وعمرك ما تعرض إجمالي من غير شحن.
- ابني الاختيار من `GET /storefront/shipping/regions` واعرضه بس لما `mode` تبقى `zones`: كل `ShippingRegionOption` فيه `name_text` و`fee_amount` و`free_shipping` و`eta` و`cod`؛ و`served: "not_served"` → اعرضها مقفولة. وبطريقة `flat` الحقل اختياري والسعر واحد في كل مكان (والمحافظة اللي بتتبعت بتتحفظ على الطلب برضه).
- `shipping` في عرض السعر (`QuoteShipping`) بيقول السعر جه منين (`basis`)، و`zone` و`cod` و`eta`: اعرض «التوصيل خلال 2–4 أيام» من `eta` (`mode: "none"` → ولا حاجة)، ولما `cod` تبقى `not_allowed` ما تعرضش الدفع عند الاستلام (الطلب هيرجع `422 payment_method_unavailable_in_zone`).
- العنوان المحفوظ فيه `region` (`'unknown'` للي اتحفظ قبل المحافظات): اختارها جاهزة بس لو كود حقيقي، وإلا اسأل.
- **"طلب جديد" في اللوحة** (`POST /admin/orders/quote` و`POST /admin/orders`): نفس `shipping_address.region`؛ ومن غيره السعر هو الثابت (`basis: "team_flat_rate"`)، و`shipping_amount` المتفق عليه (بصلاحية `pricing`) عمره ما بيترفض، والدفع عند الاستلام عمره ما بيترفض للفريق.

### 30.3 الـ endpoints الجديدة

| الـ Method والمسار | مين | بيعمل إيه |
|---|---|---|
| `GET /admin/shipping/zones` | `shipping` + القدرة | `ShippingZoneList`: `mode`، و`unlisted_region`، و`zones`، و`regions` بتاعة البلد ومع كل واحدة `zone_id` اللي شايلاها، و`limit { used, max }`؛ `?status=active·archived·all` |
| `POST /admin/shipping/zones` · `PATCH /admin/shipping/zones/{id}` | `shipping` + القدرة | `ShippingZoneInput` (`PATCH`: أي حقل، و`reason` اختياري) → `ShippingZone` |
| `POST /admin/shipping/zones/{id}/archive` · `/restore` | `shipping` + القدرة | `{ reason }` (3–300) |
| `GET /storefront/shipping/regions` | عام (المتجر) | `ShippingRegions`: `country`، و`mode`، و`regions` ومع كل واحدة سعرها وشحنها المجاني و`eta` و`cod` و`served` |
| `GET` · `POST /platform/geo/regions` · `PATCH /platform/geo/regions/{code}` · `POST .../{code}/archive` · `/restore` | المنصة `geo` | محافظات كل بلد، بصفحات؛ و`?code=` بيضيف `history` بتاع المحافظة دي؛ و`seedable_countries` بتعرض البلاد اللي ليها ملف بيانات |
| `GET` · `POST /platform/geo/courier-codes` | المنصة `geo` | أكواد شركات الشحن لكل محافظة (`suggested` الأول)؛ و`POST` بيأكد أو يرفض واحد بسبب |

### 30.4 الحقول الجديدة

- **الطلبات** (`AdminOrder`، `PublicOrder`): `shipping_address.region` (`'unknown'` قبل المحافظات) و`region_name`؛ و`shipping_fee_basis` (`flat` · `zone` · `unlisted_flat_rate` · `team_flat_rate` · `not_applicable` · `not_recorded`)؛ و`shipping_zone` {`id`، `name`، `name_text`} زي ما كانت. و`AdminOrder` بيضيف `shipping_zone_check` (`matches` · `differs` · `not_applicable`): مع `differs` اعرض «العنوان المتصحّح برّه منطقة الطلب؛ سعر الشحن ما اتغيّرش».
- **العناوين** (`CustomerAddress`، في دفتري العناوين): `region`.
- **إعدادات المتجر:** `settings.shipping.mode`، `settings.shipping.unlisted_region`. **إعدادات المنصة:** `limits.max_shipping_zones` (30، 1–100).

### 30.5 الأخطاء والنصوص المقترحة

| `code` | HTTP | إمتى | النص المقترح |
|---|---|---|---|
| `shipping_region_invalid` | 422 | محافظة مش معروفة، أو من بلد تانية، أو متأرشفة (`errors.reason`) | «اختار محافظة من القايمة» |
| `shipping_region_not_served` | 422 | طريقة المناطق، ومحافظة مش في أي منطقة، و`unlisted_region: refuse` | «المتجر مش بيوصّل للمحافظة دي لسه» |
| `payment_method_unavailable_in_zone` | 422 | دفع عند الاستلام في منطقة مش بتقبله (واجهة المتجر بس) | «الدفع عند الاستلام مش متاح في محافظتك» |
| `shipping_region_taken` | 409 | محافظة في منطقة نشطة تانية (`errors.regions`، `errors.zone_id`) | «المحافظة دي في منطقة تانية»، مع لينك ليها |
| `shipping_zones_limit_reached` | 409 | فيه `limits.max_shipping_zones` منطقة نشطة بالفعل (`errors.limit`) | «وصلت لأقصى عدد مناطق؛ أرشف منطقة الأول» |
| `shipping_zone_state` · `shipping_zone_eta_invalid` | 409 · 422 | أرشفة منطقة متأرشفة أو رجوع منطقة نشطة · `eta.min` أكبر من `eta.max` | اعمل تحديث · «أقل مدة لازم تبقى أصغر من أكبر مدة» |
| `geo_region_exists` · `geo_region_state` · `geo_region_code_invalid` · `geo_region_not_found` | 409 · 409 · 422 · 422 | لوحة المنصة بس | اعرض الرسالة |

### 30.6 في `types.ts` و `api-client.ts`

**أنواع جديدة:** `ShippingFeeBasis`، `ShippingZoneRef`، `ShippingEta`، `QuoteShipping`، `ShippingRegions`، `ShippingRegionOption`، `ShippingZone`، `ShippingZoneList`، `ShippingZoneInput`، `GeoRegion`، `GeoRegionChange`، `GeoRegionList`، `CourierRegionCode`. **اتغيّر:** `StoreSettings.shipping` (`mode`، `unlisted_region`)، و`Address` (`region`، `region_name`)، و`CustomerAddress` (`region`)، و`Quote` (`shipping`)، و`AdminOrder` (`shipping_fee_basis`، `shipping_zone`، `shipping_zone_check`)، و`PublicOrder` (`shipping_fee_basis`، `shipping_zone`). **`ErrorCode`** بيضيف الـ 11 كود اللي فوق. **الـ client:** `storefront.shippingRegions()`، و`storefront.quote(items, { region })`، و`admin.shipping.{zones, createZone, updateZone, archiveZone, restoreZone}`، و`admin.orders.quote(items, { region })`، و`platform.geo.{regions, createRegion, updateRegion, archiveRegion, restoreRegion, courierCodes, decideCourierCode}`.

---

## 8. اللي لسه مش موجود في الـ API

متبنيش عليه دلوقتي:

- **في التقييمات:** استيراد أو تصدير التقييمات · تقييم الطلب كله أو المتجر نفسه (المنتجات بس) · فيديو مع التقييم · إبلاغ العميل بسبب رفض تقييمه (السبب للفريق بس) · تعديل التاجر لكلام العميل أو حذفه (مقصود) · أكتر من رد على التقييم أو رد العميل على الرد · ترتيب قايمة اللوحة بغير الأحدث · شيل صورة واحدة من تقييم عميل · كود OTP للضيف قبل التقييم (رابط الطلب هو المفتاح؛ ومن 20 نوفمبر بيوصل لتقييمات طلبه بس، وصاحب الحساب بيدخل حسابه) · طلب التقييم تاني لطلب اتسأل قبل كده (الطلب اللي العميل فيه مالوش إيميل بيتعلّم إنه اتسأل) · فلترة `reviewable` بمنتج واحد أو بطلب واحد للعميل الداخل بحسابه (القايمة بصفحات بس؛ شوف 13.5). وتذكير الواتساب وكل إيميلات التقييمات **ما اتجرّبوش على خدمة حقيقية** لسه

- الدفع الإلكتروني (حاليًا الدفع عند الاستلام فقط). تسجيل العربون موجود (قسم 4، الطلبات ← "مدفوع مقدمًا"؛ والملخص في قسم 12) لكنه **تسجيل بس**: التاجر بيستلم الفلوس بره المنصة، ومفيش إلزام للعميل بالدفع المقدم من الواجهة
- تعديل بنود الطلب أو خصمه أو سعر توصيله بعد إنشائه. (تسجيل إن الفلوس المطلوب ردها اتردّت فعلًا **اتعمل** 20 نوفمبر: قسم 16.2.) (المرتجع الجزئي والاستبدال **اتعملوا** في الدفعة التانية: قسم 17.2.)
- **حدود معروفة في الدفعة التانية:** موافقة الـ checkout بتتسجّل بقناة `checkout`، بس مفيش لسه حاجة بتبعت رسايل تسويق فيها رابط إلغاء الاشتراك (الرابط جاهز في `unsubscribe_token`)؛ إرجاع العميل من الأرشيف **اتعمل** في الموجة التانية من المراجعة (قسم 24.7)؛ و `data.retention.message_log_days` أقل قيمة ليه 30 والدورة ممكن تبقى 31 يوم (رسايل جوه الحد اتمسحت يوم 31 بتخرج من العدّ؛ المتفوترة محمية). وكل الكلام عن الخصوصية محتاج مراجعة قانونية (قانون 151 لسنة 2020)
- إرسال الكود فعليًا على واتساب (الـ driver مكتوب لكن ما اتجرّبش على الـ API الحقيقي)، وإرسال SMS
- الدخول بالكود من غير كلمة مرور، وحذف العميل لحسابه
- **في الأدوار:** صلاحية "عرض فقط" (كل صلاحية لسه بتغطي العرض والتعديل لقسمها: 13 في المتجر و 11 في المنصة) · نقل كل اللي شايلين دور لدور تاني بضغطة (الحذف بيطلب تغيّرهم واحد واحد) · حذف حساب مسؤول منصة (الإيقاف بس) · دعوة المسؤول بالإيميل · إن تغيير الدور يقطع نداء شغّال دلوقتي (بيطبّق من أول نداء جاي للعضو)
- دعوة الموظف بالإيميل (صاحب المتجر بيحط له كلمة المرور حاليًا). (الأدوار الجاهزة **اتعملت**: قسم 14). وحذف الموظف نهائيًا: مقصود إنه مش موجود، الإيقاف بداله (قسم 16.4)
- إجبار تأكيد الإيميل قبل الاستخدام
- إظهار حقل مخصص بشرط قيمة حقل تاني
- شركات الشحن، وكذا طريقة شحن في المنطقة الواحدة (سريع، استلام من المحل). (مناطق الشحن بالمحافظة **اتعملت** 26 نوفمبر: قسم 30)
- إشعارات واتساب، الدومين الخاص من لوحة التحكم، التقارير التفصيلية
- **واتساب للمشترين (من 26 نوفمبر، قسم 29):** المحرّك موجود على السيرفر (القوالب، وحالات التوصيل، وردود الأزرار، والرد الأوتوماتيك)، بس لسه مفيش حاجة بتبعت تأكيد طلب أو تحديث طلب أو تذكير بسلة متسابة، ومفيش endpoint في اللوحة بيعرض حالة توصيل رسالة أو الردود
- مستويات العملاء، شحن الرصيد بفلوس، وإشعار العميل بالنقط اللي قربت تنتهي
- دفع فواتير المنصة أونلاين (حاليًا تحويل يدوي بيتأكد من أدمن المنصة)، وشراء الإضافات من لوحة التاجر (الأدمن بس بيضيفها)، والفاتورة الضريبية الإلكترونية
- ترجمة القيم المحفوظة في قاعدة البيانات (ملاحظات الدفع، وسطور الفواتير المحفوظة): بتفضل باللغة اللي اتكتبت بيها (قسم 18)
- **في الثيمات (قسم 20):** المحرر المرئي نفسه (الـ API بتاعه اتعمل من المرحلة (ب): 20.13) · شاشات الكتالوج والمعاينة قبل الإضافة والمنصة نفسها (الـ API بتاعها اتعمل من المرحلة (ج): من 20.23 لـ 20.27) · شاشات الشراء والتراخيص والتقرير نفسها (الـ API بتاعها اتعمل من المرحلة (د): من 20.32 لـ 20.38)، ودفع تمن القالب أونلاين (تحويل يدوي، زي كل فاتورة)، وإن السيستم يرجّع فلوس الاسترداد بنفسه (هو بيسجّلها بس) · شاشات التحديث وتقرير الترحيل نفسها (الـ API بتاعها اتعمل من المرحلة (هـ): 20.44 و 20.45)، وقايمة بإشعارات الإطلاق، وتحديث بينشر نفسه لوحده (التاجر هو اللي دايمًا بينشر الثيم الجديد) · مقاسات الصور (`variants` بتفضل `[]`) · صور الأقسام في مكتبة الوسائط (المنتجات ليها `image_media_ids` من المرحلة (ب)، بس الاتنين بيفضلوا بعناوينهم) · محتوى متحلول جاهز لسكشنز غير `productGrid` و `categoryList` (الباقي بيقرا مراجعه من `data`) · إن الثيم يمشي ورا هوية المتجر في أي حاجة غير اللوجو واللون الأساسي (`logo_source`، 20.8 و 20.46)
