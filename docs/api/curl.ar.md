# أمثلة curl لواجهة سوقلي البرمجية

> مُولَّد بالأمر `php artisan api-docs:export` من الشيفرة نفسها؛ لا تعدّله يدويًا. النسخة الإنجليزية: [curl.en.md](curl.en.md)، وكل سطر فيها يقابل السطر نفسه هنا.

عرّف المتغيرات مرة واحدة، ثم انسخ أي أمر كما هو:

```bash
export BASE_URL="http://localhost:8000/api/v1"   # عنوان الخادم مع /api/v1
export LOCALE="ar"                                 # لغة الرسائل: ar أو en
export TOKEN=""            # رمز عضو فريق المتجر: من POST /auth/login
export PLATFORM_TOKEN=""   # رمز مدير المنصة: من POST /platform/auth/login
export CUSTOMER_TOKEN=""   # رمز المتسوق: من POST /storefront/auth/login
export STORE="demo"        # المتجر في واجهة المتجر (X-Store): المعرّف النصي أو النطاق
export DEVICE_ID="curl-device-0000000001"   # معرّف الجهاز لحدود واجهة المتجر (X-Device-Id)
export ID="" ADDRESS_ID="" NUMBER="" TOKEN_IN_URL=""   # معرّفات المسارات حسب الحاجة
```

- **الغلاف:** كل رد بالشكل `{ success, message, data, errors, code, meta? }`، وتطابق حالة HTTP النتيجة. اعتمد على `code` لا على `message`.
- **اللغة:** `Accept-Language: ar|en` يحدد لغة `message`، ويذكر الرد اللغة في `Content-Language`.
- **الأخطاء:** يرد الفشل بـ `success: false` ورمز ثابت في `code` وتفاصيل في `errors` (مثل `validation_failed` لكل حقل). جدول الرموز كاملًا في وصف الوثيقة (`/docs/api`).
- **الحدود:** تجاوز حد الطلبات يرد بـ `429`. كل حد إعداد من إعدادات المنصة، وتُحسب حدود واجهة المتجر لكل متجر وجهاز (`X-Device-Id`).
- **الرموز:** الأنواع الثلاثة (فريق المتجر، مدير المنصة، المتسوق) غير قابلة للتبادل. الرمز الاختياري للمتسوق لا يظهر في الأمثلة؛ أضفه بـ `-H "Authorization: Bearer $CUSTOMER_TOKEN"` عند الحاجة.
- **الأمثلة:** قيم الجسم أمثلة مستنتجة من قواعد التحقق؛ غيّرها قبل الإرسال. معرّفات المسارات مثل `${ID}` متغيرات صدفة.

## حالة الخدمة

لموازِنات الحمل وأنظمة المراقبة: يعيد 200 ما دامت قاعدة البيانات تستجيب. لا تظهر آخر تشغيلات المُجدوِل ومشكلات الإعداد إلا مع رمز المراقبة (X-Health-Token)؛ وإلا فقيمتها "hidden".

### فحص سلامة الخدمة

`GET /health` · `health`

```bash
curl -X GET "$BASE_URL/health" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE"
```

## خطافات الويب

تستدعيها خوادم مزودي الخدمة، ولا يستدعيها أي تطبيق: حالات تسليم رسائل WhatsApp Cloud API والردود عليها (موقَّعة بسر تطبيق Meta في X-Hub-Signature-256)، ومصافحة التحقق. لا متجر ولا تسجيل دخول: كل عنصر يجد متجره من المرجع الموقَّع الذي يحمله.

### خطاف واتساب: مصافحة التحقق

`GET /webhooks/whatsapp` · `webhooks.whatsappWebhook.verify`

```bash
curl -X GET "$BASE_URL/webhooks/whatsapp" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE"
```

### خطاف واتساب: تحديثات الحالة والردود

`POST /webhooks/whatsapp` · `webhooks.whatsappWebhook.receive`

```bash
curl -X POST "$BASE_URL/webhooks/whatsapp" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE"
```

## مصادقة التاجر

تسجيل المتجر، وتسجيل الدخول، والرموز، وكلمة المرور، والتحقق من البريد الإلكتروني، والتحقق بخطوتين للوحة تحكم التاجر. الطلبات بعد تسجيل الدخول تحمل رمز عضو فريق المتجر: `Authorization: Bearer {token}`.

### تسجيل متجر ومالكه

`POST /auth/register` · `auth.register`

```bash
curl -X POST "$BASE_URL/auth/register" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Content-Type: application/json" \
  -d '{
    "store_name": "Sample name",
    "slug": "demo",
    "blueprint": "retail",
    "currency": "EGP",
    "country": "EG",
    "locale": "ar",
    "name": "Sample name",
    "email": "owner@example.com",
    "phone": "+201001234567",
    "password": "Secret-Passw0rd",
    "accept_terms": "yes",
    "terms_version": "1"
}'
```

### تسجيل الدخول

`POST /auth/login` · `auth.login`

```bash
curl -X POST "$BASE_URL/auth/login" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@example.com",
    "password": "Secret-Passw0rd",
    "device_name": "Sample name"
}'
```

### إتمام تسجيل الدخول برمز التحقق بخطوتين

`POST /auth/2fa/verify` · `auth.verifyTwoFactor`

```bash
curl -X POST "$BASE_URL/auth/2fa/verify" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Content-Type: application/json" \
  -d '{
    "challenge": "paste-the-token-here",
    "code": "123456",
    "recovery_code": "string"
}'
```

### طلب رابط إعادة تعيين كلمة المرور

`POST /auth/forgot-password` · `auth.forgotPassword`

```bash
curl -X POST "$BASE_URL/auth/forgot-password" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@example.com"
}'
```

### إعادة تعيين كلمة المرور

`POST /auth/reset-password` · `auth.resetPassword`

```bash
curl -X POST "$BASE_URL/auth/reset-password" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@example.com",
    "token": "paste-the-token-here",
    "password": "Secret-Passw0rd"
}'
```

### تأكيد عنوان البريد الإلكتروني

`GET /auth/email/verify/{id}/{hash}` · `auth.verifyEmail`

```bash
curl -X GET "$BASE_URL/auth/email/verify/${ID}/${HASH}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE"
```

### الحساب المسجَّل دخوله

`GET /auth/me` · `auth.me`

```bash
curl -X GET "$BASE_URL/auth/me" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تعديل ملفي الشخصي

`PATCH /auth/me` · `auth.updateProfile`

```bash
curl -X PATCH "$BASE_URL/auth/me" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "phone": "+201001234567",
    "locale": "ar"
}'
```

### تسجيل الخروج

`POST /auth/logout` · `auth.logout`

```bash
curl -X POST "$BASE_URL/auth/logout" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تسجيل الخروج من كل مكان

`POST /auth/logout-all` · `auth.logoutAll`

```bash
curl -X POST "$BASE_URL/auth/logout-all" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تجديد الرمز

`POST /auth/refresh` · `auth.refresh`

```bash
curl -X POST "$BASE_URL/auth/refresh" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تغيير كلمة المرور

`POST /auth/change-password` · `auth.changePassword`

```bash
curl -X POST "$BASE_URL/auth/change-password" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "current_password": "Secret-Passw0rd",
    "password": "Secret-Passw0rd"
}'
```

### إعادة إرسال رسالة التأكيد

`POST /auth/email/resend` · `auth.resendVerification`

```bash
curl -X POST "$BASE_URL/auth/email/resend" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### بدء إعداد التحقق بخطوتين

`POST /auth/2fa/setup` · `auth.setupTwoFactor`

```bash
curl -X POST "$BASE_URL/auth/2fa/setup" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "password": "Secret-Passw0rd"
}'
```

### تفعيل التحقق بخطوتين

`POST /auth/2fa/confirm` · `auth.confirmTwoFactor`

```bash
curl -X POST "$BASE_URL/auth/2fa/confirm" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "code": "123456"
}'
```

### إيقاف التحقق بخطوتين

`POST /auth/2fa/disable` · `auth.disableTwoFactor`

```bash
curl -X POST "$BASE_URL/auth/2fa/disable" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "password": "Secret-Passw0rd",
    "code": "123456",
    "recovery_code": "string"
}'
```

### رموز استرداد جديدة

`POST /auth/2fa/recovery-codes` · `auth.regenerateRecoveryCodes`

```bash
curl -X POST "$BASE_URL/auth/2fa/recovery-codes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "password": "Secret-Passw0rd",
    "code": "123456",
    "recovery_code": "string"
}'
```

## لوحة التحكم: الرئيسية

الشاشة الرئيسية للوحة التحكم في طلب واحد.

### الصفحة الرئيسية للوحة التحكم

`GET /admin/dashboard` · `admin.dashboard`

```bash
curl -X GET "$BASE_URL/admin/dashboard" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

## لوحة التحكم: المتجر

إعدادات المتجر نفسه، وشروط المنصة، وهاتف مالك المتجر، وإغلاق المتجر.

### قبول شروط المنصة

`POST /admin/store/terms/accept` · `admin.storeLifecycle.acceptTerms`

```bash
curl -X POST "$BASE_URL/admin/store/terms/accept" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "version": "string"
}'
```

### إرسال رمز إلى هاتف مالك المتجر

`POST /admin/store/owner-phone/code` · `admin.storeLifecycle.sendPhoneCode`

```bash
curl -X POST "$BASE_URL/admin/store/owner-phone/code" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+201001234567"
}'
```

### التحقق من هاتف مالك المتجر

`POST /admin/store/owner-phone/verify` · `admin.storeLifecycle.verifyPhone`

```bash
curl -X POST "$BASE_URL/admin/store/owner-phone/verify" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+201001234567",
    "code": "123456"
}'
```

### طلب إغلاق المتجر

`GET /admin/store/close-request` · `admin.storeLifecycle.showCloseRequest`

```bash
curl -X GET "$BASE_URL/admin/store/close-request" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### طلب إغلاق المتجر

`POST /admin/store/close-request` · `admin.storeLifecycle.requestClose`

```bash
curl -X POST "$BASE_URL/admin/store/close-request" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### سحب طلب إغلاق المتجر

`DELETE /admin/store/close-request` · `admin.storeLifecycle.withdrawClose`

```bash
curl -X DELETE "$BASE_URL/admin/store/close-request" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### الإقرار بما لا يزال على المتجر من مستحقات

`POST /admin/store/close-request/acknowledge` · `admin.storeLifecycle.acknowledgeClose`

```bash
curl -X POST "$BASE_URL/admin/store/close-request/acknowledge" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إعدادات المتجر

`GET /admin/store` · `admin.store.show`

```bash
curl -X GET "$BASE_URL/admin/store" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تحديث إعدادات المتجر

`PATCH /admin/store` · `admin.store.update`

```bash
curl -X PATCH "$BASE_URL/admin/store" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "default_locale": "ar",
    "settings": {
        "timezone": "string",
        "holiday": {
            "enabled": true,
            "until": "2026-01-31",
            "message": {
                "ar": "string",
                "en": "string"
            },
            "stop_orders": true
        },
        "confirmation": {
            "mode": "off",
            "applies_to": "cod_only",
            "sources": "storefront",
            "send_after_minutes": 1,
            "reminder": {
                "mode": "after_minutes",
                "minutes": 30
            },
            "on_confirm": "confirm_order",
            "on_cancel": "cancel_order",
            "skip_trusted": true,
            "decline_counts_against_customer": true
        },
        "branding": {
            "logo_url": "https://example.com/image.jpg",
            "primary_color": "string"
        },
        "contact": {
            "phone": "+201001234567",
            "whatsapp": "string",
            "email": "owner@example.com"
        },
        "shipping": {
            "flat_rate_amount": 10000,
            "free_over_amount": 10000,
            "mode": "flat",
            "unlisted_region": "flat_rate",
            "free_shipping": {
                "mode": "none",
                "over_amount": 10000
            }
        },
        "checkout": {
            "cod_enabled": true,
            "phone_verification": "off"
        },
        "otp": {
            "destinations": "store_country",
            "allowed_countries": [
                "string"
            ],
            "alert_per_hour": 5
        },
        "orders": {
            "pending_expires_after_hours": 1,
            "first_number": 1,
            "refund_overdue_days": 1,
            "pending_expiry": {
                "mode": "after_hours",
                "hours": 1
            }
        },
        "risk": {
            "window_orders": 3,
            "high_min_refused": 1,
            "high_min_refused_percent": 1
        },
        "catalog": {
            "low_stock_at": 1
        },
        "reviews": {
            "enabled": true,
            "require_approval": true,
            "verified_only": true,
            "window_days": 1,
            "edit_days": 1,
            "photos_enabled": true,
            "max_photos": 1,
            "max_body_chars": 100,
            "request_after_days": 1,
            "request_channel": "email",
            "reward_points": 1,
            "reports_to_hide": 1,
            "on_return": "keep_unverified",
            "reports_count_from": "delivered_customers",
            "window": {
                "mode": "days",
                "days": 1
            }
        },
        "loyalty": {
            "points": {
                "enabled": true,
                "earn_points": 1,
                "earn_per_amount": 10000,
                "point_value_amount": 10000,
                "min_redeem_points": 1,
                "expire_after_months": 1,
                "expiry": {
                    "mode": "after_inactivity",
                    "months": 1
                }
            },
            "referrals": {
                "enabled": true,
                "referee_discount_amount": 10000,
                "referrer_reward_amount": 10000,
                "min_order_amount": 10000,
                "monthly_limit": 1
            }
        }
    }
}'
```

### ما تغيّر في إعدادات المتجر، الأحدث أولًا (التدقيق TEN-16)

`GET /admin/store/settings-history` · `admin.store.history`

```bash
curl -X GET "$BASE_URL/admin/store/settings-history" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### قدرات المتجر

`GET /admin/store/capabilities` · `admin.capability.index`

```bash
curl -X GET "$BASE_URL/admin/store/capabilities" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تفعيل القدرات أو إيقافها

`PATCH /admin/store/capabilities` · `admin.capability.update`

```bash
curl -X PATCH "$BASE_URL/admin/store/capabilities" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "capabilities": [
        "on"
    ],
    "reason": "Explained to the customer"
}'
```

### ما تغيّر: القدرات، أو أنواع النشاط

`GET /admin/store/capabilities/history` · `admin.capability.history`

```bash
curl -X GET "$BASE_URL/admin/store/capabilities/history" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تغيير نوع نشاط المتجر

`POST /admin/store/blueprint` · `admin.capability.changeBlueprint`

```bash
curl -X POST "$BASE_URL/admin/store/blueprint" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "blueprint": "retail",
    "reason": "Explained to the customer",
    "keep_in_use": true,
    "dry_run": true
}'
```

## لوحة التحكم: الفريق والأدوار

أعضاء الفريق، وأدوار المتجر، والصلاحيات المكوِّنة لها، وسجل العمليات الخاص بالمتجر.

### سجل عمليات المتجر

`GET /admin/audit-log` · `admin.auditLog.index`

```bash
curl -X GET "$BASE_URL/admin/audit-log" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### الصلاحيات التي يمكن أن يتضمنها الدور

`GET /admin/permissions` · `admin.role.permissions`

```bash
curl -X GET "$BASE_URL/admin/permissions" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض الأدوار

`GET /admin/roles` · `admin.role.index`

```bash
curl -X GET "$BASE_URL/admin/roles" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إنشاء دور

`POST /admin/roles` · `admin.role.store`

```bash
curl -X POST "$BASE_URL/admin/roles" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "description": "string",
    "permissions": [
        "products"
    ]
}'
```

### تعديل دور

`PATCH /admin/roles/{id}` · `admin.role.update`

```bash
curl -X PATCH "$BASE_URL/admin/roles/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "description": "string",
    "permissions": [
        "products"
    ]
}'
```

### حذف دور

`DELETE /admin/roles/{id}` · `admin.role.destroy`

```bash
curl -X DELETE "$BASE_URL/admin/roles/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض أعضاء الفريق

`GET /admin/staff` · `admin.staff.index`

```bash
curl -X GET "$BASE_URL/admin/staff" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إضافة عضو إلى فريق المتجر

`POST /admin/staff` · `admin.staff.store`

```bash
curl -X POST "$BASE_URL/admin/staff" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "email": "owner@example.com",
    "phone": "+201001234567",
    "password": "Secret-Passw0rd",
    "role_ids": [
        "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
    ],
    "permissions": [
        "products"
    ]
}'
```

### تعديل عضو فريق المتجر

`PATCH /admin/staff/{id}` · `admin.staff.update`

```bash
curl -X PATCH "$BASE_URL/admin/staff/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "phone": "+201001234567",
    "role_ids": [
        "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
    ],
    "permissions": [
        "products"
    ]
}'
```

### إيقاف عضو فريق المتجر

`DELETE /admin/staff/{id}` · `admin.staff.destroy`

```bash
curl -X DELETE "$BASE_URL/admin/staff/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إعادة تفعيل عضو فريق المتجر

`POST /admin/staff/{id}/reactivate` · `admin.staff.reactivate`

```bash
curl -X POST "$BASE_URL/admin/staff/${ID}/reactivate" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

## لوحة التحكم: المنتجات والتصنيفات

الكتالوج: المنتجات بأنواعها ومخزونها، والتصنيفات، وتصدير المنتجات.

### عرض المنتجات

`GET /admin/products` · `admin.product.index`

```bash
curl -X GET "$BASE_URL/admin/products" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إنشاء منتج

`POST /admin/products` · `admin.product.store`

```bash
curl -X POST "$BASE_URL/admin/products" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "type": "physical",
    "status": "draft",
    "description": {
        "ar": "string",
        "en": "string"
    },
    "slug": "demo",
    "sku": "string",
    "category_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "price_amount": 10000,
    "compare_at_amount": 10000,
    "stock_quantity": 1,
    "stock_adjustment": "string",
    "expected_stock_quantity": "string",
    "stock_reason": "Explained to the customer",
    "expected_updated_at": "2026-01-31T12:00:00+02:00",
    "images": [
        "string"
    ],
    "custom_fields": [
        "string"
    ],
    "template_suffix": "string",
    "variants": [
        {
            "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "sku": "string",
            "options": [
                "string"
            ],
            "price_amount": 10000,
            "stock_quantity": 1,
            "stock_adjustment": 1,
            "expected_stock_quantity": 1
        }
    ]
}'
```

### عرض منتج

`GET /admin/products/{id}` · `admin.product.show`

```bash
curl -X GET "$BASE_URL/admin/products/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تحديث منتج

`PATCH /admin/products/{id}` · `admin.product.update`

```bash
curl -X PATCH "$BASE_URL/admin/products/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "type": "physical",
    "status": "draft",
    "description": {
        "ar": "string",
        "en": "string"
    },
    "slug": "demo",
    "sku": "string",
    "category_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "price_amount": 10000,
    "compare_at_amount": 10000,
    "stock_quantity": 1,
    "stock_adjustment": "string",
    "expected_stock_quantity": "string",
    "stock_reason": "Explained to the customer",
    "expected_updated_at": "2026-01-31T12:00:00+02:00",
    "images": [
        "string"
    ],
    "custom_fields": [
        "string"
    ],
    "template_suffix": "string",
    "variants": [
        {
            "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "sku": "string",
            "options": [
                "string"
            ],
            "price_amount": 10000,
            "stock_quantity": 1,
            "stock_adjustment": 1,
            "expected_stock_quantity": 1
        }
    ]
}'
```

### أرشفة منتج

`DELETE /admin/products/{id}` · `admin.product.destroy`

```bash
curl -X DELETE "$BASE_URL/admin/products/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### سجل حالة منتج

`GET /admin/products/{id}/history` · `admin.product.history`

```bash
curl -X GET "$BASE_URL/admin/products/${ID}/history" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### حركات مخزون منتج

`GET /admin/products/{id}/stock-movements` · `admin.product.stockMovements`

```bash
curl -X GET "$BASE_URL/admin/products/${ID}/stock-movements" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### استعادة منتج مؤرشف

`POST /admin/products/{id}/restore` · `admin.product.restore`

```bash
curl -X POST "$BASE_URL/admin/products/${ID}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### إنشاء تصنيف

`POST /admin/categories` · `admin.category.store`

```bash
curl -X POST "$BASE_URL/admin/categories" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "slug": "demo",
    "parent_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "image_url": "https://example.com/image.jpg",
    "position": 1,
    "is_active": true,
    "template_suffix": "string"
}'
```

### عرض التصنيفات

`GET /admin/categories` · `admin.category.index`

```bash
curl -X GET "$BASE_URL/admin/categories" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تحديث تصنيف

`PATCH /admin/categories/{id}` · `admin.category.update`

```bash
curl -X PATCH "$BASE_URL/admin/categories/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "slug": "demo",
    "parent_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "image_url": "https://example.com/image.jpg",
    "position": 1,
    "is_active": true,
    "template_suffix": "string"
}'
```

### أرشفة تصنيف

`DELETE /admin/categories/{id}` · `admin.category.destroy`

```bash
curl -X DELETE "$BASE_URL/admin/categories/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### استعادة تصنيف مؤرشف

`POST /admin/categories/{id}/restore` · `admin.category.restore`

```bash
curl -X POST "$BASE_URL/admin/categories/${ID}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### سجل تصنيف

`GET /admin/categories/{id}/history` · `admin.category.history`

```bash
curl -X GET "$BASE_URL/admin/categories/${ID}/history" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تصدير المنتجات (CSV)

`GET /admin/exports/products` · `admin.productExport`

```bash
curl -X GET "$BASE_URL/admin/exports/products" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

## لوحة التحكم: مكتبة الوسائط

رفع الصور ومكتبة وسائط المتجر: لكل صورة معرّف تشير إليه الثيمات، ونص بديل باللغتين، وأرشفة. لا يُحذف شيء.

### رفع صورة

`POST /admin/media` · `admin.media.store`

```bash
curl -X POST "$BASE_URL/admin/media" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/file"
```

### عرض الوسائط

`GET /admin/media` · `admin.media.index`

```bash
curl -X GET "$BASE_URL/admin/media" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض صورة من الوسائط

`GET /admin/media/{id}` · `admin.media.show`

```bash
curl -X GET "$BASE_URL/admin/media/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تحديث صورة من الوسائط

`PATCH /admin/media/{id}` · `admin.media.update`

```bash
curl -X PATCH "$BASE_URL/admin/media/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "alt": {
        "ar": "string",
        "en": "string"
    }
}'
```

### أرشفة صورة من الوسائط

`POST /admin/media/{id}/archive` · `admin.media.archive`

```bash
curl -X POST "$BASE_URL/admin/media/${ID}/archive" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### استرجاع صورة من الوسائط

`POST /admin/media/{id}/restore` · `admin.media.restore`

```bash
curl -X POST "$BASE_URL/admin/media/${ID}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

## لوحة التحكم: التصميم

معرض القوالب (التصفية، وحالة ترخيص المتجر، ومعاينة القالب بمحتوى المتجر نفسه قبل إضافته)، وشراء القوالب المدفوعة وتراخيصها (لصاحب المتجر)، ومكتبة ثيمات المتجر (إضافة ونسخ وإعادة تسمية ونشر وأرشفة واسترجاع)، وإعدادات الثيم وقوالب الصفحات وبدائلها (مسودات تُحفظ وتُنشر كمراجعات ويمكن الرجوع إليها)، ورموز المعاينة، والصفحات الحرة، وإشعارات التحديث المرسلة إلى واجهة المتجر.

### عرض معرض القوالب

`GET /admin/theme-catalog` · `admin.themeCatalog.index`

```bash
curl -X GET "$BASE_URL/admin/theme-catalog" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض قالب

`GET /admin/theme-catalog/{key}` · `admin.themeCatalog.show`

```bash
curl -X GET "$BASE_URL/admin/theme-catalog/${KEY}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### معاينة قالب

`POST /admin/theme-catalog/{key}/preview-token` · `admin.themeCatalog.previewToken`

```bash
curl -X POST "$BASE_URL/admin/theme-catalog/${KEY}/preview-token" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "version": "string"
}'
```

### عرض رموز معاينة قالب

`GET /admin/theme-catalog/{key}/preview-tokens` · `admin.themeCatalog.previewTokens`

```bash
curl -X GET "$BASE_URL/admin/theme-catalog/${KEY}/preview-tokens" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إلغاء رمز معاينة قالب

`POST /admin/theme-catalog/{key}/preview-tokens/{tokenId}/revoke` · `admin.themeCatalog.revokePreviewToken`

```bash
curl -X POST "$BASE_URL/admin/theme-catalog/${KEY}/preview-tokens/${TOKEN_ID}/revoke" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### عرض مكتبة الثيمات

`GET /admin/themes` · `admin.theme.index`

```bash
curl -X GET "$BASE_URL/admin/themes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إضافة قالب إلى المكتبة

`POST /admin/themes` · `admin.theme.store`

```bash
curl -X POST "$BASE_URL/admin/themes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "theme_key": "string",
    "name": "Sample name"
}'
```

### عرض ثيم

`GET /admin/themes/{id}` · `admin.theme.show`

```bash
curl -X GET "$BASE_URL/admin/themes/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إعادة تسمية ثيم

`PATCH /admin/themes/{id}` · `admin.theme.update`

```bash
curl -X PATCH "$BASE_URL/admin/themes/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name"
}'
```

### نسخ ثيم

`POST /admin/themes/{id}/duplicate` · `admin.theme.duplicate`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/duplicate" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name"
}'
```

### نشر ثيم

`POST /admin/themes/{id}/publish` · `admin.theme.publish`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/publish" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "note": "Some text",
    "confirm_fallback": true
}'
```

### أرشفة ثيم

`POST /admin/themes/{id}/archive` · `admin.theme.archive`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/archive" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### استرجاع ثيم مؤرشف

`POST /admin/themes/{id}/restore` · `admin.theme.restore`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إعدادات الثيم

`GET /admin/themes/{id}/settings` · `admin.theme.settings`

```bash
curl -X GET "$BASE_URL/admin/themes/${ID}/settings" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### حفظ مسودة الإعدادات

`PUT /admin/themes/{id}/settings` · `admin.theme.updateSettings`

```bash
curl -X PUT "$BASE_URL/admin/themes/${ID}/settings" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "settings": [
        "string"
    ],
    "note": "Some text"
}'
```

### نشر الإعدادات

`POST /admin/themes/{id}/settings/publish` · `admin.theme.publishSettings`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/settings/publish" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "note": "Some text"
}'
```

### عرض التحديثات المتاحة لثيم

`GET /admin/themes/{id}/updates` · `admin.themeUpdate.index`

```bash
curl -X GET "$BASE_URL/admin/themes/${ID}/updates" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تحديث ثيم إلى نسخة أحدث

`POST /admin/themes/{id}/update` · `admin.themeUpdate.store`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/update" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "version": "string",
    "dry_run": true,
    "name": "Sample name"
}'
```

### عرض تقرير ترحيل

`GET /admin/themes/{id}/update-reports/{reportId}` · `admin.themeUpdate.show`

```bash
curl -X GET "$BASE_URL/admin/themes/${ID}/update-reports/${REPORT_ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض قوالب صفحات الثيم

`GET /admin/themes/{id}/templates` · `admin.template.index`

```bash
curl -X GET "$BASE_URL/admin/themes/${ID}/templates" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إنشاء قالب بديل

`POST /admin/themes/{id}/templates` · `admin.template.store`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/templates" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "template_type": "product",
    "suffix": "string",
    "copy_from_template_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
}'
```

### عرض قالب صفحة

`GET /admin/themes/{id}/templates/{templateId}` · `admin.template.show`

```bash
curl -X GET "$BASE_URL/admin/themes/${ID}/templates/${TEMPLATE_ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### حفظ مسودة قالب

`PUT /admin/themes/{id}/templates/{templateId}` · `admin.template.update`

```bash
curl -X PUT "$BASE_URL/admin/themes/${ID}/templates/${TEMPLATE_ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "document": [
        "string"
    ],
    "note": "Some text"
}'
```

### نشر قالب

`POST /admin/themes/{id}/templates/{templateId}/publish` · `admin.template.publish`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/templates/${TEMPLATE_ID}/publish" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "note": "Some text"
}'
```

### أرشفة قالب بديل

`POST /admin/themes/{id}/templates/{templateId}/archive` · `admin.template.archive`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/templates/${TEMPLATE_ID}/archive" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### استرجاع قالب بديل مؤرشف

`POST /admin/themes/{id}/templates/{templateId}/restore` · `admin.template.restore`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/templates/${TEMPLATE_ID}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض مراجعات الثيم

`GET /admin/themes/{id}/revisions` · `admin.template.revisions`

```bash
curl -X GET "$BASE_URL/admin/themes/${ID}/revisions" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض مراجعة

`GET /admin/themes/{id}/revisions/{revisionId}` · `admin.template.revision`

```bash
curl -X GET "$BASE_URL/admin/themes/${ID}/revisions/${REVISION_ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### الرجوع إلى مراجعة

`POST /admin/themes/{id}/revisions/{revisionId}/restore` · `admin.template.restoreRevision`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/revisions/${REVISION_ID}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "note": "Some text"
}'
```

### الحصول على رمز معاينة

`POST /admin/themes/{id}/preview-token` · `admin.template.previewToken`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/preview-token" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض رموز معاينة ثيم

`GET /admin/themes/{id}/preview-tokens` · `admin.template.previewTokens`

```bash
curl -X GET "$BASE_URL/admin/themes/${ID}/preview-tokens" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إلغاء رمز معاينة

`POST /admin/themes/{id}/preview-tokens/{tokenId}/revoke` · `admin.template.revokePreviewToken`

```bash
curl -X POST "$BASE_URL/admin/themes/${ID}/preview-tokens/${TOKEN_ID}/revoke" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### عرض الصفحات

`GET /admin/pages` · `admin.page.index`

```bash
curl -X GET "$BASE_URL/admin/pages" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إنشاء صفحة

`POST /admin/pages` · `admin.page.store`

```bash
curl -X POST "$BASE_URL/admin/pages" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "slug": "demo",
    "title": {
        "ar": "string",
        "en": "string"
    },
    "body": {
        "ar": "string",
        "en": "string"
    },
    "template_suffix": "string",
    "seo": {
        "title": {
            "ar": "string",
            "en": "string"
        },
        "description": {
            "ar": "string",
            "en": "string"
        }
    }
}'
```

### عرض صفحة

`GET /admin/pages/{id}` · `admin.page.show`

```bash
curl -X GET "$BASE_URL/admin/pages/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تعديل صفحة

`PATCH /admin/pages/{id}` · `admin.page.update`

```bash
curl -X PATCH "$BASE_URL/admin/pages/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "slug": "demo",
    "title": {
        "ar": "string",
        "en": "string"
    },
    "body": {
        "ar": "string",
        "en": "string"
    },
    "template_suffix": "string",
    "seo": {
        "title": {
            "ar": "string",
            "en": "string"
        },
        "description": {
            "ar": "string",
            "en": "string"
        }
    }
}'
```

### نشر صفحة

`POST /admin/pages/{id}/publish` · `admin.page.publish`

```bash
curl -X POST "$BASE_URL/admin/pages/${ID}/publish" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إلغاء نشر صفحة

`POST /admin/pages/{id}/unpublish` · `admin.page.unpublish`

```bash
curl -X POST "$BASE_URL/admin/pages/${ID}/unpublish" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### أرشفة صفحة

`POST /admin/pages/{id}/archive` · `admin.page.archive`

```bash
curl -X POST "$BASE_URL/admin/pages/${ID}/archive" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### استرجاع صفحة مؤرشفة

`POST /admin/pages/{id}/restore` · `admin.page.restore`

```bash
curl -X POST "$BASE_URL/admin/pages/${ID}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض تراخيص القوالب الخاصة بالمتجر

`GET /admin/theme-licenses` · `admin.themeLicense.index`

```bash
curl -X GET "$BASE_URL/admin/theme-licenses" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### شراء قالب مدفوع

`POST /admin/theme-licenses` · `admin.themeLicense.store`

```bash
curl -X POST "$BASE_URL/admin/theme-licenses" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "theme_key": "string"
}'
```

### عرض ترخيص قالب

`GET /admin/theme-licenses/{id}` · `admin.themeLicense.show`

```bash
curl -X GET "$BASE_URL/admin/theme-licenses/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إلغاء طلب شراء قالب

`POST /admin/theme-licenses/{id}/cancel` · `admin.themeLicense.cancel`

```bash
curl -X POST "$BASE_URL/admin/theme-licenses/${ID}/cancel" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### عرض إشعارات واجهة المتجر

`GET /admin/storefront-notifications` · `admin.storefrontNotification.index`

```bash
curl -X GET "$BASE_URL/admin/storefront-notifications" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إعادة إرسال إشعار فشل

`POST /admin/storefront-notifications/{id}/retry` · `admin.storefrontNotification.retry`

```bash
curl -X POST "$BASE_URL/admin/storefront-notifications/${ID}/retry" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

## لوحة التحكم: الحقول المخصصة

الحقول التي يضيفها التاجر إلى المنتجات والعملاء والطلبات.

### عرض الحقول المخصصة

`GET /admin/custom-fields` · `admin.customField.index`

```bash
curl -X GET "$BASE_URL/admin/custom-fields" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إنشاء حقل مخصص

`POST /admin/custom-fields` · `admin.customField.store`

```bash
curl -X POST "$BASE_URL/admin/custom-fields" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "entity": "product",
    "type": "text"
}'
```

### تعديل حقل مخصص

`PATCH /admin/custom-fields/{id}` · `admin.customField.update`

```bash
curl -X PATCH "$BASE_URL/admin/custom-fields/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "label": {},
    "placeholder": {},
    "help_text": {},
    "group": {},
    "is_required": true,
    "show_on_storefront": true,
    "position": 1,
    "default_value": "string",
    "is_filterable": true,
    "rules": {},
    "category_ids": [
        "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
    ],
    "options": [
        "string"
    ],
    "confirm_existing_violations": true
}'
```

### أرشفة حقل مخصص

`DELETE /admin/custom-fields/{id}` · `admin.customField.destroy`

```bash
curl -X DELETE "$BASE_URL/admin/custom-fields/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### استعادة حقل مخصص مؤرشف

`POST /admin/custom-fields/{id}/restore` · `admin.customField.restore`

```bash
curl -X POST "$BASE_URL/admin/custom-fields/${ID}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer",
    "confirm_existing_violations": true
}'
```

### سجل حقل مخصص

`GET /admin/custom-fields/{id}/history` · `admin.customField.history`

```bash
curl -X GET "$BASE_URL/admin/custom-fields/${ID}/history" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

## لوحة التحكم: الطلبات

الطلبات: العرض، والإدخال، والتسعير، وتغيير الحالة، والمرتجعات، والاستبدال، والمبالغ المستلمة والمستردة، وتصدير الطلبات.

### عرض الطلبات

`GET /admin/orders` · `admin.order.index`

```bash
curl -X GET "$BASE_URL/admin/orders" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إدخال طلب

`POST /admin/orders` · `admin.order.store`

```bash
curl -X POST "$BASE_URL/admin/orders" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "items": [
        {
            "product_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "variant_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "quantity": 1
        }
    ],
    "coupon_code": "string",
    "referral_code": "string",
    "use_credit": true,
    "shipping_address": {
        "city": "Cairo",
        "area": "Zamalek",
        "street": "12 Nile Street",
        "building": "string",
        "notes": "Some text",
        "region": "string"
    },
    "customer": {
        "name": "Sample name",
        "phone": "+201001234567",
        "email": "owner@example.com",
        "marketing_consent": true
    },
    "phone_verification_token": "+201001234567",
    "payment_method": "cod",
    "customer_notes": "string",
    "custom_fields": [
        "string"
    ],
    "source": "storefront",
    "manual_discount_amount": 10000,
    "manual_discount_reason": "Explained to the customer",
    "shipping_amount": 10000,
    "prepaid_amount": 10000,
    "prepaid_method": "instapay",
    "prepaid_note": "string",
    "internal_notes": "string"
}'
```

### تسعير السلة

`POST /admin/orders/quote` · `admin.checkout.quote`

```bash
curl -X POST "$BASE_URL/admin/orders/quote" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "items": [
        {
            "product_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "variant_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "quantity": 1
        }
    ],
    "coupon_code": "string",
    "referral_code": "string",
    "use_credit": true,
    "shipping_address": {
        "region": "string"
    }
}'
```

### عرض طلب

`GET /admin/orders/{id}` · `admin.order.show`

```bash
curl -X GET "$BASE_URL/admin/orders/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تحديث طلب

`PATCH /admin/orders/{id}` · `admin.order.update`

```bash
curl -X PATCH "$BASE_URL/admin/orders/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "internal_notes": "string",
    "customer_name": "Sample name",
    "shipping_address": {
        "city": "Cairo",
        "area": "Zamalek",
        "street": "12 Nile Street",
        "building": "string",
        "notes": "Some text",
        "region": "string"
    },
    "prepaid_amount": 10000,
    "prepaid_method": "instapay",
    "prepaid_note": "string"
}'
```

### تغيير حالة الطلب

`POST /admin/orders/{id}/status` · `admin.order.transition`

```bash
curl -X POST "$BASE_URL/admin/orders/${ID}/status" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "pending",
    "note": "Some text",
    "reason": "customer_changed_mind",
    "restock": true
}'
```

### تسجيل بضائع مرتجعة

`POST /admin/orders/{id}/returns` · `admin.order.returnGoods`

```bash
curl -X POST "$BASE_URL/admin/orders/${ID}/returns" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "lines": [
        {
            "order_item_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "quantity": 1
        }
    ],
    "restock": true,
    "note": "Some text",
    "reason": "customer_changed_mind"
}'
```

### إعادة القطع المرتجعة إلى المخزون

`POST /admin/orders/{id}/returns/{returnId}/restock` · `admin.order.restockReturn`

```bash
curl -X POST "$BASE_URL/admin/orders/${ID}/returns/${RETURN_ID}/restock" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN"
```

### استبدال البضائع

`POST /admin/orders/{id}/exchange` · `admin.order.exchange`

```bash
curl -X POST "$BASE_URL/admin/orders/${ID}/exchange" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "lines": [
        {
            "order_item_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "quantity": 1
        }
    ],
    "restock": true,
    "note": "Some text",
    "items": [
        {
            "product_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "variant_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "quantity": 1
        }
    ],
    "manual_discount_amount": 10000,
    "manual_discount_reason": "Explained to the customer",
    "shipping_amount": 10000,
    "shipping_address": {
        "city": "Cairo",
        "area": "Zamalek",
        "street": "12 Nile Street",
        "building": "string",
        "notes": "Some text",
        "region": "string"
    },
    "customer_notes": "string",
    "internal_notes": "string"
}'
```

### السجل المالي للطلب

`GET /admin/orders/{id}/payments` · `admin.order.payments`

```bash
curl -X GET "$BASE_URL/admin/orders/${ID}/payments" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تسجيل مبلغ مستلَم أو مسترَد

`POST /admin/orders/{id}/payments` · `admin.order.recordPayment`

```bash
curl -X POST "$BASE_URL/admin/orders/${ID}/payments" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "kind": "received",
    "amount": 10000,
    "method": "instapay",
    "reference": "string",
    "note": "Some text"
}'
```

### عكس قيد مالي

`POST /admin/orders/{id}/payments/{paymentId}/reverse` · `admin.order.reversePayment`

```bash
curl -X POST "$BASE_URL/admin/orders/${ID}/payments/${PAYMENT_ID}/reverse" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### تصدير الطلبات (CSV)

`GET /admin/exports/orders` · `admin.orderExport`

```bash
curl -X GET "$BASE_URL/admin/exports/orders" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

## لوحة التحكم: الولاء

رصيد المتجر ونقاط العميل، والإحالات.

### رصيد المتجر الخاص بالعميل

`GET /admin/customers/{id}/credit` · `admin.customerLedger.credit`

```bash
curl -X GET "$BASE_URL/admin/customers/${ID}/credit" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تعديل رصيد المتجر الخاص بالعميل

`POST /admin/customers/{id}/credit` · `admin.customerLedger.adjustCredit`

```bash
curl -X POST "$BASE_URL/admin/customers/${ID}/credit" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 10000,
    "note": "Some text"
}'
```

### نقاط العميل

`GET /admin/customers/{id}/points` · `admin.customerLedger.points`

```bash
curl -X GET "$BASE_URL/admin/customers/${ID}/points" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تعديل نقاط العميل

`POST /admin/customers/{id}/points` · `admin.customerLedger.adjustPoints`

```bash
curl -X POST "$BASE_URL/admin/customers/${ID}/points" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "points": 1,
    "note": "Some text"
}'
```

### عرض الإحالات

`GET /admin/referrals` · `admin.referral.index`

```bash
curl -X GET "$BASE_URL/admin/referrals" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

## لوحة التحكم: العملاء

العملاء، وعناوينهم، والدمج، والاستيراد، وطلبات الخصوصية، وسجل الموافقات، وتصدير العملاء. سجلات العملاء لا تُحذف أبدًا.

### عرض العملاء

`GET /admin/customers` · `admin.customer.index`

```bash
curl -X GET "$BASE_URL/admin/customers" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إضافة عميل

`POST /admin/customers` · `admin.customer.store`

```bash
curl -X POST "$BASE_URL/admin/customers" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@example.com",
    "notes": "Some text",
    "status": "active",
    "tags": [
        "string"
    ],
    "marketing_consent": true,
    "custom_fields": [
        "string"
    ],
    "name": "Sample name",
    "phone": "+201001234567"
}'
```

### استيراد العملاء

`POST /admin/customers/import` · `admin.customer.import`

```bash
curl -X POST "$BASE_URL/admin/customers/import" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/file" \
  -F "dry_run=1"
```

### عرض ملفات الاستيراد المحفوظة

`GET /admin/customers/import-files` · `admin.customerImportFile.index`

```bash
curl -X GET "$BASE_URL/admin/customers/import-files" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### الحصول على رابط جديد لملف استيراد محفوظ

`POST /admin/customers/import-files/{id}/link` · `admin.customerImportFile.link`

```bash
curl -X POST "$BASE_URL/admin/customers/import-files/${ID}/link" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض عميل

`GET /admin/customers/{id}` · `admin.customer.show`

```bash
curl -X GET "$BASE_URL/admin/customers/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تحديث عميل

`PATCH /admin/customers/{id}` · `admin.customer.update`

```bash
curl -X PATCH "$BASE_URL/admin/customers/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@example.com",
    "notes": "Some text",
    "status": "active",
    "tags": [
        "string"
    ],
    "marketing_consent": true,
    "custom_fields": [
        "string"
    ],
    "name": "Sample name",
    "trusted": true
}'
```

### دمج سجلَّي عميل

`POST /admin/customers/{id}/merge` · `admin.customer.merge`

```bash
curl -X POST "$BASE_URL/admin/customers/${ID}/merge" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "source_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
}'
```

### إعادة عميل مؤرشف

`POST /admin/customers/{id}/unarchive` · `admin.customer.unarchive`

```bash
curl -X POST "$BASE_URL/admin/customers/${ID}/unarchive" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### سجل تغييرات العميل

`GET /admin/customers/{id}/history` · `admin.customer.history`

```bash
curl -X GET "$BASE_URL/admin/customers/${ID}/history" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إضافة عنوان للعميل

`POST /admin/customers/{id}/addresses` · `admin.customerAddress.store`

```bash
curl -X POST "$BASE_URL/admin/customers/${ID}/addresses" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "label": "string",
    "city": "Cairo",
    "area": "Zamalek",
    "street": "12 Nile Street",
    "building": "string",
    "notes": "Some text",
    "region": "string",
    "is_default": true
}'
```

### عناوين العميل

`GET /admin/customers/{id}/addresses` · `admin.customerAddress.index`

```bash
curl -X GET "$BASE_URL/admin/customers/${ID}/addresses" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تحديث عنوان العميل

`PATCH /admin/customers/{id}/addresses/{addressId}` · `admin.customerAddress.update`

```bash
curl -X PATCH "$BASE_URL/admin/customers/${ID}/addresses/${ADDRESS_ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "label": "string",
    "city": "Cairo",
    "area": "Zamalek",
    "street": "12 Nile Street",
    "building": "string",
    "notes": "Some text",
    "region": "string",
    "is_default": true
}'
```

### إزالة عنوان العميل

`DELETE /admin/customers/{id}/addresses/{addressId}` · `admin.customerAddress.destroy`

```bash
curl -X DELETE "$BASE_URL/admin/customers/${ID}/addresses/${ADDRESS_ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض طلبات الخصوصية

`GET /admin/privacy-requests` · `admin.customerPrivacy.index`

```bash
curl -X GET "$BASE_URL/admin/privacy-requests" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### طلبات الخصوصية الخاصة بالعميل

`GET /admin/customers/{id}/privacy-requests` · `admin.customerPrivacy.forCustomer`

```bash
curl -X GET "$BASE_URL/admin/customers/${ID}/privacy-requests" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تسجيل طلب خصوصية

`POST /admin/customers/{id}/privacy-requests` · `admin.customerPrivacy.store`

```bash
curl -X POST "$BASE_URL/admin/customers/${ID}/privacy-requests" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "access",
    "note": "Some text"
}'
```

### معالجة طلب خصوصية

`POST /admin/customers/{id}/privacy-requests/{requestId}/handle` · `admin.customerPrivacy.handle`

```bash
curl -X POST "$BASE_URL/admin/customers/${ID}/privacy-requests/${REQUEST_ID}/handle" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "note": "Some text"
}'
```

### سجل موافقات العميل

`GET /admin/customers/{id}/consent-history` · `admin.customerPrivacy.consentHistory`

```bash
curl -X GET "$BASE_URL/admin/customers/${ID}/consent-history" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تصدير بيانات العميل

`GET /admin/customers/{id}/privacy-export` · `admin.customerPrivacy.export`

```bash
curl -X GET "$BASE_URL/admin/customers/${ID}/privacy-export" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تصدير العملاء (CSV)

`GET /admin/exports/customers` · `admin.customerExport`

```bash
curl -X GET "$BASE_URL/admin/exports/customers" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

## لوحة التحكم: الكوبونات

رموز الخصم.

### عرض الكوبونات

`GET /admin/coupons` · `admin.coupon.index`

```bash
curl -X GET "$BASE_URL/admin/coupons" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إنشاء كوبون

`POST /admin/coupons` · `admin.coupon.store`

```bash
curl -X POST "$BASE_URL/admin/coupons" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "code": "WELCOME10",
    "type": "percent",
    "value": 10,
    "min_subtotal_amount": 10000,
    "max_uses": 1,
    "max_uses_per_customer": 1,
    "first_order_only": true,
    "starts_at": "2026-01-31T12:00:00+02:00",
    "ends_at": "2026-01-31T12:00:00+02:00",
    "is_active": true
}'
```

### أرشفة كوبون

`DELETE /admin/coupons/{id}` · `admin.coupon.destroy`

```bash
curl -X DELETE "$BASE_URL/admin/coupons/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تعديل كوبون

`PATCH /admin/coupons/{id}` · `admin.coupon.update`

```bash
curl -X PATCH "$BASE_URL/admin/coupons/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "code": "WELCOME10",
    "type": "percent",
    "value": 10,
    "min_subtotal_amount": 10000,
    "max_uses": 1,
    "max_uses_per_customer": 1,
    "first_order_only": true,
    "starts_at": "2026-01-31T12:00:00+02:00",
    "ends_at": "2026-01-31T12:00:00+02:00",
    "is_active": true
}'
```

## لوحة التحكم: الشحن

نطاقات الشحن حسب مناطق دولة المتجر: مناطق كل نطاق ورسومه والشحن المجاني والدفع عند الاستلام ومدة التوصيل؛ والأرشفة والاسترجاع مع ذكر السبب. تتطلب صلاحية الشحن وتفعيل قدرة shipping_zones.

### نطاقات الشحن في المتجر

`GET /admin/shipping/zones` · `admin.shippingZone.index`

```bash
curl -X GET "$BASE_URL/admin/shipping/zones" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إضافة نطاق شحن

`POST /admin/shipping/zones` · `admin.shippingZone.store`

```bash
curl -X POST "$BASE_URL/admin/shipping/zones" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "regions": [
        "string"
    ],
    "fee_amount": 10000,
    "free_shipping": {
        "mode": "none",
        "over_amount": 10000
    },
    "cod": "allowed",
    "eta": {
        "mode": "days",
        "min": 1,
        "max": 1
    },
    "position": 1
}'
```

### تعديل نطاق شحن

`PATCH /admin/shipping/zones/{id}` · `admin.shippingZone.update`

```bash
curl -X PATCH "$BASE_URL/admin/shipping/zones/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "regions": [
        "string"
    ],
    "fee_amount": 10000,
    "free_shipping": {
        "mode": "none",
        "over_amount": 10000
    },
    "cod": "allowed",
    "eta": {
        "mode": "days",
        "min": 1,
        "max": 1
    },
    "position": 1,
    "reason": "Explained to the customer"
}'
```

### أرشفة نطاق شحن

`POST /admin/shipping/zones/{id}/archive` · `admin.shippingZone.archive`

```bash
curl -X POST "$BASE_URL/admin/shipping/zones/${ID}/archive" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### استرجاع نطاق شحن

`POST /admin/shipping/zones/{id}/restore` · `admin.shippingZone.restore`

```bash
curl -X POST "$BASE_URL/admin/shipping/zones/${ID}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

## لوحة التحكم: التقييمات

تقييمات المنتجات: المراجعة والإشراف، والردود، والتقييمات التي يُدخلها المتجر بنفسه.

### عرض التقييمات

`GET /admin/reviews` · `admin.review.index`

```bash
curl -X GET "$BASE_URL/admin/reviews" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### إدخال تقييم

`POST /admin/reviews` · `admin.review.store`

```bash
curl -X POST "$BASE_URL/admin/reviews" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "product_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "rating": 1,
    "author_name": "Sample name",
    "title": "string",
    "body": "Some text",
    "photos": [
        "string"
    ]
}'
```

### عرض تقييم

`GET /admin/reviews/{id}` · `admin.review.show`

```bash
curl -X GET "$BASE_URL/admin/reviews/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تحديث تقييم

`PATCH /admin/reviews/{id}` · `admin.review.update`

```bash
curl -X PATCH "$BASE_URL/admin/reviews/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "rating": 1,
    "author_name": "Sample name",
    "title": "string",
    "body": "Some text",
    "photos": [
        "string"
    ]
}'
```

### حذف تقييم

`DELETE /admin/reviews/{id}` · `admin.review.destroy`

```bash
curl -X DELETE "$BASE_URL/admin/reviews/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### نشر تقييم

`POST /admin/reviews/{id}/publish` · `admin.review.publish`

```bash
curl -X POST "$BASE_URL/admin/reviews/${ID}/publish" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### رفض تقييم

`POST /admin/reviews/{id}/reject` · `admin.review.reject`

```bash
curl -X POST "$BASE_URL/admin/reviews/${ID}/reject" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### إخفاء تقييم

`POST /admin/reviews/{id}/hide` · `admin.review.hide`

```bash
curl -X POST "$BASE_URL/admin/reviews/${ID}/hide" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### الرد على تقييم

`PUT /admin/reviews/{id}/reply` · `admin.review.reply`

```bash
curl -X PUT "$BASE_URL/admin/reviews/${ID}/reply" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "body": "Some text"
}'
```

### إزالة رد المتجر

`DELETE /admin/reviews/{id}/reply` · `admin.review.removeReply`

```bash
curl -X DELETE "$BASE_URL/admin/reviews/${ID}/reply" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

## لوحة التحكم: الفوترة

باقة المتجر، وفواتيره، وتغيير الباقة، وما يبقى مفعّلًا فوق حدود الباقة.

### باقة المتجر واستخدامها

`GET /admin/billing` · `admin.billing.show`

```bash
curl -X GET "$BASE_URL/admin/billing" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض فواتير المتجر

`GET /admin/billing/invoices` · `admin.billing.invoices`

```bash
curl -X GET "$BASE_URL/admin/billing/invoices" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### عرض فاتورة

`GET /admin/billing/invoices/{id}` · `admin.billing.invoice`

```bash
curl -X GET "$BASE_URL/admin/billing/invoices/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### الإبلاغ عن سداد فاتورة

`POST /admin/billing/invoices/{id}/claim` · `admin.billing.claim`

```bash
curl -X POST "$BASE_URL/admin/billing/invoices/${ID}/claim" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reference": "string",
    "note": "Some text",
    "amount": 10000
}'
```

### معاينة تغيير الباقة

`GET /admin/billing/plan-change` · `admin.billing.previewChange`

```bash
curl -X GET "$BASE_URL/admin/billing/plan-change?plan=string" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### تغيير الباقة

`POST /admin/billing/plan-change` · `admin.billing.change`

```bash
curl -X POST "$BASE_URL/admin/billing/plan-change" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "plan": "growth"
}'
```

### إلغاء تغيير باقة مجدول

`DELETE /admin/billing/plan-change` · `admin.billing.cancelChange`

```bash
curl -X DELETE "$BASE_URL/admin/billing/plan-change" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### ما يتجاوز حدود الباقة

`GET /admin/billing/over-limit` · `admin.overLimit.show`

```bash
curl -X GET "$BASE_URL/admin/billing/over-limit" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN"
```

### اختيار ما يبقى مفعّلًا

`POST /admin/billing/over-limit/keep` · `admin.overLimit.keep`

```bash
curl -X POST "$BASE_URL/admin/billing/over-limit/keep" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "products": [
        "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
    ],
    "staff": [
        1
    ]
}'
```

## واجهة المتجر: التقييمات

قراءة تقييمات المنتجات وكتابتها والتصويت عليها والإبلاغ عنها. يكتب المتسوق برمز المتسوق، ويكتب الزائر برمز تتبّع الطلب.

### تقييمات منتج

`GET /storefront/products/{slug}/reviews` · `storefront.review.index`

```bash
curl -X GET "$BASE_URL/storefront/products/${SLUG}/reviews" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### ما يمكن للمتسوق تقييمه

`GET /storefront/reviews/reviewable` · `storefront.review.reviewable`

```bash
curl -X GET "$BASE_URL/storefront/reviews/reviewable" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### كتابة تقييم

`POST /storefront/reviews` · `storefront.review.store`

```bash
curl -X POST "$BASE_URL/storefront/reviews" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "product_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "tracking_token": "paste-the-token-here",
    "rating": 1,
    "title": "string",
    "body": "Some text",
    "media_ids": [
        "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
    ]
}'
```

### رفع صورة لتقييم

`POST /storefront/reviews/media` · `storefront.review.upload`

```bash
curl -X POST "$BASE_URL/storefront/reviews/media" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -F "file=@/path/to/file"
```

### تعديل تقييم

`PATCH /storefront/reviews/{id}` · `storefront.review.update`

```bash
curl -X PATCH "$BASE_URL/storefront/reviews/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "tracking_token": "paste-the-token-here",
    "rating": 1,
    "title": "string",
    "body": "Some text",
    "media_ids": [
        "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
    ]
}'
```

### حذف تقييم

`DELETE /storefront/reviews/{id}` · `storefront.review.destroy`

```bash
curl -X DELETE "$BASE_URL/storefront/reviews/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### تعليم تقييم بأنه مفيد

`POST /storefront/reviews/{id}/helpful` · `storefront.review.helpful`

```bash
curl -X POST "$BASE_URL/storefront/reviews/${ID}/helpful" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### سحب تصويت "مفيد"

`DELETE /storefront/reviews/{id}/helpful` · `storefront.review.notHelpful`

```bash
curl -X DELETE "$BASE_URL/storefront/reviews/${ID}/helpful" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### الإبلاغ عن تقييم

`POST /storefront/reviews/{id}/report` · `storefront.review.report`

```bash
curl -X POST "$BASE_URL/storefront/reviews/${ID}/report" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "spam",
    "note": "Some text",
    "tracking_token": "paste-the-token-here"
}'
```

### تقييماتي

`GET /storefront/me/reviews` · `storefront.review.mine`

```bash
curl -X GET "$BASE_URL/storefront/me/reviews" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

## واجهة المتجر: الثيم

الثيم المنشور الذي تعرض به واجهة المتجر كل صفحة (القالب والنسخة والإعدادات والرأس والتذييل وأرقام المراجعات)، وعرض مسار بقالب صفحته ومعه كل ما يشير إليه في رد واحد، والصفحات الحرة. ومع `X-Preview-Token` تُعرض مسودات الثيم بدلًا من ذلك، أو القيم الافتراضية لقالب من المعرض مع محتوى المتجر نفسه قبل إضافته (لا يُخزَّن مؤقتًا ولا يُفهرس أبدًا).

### الثيم المنشور

`GET /storefront/theme` · `storefront.theme.show`

```bash
curl -X GET "$BASE_URL/storefront/theme" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### عرض مسار في واجهة المتجر

`GET /storefront/render` · `storefront.render.render`

```bash
curl -X GET "$BASE_URL/storefront/render?path=string" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### عرض صفحة حرة

`GET /storefront/pages/{slug}` · `storefront.render.page`

```bash
curl -X GET "$BASE_URL/storefront/pages/${SLUG}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

## واجهة المتجر: المتجر والكتالوج

ما تحتاجه واجهة المتجر لعرض المتجر: إعداداته، وتصنيفاته، وعوامل التصفية، ومنتجاته. كل طلب من واجهة المتجر يحدد المتجر في `X-Store`.

### عرض قائمة التصنيفات

`GET /storefront/categories` · `storefront.category.index`

```bash
curl -X GET "$BASE_URL/storefront/categories" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### مرشحات المنتجات

`GET /storefront/filters` · `storefront.filter`

```bash
curl -X GET "$BASE_URL/storefront/filters" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### عرض قائمة المنتجات

`GET /storefront/products` · `storefront.product.index`

```bash
curl -X GET "$BASE_URL/storefront/products" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### عرض منتج

`GET /storefront/products/{slug}` · `storefront.product.show`

```bash
curl -X GET "$BASE_URL/storefront/products/${SLUG}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### المتجر

`GET /storefront/store` · `storefront.store.show`

```bash
curl -X GET "$BASE_URL/storefront/store" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

## واجهة المتجر: إتمام الشراء والطلبات

المناطق التي يمكن للمتسوق الشحن إليها مع رسومها، وتسعير السلة، وإنشاء الطلب، ومتابعته، وإلغاء الاشتراك في الرسائل التسويقية.

### تسعير السلة

`POST /storefront/checkout/quote` · `storefront.checkout.quote`

```bash
curl -X POST "$BASE_URL/storefront/checkout/quote" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "items": [
        {
            "product_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "variant_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "quantity": 1
        }
    ],
    "coupon_code": "string",
    "referral_code": "string",
    "use_credit": true,
    "shipping_address": {
        "region": "string"
    }
}'
```

### إنشاء طلب

`POST /storefront/orders` · `storefront.checkout.place`

```bash
curl -X POST "$BASE_URL/storefront/orders" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Content-Type: application/json" \
  -d '{
    "items": [
        {
            "product_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "variant_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "quantity": 1
        }
    ],
    "coupon_code": "string",
    "referral_code": "string",
    "use_credit": true,
    "shipping_address": {
        "city": "Cairo",
        "area": "Zamalek",
        "street": "12 Nile Street",
        "building": "string",
        "notes": "Some text",
        "region": "string"
    },
    "customer": {
        "name": "Sample name",
        "phone": "+201001234567",
        "email": "owner@example.com",
        "marketing_consent": true
    },
    "phone_verification_token": "+201001234567",
    "payment_method": "cod",
    "customer_notes": "string",
    "custom_fields": [
        "string"
    ],
    "source": "storefront",
    "manual_discount_amount": 10000,
    "manual_discount_reason": "Explained to the customer",
    "shipping_amount": 10000,
    "prepaid_amount": 10000,
    "prepaid_method": "instapay",
    "prepaid_note": "string",
    "internal_notes": "string"
}'
```

### تتبع طلب عبر رابطه

`GET /storefront/orders/track/{token}` · `storefront.checkout.trackByToken`

```bash
curl -X GET "$BASE_URL/storefront/orders/track/${TOKEN_IN_URL}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### تأكيد طلب من رابط تتبعه

`POST /storefront/orders/track/{token}/confirm` · `storefront.orderConfirmation.confirm`

```bash
curl -X POST "$BASE_URL/storefront/orders/track/${TOKEN_IN_URL}/confirm" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### رفض طلب من رابط تتبعه

`POST /storefront/orders/track/{token}/decline` · `storefront.orderConfirmation.decline`

```bash
curl -X POST "$BASE_URL/storefront/orders/track/${TOKEN_IN_URL}/decline" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### تتبع طلب برقمه ورقم الهاتف

`GET /storefront/orders/{number}` · `storefront.checkout.track`

```bash
curl -X GET "$BASE_URL/storefront/orders/${NUMBER}?phone=%2B201001234567" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### صفحة إلغاء الاشتراك

`GET /storefront/unsubscribe/{token}` · `storefront.unsubscribe.show`

```bash
curl -X GET "$BASE_URL/storefront/unsubscribe/${TOKEN_IN_URL}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### إلغاء الاشتراك في الرسائل التسويقية

`POST /storefront/unsubscribe/{token}` · `storefront.unsubscribe.unsubscribe`

```bash
curl -X POST "$BASE_URL/storefront/unsubscribe/${TOKEN_IN_URL}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

### مناطق دولة المتجر

`GET /storefront/shipping/regions` · `storefront.shippingRegion.index`

```bash
curl -X GET "$BASE_URL/storefront/shipping/regions" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID"
```

## واجهة المتجر: تسجيل دخول المتسوق

رموز التحقق، وحسابات المتسوقين، وتسجيل الدخول، وكلمات المرور. يعيد تسجيل الدخول رمز المتسوق.

### إرسال رمز التحقق

`POST /storefront/otp/request` · `storefront.customerAuth.requestOtp`

```bash
curl -X POST "$BASE_URL/storefront/otp/request" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+201001234567"
}'
```

### التحقق من رمز التحقق

`POST /storefront/otp/verify` · `storefront.customerAuth.verifyOtp`

```bash
curl -X POST "$BASE_URL/storefront/otp/verify" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+201001234567",
    "code": "123456"
}'
```

### إنشاء حساب متسوق

`POST /storefront/auth/register` · `storefront.customerAuth.register`

```bash
curl -X POST "$BASE_URL/storefront/auth/register" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "verification_token": "paste-the-token-here",
    "name": "Sample name",
    "password": "Secret-Passw0rd",
    "email": "owner@example.com",
    "marketing_consent": true
}'
```

### تسجيل دخول المتسوق

`POST /storefront/auth/login` · `storefront.customerAuth.login`

```bash
curl -X POST "$BASE_URL/storefront/auth/login" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+201001234567",
    "password": "Secret-Passw0rd"
}'
```

### إعادة تعيين كلمة مرور المتسوق

`POST /storefront/auth/reset-password` · `storefront.customerAuth.resetPassword`

```bash
curl -X POST "$BASE_URL/storefront/auth/reset-password" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Content-Type: application/json" \
  -d '{
    "verification_token": "paste-the-token-here",
    "password": "Secret-Passw0rd"
}'
```

### تسجيل خروج المتسوق

`POST /storefront/auth/logout` · `storefront.customerAuth.logout`

```bash
curl -X POST "$BASE_URL/storefront/auth/logout" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

### تغيير كلمة مرور المتسوق

`POST /storefront/auth/change-password` · `storefront.customerAuth.changePassword`

```bash
curl -X POST "$BASE_URL/storefront/auth/change-password" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "current_password": "Secret-Passw0rd",
    "password": "Secret-Passw0rd"
}'
```

## واجهة المتجر: حساب المتسوق

ملف المتسوق المسجَّل دخوله، وطلباته، وعناوينه، ورصيد المتجر، والنقاط. يتطلب رمز المتسوق.

### مكافآتي

`GET /storefront/me/loyalty` · `storefront.loyalty.show`

```bash
curl -X GET "$BASE_URL/storefront/me/loyalty" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

### رصيد المتجر الخاص بي

`GET /storefront/me/wallet` · `storefront.loyalty.credit`

```bash
curl -X GET "$BASE_URL/storefront/me/wallet" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

### نقاطي

`GET /storefront/me/points` · `storefront.loyalty.points`

```bash
curl -X GET "$BASE_URL/storefront/me/points" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

### استبدال النقاط

`POST /storefront/me/points/redeem` · `storefront.loyalty.redeem`

```bash
curl -X POST "$BASE_URL/storefront/me/points/redeem" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "points": 1
}'
```

### حسابي

`GET /storefront/me` · `storefront.account.show`

```bash
curl -X GET "$BASE_URL/storefront/me" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

### تحديث حسابي

`PATCH /storefront/me` · `storefront.account.update`

```bash
curl -X PATCH "$BASE_URL/storefront/me" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "email": "owner@example.com",
    "marketing_consent": true
}'
```

### طلباتي

`GET /storefront/me/orders` · `storefront.account.orders`

```bash
curl -X GET "$BASE_URL/storefront/me/orders" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

### عرض أحد طلباتي

`GET /storefront/me/orders/{number}` · `storefront.account.order`

```bash
curl -X GET "$BASE_URL/storefront/me/orders/${NUMBER}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

### الطلب مجددًا

`POST /storefront/me/orders/{number}/reorder` · `storefront.account.reorder`

```bash
curl -X POST "$BASE_URL/storefront/me/orders/${NUMBER}/reorder" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

### عناويني

`GET /storefront/me/addresses` · `storefront.account.addresses`

```bash
curl -X GET "$BASE_URL/storefront/me/addresses" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

### إضافة عنوان

`POST /storefront/me/addresses` · `storefront.account.addAddress`

```bash
curl -X POST "$BASE_URL/storefront/me/addresses" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "label": "string",
    "city": "Cairo",
    "area": "Zamalek",
    "street": "12 Nile Street",
    "building": "string",
    "notes": "Some text",
    "region": "string",
    "is_default": true
}'
```

### تحديث عنوان

`PATCH /storefront/me/addresses/{addressId}` · `storefront.account.updateAddress`

```bash
curl -X PATCH "$BASE_URL/storefront/me/addresses/${ADDRESS_ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "label": "string",
    "city": "Cairo",
    "area": "Zamalek",
    "street": "12 Nile Street",
    "building": "string",
    "notes": "Some text",
    "region": "string",
    "is_default": true
}'
```

### إزالة عنوان

`DELETE /storefront/me/addresses/{addressId}` · `storefront.account.removeAddress`

```bash
curl -X DELETE "$BASE_URL/storefront/me/addresses/${ADDRESS_ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "X-Store: $STORE" \
  -H "X-Device-Id: $DEVICE_ID" \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```

## المنصة: عام

بيانات عامة لصفحتي التسجيل والأسعار: أنواع المتاجر، وتوفر المعرّف النصي، والشروط، والباقات. بلا متجر وبلا تسجيل دخول.

### الباقات والأسعار

`GET /platform/plans` · `platform.billing.catalog`

```bash
curl -X GET "$BASE_URL/platform/plans" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE"
```

### أنواع المتاجر

`GET /platform/blueprints` · `platform.blueprints`

```bash
curl -X GET "$BASE_URL/platform/blueprints" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE"
```

### شروط المنصة

`GET /platform/terms` · `platform.terms`

```bash
curl -X GET "$BASE_URL/platform/terms" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE"
```

### التحقق من المعرّف النصي للمتجر

`GET /platform/slug-availability` · `platform.slugAvailability`

```bash
curl -X GET "$BASE_URL/platform/slug-availability" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE"
```

## المنصة: المصادقة

تسجيل دخول مديري المنصة، وملفهم، وكلمة المرور، والتحقق بخطوتين. الطلبات بعد تسجيل الدخول تحمل رمز المدير.

### تسجيل دخول مدير المنصة

`POST /platform/auth/login` · `platform.auth.login`

```bash
curl -X POST "$BASE_URL/platform/auth/login" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@example.com",
    "password": "Secret-Passw0rd"
}'
```

### إتمام تسجيل الدخول برمز التحقق بخطوتين

`POST /platform/auth/2fa/verify` · `platform.auth.verifyTwoFactor`

```bash
curl -X POST "$BASE_URL/platform/auth/2fa/verify" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Content-Type: application/json" \
  -d '{
    "challenge": "paste-the-token-here",
    "code": "123456",
    "recovery_code": "string"
}'
```

### مدير المنصة المسجَّل دخوله

`GET /platform/auth/me` · `platform.auth.me`

```bash
curl -X GET "$BASE_URL/platform/auth/me" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تعديل إعداداتي

`PATCH /platform/auth/me` · `platform.auth.updateProfile`

```bash
curl -X PATCH "$BASE_URL/platform/auth/me" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "locale": "ar"
}'
```

### تسجيل الخروج

`POST /platform/auth/logout` · `platform.auth.logout`

```bash
curl -X POST "$BASE_URL/platform/auth/logout" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تغيير كلمة المرور

`POST /platform/auth/change-password` · `platform.auth.changePassword`

```bash
curl -X POST "$BASE_URL/platform/auth/change-password" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "current_password": "Secret-Passw0rd",
    "password": "Secret-Passw0rd",
    "password_confirmation": "Secret-Passw0rd"
}'
```

### بدء إعداد التحقق بخطوتين

`POST /platform/auth/2fa/setup` · `platform.auth.setupTwoFactor`

```bash
curl -X POST "$BASE_URL/platform/auth/2fa/setup" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "password": "Secret-Passw0rd"
}'
```

### تفعيل التحقق بخطوتين

`POST /platform/auth/2fa/confirm` · `platform.auth.confirmTwoFactor`

```bash
curl -X POST "$BASE_URL/platform/auth/2fa/confirm" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "code": "123456"
}'
```

### إيقاف التحقق بخطوتين

`POST /platform/auth/2fa/disable` · `platform.auth.disableTwoFactor`

```bash
curl -X POST "$BASE_URL/platform/auth/2fa/disable" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "password": "Secret-Passw0rd",
    "code": "123456",
    "recovery_code": "string"
}'
```

### رموز استرداد جديدة

`POST /platform/auth/2fa/recovery-codes` · `platform.auth.regenerateRecoveryCodes`

```bash
curl -X POST "$BASE_URL/platform/auth/2fa/recovery-codes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "password": "Secret-Passw0rd",
    "code": "123456",
    "recovery_code": "string"
}'
```

## المنصة: فوترة المتاجر

اشتراك المتجر وفواتيره كما تراها المنصة: المدفوعات، والعكس، والإلغاء، ودورات الفوترة.

### فوترة متجر

`GET /platform/stores/{id}/billing` · `platform.storeBilling.show`

```bash
curl -X GET "$BASE_URL/platform/stores/${ID}/billing" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تشغيل الفوترة لمتجر

`POST /platform/stores/{id}/billing/run` · `platform.storeBilling.run`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/billing/run" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "force": true,
    "reason": "Explained to the customer"
}'
```

### تسجيل دفعة لفاتورة

`POST /platform/stores/{id}/invoices/{invoiceId}/pay` · `platform.storeBilling.pay`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/invoices/${INVOICE_ID}/pay" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 10000,
    "method": "string",
    "reference": "string",
    "note": "Some text",
    "confirm_duplicate": true
}'
```

### عكس دفعة فاتورة

`POST /platform/stores/{id}/invoices/{invoiceId}/payments/{paymentId}/reverse` · `platform.storeBilling.reversePayment`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/invoices/${INVOICE_ID}/payments/${PAYMENT_ID}/reverse" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### إلغاء فاتورة

`POST /platform/stores/{id}/invoices/{invoiceId}/void` · `platform.storeBilling.void`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/invoices/${INVOICE_ID}/void" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### رفض إفادة دفع

`POST /platform/stores/{id}/invoices/{invoiceId}/reject-claim` · `platform.storeBilling.rejectClaim`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/invoices/${INVOICE_ID}/reject-claim" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

## المنصة: إشعارات واجهة المتجر

إشعارات تحديث التخزين المؤقت التي يرسلها المتجر إلى واجهته، وكيف جرى تسليمها، وإعادة إرسال ما فشل منها (ويُسجَّل المسؤول الذي طلب ذلك)؛ ورموز معاينة المتجر، مع إلغاء أحدها (ويُسجَّل المسؤول والسبب).

### عرض رموز معاينة متجر

`GET /platform/stores/{id}/theme-preview-tokens` · `platform.previewToken.index`

```bash
curl -X GET "$BASE_URL/platform/stores/${ID}/theme-preview-tokens" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### إلغاء رمز معاينة لمتجر

`POST /platform/stores/{id}/theme-preview-tokens/{tokenId}/revoke` · `platform.previewToken.revoke`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/theme-preview-tokens/${TOKEN_ID}/revoke" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### عرض إشعارات واجهة متجر

`GET /platform/stores/{id}/storefront-notifications` · `platform.storefrontNotification.index`

```bash
curl -X GET "$BASE_URL/platform/stores/${ID}/storefront-notifications" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### إعادة إرسال إشعار فشل لمتجر

`POST /platform/stores/{id}/storefront-notifications/{notificationId}/retry` · `platform.storefrontNotification.retry`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/storefront-notifications/${NOTIFICATION_ID}/retry" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

## المنصة: تراخيص القوالب

تراخيص القوالب المدفوعة في كل المتاجر وفي متجر واحد: المنح، والاسترداد (خلال مدة الاسترداد، ويُسجَّل على فاتورة الشراء)، والسحب، والنقل بين المتاجر، وإلغاء طلب لم يُدفع، كلٌّ منها بسبب مكتوب ومسجَّل؛ وتقرير المبيعات والاستخدام لكل قالب.

### عرض تراخيص القوالب في كل المتاجر

`GET /platform/theme-licenses` · `platform.themeLicense.index`

```bash
curl -X GET "$BASE_URL/platform/theme-licenses" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### عرض ترخيص قالب

`GET /platform/theme-licenses/{id}` · `platform.themeLicense.show`

```bash
curl -X GET "$BASE_URL/platform/theme-licenses/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### استرداد ترخيص قالب

`POST /platform/theme-licenses/{id}/refund` · `platform.themeLicense.refund`

```bash
curl -X POST "$BASE_URL/platform/theme-licenses/${ID}/refund" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer",
    "amount": 10000
}'
```

### سحب ترخيص قالب

`POST /platform/theme-licenses/{id}/revoke` · `platform.themeLicense.revoke`

```bash
curl -X POST "$BASE_URL/platform/theme-licenses/${ID}/revoke" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### ردّ ما دُفع من طلب وإلغاؤه

`POST /platform/theme-licenses/{id}/refund-and-cancel` · `platform.themeLicense.refundAndCancel`

```bash
curl -X POST "$BASE_URL/platform/theme-licenses/${ID}/refund-and-cancel" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### نقل ترخيص قالب

`POST /platform/theme-licenses/{id}/transfer` · `platform.themeLicense.transfer`

```bash
curl -X POST "$BASE_URL/platform/theme-licenses/${ID}/transfer" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "to_store_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "reason": "Explained to the customer"
}'
```

### إلغاء طلب شراء قالب

`POST /platform/theme-licenses/{id}/cancel` · `platform.themeLicense.cancel`

```bash
curl -X POST "$BASE_URL/platform/theme-licenses/${ID}/cancel" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### عرض تراخيص قوالب متجر

`GET /platform/stores/{id}/theme-licenses` · `platform.themeLicense.storeIndex`

```bash
curl -X GET "$BASE_URL/platform/stores/${ID}/theme-licenses" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### منح ترخيص قالب

`POST /platform/stores/{id}/theme-licenses` · `platform.themeLicense.grant`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/theme-licenses" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "theme_key": "string",
    "reason": "Explained to the customer"
}'
```

### تقرير القوالب

`GET /platform/reports/themes` · `platform.themeReport.index`

```bash
curl -X GET "$BASE_URL/platform/reports/themes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

## المنصة: المتاجر

كل متجر على المنصة: التفاصيل، والحالة، والباقة، والمالك، والإغلاق، والاستثناءات والإضافات، وتقرير المتاجر.

### عرض قائمة المتاجر

`GET /platform/stores` · `platform.store.index`

```bash
curl -X GET "$BASE_URL/platform/stores" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### عرض متجر

`GET /platform/stores/{id}` · `platform.store.show`

```bash
curl -X GET "$BASE_URL/platform/stores/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تحديث متجر

`PATCH /platform/stores/{id}` · `platform.store.update`

```bash
curl -X PATCH "$BASE_URL/platform/stores/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "plan": "string",
    "status": "active",
    "trial_ends_at": "2026-01-31T12:00:00+02:00",
    "paid_through": "2026-01-31T12:00:00+02:00",
    "refresh_terms": true,
    "auto_suspend_exempt": true,
    "order_limit_policy": "allow",
    "order_limit_policy_ends_at": "2026-01-31T12:00:00+02:00",
    "reason": "Explained to the customer"
}'
```

### قدرات متجر

`GET /platform/stores/{id}/capabilities` · `platform.storeCapability.show`

```bash
curl -X GET "$BASE_URL/platform/stores/${ID}/capabilities" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تفعيل قدرات متجر أو إيقافها

`PATCH /platform/stores/{id}/capabilities` · `platform.storeCapability.update`

```bash
curl -X PATCH "$BASE_URL/platform/stores/${ID}/capabilities" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "capabilities": [
        "on"
    ],
    "reason": "Explained to the customer"
}'
```

### تقرير المتاجر

`GET /platform/reports/stores` · `platform.storeReport.index`

```bash
curl -X GET "$BASE_URL/platform/reports/stores?from=2026-01-31T12%3A00%3A00%2B02%3A00&to=2026-01-31T12%3A00%3A00%2B02%3A00" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### نقل ملكية متجر

`POST /platform/stores/{id}/owner` · `platform.store.transferOwner`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/owner" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@example.com",
    "name": "Sample name",
    "reason": "Explained to the customer"
}'
```

### إغلاق متجر

`POST /platform/stores/{id}/close` · `platform.store.close`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/close" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer",
    "basis": "owner_request"
}'
```

### إعادة فتح متجر مغلق

`POST /platform/stores/{id}/reopen` · `platform.store.reopen`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/reopen" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### إعادة ضبط التحقق بخطوتين لحساب في متجر

`POST /platform/stores/{id}/users/{userId}/2fa/reset` · `platform.store.resetUserTwoFactor`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/users/${USER_ID}/2fa/reset" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### تعيين استثناء لميزة

`POST /platform/stores/{id}/overrides` · `platform.store.setOverride`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/overrides" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "key": "coupons"
}'
```

### إزالة استثناء لميزة

`DELETE /platform/stores/{id}/overrides/{overrideId}` · `platform.store.removeOverride`

```bash
curl -X DELETE "$BASE_URL/platform/stores/${ID}/overrides/${OVERRIDE_ID}?reason=Explained%20to%20the%20customer" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### منح متجر إضافة

`POST /platform/stores/{id}/addons` · `platform.store.addAddon`

```bash
curl -X POST "$BASE_URL/platform/stores/${ID}/addons" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "addon_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "quantity": 1,
    "billable": true,
    "ends_at": "2026-01-31T12:00:00+02:00",
    "reason": "Explained to the customer"
}'
```

### إزالة إضافة من متجر

`DELETE /platform/stores/{id}/addons/{tenantAddonId}` · `platform.store.removeAddon`

```bash
curl -X DELETE "$BASE_URL/platform/stores/${ID}/addons/${TENANT_ADDON_ID}?reason=Explained%20to%20the%20customer" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

## المنصة: الباقات والإضافات

الباقات والإضافات التي تبيعها المنصة، ومفاتيح الميزات التي يمكن للباقة تحديدها.

### مفاتيح الميزات

`GET /platform/entitlements` · `platform.plan.catalog`

```bash
curl -X GET "$BASE_URL/platform/entitlements" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### عرض الباقات

`GET /platform/admin/plans` · `platform.plan.index`

```bash
curl -X GET "$BASE_URL/platform/admin/plans" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### إنشاء باقة

`POST /platform/admin/plans` · `platform.plan.store`

```bash
curl -X POST "$BASE_URL/platform/admin/plans" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "entitlements": {
        "coupons": true,
        "customer_import": true,
        "loyalty_points": true,
        "referrals": true,
        "phone_verification": true,
        "reviews_plus": true,
        "remove_branding": true,
        "max_products": 1,
        "max_staff": 1,
        "max_custom_fields": 1,
        "max_orders_per_month": 1,
        "max_store_themes": 1,
        "alternate_templates": true,
        "max_pages": 1,
        "max_messages_per_month": 1,
        "max_marketing_messages_per_month": 1,
        "max_media_storage_mb": 1
    },
    "key": "string",
    "description": {
        "ar": "string",
        "en": "string"
    },
    "price_amount": 10000,
    "currency": "EGP",
    "interval": "month",
    "commission_bps": 1,
    "commission_cap_amount": 10000,
    "overage_per_order_amount": 10000,
    "order_limit_policy": "allow",
    "message_overage_amount": 10000,
    "is_public": true,
    "is_active": true,
    "is_default": true,
    "position": 1,
    "reason": "Explained to the customer"
}'
```

### عرض باقة

`GET /platform/admin/plans/{id}` · `platform.plan.show`

```bash
curl -X GET "$BASE_URL/platform/admin/plans/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تعديل باقة

`PATCH /platform/admin/plans/{id}` · `platform.plan.update`

```bash
curl -X PATCH "$BASE_URL/platform/admin/plans/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "entitlements": {
        "coupons": true,
        "customer_import": true,
        "loyalty_points": true,
        "referrals": true,
        "phone_verification": true,
        "reviews_plus": true,
        "remove_branding": true,
        "max_products": 1,
        "max_staff": 1,
        "max_custom_fields": 1,
        "max_orders_per_month": 1,
        "max_store_themes": 1,
        "alternate_templates": true,
        "max_pages": 1,
        "max_messages_per_month": 1,
        "max_marketing_messages_per_month": 1,
        "max_media_storage_mb": 1
    },
    "key": "string",
    "description": {
        "ar": "string",
        "en": "string"
    },
    "price_amount": 10000,
    "currency": "EGP",
    "interval": "month",
    "commission_bps": 1,
    "commission_cap_amount": 10000,
    "overage_per_order_amount": 10000,
    "order_limit_policy": "allow",
    "message_overage_amount": 10000,
    "is_public": true,
    "is_active": true,
    "is_default": true,
    "position": 1,
    "reason": "Explained to the customer"
}'
```

### إيقاف باقة (DELETE)

`DELETE /platform/admin/plans/{id}` · `platform.plan.destroy`

```bash
curl -X DELETE "$BASE_URL/platform/admin/plans/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### عرض الإضافات

`GET /platform/admin/addons` · `platform.addon.index`

```bash
curl -X GET "$BASE_URL/platform/admin/addons" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### إنشاء إضافة

`POST /platform/admin/addons` · `platform.addon.store`

```bash
curl -X POST "$BASE_URL/platform/admin/addons" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "entitlements": {
        "coupons": "yes",
        "customer_import": "yes",
        "loyalty_points": "yes",
        "referrals": "yes",
        "phone_verification": "yes",
        "reviews_plus": "yes",
        "remove_branding": "yes",
        "max_products": 1,
        "max_staff": 1,
        "max_custom_fields": 1,
        "max_orders_per_month": 1,
        "max_store_themes": 1,
        "alternate_templates": "yes",
        "max_pages": 1,
        "max_messages_per_month": 1,
        "max_marketing_messages_per_month": 1,
        "max_media_storage_mb": 1
    },
    "key": "string",
    "description": {
        "ar": "string",
        "en": "string"
    },
    "price_amount": 10000,
    "currency": "EGP",
    "interval": "month",
    "is_public": true,
    "is_active": true,
    "position": 1,
    "reason": "Explained to the customer"
}'
```

### سجل تغييرات باقة

`GET /platform/admin/plans/{id}/changes` · `platform.plan.changes`

```bash
curl -X GET "$BASE_URL/platform/admin/plans/${ID}/changes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### سجل تغييرات إضافة

`GET /platform/admin/addons/{id}/changes` · `platform.addon.changes`

```bash
curl -X GET "$BASE_URL/platform/admin/addons/${ID}/changes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### حساب أثر تغيير باقة

`GET /platform/admin/plans/{id}/impact-runs/{runId}` · `platform.plan.impactRun`

```bash
curl -X GET "$BASE_URL/platform/admin/plans/${ID}/impact-runs/${RUN_ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تعديل إضافة

`PATCH /platform/admin/addons/{id}` · `platform.addon.update`

```bash
curl -X PATCH "$BASE_URL/platform/admin/addons/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "entitlements": {
        "coupons": "yes",
        "customer_import": "yes",
        "loyalty_points": "yes",
        "referrals": "yes",
        "phone_verification": "yes",
        "reviews_plus": "yes",
        "remove_branding": "yes",
        "max_products": 1,
        "max_staff": 1,
        "max_custom_fields": 1,
        "max_orders_per_month": 1,
        "max_store_themes": 1,
        "alternate_templates": "yes",
        "max_pages": 1,
        "max_messages_per_month": 1,
        "max_marketing_messages_per_month": 1,
        "max_media_storage_mb": 1
    },
    "key": "string",
    "description": {
        "ar": "string",
        "en": "string"
    },
    "price_amount": 10000,
    "currency": "EGP",
    "interval": "month",
    "is_public": true,
    "is_active": true,
    "position": 1,
    "reason": "Explained to the customer"
}'
```

### إيقاف إضافة (DELETE)

`DELETE /platform/admin/addons/{id}` · `platform.addon.destroy`

```bash
curl -X DELETE "$BASE_URL/platform/admin/addons/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تحديث المتاجر التي لديها إضافة

`POST /platform/admin/addons/{id}/refresh-holders` · `platform.addon.refreshHolders`

```bash
curl -X POST "$BASE_URL/platform/admin/addons/${ID}/refresh-holders" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer",
    "confirm": true,
    "dry_run": true
}'
```

## المنصة: القوالب

معرض القوالب: القوالب وأسعارها وحالاتها، والنسخ (تُفحص ملفات تعريفها بمخطط JSON المعتمد)، وإصدارها بعد فحص توافق واجهة المتجر، وسحبها؛ والمتاجر التي تستخدم كل قالب؛ وصور المنصة الخاصة بالمعرض. يُسجَّل كل تغيير في السعر أو الحالة أو الصور، والسعر والحالة مع سبب.

### عرض القوالب

`GET /platform/themes` · `platform.theme.index`

```bash
curl -X GET "$BASE_URL/platform/themes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### إنشاء قالب

`POST /platform/themes` · `platform.theme.store`

```bash
curl -X POST "$BASE_URL/platform/themes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "key": "string",
    "name": {
        "ar": "string",
        "en": "string"
    },
    "description": {
        "ar": "string",
        "en": "string"
    },
    "pricing_type": "free",
    "price_amount": 10000,
    "currency": "EGP",
    "preview_images": [
        "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
    ],
    "tags": [
        "string"
    ],
    "reason": "Explained to the customer"
}'
```

### عرض قالب

`GET /platform/themes/{id}` · `platform.theme.show`

```bash
curl -X GET "$BASE_URL/platform/themes/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تحديث قالب

`PATCH /platform/themes/{id}` · `platform.theme.update`

```bash
curl -X PATCH "$BASE_URL/platform/themes/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "description": {
        "ar": "string",
        "en": "string"
    },
    "pricing_type": "free",
    "price_amount": 10000,
    "currency": "EGP",
    "status": "draft",
    "is_default": true,
    "preview_images": [
        "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
    ],
    "tags": [
        "string"
    ],
    "reason": "Explained to the customer"
}'
```

### رفع نسخة

`POST /platform/themes/{id}/versions` · `platform.theme.storeVersion`

```bash
curl -X POST "$BASE_URL/platform/themes/${ID}/versions" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "manifest": [
        "string"
    ],
    "changelog": {
        "ar": "string",
        "en": "string"
    },
    "migrates_from": [
        "string"
    ]
}'
```

### عرض نسخة

`GET /platform/themes/{id}/versions/{versionId}` · `platform.theme.showVersion`

```bash
curl -X GET "$BASE_URL/platform/themes/${ID}/versions/${VERSION_ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### إصدار نسخة

`POST /platform/themes/{id}/versions/{versionId}/release` · `platform.theme.release`

```bash
curl -X POST "$BASE_URL/platform/themes/${ID}/versions/${VERSION_ID}/release" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "confirm_unchecked": true,
    "reason": "Explained to the customer"
}'
```

### سحب نسخة

`POST /platform/themes/{id}/versions/{versionId}/withdraw` · `platform.theme.withdraw`

```bash
curl -X POST "$BASE_URL/platform/themes/${ID}/versions/${VERSION_ID}/withdraw" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### عرض المتاجر التي تستخدم قالبًا

`GET /platform/themes/{id}/stores` · `platform.theme.stores`

```bash
curl -X GET "$BASE_URL/platform/themes/${ID}/stores" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### عرض صور المنصة

`GET /platform/media` · `platform.media.index`

```bash
curl -X GET "$BASE_URL/platform/media" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### رفع صورة للمنصة

`POST /platform/media` · `platform.media.store`

```bash
curl -X POST "$BASE_URL/platform/media" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -F "file=@/path/to/file" \
  -F "alt={\"ar\":\"string\",\"en\":\"string\"}"
```

### عرض صورة للمنصة

`GET /platform/media/{id}` · `platform.media.show`

```bash
curl -X GET "$BASE_URL/platform/media/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تعديل النص البديل لصورة من صور المنصة

`PATCH /platform/media/{id}` · `platform.media.update`

```bash
curl -X PATCH "$BASE_URL/platform/media/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "alt": {
        "ar": "string",
        "en": "string"
    }
}'
```

### أرشفة صورة من صور المنصة

`POST /platform/media/{id}/archive` · `platform.media.archive`

```bash
curl -X POST "$BASE_URL/platform/media/${ID}/archive" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### استرجاع صورة من صور المنصة

`POST /platform/media/{id}/restore` · `platform.media.restore`

```bash
curl -X POST "$BASE_URL/platform/media/${ID}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

## المنصة: المناطق

مناطق كل دولة (ISO 3166-2)، تحتفظ بها المنصة ولا يعدّلها أي متجر: الإضافة وتعديل الاسم والأرشفة والاسترجاع مع ذكر السبب، ويُسجَّل كل تغيير؛ ورموز شركات الشحن الخاصة بها، بتأكيدها أو رفضها. تتطلب صلاحية geo.

### مناطق المنصة

`GET /platform/geo/regions` · `platform.geoRegion.index`

```bash
curl -X GET "$BASE_URL/platform/geo/regions" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### إضافة منطقة

`POST /platform/geo/regions` · `platform.geoRegion.store`

```bash
curl -X POST "$BASE_URL/platform/geo/regions" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "country": "EG",
    "code": "123456",
    "position": 1,
    "reason": "Explained to the customer"
}'
```

### تعديل منطقة

`PATCH /platform/geo/regions/{code}` · `platform.geoRegion.update`

```bash
curl -X PATCH "$BASE_URL/platform/geo/regions/${CODE}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": {
        "ar": "string",
        "en": "string"
    },
    "position": 1,
    "reason": "Explained to the customer"
}'
```

### أرشفة منطقة

`POST /platform/geo/regions/{code}/archive` · `platform.geoRegion.archive`

```bash
curl -X POST "$BASE_URL/platform/geo/regions/${CODE}/archive" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### استرجاع منطقة

`POST /platform/geo/regions/{code}/restore` · `platform.geoRegion.restore`

```bash
curl -X POST "$BASE_URL/platform/geo/regions/${CODE}/restore" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

### رموز شركات الشحن للمناطق

`GET /platform/geo/courier-codes` · `platform.courierCode.index`

```bash
curl -X GET "$BASE_URL/platform/geo/courier-codes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تأكيد رمز شركة شحن أو رفضه

`POST /platform/geo/courier-codes` · `platform.courierCode.store`

```bash
curl -X POST "$BASE_URL/platform/geo/courier-codes" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "courier": "string",
    "region_code": "string",
    "courier_ref": "string",
    "courier_ref_name": "Sample name",
    "status": "confirmed",
    "reason": "Explained to the customer"
}'
```

## المنصة: المديرون والأدوار

مديرو المنصة، وأدوارهم وصلاحياتهم، وسجل العمليات الخاص بالمنصة.

### سجل عمليات المنصة

`GET /platform/audit-log` · `platform.auditLog.index`

```bash
curl -X GET "$BASE_URL/platform/audit-log" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### صلاحيات المنصة

`GET /platform/permissions` · `platform.role.permissions`

```bash
curl -X GET "$BASE_URL/platform/permissions" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### عرض أدوار المنصة

`GET /platform/roles` · `platform.role.index`

```bash
curl -X GET "$BASE_URL/platform/roles" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### إنشاء دور للمنصة

`POST /platform/roles` · `platform.role.store`

```bash
curl -X POST "$BASE_URL/platform/roles" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "description": "string",
    "permissions": [
        "stores.view"
    ]
}'
```

### تعديل دور للمنصة

`PATCH /platform/roles/{id}` · `platform.role.update`

```bash
curl -X PATCH "$BASE_URL/platform/roles/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "description": "string",
    "permissions": [
        "stores.view"
    ]
}'
```

### حذف دور للمنصة

`DELETE /platform/roles/{id}` · `platform.role.destroy`

```bash
curl -X DELETE "$BASE_URL/platform/roles/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### عرض مديري المنصة

`GET /platform/admins` · `platform.admin.index`

```bash
curl -X GET "$BASE_URL/platform/admins" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### إضافة مدير للمنصة

`POST /platform/admins` · `platform.admin.store`

```bash
curl -X POST "$BASE_URL/platform/admins" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "email": "owner@example.com",
    "password": "Secret-Passw0rd",
    "is_super": true,
    "role_ids": [
        "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
    ],
    "permissions": [
        "stores.view"
    ]
}'
```

### عرض مدير المنصة

`GET /platform/admins/{id}` · `platform.admin.show`

```bash
curl -X GET "$BASE_URL/platform/admins/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تعديل مدير المنصة

`PATCH /platform/admins/{id}` · `platform.admin.update`

```bash
curl -X PATCH "$BASE_URL/platform/admins/${ID}" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sample name",
    "password": "Secret-Passw0rd",
    "is_super": true,
    "role_ids": [
        "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
    ],
    "permissions": [
        "stores.view"
    ],
    "status": "active",
    "password_reason": "Explained to the customer"
}'
```

### إعادة تعيين التحقق بخطوتين لمدير المنصة

`POST /platform/admins/{id}/2fa/reset` · `platform.admin.resetTwoFactor`

```bash
curl -X POST "$BASE_URL/platform/admins/${ID}/2fa/reset" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Explained to the customer"
}'
```

## المنصة: الإعدادات

إعدادات المنصة (كل حد وكل قيمة افتراضية إعدادٌ منها)، وسجل تغييراتها، والصلاحيات المكوِّنة للأدوار الجاهزة في المتاجر الجديدة.

### صلاحيات المتجر للأدوار الجاهزة

`GET /platform/store-permissions` · `platform.role.storePermissions`

```bash
curl -X GET "$BASE_URL/platform/store-permissions" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### إعدادات المنصة

`GET /platform/settings` · `platform.settings.show`

```bash
curl -X GET "$BASE_URL/platform/settings" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### تعديل إعدادات المنصة

`PATCH /platform/settings` · `platform.settings.update`

```bash
curl -X PATCH "$BASE_URL/platform/settings" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "accounts": {
        "default_locale": "ar",
        "platform_two_factor_required": true,
        "two_factor_challenge_minutes": 1,
        "two_factor_challenge_max_attempts": 1,
        "two_factor_recovery_codes": 4,
        "two_factor_drift_steps": 1,
        "login": {
            "max_attempts": 1,
            "lockout_seconds": 60,
            "max_attempts_per_account": 3,
            "account_lockout_seconds": 60,
            "failed_audit_per_hour": 1
        },
        "sessions": {
            "merchant_days": 1,
            "platform_hours": 1
        },
        "passwords": {
            "merchant_reset_minutes": 10,
            "shopper_reset_window_minutes": 5,
            "email_verification_minutes": 10,
            "merchant_min_length": 8,
            "platform_min_length": 12,
            "shopper_min_length": 8,
            "reset_throttle_seconds": 1,
            "new_owner_invite_minutes": 60
        },
        "ownership": {
            "new_owner_delay_hours": 1
        }
    },
    "messaging": {
        "customer_session_days": 1,
        "mail_timeout_seconds": 1,
        "allowance_warning_percent": 1,
        "daily_alert_threshold": 1,
        "sending_timeout_minutes": 5,
        "webhook_signed_ref_hours": 24,
        "per_store_daily_cap": 10,
        "free_text_auto_reply": true,
        "otp": {
            "length": 4,
            "ttl_seconds": 60,
            "resend_after_seconds": 1,
            "max_per_hour": 1,
            "max_per_phone_platform_per_hour": 1,
            "max_attempts": 1,
            "verified_for_days": 1
        },
        "templates": {
            "otp": {
                "name": "Sample name"
            },
            "review_request": {
                "name": "Sample name"
            },
            "order_confirmation": {
                "name": "Sample name"
            },
            "order_confirmation_reminder": {
                "name": "Sample name"
            },
            "order_update": {
                "name": "Sample name"
            },
            "abandoned_checkout": {
                "name": "Sample name"
            }
        }
    },
    "limits": {
        "storefront_orders": 1,
        "storefront_orders_per_phone": 1,
        "storefront_orders_per_ip": 1,
        "storefront_orders_per_store": 1,
        "storefront_quotes": 1,
        "storefront_tracking": 1,
        "storefront_lookup": 1,
        "storefront_otp": 1,
        "storefront_otp_per_phone": 1,
        "storefront_otp_per_ip": 1,
        "storefront_otp_per_store_per_hour": 1,
        "storefront_auth": 1,
        "storefront_auth_per_phone": 1,
        "storefront_auth_per_ip": 1,
        "storefront_reviews": 1,
        "storefront_reviews_per_ip": 1,
        "register": 1,
        "login": 1,
        "forgot_password": 1,
        "reset_password": 1,
        "verify_email": 1,
        "change_password": 1,
        "resend_verification": 1,
        "slug_check": 1,
        "plans_catalog": 1,
        "staff_create": 1,
        "media_upload": 1,
        "customer_import": 1,
        "exports": 1,
        "platform_login": 1,
        "platform_change_password": 1,
        "platform_admin_create": 1,
        "health": 1,
        "messaging_webhook": 60,
        "max_shipping_zones": 1
    },
    "catalog": {
        "max_product_images": 1,
        "max_variants": 1,
        "filters_cache_minutes": 1,
        "media_register_tries": 1,
        "media_register_backoff_seconds": 1,
        "images": {
            "max_upload_kb": 256,
            "max_dimension": 500,
            "max_pixels": 1000000
        },
        "custom_fields": {
            "max_per_entity": 1,
            "max_options": 2
        }
    },
    "data": {
        "import_max_rows": 100,
        "import_max_kb": 64,
        "retention": {
            "otp_days": 1,
            "message_log_days": 30,
            "idempotency_hours": 1,
            "password_reset_days": 1,
            "failed_jobs_days": 1,
            "preview_token_days": 7,
            "job_runs_days": 7
        }
    },
    "orders": {
        "max_lines": 1,
        "max_line_quantity": 1,
        "holiday": {
            "max_days": 1
        }
    },
    "jobs": {
        "timezone": "string",
        "billing_run_at": "2026-01-31T12:00:00+02:00",
        "expire_points_at": "2026-01-31T12:00:00+02:00",
        "prune_at": "2026-01-31T12:00:00+02:00",
        "close_shipped_at": "2026-01-31T12:00:00+02:00",
        "review_requests_at": "2026-01-31T12:00:00+02:00",
        "theme_license_fallbacks_at": "2026-01-31T12:00:00+02:00",
        "store_health_at": "2026-01-31T12:00:00+02:00",
        "expire_pending_every_minutes": "5",
        "order_confirmations_every_minutes": "1",
        "over_limit_sync_every_minutes": "15",
        "daily_overlap_minutes": 30,
        "frequent_overlap_minutes": 5,
        "overdue_grace_minutes": 1,
        "watch_every_minutes": "5"
    },
    "store_health": {
        "anomaly_factor_percent": 110,
        "min_orders": 1,
        "max_range_days": 7,
        "settle_days": 7
    },
    "terms": {
        "version": "string",
        "url": "https://example.com/image.jpg"
    },
    "themes": {
        "max_sections_per_template": 5,
        "max_blocks_per_section": 5,
        "max_document_kb": 32,
        "max_manifest_kb": 64,
        "preview_token_minutes": 5,
        "revisions_kept": 10,
        "refund_window_days": 1,
        "license_fallback_days": 1,
        "catalog_per_page": 1,
        "list_per_page": 1,
        "max_per_page": 10,
        "page_body_max_chars": 1000,
        "max_migration_steps": 10,
        "max_migration_chain": 1,
        "reserved_paths": [
            "string"
        ],
        "storefront_capabilities_url": "https://example.com/image.jpg",
        "capabilities_timeout_seconds": 1,
        "storefront_revalidate_url": "https://example.com/image.jpg",
        "revalidate_timeout_seconds": 1,
        "revalidate_max_attempts": 1,
        "revalidate_backoff_base_seconds": 1,
        "revalidate_backoff_max_seconds": 10,
        "grid_default_limit": 1,
        "grid_max_limit": 4,
        "text_max_chars": 100,
        "richtext_max_chars": 1000,
        "link_max_chars": 200
    },
    "billing": {
        "due_days": 1,
        "grace_days": 1,
        "claims_honoured": 1,
        "claim_max_pause_days": 1,
        "return_window_days": 1,
        "order_limit_warning_percent": 1,
        "renewal_restart_after_days": 1,
        "over_limit_grace_days": 1,
        "max_fee_intervals": 1,
        "plan_history_kept": 10,
        "cache_seconds": 1,
        "auto_suspend": {
            "enabled": true,
            "after_days": 1,
            "wind_down_days": 1,
            "reactivate_on_payment": true
        },
        "trial": {
            "plan": "string",
            "days": 1,
            "requires_verified_phone": true
        },
        "manual_transfer": {
            "account_name": "Sample name",
            "bank_name": "Sample name",
            "account_number": "string",
            "iban": "string",
            "instapay": "string",
            "wallet_number": "string"
        },
        "shipped_orders": {
            "alert_after_days": 1,
            "auto_deliver_after_days": 1
        }
    },
    "reviews": {
        "max_per_customer_per_day": 1,
        "photo_max_kb": 256,
        "unattached_photo_hours": 1,
        "request_lookback_days": 1
    },
    "pagination": {
        "default_per_page": 1,
        "max_per_page": 10,
        "audit_per_page": 1,
        "media_per_page": 1,
        "storefront_products_per_page": 1,
        "storefront_per_page": 1,
        "storefront_max_per_page": 10,
        "detail_history_limit": 10,
        "dashboard_low_stock_limit": 1,
        "dashboard_recent_orders_limit": 1
    },
    "security": {
        "platform_allowed_cidrs": [
            "string"
        ],
        "signed_url_minutes": 1,
        "allow_list_refusal_log_seconds": 1
    },
    "blueprints": {
        "change_cooldown_days": 1,
        "capability_toggle_per_day": 1
    },
    "roles": {
        "store_presets": [
            {
                "key": "string",
                "permissions": [
                    "products"
                ],
                "name": {
                    "ar": "string",
                    "en": "string"
                }
            }
        ]
    }
}'
```

### سجل الإعدادات

`GET /platform/settings/history` · `platform.settings.history`

```bash
curl -X GET "$BASE_URL/platform/settings/history" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

## المنصة: المهام المجدولة

كل مهمة مجدولة: متى شُغّلت آخر مرة وكيف انتهت، وموعدها التالي، وهل هي متأخرة، وسجل تشغيلها.

### المهام المجدولة

`GET /platform/system/jobs` · `platform.systemJobs.index`

```bash
curl -X GET "$BASE_URL/platform/system/jobs" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```

### سجل تشغيل مهمة مجدولة

`GET /platform/system/jobs/{key}/runs` · `platform.systemJobs.runs`

```bash
curl -X GET "$BASE_URL/platform/system/jobs/${KEY}/runs" \
  -H "Accept: application/json" \
  -H "Accept-Language: $LOCALE" \
  -H "Authorization: Bearer $PLATFORM_TOKEN"
```
