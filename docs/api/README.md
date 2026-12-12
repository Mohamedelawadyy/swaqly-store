# توثيق الواجهة البرمجية (OpenAPI · Postman · curl)

النسخة الإنجليزية: [README.en.md](README.en.md)، وكل سطر فيها يقابل السطر نفسه هنا.

كل ما في هذا المجلد مُولَّد من الشيفرة نفسها، لذا يصف الواجهة البرمجية دائمًا كما هي. لا تعدّل الملفات المولَّدة يدويًا.

## محتويات المجلد

| الملف | ما هو |
|---|---|
| `openapi.en.json` · `openapi.ar.json` | وثيقة OpenAPI 3.1 بالإنجليزية والعربية (تبقى المسارات وأسماء الحقول ورموز الأخطاء كما هي) |
| `souqly.postman_collection.en.json` · `.ar.json` | مجموعات Postman (الإصدار 2.1): مجلد لكل مجموعة، وكل طلب بترويساته ومثال لجسمه |
| `souqly.postman_environment.json` | بيئة Postman للخادم المحلي |
| `curl.en.md` · `curl.ar.md` | أمر curl جاهز لكل نقطة نهاية، سطرًا بسطر في اللغتين |
| `translations.ar.php` | الترجمة العربية للنصوص الآتية من الشيفرة (الملخصات والأوصاف والمجموعات والحقول). وهو الملف الوحيد هنا الذي يُعدَّل يدويًا |

## فتح التوثيق في المتصفح

1. شغّل الخادم: `php artisan serve`.
2. افتح `http://localhost:8000/docs/api` (بالعربية: `http://localhost:8000/docs/api?lang=ar`).
3. وثيقة JSON: `http://localhost:8000/docs/api.json` (أو `?lang=ar`).
4. زر "Try It" يرسل طلبات حقيقية: الصق رمزًا من `POST /auth/login` (أو رمز المنصة أو المتسوق) في خانة المصادقة.

الوصول إعداد قابل للتغيير: `API_DOCS_ENABLED` في `.env` (`config/scramble.php`، المفتاح `docs_enabled`). يكون مفعّلًا افتراضيًا فقط عندما `APP_ENV=local`؛ وفي أي بيئة أخرى ترد الصفحات بـ `404` حتى يُضبط على `true`. لا تحوي الوثيقة أي أسرار، لكنها ترسم خريطة كل نقاط النهاية، لذا تبقى مغلقة في بيئة الإنتاج ما لم يُقرَّر غير ذلك.

## الاستيراد في Postman

1. في Postman: Import ← اختر `souqly.postman_collection.ar.json` (أو `.en.json`) و`souqly.postman_environment.json`.
2. اختر بيئة "Souqly (local)"، وغيّر فيها `base_url` و`store` و`locale` عند الحاجة.
3. أرسل طلب تسجيل دخول: "تسجيل الدخول" (لوحة التحكم) أو "تسجيل دخول مدير المنصة" (المنصة) أو "تسجيل دخول المتسوق" (واجهة المتجر). يحفظ النص البرمجي المرفق به الرمز في `{{token}}` أو `{{platform_token}}` أو `{{customer_token}}`، وتستخدمه بقية الطلبات.
4. الطلبات التي يكون فيها رمز المتسوق اختياريًا تحمل ترويسة `Authorization` معطّلة: فعّلها بعد تسجيل الدخول.

متغيرات المجموعة: `{{base_url}}` و`{{token}}` و`{{platform_token}}` و`{{customer_token}}` و`{{store}}` و`{{locale}}` و`{{device_id}}`.

## ترويسات وأخطاء يجب معرفتها

- **`Idempotency-Key`** (اختيارية، من 8 إلى 100 حرف من الحروف والأرقام و`_` و`-` و`:` و`.`؛ وإلا فالرد 422): عند إنشاء الطلب (`POST /admin/orders` والدفع في واجهة المتجر، ولكل منهما إعادته القائمة المبنية على الطلب) وعلى `POST /admin/orders/{id}/status` و`/returns` و`/exchange` و`/payments` و`/payments/{paymentId}/reverse` و`/returns/{returnId}/restock` و`POST /admin/products` و`POST /admin/products/{id}/restore`. في مسارات التاجر الثمانية هذه يُحفظ أول رد ناجح مدة `data.retention.idempotency_hours` (24 ساعة في البداية)؛ والمفتاح نفسه على المسار نفسه يعيد هذا الرد مع الترويسة `Idempotent-Replayed: true` دون تنفيذ العملية مرة أخرى. والمفتاح نفسه مع طلب مختلف: 409 `idempotency_key_conflict`؛ وأثناء تنفيذ الطلب الأول: 409 `idempotency_key_in_progress`. والرد غير الناجح لا يُحفظ. ودون الترويسة لا يتغير شيء.
- **409 `conflict`:** تصادم طلبان على قيمة فريدة؛ أعد القراءة وحاول مرة أخرى. ورفع إصدار ثيم رفعه طلب آخر للتو: 409 `theme_version_exists`.
- **`DELETE` يؤرشف ولا يحذف:** في المنتجات والأقسام والكوبونات والمراجعات والحقول المخصصة يكون الرد 200 ويُؤرشف السجل (من ومتى ولماذا)، ومسار `restore` (أو `unarchive` للعملاء) يعيده؛ وفي باقات المنصة وإضافاتها `DELETE` يوقفها. والقوائم تستبعد المؤرشف ما لم يُطلب (`?archived=exclude|only|include` أو `include_archived=1`).
- **رموز 409 جديدة:** `coupon_archived` و`customer_not_archived` و`customer_merged` و`marketing_consent_locked` و`close_request_open` و`ownership_transfer_conflict` و`return_already_restocked` و`return_nothing_to_restock` و`rules_violated_by_existing` (أرسل الطلب مرة أخرى مع `confirm_existing_violations: true` للحفظ على أي حال) و`store_not_operating.closed` و`store_not_operating.suspended` (تشغيل الفوترة؛ و`force: true` مع سبب للمتجر الموقوف) و`plan_in_use` و`addon_in_use` و`refund_not_allowed` و`theme_version_last_released` و`theme_version_in_chain`، و`product_slug_taken` (`errors.product_id` و`status`) و`category_slug_taken` (`errors.category_id` و`status`) لاسم مختصر أرسله التاجر وهو مستخدم (السجلات المؤرشفة تحتفظ بأسمائها؛ ولا يُضاف `-2` و`-3` إلا للاسم الذي يصنعه الخادم)، و`product_changed` (مع `updated_at` الحالي) حين يرسل `PATCH /admin/products/{id}` قيمة `expected_updated_at` لم تعد مطابقة.
- **402 `plan_limit_reached`** يرد أيضًا على رفع يتجاوز مساحة الوسائط في الباقة (`max_media_storage_mb`)، مع `errors.limit` و`used` و`used_bytes` و`upload_bytes`.
- **`GET /api/v1/health`** عام ويرد بـ `{status, time, scheduler: "hidden", problems: "hidden"}`. ومع الترويسة **`X-Health-Token`** مساويةً لـ `HEALTH_TOKEN` (`tenancy.health_token`) يكون `scheduler` بالشكل `{last_run_at, failed[{command, at, exit_code}]}` و`problems` قائمة. ويرد بـ 503 `misconfigured` حين يكون `APP_ENV=production` وإعدادات الإنتاج ناقصة، و`errors.problems` يكون `"hidden"` أو القائمة مع الرمز (و`php artisan souqly:check-production` يعرض المشكلات نفسها). وحد طلباته هو الإعداد `limits.health` (60 في الدقيقة).
- **403 `password_change_required`:** مسؤول المنصة الذي وضع المشرف العام كلمة مروره يدخل مع `password_change_required`، ولا يستطيع حتى يغيّرها إلا طلب `auth/me` و`auth/logout` و`auth/change-password`.
- **سبب لإعدادات الفوترة والشروط:** `PATCH /platform/settings` يحتاج `reason` (من 3 إلى 300 حرف) حين يتغير فعلًا إعداد للفوترة أو الشروط؛ وإلا 422 `fields.settings_reason_required`. ولا تحتاجه المجموعات الأخرى ولا القيم التي لم تتغير ولا المعاينات.
- **404 `not_found`** يرد أيضًا على المعرّف غير الصالح في المسار، و**422 `out_of_range`** على الرقم الأكبر من أن يُحفظ.
- **`Cache-Control: no-store`** مع كل طلب يحمل رمز Bearer، وعلى `admin/*` و`auth/*`، وعلى مسارات المنصة عدا الباقات والقوالب الجاهزة والشروط وفحص توفر الاسم المختصر، وعلى `me` و`auth` و`orders/*` و`unsubscribe/*` و`reviews/reviewable` في واجهة المتجر؛ وردود الرفض (401 و404) تحمل ترويسات الأمان كذلك. لا تحفظ هذه الردود في كاش.
- **`meta.bounds`** في `GET` و`PATCH /platform/settings`: `{type, min, max}` أو `{options}` لكل مفتاح.

## Swagger UI وInsomnia وغيرها

- محرر Swagger (editor.swagger.io): File ← Import file ← `openapi.ar.json` (أو `openapi.en.json`).
- تقرأ Insomnia وHoppscotch وStoplight ومولّدات الشيفرة الملف `openapi.en.json` (أو `openapi.ar.json`) مباشرة.
- لتوليد عميل برمجي: `npx @openapitools/openapi-generator-cli generate -i docs/api/openapi.en.json -g typescript-fetch -o client` (أداة من خارج المشروع).

## إعادة التوليد

```bash
php artisan api-docs:export          # يكتب كل ملفات هذا المجلد
php artisan api-docs:export --check  # يتحقق فقط؛ لا يكتب شيئًا
```

يفشل الأمر دون أن يكتب شيئًا ما دامت ترجمة عربية ناقصة أو قديمة. وحينها تُكتب المدخلات المطلوبة، جاهزة للصق، في `storage/app/private/api-docs-missing.ar.php`؛ أكمل العربية فيها وانقلها إلى `translations.ar.php`.

## إبقاؤه متوافقًا مع الشيفرة

- **نقطة نهاية جديدة:** أعطِ دالة المتحكم تعليق PHPDoc سطره الأول ملخص قصير ("Create a coupon.")؛ وتصبح الفقرة التالية له الوصف. وتتحول قواعد التحقق (`$request->validate()` أو Form Request) إلى المعاملات والجسم تلقائيًا؛ والتعليق فوق القاعدة يصبح وصفها.
- **التحقق داخل دالة مساعدة أو خدمة:** لا يتتبعه Scramble. صف الحقول على دالة المتحكم بـ `#[BodyParameter(...)]` أو `#[QueryParameter(...)]` (كما في الكوبونات والعناوين).
- **بادئة مسار جديدة:** أضفها إلى مجموعة في `app/Support/ApiDocs/ApiTags.php`، وإلا فشلت الاختبارات.
- **ثم:** `php artisan api-docs:export`، وأكمل العربية التي يطلبها، وشغّله مرة أخرى.
- يفشل `tests/Feature/ApiDocsTest.php` إذا لم يُوثَّق مسار، أو تأخرت الملفات المحفوظة عن الشيفرة، أو كانت ترجمة عربية ناقصة أو قديمة أو لم تعد مستخدمة، أو فُتحت صفحات التوثيق والإعداد معطّل.

## كيف يُبنى

- تقرأ [dedoc/scramble](https://scramble.dedoc.co) المسارات وقواعد التحقق والموارد واستثناءات `ApiException` المرمية (`config/scramble.php`).
- يضيف `app/Support/ApiDocs/Scramble/` ما لا يقرؤه Scramble وحده: الموارد المحوَّلة، والقوائم المقسمة إلى صفحات، ورموز أخطاء `ApiException`، ومجموعة كل نقطة نهاية ورمزها وصلاحيتها وميزة الباقة وحد الطلبات.
- يُكمل `app/Support/ApiDocs/ApiDocs.php` الوثيقة: غلاف الرد، ورد خطأ واحد لكل حالة يذكر رموزها، والترويسات المشتركة (`Accept-Language` و`X-Store` و`X-Device-Id` و`Idempotency-Key`)، والمقدمة وجدول كل رموز الأخطاء (من `lang/{ar,en}/errors.php`)، والعربية.
- يصنع `PostmanCollection.php` و`CurlGuide.php` بقية الملفات من الوثيقة المكتملة، بلغة PHP، دون تثبيت أي شيء.

## مواضع ضعف الاستنتاج

- الردود المبنية في دوال مساعدة خاصة (`present()` و`detail()` …) توثَّق بالغلاف مع وصف `data` بأنها غير مستنتجة: راجع النوع المقابل في `docs/frontend/types.ts` والمرجع المكتوب يدويًا `docs/technical/ar/03-api-reference.md`.
- رموز الأخطاء المرمية في عمق الخدمات (إتمام الشراء والفوترة) لا تُذكر لكل نقطة نهاية؛ وكلها في جدول رموز الأخطاء في المقدمة.
- `PATCH /admin/custom-fields/{id}`: تعتمد قواعده على نوع الحقل، لذا يوصف جسمه بالسمات (attributes).
