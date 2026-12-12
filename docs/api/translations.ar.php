<?php

/*
| The Arabic of the API documentation's text that comes from the code
| (App\Support\ApiDocs\ArabicTranslation). Each entry is [English, Arabic]:
| when the English in the code changes, the entry is reported as stale by
| `php artisan api-docs:export` and tests/Feature/ApiDocsTest until the
| Arabic is brought in step. Missing entries are written, ready to fill in,
| to storage/app/private/api-docs-missing.ar.php.
|
| tags        group name => [name => Arabic, description => [en, ar]]
| operations  operationId => [summary, description, parameters, body]
| schemas     request schema => [field => [en, ar]]
*/

return [
    'tags' => [
        'Health' => [
            'name' => 'حالة الخدمة',
            'description' => [
                'For load balancers and monitoring: 200 while the database answers. The scheduler\'s last runs and the configuration problems show only with the monitoring token (X-Health-Token); otherwise they read "hidden".',
                'لموازِنات الحمل وأنظمة المراقبة: يعيد 200 ما دامت قاعدة البيانات تستجيب. لا تظهر آخر تشغيلات المُجدوِل ومشكلات الإعداد إلا مع رمز المراقبة (X-Health-Token)؛ وإلا فقيمتها "hidden".',
            ],
        ],
        'Webhooks' => [
            'name' => 'خطافات الويب',
            'description' => [
                'Called by providers\' servers, never by an app: WhatsApp Cloud API delivery statuses and replies (signed with the Meta app\'s secret in X-Hub-Signature-256), and its verification handshake. No store and no sign-in: each item finds its store from the signed reference it carries.',
                'تستدعيها خوادم مزودي الخدمة، ولا يستدعيها أي تطبيق: حالات تسليم رسائل WhatsApp Cloud API والردود عليها (موقَّعة بسر تطبيق Meta في X-Hub-Signature-256)، ومصافحة التحقق. لا متجر ولا تسجيل دخول: كل عنصر يجد متجره من المرجع الموقَّع الذي يحمله.',
            ],
        ],
        'Merchant auth' => [
            'name' => 'مصادقة التاجر',
            'description' => [
                'Store sign-up, sign-in, tokens, password, email verification and two-step sign-in for the merchant dashboard. Signed-in calls take a staff token: `Authorization: Bearer {token}`.',
                'تسجيل المتجر، وتسجيل الدخول، والرموز، وكلمة المرور، والتحقق من البريد الإلكتروني، والتحقق بخطوتين للوحة تحكم التاجر. الطلبات بعد تسجيل الدخول تحمل رمز عضو فريق المتجر: `Authorization: Bearer {token}`.',
            ],
        ],
        'Dashboard: home' => [
            'name' => 'لوحة التحكم: الرئيسية',
            'description' => [
                'The dashboard home screen in one call.',
                'الشاشة الرئيسية للوحة التحكم في طلب واحد.',
            ],
        ],
        'Dashboard: store' => [
            'name' => 'لوحة التحكم: المتجر',
            'description' => [
                'The store\'s own settings, the platform\'s terms, the owner\'s phone and closing the store.',
                'إعدادات المتجر نفسه، وشروط المنصة، وهاتف مالك المتجر، وإغلاق المتجر.',
            ],
        ],
        'Dashboard: team and roles' => [
            'name' => 'لوحة التحكم: الفريق والأدوار',
            'description' => [
                'Team members, store roles, the permissions they are made of, and the store\'s audit log.',
                'أعضاء الفريق، وأدوار المتجر، والصلاحيات المكوِّنة لها، وسجل العمليات الخاص بالمتجر.',
            ],
        ],
        'Dashboard: products and categories' => [
            'name' => 'لوحة التحكم: المنتجات والتصنيفات',
            'description' => [
                'The catalog: products with their variants and stock, categories and the products export.',
                'الكتالوج: المنتجات بأنواعها ومخزونها، والتصنيفات، وتصدير المنتجات.',
            ],
        ],
        'Dashboard: custom fields' => [
            'name' => 'لوحة التحكم: الحقول المخصصة',
            'description' => [
                'Fields the merchant adds to products, customers and orders.',
                'الحقول التي يضيفها التاجر إلى المنتجات والعملاء والطلبات.',
            ],
        ],
        'Dashboard: orders' => [
            'name' => 'لوحة التحكم: الطلبات',
            'description' => [
                'Orders: listing, entering, pricing, status changes, returns, exchanges, money received and refunded, and the orders export.',
                'الطلبات: العرض، والإدخال، والتسعير، وتغيير الحالة، والمرتجعات، والاستبدال، والمبالغ المستلمة والمستردة، وتصدير الطلبات.',
            ],
        ],
        'Dashboard: loyalty' => [
            'name' => 'لوحة التحكم: الولاء',
            'description' => [
                'A customer\'s store credit and points, and referrals.',
                'رصيد المتجر ونقاط العميل، والإحالات.',
            ],
        ],
        'Dashboard: customers' => [
            'name' => 'لوحة التحكم: العملاء',
            'description' => [
                'Customers, their addresses, merging, importing, privacy requests, consent history and the customers export. Customer records are never deleted.',
                'العملاء، وعناوينهم، والدمج، والاستيراد، وطلبات الخصوصية، وسجل الموافقات، وتصدير العملاء. سجلات العملاء لا تُحذف أبدًا.',
            ],
        ],
        'Dashboard: coupons' => [
            'name' => 'لوحة التحكم: الكوبونات',
            'description' => [
                'Discount codes.',
                'رموز الخصم.',
            ],
        ],
        'Dashboard: shipping' => [
            'name' => 'لوحة التحكم: الشحن',
            'description' => [
                'Shipping zones by region of the store\'s country: each zone\'s regions, fee, free shipping, cash on delivery and delivery time; archiving and restoring with a reason. Needs the shipping permission and the shipping_zones capability.',
                'نطاقات الشحن حسب مناطق دولة المتجر: مناطق كل نطاق ورسومه والشحن المجاني والدفع عند الاستلام ومدة التوصيل؛ والأرشفة والاسترجاع مع ذكر السبب. تتطلب صلاحية الشحن وتفعيل قدرة shipping_zones.',
            ],
        ],
        'Dashboard: reviews' => [
            'name' => 'لوحة التحكم: التقييمات',
            'description' => [
                'Product reviews: moderation, replies and reviews the store enters itself.',
                'تقييمات المنتجات: المراجعة والإشراف، والردود، والتقييمات التي يُدخلها المتجر بنفسه.',
            ],
        ],
        'Dashboard: billing' => [
            'name' => 'لوحة التحكم: الفوترة',
            'description' => [
                'The store\'s plan, its invoices, changing plan, and what stays active above a plan\'s limits.',
                'باقة المتجر، وفواتيره، وتغيير الباقة، وما يبقى مفعّلًا فوق حدود الباقة.',
            ],
        ],
        'Storefront: reviews' => [
            'name' => 'واجهة المتجر: التقييمات',
            'description' => [
                'Reading, writing, voting on and reporting product reviews. A shopper writes with a shopper token, a guest with the order\'s tracking token.',
                'قراءة تقييمات المنتجات وكتابتها والتصويت عليها والإبلاغ عنها. يكتب المتسوق برمز المتسوق، ويكتب الزائر برمز تتبّع الطلب.',
            ],
        ],
        'Storefront: store and catalog' => [
            'name' => 'واجهة المتجر: المتجر والكتالوج',
            'description' => [
                'What a storefront needs to show the store: its settings, categories, filters and products. Every storefront call names the store in `X-Store`.',
                'ما تحتاجه واجهة المتجر لعرض المتجر: إعداداته، وتصنيفاته، وعوامل التصفية، ومنتجاته. كل طلب من واجهة المتجر يحدد المتجر في `X-Store`.',
            ],
        ],
        'Storefront: checkout and orders' => [
            'name' => 'واجهة المتجر: إتمام الشراء والطلبات',
            'description' => [
                'The regions a shopper can ship to with their fees, pricing a cart, placing an order, following it, and unsubscribing from marketing messages.',
                'المناطق التي يمكن للمتسوق الشحن إليها مع رسومها، وتسعير السلة، وإنشاء الطلب، ومتابعته، وإلغاء الاشتراك في الرسائل التسويقية.',
            ],
        ],
        'Storefront: shopper sign-in' => [
            'name' => 'واجهة المتجر: تسجيل دخول المتسوق',
            'description' => [
                'Verification codes, shopper accounts, sign-in and passwords. Sign-in hands back a shopper token.',
                'رموز التحقق، وحسابات المتسوقين، وتسجيل الدخول، وكلمات المرور. يعيد تسجيل الدخول رمز المتسوق.',
            ],
        ],
        'Storefront: shopper account' => [
            'name' => 'واجهة المتجر: حساب المتسوق',
            'description' => [
                'The signed-in shopper\'s profile, orders, addresses, store credit and points. Needs a shopper token.',
                'ملف المتسوق المسجَّل دخوله، وطلباته، وعناوينه، ورصيد المتجر، والنقاط. يتطلب رمز المتسوق.',
            ],
        ],
        'Platform: public' => [
            'name' => 'المنصة: عام',
            'description' => [
                'Public data for the sign-up and pricing pages: store kinds, slug availability, the terms and the plans. No store and no sign-in.',
                'بيانات عامة لصفحتي التسجيل والأسعار: أنواع المتاجر، وتوفر المعرّف النصي، والشروط، والباقات. بلا متجر وبلا تسجيل دخول.',
            ],
        ],
        'Platform: auth' => [
            'name' => 'المنصة: المصادقة',
            'description' => [
                'The platform administrators\' sign-in, profile, password and two-step sign-in. Signed-in calls take an administrator token.',
                'تسجيل دخول مديري المنصة، وملفهم، وكلمة المرور، والتحقق بخطوتين. الطلبات بعد تسجيل الدخول تحمل رمز المدير.',
            ],
        ],
        'Platform: store billing' => [
            'name' => 'المنصة: فوترة المتاجر',
            'description' => [
                'A store\'s subscription and invoices, as the platform sees them: payments, reversals, voiding and billing runs.',
                'اشتراك المتجر وفواتيره كما تراها المنصة: المدفوعات، والعكس، والإلغاء، ودورات الفوترة.',
            ],
        ],
        'Platform: stores' => [
            'name' => 'المنصة: المتاجر',
            'description' => [
                'Every store on the platform: details, status, plan, owner, closing, overrides and add-ons, and the stores report.',
                'كل متجر على المنصة: التفاصيل، والحالة، والباقة، والمالك، والإغلاق، والاستثناءات والإضافات، وتقرير المتاجر.',
            ],
        ],
        'Platform: plans and add-ons' => [
            'name' => 'المنصة: الباقات والإضافات',
            'description' => [
                'The plans and add-ons the platform sells, and the entitlement keys a plan can set.',
                'الباقات والإضافات التي تبيعها المنصة، ومفاتيح الميزات التي يمكن للباقة تحديدها.',
            ],
        ],
        'Platform: regions' => [
            'name' => 'المنصة: المناطق',
            'description' => [
                'The regions of every country (ISO 3166-2), kept by the platform and never by a store: adding, renaming, archiving and restoring with a reason, each change recorded; and the couriers\' own codes for them, confirmed or rejected. Needs the geo permission.',
                'مناطق كل دولة (ISO 3166-2)، تحتفظ بها المنصة ولا يعدّلها أي متجر: الإضافة وتعديل الاسم والأرشفة والاسترجاع مع ذكر السبب، ويُسجَّل كل تغيير؛ ورموز شركات الشحن الخاصة بها، بتأكيدها أو رفضها. تتطلب صلاحية geo.',
            ],
        ],
        'Platform: administrators and roles' => [
            'name' => 'المنصة: المديرون والأدوار',
            'description' => [
                'Platform administrators, their roles and permissions, and the platform\'s audit log.',
                'مديرو المنصة، وأدوارهم وصلاحياتهم، وسجل العمليات الخاص بالمنصة.',
            ],
        ],
        'Platform: scheduled jobs' => [
            'name' => 'المنصة: المهام المجدولة',
            'description' => [
                'Every scheduled job: when it last ran and how it ended, when it is next due, whether it is overdue, and its runs.',
                'كل مهمة مجدولة: متى شُغّلت آخر مرة وكيف انتهت، وموعدها التالي، وهل هي متأخرة، وسجل تشغيلها.',
            ],
        ],
        'Platform: settings' => [
            'name' => 'المنصة: الإعدادات',
            'description' => [
                'The platform\'s settings (every limit and default is one), their history, and the permissions new stores\' ready-made roles are made of.',
                'إعدادات المنصة (كل حد وكل قيمة افتراضية إعدادٌ منها)، وسجل تغييراتها، والصلاحيات المكوِّنة للأدوار الجاهزة في المتاجر الجديدة.',
            ],
        ],
        'Dashboard: media library' => [
            'name' => 'لوحة التحكم: مكتبة الوسائط',
            'description' => [
                'Image uploads and the store\'s media library: every image gets an id that themes point at, alt text in both languages, archiving. Nothing is deleted.',
                'رفع الصور ومكتبة وسائط المتجر: لكل صورة معرّف تشير إليه الثيمات، ونص بديل باللغتين، وأرشفة. لا يُحذف شيء.',
            ],
        ],
        'Dashboard: design' => [
            'name' => 'لوحة التحكم: التصميم',
            'description' => [
                'The template catalogue (filters, the store\'s licence state, previewing a template with the store\'s own content before adding it), buying paid templates and their licences (the store owner), the store\'s theme library (add, duplicate, rename, publish, archive, restore), theme settings and page templates with their alternates (drafts, saved and published as revisions, rolled back), preview tokens, free-form pages, and the cache-refresh notifications sent to the storefront.',
                'معرض القوالب (التصفية، وحالة ترخيص المتجر، ومعاينة القالب بمحتوى المتجر نفسه قبل إضافته)، وشراء القوالب المدفوعة وتراخيصها (لصاحب المتجر)، ومكتبة ثيمات المتجر (إضافة ونسخ وإعادة تسمية ونشر وأرشفة واسترجاع)، وإعدادات الثيم وقوالب الصفحات وبدائلها (مسودات تُحفظ وتُنشر كمراجعات ويمكن الرجوع إليها)، ورموز المعاينة، والصفحات الحرة، وإشعارات التحديث المرسلة إلى واجهة المتجر.',
            ],
        ],
        'Storefront: theme' => [
            'name' => 'واجهة المتجر: الثيم',
            'description' => [
                'The published theme the storefront renders every page with (template, version, settings, header and footer, revision numbers), a path rendered with its page template and everything it points at in one answer, and free-form pages. With `X-Preview-Token`, a theme\'s drafts instead, or a catalogue template\'s defaults with the store\'s own content before it is added (never cached or indexed).',
                'الثيم المنشور الذي تعرض به واجهة المتجر كل صفحة (القالب والنسخة والإعدادات والرأس والتذييل وأرقام المراجعات)، وعرض مسار بقالب صفحته ومعه كل ما يشير إليه في رد واحد، والصفحات الحرة. ومع `X-Preview-Token` تُعرض مسودات الثيم بدلًا من ذلك، أو القيم الافتراضية لقالب من المعرض مع محتوى المتجر نفسه قبل إضافته (لا يُخزَّن مؤقتًا ولا يُفهرس أبدًا).',
            ],
        ],
        'Platform: themes' => [
            'name' => 'المنصة: القوالب',
            'description' => [
                'The template catalogue: templates, prices and states, versions (manifests checked against the canonical JSON Schema), releasing after the storefront compatibility check, and withdrawing; the stores using each template; and the platform\'s own images for the catalogue. Every change of a price, a state or the images is recorded, price and state with a reason.',
                'معرض القوالب: القوالب وأسعارها وحالاتها، والنسخ (تُفحص ملفات تعريفها بمخطط JSON المعتمد)، وإصدارها بعد فحص توافق واجهة المتجر، وسحبها؛ والمتاجر التي تستخدم كل قالب؛ وصور المنصة الخاصة بالمعرض. يُسجَّل كل تغيير في السعر أو الحالة أو الصور، والسعر والحالة مع سبب.',
            ],
        ],
        'Platform: storefront notifications' => [
            'name' => 'المنصة: إشعارات واجهة المتجر',
            'description' => [
                'A store\'s cache-refresh notifications to its storefront, how their delivery went, and sending a failed one again (recorded with the administrator who asked); and the store preview tokens, with revoking one (recorded with the administrator and the reason).',
                'إشعارات تحديث التخزين المؤقت التي يرسلها المتجر إلى واجهته، وكيف جرى تسليمها، وإعادة إرسال ما فشل منها (ويُسجَّل المسؤول الذي طلب ذلك)؛ ورموز معاينة المتجر، مع إلغاء أحدها (ويُسجَّل المسؤول والسبب).',
            ],
        ],
        'Platform: template licences' => [
            'name' => 'المنصة: تراخيص القوالب',
            'description' => [
                'Licences of paid templates across stores and in one store: granting, refunding (within the refund period, recorded on the purchase invoice), revoking, transferring between stores and cancelling an unpaid request, each with a reason and recorded; and the sales and use report per template.',
                'تراخيص القوالب المدفوعة في كل المتاجر وفي متجر واحد: المنح، والاسترداد (خلال مدة الاسترداد، ويُسجَّل على فاتورة الشراء)، والسحب، والنقل بين المتاجر، وإلغاء طلب لم يُدفع، كلٌّ منها بسبب مكتوب ومسجَّل؛ وتقرير المبيعات والاستخدام لكل قالب.',
            ],
        ],
    ],
    'operations' => [
        'webhooks.whatsappWebhook.verify' => [
            'summary' => [
                'WhatsApp webhook: verification handshake',
                'خطاف واتساب: مصافحة التحقق',
            ],
            'description' => [
                'Meta\'s servers only, when the webhook is set up: with hub.mode
"subscribe" and the configured verify token (WHATSAPP_WEBHOOK_VERIFY_TOKEN),
the answer is hub.challenge as plain text. A wrong token is 403 and recorded.',
                'لخوادم Meta وحدها، عند إعداد الخطاف: مع hub.mode بقيمة "subscribe" ورمز التحقق المُعَدّ (WHATSAPP_WEBHOOK_VERIFY_TOKEN) يكون الرد قيمة hub.challenge نصًا عاديًا. والرمز الخاطئ يعيد 403 ويُسجَّل.',
            ],
        ],
        'webhooks.whatsappWebhook.receive' => [
            'summary' => [
                'WhatsApp webhook: status updates and replies',
                'خطاف واتساب: تحديثات الحالة والردود',
            ],
            'description' => [
                'Meta\'s servers only. The raw body must carry a valid X-Hub-Signature-256
(HMAC-SHA256 with the Meta app\'s secret, WHATSAPP_APP_SECRET); otherwise 401,
recorded. Each item finds its store from the signed reference it carries:
delivery statuses move a message\'s delivery_status forward only, a button
reply is recorded once and handed to its purpose\'s handler (only when it
answers a message sent to that same number), and free text gets one
automatic answer. Each item is processed on its own: a refused or failed
item is recorded and the call still answers 200, so Meta does not send
the batch again. Not refused for the NUL character (it is stripped).
Limit: limits.messaging_webhook (600) a minute per address.',
                'لخوادم Meta وحدها. يجب أن يحمل الجسم الخام توقيع X-Hub-Signature-256 صحيحًا (HMAC-SHA256 بسر تطبيق Meta، WHATSAPP_APP_SECRET)؛ وإلا 401 مع التسجيل. كل عنصر يجد متجره من المرجع الموقَّع الذي يحمله: حالات التسليم تنقل delivery_status للرسالة إلى الأمام فقط، والرد بزر يُسجَّل مرة واحدة ويُسلَّم إلى معالج غرضه (فقط إذا كان يجيب عن رسالة أُرسلت إلى الرقم نفسه)، والنص الحر يتلقى ردًا آليًا واحدًا. كل عنصر يُعالَج وحده: العنصر المرفوض أو الذي فشلت معالجته يُسجَّل ويبقى رد الطلب 200، حتى لا تعيد Meta إرسال الدفعة. لا يُرفض الطلب بسبب المحرف NUL (يُحذف). الحد: limits.messaging_webhook (600) في الدقيقة لكل عنوان.',
            ],
        ],
        'admin.billing.show' => [
            'summary' => [
                'The store\'s plan and usage',
                'باقة المتجر واستخدامها',
            ],
            'description' => [
                'The store\'s own view: its plan, what that gives, how much of it
is used, and what it owes. (Dashboard, every team member: the UI
locks itself from this.)',
                'عرض المتجر لنفسه: باقته، وما تمنحه، ومقدار المستخدم منها، وما عليه من مستحقات. (لوحة التحكم، لكل أعضاء الفريق: تعتمد الواجهة على هذا لقفل نفسها.)',
            ],
        ],
        'admin.billing.invoices' => [
            'summary' => [
                'List the store\'s invoices',
                'عرض فواتير المتجر',
            ],
            'parameters' => [
                'status' => [
                    'open | partly_paid | paid | void',
                    'open | partly_paid | paid | void',
                ],
            ],
        ],
        'admin.billing.invoice' => [
            'summary' => [
                'Show an invoice',
                'عرض فاتورة',
            ],
        ],
        'admin.billing.claim' => [
            'summary' => [
                'Report an invoice as paid',
                'الإبلاغ عن سداد فاتورة',
            ],
            'description' => [
                '"I transferred it": the platform is told, and confirms it by hand.',
                '"حوّلت المبلغ": تُبلَّغ المنصة، وتؤكد ذلك يدويًا.',
            ],
            'body' => [
                'reference' => [
                    'The transfer\'s reference number, or the sender\'s name/number.',
                    'الرقم المرجعي للتحويل، أو اسم المُرسِل أو رقمه.',
                ],
                'amount' => [
                    'What the merchant says they sent, in minor units (optional; 0 or absent = not stated).',
                    'المبلغ الذي يقول التاجر إنه أرسله، بأصغر وحدة للعملة (اختياري؛ 0 أو عدم الإرسال = غير محدد).',
                ],
            ],
        ],
        'admin.billing.previewChange' => [
            'summary' => [
                'Preview a plan change',
                'معاينة تغيير الباقة',
            ],
            'description' => [
                'What changing to a plan would cost and when it would happen.',
                'تكلفة الانتقال إلى باقة وموعد حدوثه.',
            ],
            'parameters' => [
                'plan' => [
                    'The key of an active, public plan.',
                    'مفتاح باقة مفعّلة وعامة.',
                ],
            ],
        ],
        'admin.billing.change' => [
            'summary' => [
                'Change plan',
                'تغيير الباقة',
            ],
            'description' => [
                'Change plan. An upgrade comes back with an invoice and starts when
that is paid; a downgrade waits for the time already paid for.',
                'تغيير الباقة. الترقية تعود بفاتورة وتبدأ عند سدادها؛ أما التخفيض فينتظر انتهاء المدة المدفوعة سلفًا.',
            ],
            'body' => [
                'plan' => [
                    'The key of an active, public plan.',
                    'مفتاح باقة مفعّلة وعامة.',
                ],
            ],
        ],
        'admin.billing.cancelChange' => [
            'summary' => [
                'Cancel a scheduled plan change',
                'إلغاء تغيير باقة مجدول',
            ],
        ],
        'admin.overLimit.show' => [
            'summary' => [
                'What is above the plan\'s limits',
                'ما يتجاوز حدود الباقة',
            ],
            'description' => [
                'Each limit the store is above, until when, what stays active, and the
last 100 changes.',
                'كل حد يتجاوزه المتجر، وحتى متى، وما يبقى مفعّلًا، وآخر 100 تغيير.',
            ],
        ],
        'admin.overLimit.keep' => [
            'summary' => [
                'Choose what stays active',
                'اختيار ما يبقى مفعّلًا',
            ],
            'description' => [
                'The products and team members to keep active ({products?: [ids],
staff?: [ids]}); the rest above the limit is held back.',
                'المنتجات وأعضاء الفريق الذين يبقون مفعّلين ({products?: [ids], staff?: [ids]})؛ ويُوقَف الباقي مما يتجاوز الحد.',
            ],
        ],
        'admin.coupon.index' => [
            'summary' => [
                'List coupons',
                'عرض الكوبونات',
            ],
            'description' => [
                'Archived coupons are left out unless asked for (?archived=only or include).',
                'تُستبعد الكوبونات المؤرشفة ما لم تُطلب (?archived=only أو include).',
            ],
            'parameters' => [
                'archived' => [
                    'exclude (default) · only · include',
                    'exclude (الافتراضي) · only · include',
                ],
            ],
        ],
        'admin.coupon.store' => [
            'summary' => [
                'Create a coupon',
                'إنشاء كوبون',
            ],
            'body' => [
                'code' => [
                    'Letters, digits, _ and -; stored in capitals.',
                    'حروف وأرقام و_ و-؛ يُخزَّن بالأحرف الكبيرة.',
                ],
                'type' => [
                    'percent or fixed.',
                    'percent أو fixed.',
                ],
                'value' => [
                    'percent: 1-100 · fixed: an amount in minor units.',
                    'percent: من 1 إلى 100 · fixed: مبلغ بأصغر وحدة للعملة.',
                ],
                'min_subtotal_amount' => [
                    'The smallest subtotal it applies to, in minor units.',
                    'أقل مجموع فرعي يُطبَّق عليه، بأصغر وحدة للعملة.',
                ],
                'max_uses' => [
                    'How many times it can be used in all.',
                    'عدد مرات استخدامه الإجمالي.',
                ],
                'max_uses_per_customer' => [
                    'How many times one customer can use it; 0 = no limit.',
                    'عدد مرات استخدامه للعميل الواحد؛ 0 = بلا حد.',
                ],
                'first_order_only' => [
                    'Only on a customer\'s first order.',
                    'على الطلب الأول للعميل فقط.',
                ],
                'starts_at' => [
                    'On the store\'s clock unless it carries an offset.',
                    'بتوقيت المتجر ما لم يتضمن فرق توقيت.',
                ],
                'ends_at' => [
                    'On the store\'s clock; a bare date lasts the whole day.',
                    'بتوقيت المتجر؛ التاريخ وحده يسري طوال اليوم.',
                ],
            ],
        ],
        'admin.coupon.update' => [
            'summary' => [
                'Update a coupon',
                'تعديل كوبون',
            ],
            'body' => [
                'code' => [
                    'Letters, digits, _ and -; stored in capitals.',
                    'حروف وأرقام و_ و-؛ يُخزَّن بالأحرف الكبيرة.',
                ],
                'type' => [
                    'percent or fixed.',
                    'percent أو fixed.',
                ],
                'value' => [
                    'percent: 1-100 · fixed: an amount in minor units.',
                    'percent: من 1 إلى 100 · fixed: مبلغ بأصغر وحدة للعملة.',
                ],
                'min_subtotal_amount' => [
                    'The smallest subtotal it applies to, in minor units.',
                    'أقل مجموع فرعي يُطبَّق عليه، بأصغر وحدة للعملة.',
                ],
                'max_uses' => [
                    'How many times it can be used in all.',
                    'عدد مرات استخدامه الإجمالي.',
                ],
                'max_uses_per_customer' => [
                    'How many times one customer can use it; 0 = no limit.',
                    'عدد مرات استخدامه للعميل الواحد؛ 0 = بلا حد.',
                ],
                'first_order_only' => [
                    'Only on a customer\'s first order.',
                    'على الطلب الأول للعميل فقط.',
                ],
                'starts_at' => [
                    'On the store\'s clock unless it carries an offset.',
                    'بتوقيت المتجر ما لم يتضمن فرق توقيت.',
                ],
                'ends_at' => [
                    'On the store\'s clock; a bare date lasts the whole day.',
                    'بتوقيت المتجر؛ التاريخ وحده يسري طوال اليوم.',
                ],
            ],
        ],
        'admin.coupon.destroy' => [
            'summary' => [
                'Archive a coupon',
                'أرشفة كوبون',
            ],
            'description' => [
                'Coupons are archived, never deleted (decision D-07): the code stops
working, leaves the list (?archived=only shows it) and stays reserved
for ever, and its past uses still count for every customer. Archiving
an archived coupon changes nothing.',
                'تُؤرشف الكوبونات ولا تُحذف أبدًا (القرار D-07): يتوقف الرمز عن العمل، ويخرج من القائمة (يظهره ?archived=only)، ويبقى محجوزًا إلى الأبد، وتظل مرات استخدامه السابقة محسوبة لكل عميل. وأرشفة كوبون مؤرشف لا تغيّر شيئًا.',
            ],
        ],
        'admin.customField.index' => [
            'summary' => [
                'List custom fields',
                'عرض الحقول المخصصة',
            ],
        ],
        'admin.customField.store' => [
            'summary' => [
                'Create a custom field',
                'إنشاء حقل مخصص',
            ],
        ],
        'admin.customField.update' => [
            'summary' => [
                'Update a custom field',
                'تعديل حقل مخصص',
            ],
            'body' => [
                'label' => [
                    'The field\'s name: {ar, en}.',
                    'اسم الحقل: {ar, en}.',
                ],
                'placeholder' => [
                    '{ar, en}',
                    '{ar, en}',
                ],
                'help_text' => [
                    '{ar, en}',
                    '{ar, en}',
                ],
                'group' => [
                    'The heading it is shown under: {ar, en}.',
                    'العنوان الذي يُعرض الحقل تحته: {ar, en}.',
                ],
                'default_value' => [
                    'Must be valid for the field\'s type, rules and options.',
                    'يجب أن تكون صالحة لنوع الحقل وقواعده وخياراته.',
                ],
                'is_filterable' => [
                    'Only for types that can be filtered on.',
                    'فقط للأنواع التي يمكن التصفية بها.',
                ],
                'rules' => [
                    'The limits the field\'s type supports (min, max, max_length ...).',
                    'الحدود التي يدعمها نوع الحقل (min، max، max_length ...).',
                ],
                'category_ids' => [
                    'Product fields only: the categories it applies to.',
                    'لحقول المنتجات فقط: التصنيفات التي ينطبق عليها.',
                ],
                'options' => [
                    'Types with options: [{value, label: {ar, en}}]. An option in use cannot be removed.',
                    'للأنواع ذات الخيارات: [{value, label: {ar, en}}]. لا يمكن إزالة خيار مستخدم.',
                ],
                'confirm_existing_violations' => [
                    'true: save new rules or "required" even though stored values break them (409 rules_violated_by_existing otherwise).',
                    'true: يحفظ القواعد الجديدة أو "إلزامي" رغم أن قيمًا مخزنة تخالفها (وإلا 409 rules_violated_by_existing).',
                ],
            ],
        ],
        'admin.customField.destroy' => [
            'summary' => [
                'Archive a custom field',
                'أرشفة حقل مخصص',
            ],
            'description' => [
                'The field disappears from forms and filters, but the values stored on
products, customers and orders stay as they are and it can be restored.
A field is never deleted for good, for any type: "?force=1" is refused
(422 custom_field_purge_not_allowed) and nothing is changed.',
                'يختفي الحقل من النماذج وعوامل التصفية، لكن القيم المخزنة على المنتجات والعملاء والطلبات تبقى كما هي، ويمكن استعادته.
لا يُحذف أي حقل نهائيًا أيًّا كان نوعه: يُرفض "?force=1" (422 custom_field_purge_not_allowed) ولا يتغير شيء.',
            ],
            'parameters' => [
                'force' => [
                    'Refused when 1 (422 custom_field_purge_not_allowed): a field is only ever archived, never deleted for good.',
                    'يُرفض إذا كانت قيمته 1 (422 custom_field_purge_not_allowed): الحقل يُؤرشف فقط ولا يُحذف نهائيًا أبدًا.',
                ],
                'reason' => [
                    'Optional: why it is archived (kept in its history).',
                    'اختياري: سبب الأرشفة (يُحفظ في سجله).',
                ],
            ],
        ],
        'admin.customField.restore' => [
            'summary' => [
                'Restore an archived custom field',
                'استعادة حقل مخصص مؤرشف',
            ],
            'description' => [
                'The values stored on products and customers are checked against the
field\'s rules as they are now: 409 rules_violated_by_existing with the
counts (violations.rules, violations.required_missing for a required
field\'s rows with no value) and, for product fields, missing_filter (the
product list that finds them), unless confirm_existing_violations is
true; a confirmed restore keeps the counts on its history.',
                'تُفحص القيم المخزنة على المنتجات والعملاء وفق قواعد الحقل الحالية: 409 rules_violated_by_existing مع الأعداد (violations.rules، وviolations.required_missing لصفوف الحقل الإلزامي التي بلا قيمة)، ومع missing_filter لحقول المنتجات (قائمة المنتجات التي تعرضها)، ما لم تكن confirm_existing_violations بقيمة true؛ والاستعادة المؤكَّدة تحفظ الأعداد في سجله.',
            ],
            'body' => [
                'reason' => [
                    'Optional: why it is brought back (kept in its history).',
                    'اختياري: سبب الاستعادة (يُحفظ في سجله).',
                ],
                'confirm_existing_violations' => [
                    'true: restore even though stored values break its rules or, for a required field, rows have no value (409 rules_violated_by_existing otherwise).',
                    'true: يستعيد الحقل رغم أن قيمًا مخزنة تخالف قواعده أو، للحقل الإلزامي، رغم وجود صفوف بلا قيمة (وإلا 409 rules_violated_by_existing).',
                ],
            ],
        ],
        'admin.customField.history' => [
            'summary' => [
                'A custom field\'s history',
                'سجل حقل مخصص',
            ],
            'description' => [
                'Every creation, change, archive and restore, newest first: who (the
merchant, or the system for the plan\'s limit), when and why.',
                'كل إنشاء وتعديل وأرشفة واستعادة، الأحدث أولًا: من قام به (التاجر، أو النظام بسبب حد الباقة)، ومتى، ولماذا.',
            ],
        ],
        'admin.customer.index' => [
            'summary' => [
                'List customers',
                'عرض العملاء',
            ],
            'parameters' => [
                'archived' => [
                    'Archived customers (erase requests) are left out unless asked for: exclude | include | only.',
                    'العملاء المؤرشفون (طلبات المسح) يُستبعدون ما لم يُطلبوا: exclude | include | only.',
                ],
            ],
        ],
        'admin.customer.store' => [
            'summary' => [
                'Add a customer',
                'إضافة عميل',
            ],
            'description' => [
                'A customer the merchant already knows, before any order exists.',
                'عميل يعرفه التاجر مسبقًا، قبل وجود أي طلب.',
            ],
        ],
        'admin.customer.import' => [
            'summary' => [
                'Import customers',
                'استيراد العملاء',
            ],
            'description' => [
                "Bring in a customer list from a spreadsheet (see CustomerImporter).\n\nA real import keeps the file on the private disk (never deleted),\nrecords it (GET /admin/customers/import-files, and the audit log) and\nanswers with file: {id, status: kept, url, expires_at}, a signed link\nto it that works for security.signed_url_minutes (a new one: POST\n/admin/customers/import-files/{id}/link). A dry run keeps nothing\n(status dry_run); a file the disk refused is storage_failed (the import\nitself stands). id, url and expires_at are null unless kept.",
                "جلب قائمة عملاء من جدول بيانات (انظر CustomerImporter).\n\nالاستيراد الفعلي يحفظ الملف على القرص الخاص (ولا يُحذف أبدًا)، ويسجّله\n(GET /admin/customers/import-files، وفي سجل المراجعة)، ويعيد\nfile: {id, status: kept, url, expires_at}، وهو رابط موقّع إلى الملف يعمل\nطوال security.signed_url_minutes (ورابط جديد عبر POST\n/admin/customers/import-files/{id}/link). أما التجربة (dry run) فلا تحفظ شيئًا\n(status dry_run)، والملف الذي رفضه القرص حالته storage_failed (ويبقى\nالاستيراد نفسه قائمًا). وقيم id و url و expires_at تكون null ما لم يُحفظ الملف.",
            ],
        ],
        'admin.customerImportFile.index' => [
            'summary' => [
                'List kept import files',
                'عرض ملفات الاستيراد المحفوظة',
            ],
            'description' => [
                'The spreadsheets the store\'s real customer imports kept, newest first.',
                'جداول البيانات التي احتفظت بها عمليات استيراد العملاء الفعلية في المتجر، الأحدث أولًا.',
            ],
        ],
        'admin.customerImportFile.link' => [
            'summary' => [
                'Get a new link to a kept import file',
                'الحصول على رابط جديد لملف استيراد محفوظ',
            ],
            'description' => [
                "A fresh signed link to the file, {url, expires_at}, working for\nsecurity.signed_url_minutes. Recorded in the audit log: it hands\ncustomers' personal data out.",
                "رابط موقّع جديد إلى الملف، {url, expires_at}، يعمل طوال\nsecurity.signed_url_minutes. ويُسجَّل في سجل المراجعة لأنه يُسلِّم\nبيانات العملاء الشخصية.",
            ],
        ],
        'admin.customer.show' => [
            'summary' => [
                'Show a customer',
                'عرض عميل',
            ],
        ],
        'admin.customer.update' => [
            'summary' => [
                'Update a customer',
                'تحديث عميل',
            ],
            'description' => [
                'The phone number is the customer\'s identity and cannot be edited;
two records for one person are joined with "merge".',
                'رقم الهاتف هو هوية العميل ولا يمكن تعديله؛ ويُدمج سجلان لشخص واحد عبر "merge".',
            ],
        ],
        'admin.customer.merge' => [
            'summary' => [
                'Merge two customer records',
                'دمج سجلَّي عميل',
            ],
            'description' => [
                'Join another record of the same person into this one. This record
keeps its own details; the other\'s orders, addresses and tags move
over, its details fill any gaps. It is kept, archived as merged
(merged_into_id points here), and read-only from then on.',
                'ضم سجل آخر للشخص نفسه إلى هذا السجل. يحتفظ هذا السجل ببياناته الخاصة؛ وتنتقل إليه طلبات السجل الآخر وعناوينه ووسومه، وتملأ بياناته أي نقص. ويُحتفظ بالسجل الآخر مؤرشفًا بحالة مدموج (يشير merged_into_id إلى هذا السجل)، ويصبح للقراءة فقط منذ ذلك الحين.',
            ],
        ],
        'admin.customer.unarchive' => [
            'summary' => [
                'Bring an archived customer back',
                'إعادة عميل مؤرشف',
            ],
            'description' => [
                'A customer archived for an erase request is back in the lists, with the
reason recorded (customer_status_changes, event unarchived). Marketing
stays off, and only the customer can switch it on again (D-30). A merged
record stays merged.',
                'يعود عميل أُرشف بسبب طلب محو إلى القوائم، مع تسجيل السبب (customer_status_changes، الحدث unarchived). وتبقى الرسائل التسويقية متوقفة، ولا يعيد تفعيلها إلا العميل نفسه (D-30). ويبقى السجل المدموج مدموجًا.',
            ],
        ],
        'admin.customer.history' => [
            'summary' => [
                'A customer\'s history',
                'سجل تغييرات العميل',
            ],
            'description' => [
                'Every change of the customer record, newest first: status, trust,
archive and un-archive, merge, marketing lock and details (from, to,
who, why).',
                'كل تغيير في سجل العميل، الأحدث أولًا: الحالة، والثقة، والأرشفة والإعادة منها، والدمج، وقفل التسويق، والبيانات (من، إلى، من قام به، ولماذا).',
            ],
        ],
        'admin.customerAddress.store' => [
            'summary' => [
                'Add a customer address',
                'إضافة عنوان للعميل',
            ],
            'body' => [
                'label' => [
                    'A name for the address (Home, Work ...).',
                    'اسم للعنوان (المنزل، العمل ...).',
                ],
                'is_default' => [
                    'Make it the default address (the first address always is).',
                    'جعله العنوان الافتراضي (أول عنوان يكون كذلك دائمًا).',
                ],
                'region' => [
                    'A region code of the store country (GET /storefront/shipping/regions), or unknown.',
                    'رمز منطقة من دولة المتجر (GET /storefront/shipping/regions)، أو unknown.',
                ],
            ],
        ],
        'admin.customerAddress.index' => [
            'summary' => [
                'A customer\'s addresses',
                'عناوين العميل',
            ],
        ],
        'admin.customerAddress.update' => [
            'summary' => [
                'Update a customer address',
                'تحديث عنوان العميل',
            ],
            'body' => [
                'label' => [
                    'A name for the address (Home, Work ...).',
                    'اسم للعنوان (المنزل، العمل ...).',
                ],
                'is_default' => [
                    'Make it the default address (the first address always is).',
                    'جعله العنوان الافتراضي (أول عنوان يكون كذلك دائمًا).',
                ],
                'region' => [
                    'A region code of the store country (GET /storefront/shipping/regions), or unknown.',
                    'رمز منطقة من دولة المتجر (GET /storefront/shipping/regions)، أو unknown.',
                ],
            ],
        ],
        'admin.customerAddress.destroy' => [
            'summary' => [
                'Remove a customer address',
                'إزالة عنوان العميل',
            ],
            'description' => [
                'Out of the address book; kept, archived, with who removed it
(customer data is never deleted).',
                'يُزال من دفتر العناوين؛ ويُحتفظ به مؤرشفًا مع بيان من أزاله (بيانات العملاء لا تُحذف أبدًا).',
            ],
        ],
        'admin.customerPrivacy.index' => [
            'summary' => [
                'List privacy requests',
                'عرض طلبات الخصوصية',
            ],
            'description' => [
                'The store\'s requests, open ones first by default (status filter).',
                'طلبات المتجر، والمفتوحة منها أولًا افتراضيًا (مرشح status).',
            ],
        ],
        'admin.customerPrivacy.forCustomer' => [
            'summary' => [
                'A customer\'s privacy requests',
                'طلبات الخصوصية الخاصة بالعميل',
            ],
        ],
        'admin.customerPrivacy.store' => [
            'summary' => [
                'Record a privacy request',
                'تسجيل طلب خصوصية',
            ],
        ],
        'admin.customerPrivacy.handle' => [
            'summary' => [
                'Handle a privacy request',
                'معالجة طلب خصوصية',
            ],
            'description' => [
                'Mark a request handled, doing what it asks. Nothing is deleted.',
                'تعليم الطلب بأنه عولج، مع تنفيذ ما يطلبه. لا يُحذف أي شيء.',
            ],
        ],
        'admin.customerPrivacy.consentHistory' => [
            'summary' => [
                'A customer\'s consent history',
                'سجل موافقات العميل',
            ],
            'description' => [
                'Every change of the customer\'s marketing consent, newest first.',
                'كل تغيير في موافقة العميل على التسويق، الأحدث أولًا.',
            ],
        ],
        'admin.customerPrivacy.export' => [
            'summary' => [
                'Export a customer\'s data',
                'تصدير بيانات العميل',
            ],
            'description' => [
                'Everything stored about the customer (an access request), as JSON.
Recorded in the audit log: it hands personal data out.',
                'كل ما هو مخزّن عن العميل (طلب اطلاع)، بصيغة JSON.
يُسجَّل في سجل العمليات: لأنه يُخرج بيانات شخصية.',
            ],
        ],
        'admin.customerExport' => [
            'summary' => [
                'Export customers (CSV)',
                'تصدير العملاء (CSV)',
            ],
        ],
        'admin.dashboard' => [
            'summary' => [
                'Dashboard home',
                'الصفحة الرئيسية للوحة التحكم',
            ],
            'description' => [
                'Everything the dashboard home screen shows, in one call.

Revenue counts orders that are not cancelled or returned.',
                'كل ما تعرضه الشاشة الرئيسية للوحة التحكم، في طلب واحد.

تُحتسب الإيرادات من الطلبات غير الملغاة وغير المرتجعة.',
            ],
        ],
        'admin.customerLedger.credit' => [
            'summary' => [
                'A customer\'s store credit',
                'رصيد المتجر الخاص بالعميل',
            ],
        ],
        'admin.customerLedger.adjustCredit' => [
            'summary' => [
                'Adjust a customer\'s store credit',
                'تعديل رصيد المتجر الخاص بالعميل',
            ],
            'body' => [
                'amount' => [
                    'Minor units. Positive adds, negative removes.',
                    'بأصغر وحدة للعملة. القيمة الموجبة تضيف، والسالبة تخصم.',
                ],
                'note' => [
                    'Shown to the customer on their statement.',
                    'تظهر للعميل في كشف حسابه.',
                ],
            ],
        ],
        'admin.customerLedger.points' => [
            'summary' => [
                'A customer\'s points',
                'نقاط العميل',
            ],
        ],
        'admin.customerLedger.adjustPoints' => [
            'summary' => [
                'Adjust a customer\'s points',
                'تعديل نقاط العميل',
            ],
        ],
        'admin.referral.index' => [
            'summary' => [
                'List referrals',
                'عرض الإحالات',
            ],
            'description' => [
                'Every referral, kept whatever happened to it, with its history (who
changed its status, when and why), oldest first.',
                'كل الإحالات محفوظة أيًّا كان ما حدث لها، مع سجلها (من غيّر حالتها ومتى ولماذا)، الأقدم أولًا.',
            ],
        ],
        'admin.order.index' => [
            'summary' => [
                'List orders',
                'عرض الطلبات',
            ],
            'parameters' => [
                'needs_closing' => [
                    'Out for delivery longer than expected: the merchant should close them.',
                    'طلبات خرجت للتوصيل منذ مدة أطول من المتوقع: ينبغي للتاجر إغلاقها.',
                ],
                'refund_status' => [
                    'none | due | partly_refunded | refunded',
                    'none | due | partly_refunded | refunded',
                ],
                'refund_overdue' => [
                    'The ones the dashboard counts as refunds_overdue.',
                    'الطلبات التي تعدّها لوحة التحكم ضمن refunds_overdue.',
                ],
                'return_status' => [
                    'none | partial | full (returns recorded on the order)',
                    'none | partial | full (المرتجعات المسجلة على الطلب)',
                ],
                'confirmation_status' => [
                    'Where the WhatsApp confirmation stands (business types plan F-3): queued | sent | reminded |
confirmed | declined | no_reply | failed | skipped | not_applicable.',
                    'حالة التأكيد عبر واتساب (خطة أنواع الأنشطة F-3): queued | sent | reminded | confirmed | declined | no_reply | failed | skipped | not_applicable.',
                ],
            ],
        ],
        'admin.order.store' => [
            'summary' => [
                'Enter an order',
                'إدخال طلب',
            ],
            'description' => [
                'An order taken outside the storefront (WhatsApp, Instagram, phone ...)
and keyed in by the merchant. Same pricing and stock rules as checkout.',
                'طلب أُخذ خارج واجهة المتجر (WhatsApp، Instagram، الهاتف ...) وأدخله التاجر يدويًا. تنطبق عليه قواعد التسعير والمخزون نفسها المتبعة في إتمام الشراء.',
            ],
        ],
        'admin.checkout.quote' => [
            'summary' => [
                'Price a cart',
                'تسعير السلة',
            ],
        ],
        'admin.order.show' => [
            'summary' => [
                'Show an order',
                'عرض طلب',
            ],
        ],
        'admin.order.update' => [
            'summary' => [
                'Update an order',
                'تحديث طلب',
            ],
        ],
        'admin.order.restockReturn' => [
            'summary' => [
                'Put returned pieces back in stock',
                'إعادة القطع المرتجعة إلى المخزون',
            ],
            'description' => [
                'The pieces of a return that came back without being put in stock (restock
false, or an order marked returned before restock was asked) go back now,
once, with who did it and when. Only lines that took stock are put back.',
                'تعود الآن، مرة واحدة، قطع مرتجع رجعت دون أن تُعاد إلى المخزون (restock بقيمة false، أو طلب سُجّل مرتجعًا قبل أن يُطلب restock)، مع تسجيل من قام بذلك ومتى. ولا يُعاد إلا ما خُصم من المخزون.',
            ],
        ],
        'admin.order.transition' => [
            'summary' => [
                'Change an order\'s status',
                'تغيير حالة الطلب',
            ],
            'body' => [
                'reason' => [
                    'Required for cancelled and returned: why. Decides whether it counts against the customer.
"expired" is the system\'s own reason: nobody chooses it. "exchange" is set by POST /exchange.',
                    'مطلوب عند cancelled وreturned: السبب. ويحدد ما إذا كان الطلب يُحتسب على العميل.
"expired" سبب خاص بالنظام: لا يختاره أحد. و"exchange" يُعيَّن عبر POST /exchange.',
                ],
                'restock' => [
                    'Required for returned: put the pieces still out back in stock (a shipment the
courier brought back is usually sellable; damaged goods are not). Only lines
that took stock when the order was placed are put back.',
                    'مطلوب عند returned: إعادة القطع التي لم تعد بعد إلى المخزون (الشحنة التي أعادها المندوب تصلح للبيع عادةً، والبضاعة التالفة لا). ولا يُعاد إلا ما خُصم من المخزون عند إنشاء الطلب.',
                ],
            ],
        ],
        'admin.order.returnGoods' => [
            'summary' => [
                'Record returned goods',
                'تسجيل بضائع مرتجعة',
            ],
            'description' => [
                'Some (or all) of a delivered order\'s pieces came back, within the
return window: see OrderReturns for what follows.',
                'عادت بعض قطع طلب مُسلَّم (أو كلها) خلال مهلة الإرجاع: انظر OrderReturns لمعرفة ما يترتب على ذلك.',
            ],
            'body' => [
                'reason' => [
                    'Why an order was cancelled or returned. It matters for the customer\'s delivery risk: an order the store could not fulfil says nothing about the customer, and must not mark them as someone who refuses deliveries.
',
                    'سبب إلغاء الطلب أو إرجاعه. وهو مهم لتقدير مخاطر التوصيل للعميل: فالطلب الذي لم يستطع المتجر تنفيذه لا يدل على شيء بشأن العميل، ويجب ألا يَسِمه بأنه ممن يرفضون استلام الطلبات.
',
                ],
            ],
        ],
        'admin.order.exchange' => [
            'summary' => [
                'Exchange goods',
                'استبدال البضائع',
            ],
            'description' => [
                'Pieces of a delivered order come back and other goods go out in a new
order, priced here. The answer says what is left to collect or refund.',
                'تعود قطع من طلب مُسلَّم وتخرج بضائع أخرى في طلب جديد يُسعَّر هنا. ويبيّن الرد ما تبقى تحصيله أو استرداده.',
            ],
        ],
        'admin.order.payments' => [
            'summary' => [
                'An order\'s money record',
                'السجل المالي للطلب',
            ],
            'description' => [
                'The order\'s money record, oldest first, with where its money stands.',
                'السجل المالي للطلب، الأقدم أولًا، مع الوضع الحالي لأمواله.',
            ],
        ],
        'admin.order.recordPayment' => [
            'summary' => [
                'Record money received or refunded',
                'تسجيل مبلغ مستلَم أو مسترَد',
            ],
            'description' => [
                'Money received for the order (until it is shipped, or on a delivered order that still has an amount to collect), or handed back to the customer.',
                'مبلغ استُلم مقابل الطلب (حتى شحنه، أو على طلب مُسلَّم لا يزال عليه مبلغ لم يُحصَّل)، أو أُعيد إلى العميل.',
            ],
        ],
        'admin.order.reversePayment' => [
            'summary' => [
                'Reverse a money line',
                'عكس قيد مالي',
            ],
            'description' => [
                'Cancel a line recorded by mistake, saying why. The lines that move value between an order and its exchange cannot be reversed.',
                'إلغاء قيد سُجّل عن طريق الخطأ، مع ذكر السبب. ولا يمكن عكس القيود التي تنقل القيمة بين طلب وطلب الاستبدال الخاص به.',
            ],
        ],
        'admin.orderExport' => [
            'summary' => [
                'Export orders (CSV)',
                'تصدير الطلبات (CSV)',
            ],
            'parameters' => [
                'needs_closing' => [
                    'Out for delivery longer than expected (as the list).',
                    'طلبات خرجت للتوصيل منذ مدة أطول من المتوقع (كما في القائمة).',
                ],
                'refund_overdue' => [
                    'The ones the dashboard counts as refunds_overdue (as the list).',
                    'الطلبات التي تعدّها لوحة التحكم ضمن refunds_overdue (كما في القائمة).',
                ],
            ],
        ],
        'admin.product.index' => [
            'summary' => [
                'List products',
                'عرض المنتجات',
            ],
            'description' => [
                'Archived products are left out unless status=archived is asked for,
or include_archived=1. missing_field={key}: the products a product
field applies to (by its categories) that hold no value for it (what
a 409 rules_violated_by_existing counts as required_missing).',
                'تُستبعد المنتجات المؤرشفة ما لم يُطلب status=archived أو include_archived=1. missing_field={key}: المنتجات التي ينطبق عليها حقل منتج (حسب تصنيفاته) ولا تحمل له قيمة (ما تعدّه 409 rules_violated_by_existing ضمن required_missing).',
            ],
        ],
        'admin.product.store' => [
            'summary' => [
                'Create a product',
                'إنشاء منتج',
            ],
        ],
        'admin.product.show' => [
            'summary' => [
                'Show a product',
                'عرض منتج',
            ],
        ],
        'admin.product.update' => [
            'summary' => [
                'Update a product',
                'تحديث منتج',
            ],
            'description' => [
                'A product leaving the archive (status from archived to draft or
active) takes a place in the plan again: 402 plan_limit_reached when
there is none. Every status change is recorded (GET /history) and
every stock change too (GET /stock-movements), with stock_reason.',
                'المنتج الخارج من الأرشيف (تغيير status من archived إلى draft أو active) يأخذ مكانًا في الباقة من جديد: 402 plan_limit_reached إن لم يوجد. ويُسجَّل كل تغيير في الحالة (GET /history) وكل تغيير في المخزون كذلك (GET /stock-movements) مع stock_reason.',
            ],
        ],
        'admin.product.destroy' => [
            'summary' => [
                'Archive a product',
                'أرشفة منتج',
            ],
            'description' => [
                'Nothing is deleted (the owner\'s decision D-24): the product is
archived (off the storefront, out of the plan\'s count), with who,
when and the optional reason, and can be restored. Archiving one
already archived changes and records nothing.',
                'لا يُحذف شيء (قرار المالك D-24): يُؤرشف المنتج (يخرج من واجهة المتجر ومن عدّ الباقة) مع من قام بذلك ومتى والسبب الاختياري، ويمكن استعادته. أرشفة منتج مؤرشف بالفعل لا تغير شيئًا ولا تُسجّل شيئًا.',
            ],
        ],
        'admin.product.history' => [
            'summary' => [
                'A product\'s status history',
                'سجل حالة منتج',
            ],
            'description' => [
                'Newest first: created, status_changed, archived, restored,
variant_archived, variant_restored, with who, when and why.',
                'الأحدث أولًا: created وstatus_changed وarchived وrestored وvariant_archived وvariant_restored، مع من ومتى ولماذا.',
            ],
        ],
        'admin.product.stockMovements' => [
            'summary' => [
                'A product\'s stock movements',
                'حركات مخزون منتج',
            ],
            'description' => [
                'Newest first, the product\'s own and its variants\' (variant_id to see
one variant\'s). event: opening_balance | count | manual_adjustment |
order_placed | order_cancelled | order_returned. For the product and
for each variant, the deltas add up to the stock as it is now.',
                'الأحدث أولًا، للمنتج نفسه ولخياراته (variant_id لعرض خيار واحد). event: opening_balance | count | manual_adjustment | order_placed | order_cancelled | order_returned. ومجموع الفروق (delta) للمنتج ولكل خيار يساوي مخزونه الحالي.',
            ],
        ],
        'admin.product.restore' => [
            'summary' => [
                'Restore an archived product',
                'استعادة منتج مؤرشف',
            ],
            'description' => [
                'It comes back as a draft (published again by PATCH status) and takes
a place in the plan again: 402 plan_limit_reached, with the usage,
when the plan has none. Restoring one that is not archived changes and
records nothing.',
                'يعود مسودةً (ويُنشر من جديد عبر PATCH status) ويأخذ مكانًا في الباقة من جديد: 402 plan_limit_reached مع الاستخدام إن لم يكن في الباقة مكان. استعادة منتج غير مؤرشف لا تغير شيئًا ولا تُسجّل شيئًا.',
            ],
        ],
        'admin.category.store' => [
            'summary' => [
                'Create a category',
                'إنشاء تصنيف',
            ],
        ],
        'admin.category.index' => [
            'summary' => [
                'List categories',
                'عرض التصنيفات',
            ],
            'description' => [
                'The whole tree as a flat list (stores have tens of categories, not
thousands); the client nests it by parent_id. Archived categories
only with include_archived=1.',
                'الشجرة كاملة في قائمة مسطحة (للمتاجر عشرات التصنيفات لا آلاف)؛ ويتولى العميل البرمجي ترتيبها هرميًا حسب parent_id. التصنيفات المؤرشفة فقط مع include_archived=1.',
            ],
        ],
        'admin.category.update' => [
            'summary' => [
                'Update a category',
                'تحديث تصنيف',
            ],
        ],
        'admin.category.destroy' => [
            'summary' => [
                'Archive a category',
                'أرشفة تصنيف',
            ],
            'description' => [
                'Nothing is deleted (the owner\'s decision D-24): the category is
archived, with who, when and the optional reason, and can be restored.
Like a switched-off category it is hidden from shoppers together with
everything under it: its sub-categories keep it as their parent, and
its products keep it as their category. Archiving one already
archived changes and records nothing.',
                'لا يُحذف شيء (قرار المالك D-24): يُؤرشف التصنيف مع من قام بذلك ومتى والسبب الاختياري، ويمكن استعادته. ومثل التصنيف المعطّل يُخفى عن المتسوقين مع كل ما تحته: تبقى تصنيفاته الفرعية تابعة له، وتبقى منتجاته فيه. أرشفة تصنيف مؤرشف بالفعل لا تغير شيئًا ولا تُسجّل شيئًا.',
            ],
        ],
        'admin.category.restore' => [
            'summary' => [
                'Restore an archived category',
                'استعادة تصنيف مؤرشف',
            ],
            'description' => [
                'Shown again (if it and its parents are active). Restoring one that is
not archived changes and records nothing.',
                'يظهر من جديد (إن كان هو وأصوله مفعّلة). استعادة تصنيف غير مؤرشف لا تغير شيئًا ولا تُسجّل شيئًا.',
            ],
        ],
        'admin.category.history' => [
            'summary' => [
                'A category\'s history',
                'سجل تصنيف',
            ],
            'description' => [
                'Newest first: created, moved, archived, restored, with who, when and why.',
                'الأحدث أولًا: created وmoved وarchived وrestored، مع من ومتى ولماذا.',
            ],
        ],
        'admin.productExport' => [
            'summary' => [
                'Export products (CSV)',
                'تصدير المنتجات (CSV)',
            ],
        ],
        'admin.media.store' => [
            'summary' => [
                'Upload an image',
                'رفع صورة',
            ],
            'description' => [
                'Upload one image and get back its id in the media library and the URL
to put in a product\'s "images", a category\'s "image_url" or the store
logo. Theme settings point at it by id ({"mediaId": id}).

The upload is decoded and re-encoded before it is stored, so what we
serve is always a plain image with no metadata, under a name we
chose, in the store\'s own folder.

The library\'s size is capped by the plan (max_media_storage_mb):
an upload that would go above it answers 402 plan_limit_reached with
the usage (limit and used in MB, used_bytes, upload_bytes). Nothing
already stored is ever removed for it.',
                'رفع صورة واحدة والحصول على معرّفها في مكتبة الوسائط والرابط لوضعه في "images" الخاصة بمنتج، أو "image_url" الخاص بتصنيف، أو شعار المتجر. وتشير إليها إعدادات الثيم بالمعرّف ({"mediaId": id}).

تُفك الصورة المرفوعة ويُعاد ترميزها قبل تخزينها، فما نقدمه دائمًا صورة عادية بلا بيانات وصفية، باسم نختاره، في مجلد المتجر نفسه.

حجم المكتبة محدود بالباقة (max_media_storage_mb): الرفع الذي يتجاوزه يُرد بـ 402 plan_limit_reached مع الاستخدام (limit وused بالميجابايت، وused_bytes، وupload_bytes). ولا يُحذف بسببه أي شيء مخزن من قبل.',
            ],
        ],
        'admin.review.index' => [
            'summary' => [
                'List reviews',
                'عرض التقييمات',
            ],
            'parameters' => [
                'archived' => [
                    'exclude (default): reviews in use · only: archived ones · include: both.',
                    'exclude (الافتراضي): التقييمات المستخدمة · only: المؤرشفة فقط · include: كلاهما.',
                ],
            ],
        ],
        'admin.review.store' => [
            'summary' => [
                'Enter a review',
                'إدخال تقييم',
            ],
            'description' => [
                'Enter a review the store received somewhere else (a message, a
comment). Published at once, shown as added by the store.',
                'إدخال تقييم تلقاه المتجر في مكان آخر (رسالة، تعليق). يُنشر فورًا، ويظهر على أنه مُضاف من المتجر.',
            ],
        ],
        'admin.review.show' => [
            'summary' => [
                'Show a review',
                'عرض تقييم',
            ],
        ],
        'admin.review.update' => [
            'summary' => [
                'Update a review',
                'تحديث تقييم',
            ],
            'body' => [
                'photos' => [
                    'Paths returned by POST /admin/media.',
                    'مسارات أعادها POST /admin/media.',
                ],
            ],
        ],
        'admin.review.destroy' => [
            'summary' => [
                'Delete a review',
                'حذف تقييم',
            ],
            'description' => [
                'A review the store entered is archived (discarded_by_store), never
deleted: it leaves every list and rating and stays readable with
?archived=only.',
                'يُؤرشف التقييم الذي أدخله المتجر (discarded_by_store) ولا يُحذف أبدًا: يخرج من كل قائمة ومن التقييم العام، ويبقى قابلًا للقراءة عبر ?archived=only.',
            ],
        ],
        'admin.review.publish' => [
            'summary' => [
                'Publish a review',
                'نشر تقييم',
            ],
        ],
        'admin.review.reject' => [
            'summary' => [
                'Reject a review',
                'رفض تقييم',
            ],
            'description' => [
                'Refusing or hiding what a customer wrote always takes a reason: it
stays on the review and in the audit log.',
                'رفض ما كتبه العميل أو إخفاؤه يتطلب دائمًا ذكر سبب: يبقى السبب على التقييم وفي سجل العمليات.',
            ],
        ],
        'admin.review.hide' => [
            'summary' => [
                'Hide a review',
                'إخفاء تقييم',
            ],
        ],
        'admin.review.reply' => [
            'summary' => [
                'Reply to a review',
                'الرد على تقييم',
            ],
        ],
        'admin.review.removeReply' => [
            'summary' => [
                'Remove the store\'s reply',
                'إزالة رد المتجر',
            ],
        ],
        'admin.storeLifecycle.acceptTerms' => [
            'summary' => [
                'Accept the platform\'s terms',
                'قبول شروط المنصة',
            ],
            'description' => [
                'POST /admin/store/terms/accept {version}: the version in force now.',
                'POST /admin/store/terms/accept {version}: الإصدار الساري حاليًا.',
            ],
        ],
        'admin.storeLifecycle.sendPhoneCode' => [
            'summary' => [
                'Send a code to the owner\'s phone',
                'إرسال رمز إلى هاتف مالك المتجر',
            ],
            'description' => [
                'POST /admin/store/owner-phone/code {phone}: a code to the owner\'s phone.',
                'POST /admin/store/owner-phone/code {phone}: رمز يُرسل إلى هاتف مالك المتجر.',
            ],
        ],
        'admin.storeLifecycle.verifyPhone' => [
            'summary' => [
                'Verify the owner\'s phone',
                'التحقق من هاتف مالك المتجر',
            ],
            'description' => [
                'POST /admin/store/owner-phone/verify {phone, code}: the phone is the
owner\'s; the trial starts if the store was waiting for it.',
                'POST /admin/store/owner-phone/verify {phone, code}: يثبت أن الهاتف لمالك المتجر؛ وتبدأ الفترة التجريبية إن كان المتجر ينتظر ذلك.',
            ],
        ],
        'admin.storeLifecycle.showCloseRequest' => [
            'summary' => [
                'The request to close the store',
                'طلب إغلاق المتجر',
            ],
            'description' => [
                'GET /admin/store/close-request: the open request (null if none), with
what the store owes as of now.',
                'GET /admin/store/close-request: الطلب المفتوح (null إن لم يوجد)، مع ما على المتجر من مستحقات حتى الآن.',
            ],
        ],
        'admin.storeLifecycle.requestClose' => [
            'summary' => [
                'Ask to close the store',
                'طلب إغلاق المتجر',
            ],
            'description' => [
                'POST /admin/store/close-request {reason}: lists what the store still
owes. The owner then acknowledges it; a platform admin closes the store.
Open to the owner in every status but closed (a suspended store too, the
owner\'s decision D-04). One open request per store: a second one, even
sent at the same moment, answers 409 close_request_open (audit TEN-09).',
                'POST /admin/store/close-request {reason}: يسرد ما لا يزال على المتجر من مستحقات. ثم يُقرّ مالك المتجر بها؛ ويُغلق مدير المنصة المتجر. متاح للمالك في كل حالة عدا الإغلاق (والمتجر المعلّق أيضًا، قرار المالك D-04). طلب مفتوح واحد لكل متجر: الطلب الثاني، ولو أُرسل في اللحظة نفسها، يُرَدّ بـ 409 close_request_open (التدقيق TEN-09).',
            ],
        ],
        'admin.storeLifecycle.withdrawClose' => [
            'summary' => [
                'Withdraw the request to close the store',
                'سحب طلب إغلاق المتجر',
            ],
            'description' => [
                'DELETE /admin/store/close-request {reason?}: the owner changed their
mind (reason optional, up to 500 characters). A request the platform
already confirmed can no longer be withdrawn (404 no_close_request).',
                'DELETE /admin/store/close-request {reason?}: عدل مالك المتجر عن رأيه (السبب اختياري، حتى 500 حرف). لا يمكن سحب طلب أكّدته المنصة (404 no_close_request).',
            ],
        ],
        'admin.storeLifecycle.acknowledgeClose' => [
            'summary' => [
                'Acknowledge what the store still owes',
                'الإقرار بما لا يزال على المتجر من مستحقات',
            ],
            'description' => [
                'POST /admin/store/close-request/acknowledge: the owner has read what
the store still owes, as it stands now. Each acknowledgement is kept
as its own step (events), with what was read.',
                'POST /admin/store/close-request/acknowledge: اطّلع مالك المتجر على ما لا يزال على المتجر من مستحقات، كما هي الآن. يُحفظ كل إقرار خطوةً مستقلة (events) مع ما اطّلع عليه.',
            ],
        ],
        'admin.store.history' => [
            'summary' => [
                'What changed in the store\'s settings, newest first (audit TEN-16)',
                'ما تغيّر في إعدادات المتجر، الأحدث أولًا (التدقيق TEN-16)',
            ],
            'description' => [
                'Each entry: id, key (a dotted path: "settings.timezone"), event
(changed), from, to, by {type, id, name}, reason, details, at.
Filter by key (exact) to see one setting\'s history.',
                'كل عنصر: id وkey (مسار بالنقاط: "settings.timezone") وevent (changed) وfrom وto وby {type, id, name} وreason وdetails وat. صفِّ بالمفتاح key (مطابقة تامة) لترى تاريخ إعداد واحد.',
            ],
        ],
        'admin.capability.index' => [
            'summary' => [
                'The store\'s capabilities',
                'قدرات المتجر',
            ],
            'description' => [
                'Every capability of the catalogue, always all of them: state (on |
off), source (blueprint | owner | staff | platform | migration),
in_blueprint, enforcement (enforced | state_only: not built yet, kept
but gating nothing), entitlement (the plan key, or none),
entitlement_state (not_required | included | not_in_plan), requires,
blocked_by (none | capability | requirement | plan: why it does not
work now), missing_requirements, changed_by {type, id, name},
changed_at, reason. Also the store\'s blueprint, today\'s switches
against the daily allowance (blueprints.capability_toggle_per_day) and
when the blueprint may change again (blueprints.change_cooldown_days).',
                'كل قدرات الكتالوج، دائمًا جميعها: state (on | off)، وsource (blueprint | owner | staff | platform | migration)، وin_blueprint، وenforcement (enforced | state_only: لم تُبنَ بعد، تُحفظ حالتها ولا تمنع شيئًا)، وentitlement (مفتاح الباقة، أو none)، وentitlement_state (not_required | included | not_in_plan)، وrequires، وblocked_by (none | capability | requirement | plan: سبب تعذّر عملها الآن)، وmissing_requirements، وchanged_by {type, id, name}، وchanged_at، وreason. ومعها نوع نشاط المتجر، وتغييرات اليوم مقابل الحد اليومي (blueprints.capability_toggle_per_day)، وموعد إمكان تغيير نوع النشاط مرة أخرى (blueprints.change_cooldown_days).',
            ],
        ],
        'admin.capability.update' => [
            'summary' => [
                'Switch capabilities',
                'تفعيل القدرات أو إيقافها',
            ],
            'description' => [
                '{capabilities: {key: "on" | "off"}, reason (3-300)}. Needs the settings
permission; a capability switched on must be in the plan when an
entitlement gates it (402 feature_not_in_plan), and what it needs must
stay on (409 capability_requires, capability_required_by). At most
blueprints.capability_toggle_per_day switches in 24 hours (429
capability_toggle_limit_reached). Switching off deletes nothing: the
data stays, out of the dashboard\'s view, and in every export and the
audit log. Answers with the changes and the overview.',
                '{capabilities: {key: "on" | "off"}, reason (3-300)}. يحتاج إلى صلاحية الإعدادات؛ والقدرة التي تُفعَّل يجب أن تكون ضمن الباقة إذا كانت ميزة من الباقة تتحكم فيها (402 feature_not_in_plan)، وما تحتاج إليه يجب أن يبقى مفعَّلًا (409 capability_requires وcapability_required_by). وبحد أقصى blueprints.capability_toggle_per_day تغييرًا في 24 ساعة (429 capability_toggle_limit_reached). والإيقاف لا يحذف شيئًا: تبقى البيانات، خارج عرض لوحة التحكم، وفي كل تصدير وفي سجل العمليات. يرد بالتغييرات وبالنظرة العامة.',
            ],
        ],
        'admin.capability.history' => [
            'summary' => [
                'What changed: capabilities, or blueprints',
                'ما تغيّر: القدرات، أو أنواع النشاط',
            ],
            'description' => [
                '?kind=capability (default: every switch, with capability and source) |
blueprint (every blueprint change, with what it switched and the
starter fields it added); newest first. Each: id, event, from, to, by
{type, id, name}, reason, details, at.',
                '?kind=capability (الافتراضي: كل تغيير، مع القدرة ومصدره) | blueprint (كل تغيير لنوع النشاط، مع ما غيّره والحقول المبدئية التي أضافها)؛ الأحدث أولًا. كل عنصر: id وevent وfrom وto وby {type, id, name} وreason وdetails وat.',
            ],
        ],
        'admin.capability.changeBlueprint' => [
            'summary' => [
                'Change the store\'s blueprint',
                'تغيير نوع نشاط المتجر',
            ],
            'description' => [
                'The owner\'s alone (403 forbidden.blueprint_owner_only), with a reason
(3-300). {blueprint, reason, keep_in_use (default true: a capability the
new blueprint lacks stays on while the store has its data), dry_run}.
The preview (dry_run: true, nothing saved) and the answer list:
capabilities_on, capabilities_off, kept_on, paused_from_view
[{capability, records}] (data kept, out of view while off),
starter_fields_to_add, starter_fields_skipped [{entity, key, reason:
exists | plan_limit}], default_product_type {from, to} and cooldown
{cooldown_days, last_changed_at, available_at, state: clear | waiting}.
409 blueprint_unchanged (the same blueprint), 409
blueprint_change_cooldown (blueprints.change_cooldown_days since the
last change). Nothing is deleted.',
                'لمالك المتجر وحده (403 forbidden.blueprint_owner_only)، مع سبب (3-300). {blueprint, reason, keep_in_use (افتراضيًا true: القدرة التي لا يتضمنها نوع النشاط الجديد تبقى مفعَّلة ما دام للمتجر بيانات فيها), dry_run}. المعاينة (dry_run: true، دون حفظ شيء) والرد يذكران: capabilities_on وcapabilities_off وkept_on وpaused_from_view [{capability, records}] (بيانات محفوظة، خارج العرض ما دامت قدرتها متوقفة) وstarter_fields_to_add وstarter_fields_skipped [{entity, key, reason: exists | plan_limit}] وdefault_product_type {from, to} وcooldown {cooldown_days, last_changed_at, available_at, state: clear | waiting}. و409 blueprint_unchanged (نوع النشاط نفسه)، و409 blueprint_change_cooldown (قبل مرور blueprints.change_cooldown_days منذ آخر تغيير). لا يُحذف شيء.',
            ],
        ],
        'admin.store.show' => [
            'summary' => [
                'The store\'s settings',
                'إعدادات المتجر',
            ],
        ],
        'admin.store.update' => [
            'summary' => [
                'Update the store\'s settings',
                'تحديث إعدادات المتجر',
            ],
            'description' => [
                'A holiday that is on always has an end: `until` (a store-local date after
today, at most orders.holiday.max_days away) is checked on the holiday as
it will be saved, so `until: null` on a holiday that is on answers 422.',
                'الإجازة المفعّلة لها نهاية دائمًا: يُتحقق من `until` (تاريخ بتوقيت المتجر بعد اليوم، وفي حدود orders.holiday.max_days) على الإجازة كما ستُحفظ، فإرسال `until: null` لإجازة مفعّلة يُرَدّ بـ 422.',
            ],
        ],
        'admin.auditLog.index' => [
            'summary' => [
                'The store\'s audit log',
                'سجل عمليات المتجر',
            ],
            'description' => [
                'Each entry has the same shape as the platform\'s log (audit IDN-15):
id, action, subject_id, actor {type: merchant | system, id, name},
details (an object, {} when nothing was sent), ip, at. "user" is the
previous release\'s field, kept for one release.

action: entries whose action contains the text as typed ("%" and "_"
are not wildcards).',
                'لكل عنصر الشكل نفسه الذي في سجل المنصة (التدقيق IDN-15): id وaction وsubject_id وactor {type: merchant | system, id, name} وdetails (كائن، و{} حين لم يُرسل شيء) وip وat. الحقل "user" من الإصدار السابق، ويبقى لإصدار واحد.

action: العناصر التي يحتوي إجراؤها على النص كما كُتب (لا يُعامَل "%" و"_" كرموز بدل).',
            ],
        ],
        'admin.role.permissions' => [
            'summary' => [
                'Permissions a role can hold',
                'الصلاحيات التي يمكن أن يتضمنها الدور',
            ],
            'description' => [
                'What a role can be made of, with names for the screen.',
                'ما يمكن أن يتكوّن منه الدور، مع أسماء للعرض على الشاشة.',
            ],
        ],
        'admin.role.index' => [
            'summary' => [
                'List roles',
                'عرض الأدوار',
            ],
        ],
        'admin.role.store' => [
            'summary' => [
                'Create a role',
                'إنشاء دور',
            ],
        ],
        'admin.role.update' => [
            'summary' => [
                'Update a role',
                'تعديل دور',
            ],
        ],
        'admin.role.destroy' => [
            'summary' => [
                'Delete a role',
                'حذف دور',
            ],
            'description' => [
                'A role somebody holds is not deleted from under them: the store moves
them to another role first, knowing what they will lose.',
                'لا يُحذف دورٌ يشغله أحد من تحته: ينقله المتجر أولًا إلى دور آخر، مع علمه بما سيفقده.',
            ],
        ],
        'admin.staff.index' => [
            'summary' => [
                'List team members',
                'عرض أعضاء الفريق',
            ],
        ],
        'admin.staff.store' => [
            'summary' => [
                'Add a team member',
                'إضافة عضو إلى فريق المتجر',
            ],
            'body' => [
                'role_ids' => [
                    'Roles, and permissions of their own on top (either may be empty).',
                    'الأدوار، وصلاحيات خاصة به فوقها (يجوز أن يكون أيٌّ منهما فارغًا).',
                ],
            ],
        ],
        'admin.staff.update' => [
            'summary' => [
                'Update a team member',
                'تعديل عضو فريق المتجر',
            ],
        ],
        'admin.staff.destroy' => [
            'summary' => [
                'Deactivate a team member',
                'إيقاف عضو فريق المتجر',
            ],
            'description' => [
                'Deactivate (DELETE /admin/staff/{id}): the account is never deleted,
so what the member did keeps their name. They are signed out
everywhere, cannot sign in, and no longer take a place in the plan\'s
staff limit. Their permissions and roles are taken away (a role held
only by former members can be deleted); on reactivation they are
given again like a new member\'s.',
                'الإيقاف (DELETE /admin/staff/{id}): لا يُحذف الحساب أبدًا، فيبقى اسم العضو على ما قام به. يُسجَّل خروجه من كل مكان، ولا يستطيع تسجيل الدخول، ولا يعود يشغل مكانًا ضمن حد أعضاء الفريق في الباقة. تُسحب منه صلاحياته وأدواره (ويمكن حذف دور لا يشغله إلا أعضاء سابقون)؛ وعند إعادة تفعيله تُمنح له من جديد كما تُمنح لعضو جديد.',
            ],
        ],
        'admin.staff.reactivate' => [
            'summary' => [
                'Reactivate a team member',
                'إعادة تفعيل عضو فريق المتجر',
            ],
            'description' => [
                'Bring a deactivated member back, if the plan has room for them. While the
store is over its staff limit, the member goes first in the store\'s choice
of who stays (over-limit keep), and another member may stop in their place:
none of those may hold more than you do.',
                'إعادة عضو موقوف، إن كانت الباقة تتسع له. وإن كان المتجر فوق حد أعضاء الفريق، يأتي العضو أولًا في اختيار المتجر لمن يبقى (over-limit keep)، وقد يتوقف عضو آخر مكانه: ولا يجوز أن يملك أيٌّ منهم صلاحيات أكثر منك.',
            ],
        ],
        'health' => [
            'summary' => [
                'Health check',
                'فحص سلامة الخدمة',
            ],
            'description' => [
                '200: status "ok", time, scheduler and problems, every field always
present. Without the monitoring header X-Health-Token, scheduler and
problems read "hidden"; with it, scheduler is {last_run_at, failed:
[{command, at, exit_code}]} and problems is []. 503 unavailable: the
database does not answer. 503 misconfigured: a production install
that is misconfigured; errors.problems reads "hidden", or the list
with the header.',
                '200: الحقول status ("ok") وtime وscheduler وproblems، وكلها موجودة دائمًا. من غير ترويسة المراقبة X-Health-Token تكون قيمة scheduler وproblems هي "hidden"؛ ومعها يكون scheduler هو {last_run_at, failed: [{command, at, exit_code}]} وproblems هو []. 503 unavailable: قاعدة البيانات لا تستجيب. 503 misconfigured: تثبيت إنتاجي إعداده غير سليم؛ وقيمة errors.problems هي "hidden"، أو القائمة مع الترويسة.',
            ],
            'parameters' => [
                'X-Health-Token' => [
                    'The monitoring token (the server\'s HEALTH_TOKEN). Optional: without it, scheduler and problems read "hidden".',
                    'رمز المراقبة (قيمة HEALTH_TOKEN على الخادم). اختياري: من غيره تكون قيمة scheduler وproblems هي "hidden".',
                ],
            ],
        ],
        'auth.register' => [
            'summary' => [
                'Register a store and its owner',
                'تسجيل متجر ومالكه',
            ],
        ],
        'auth.login' => [
            'summary' => [
                'Sign in',
                'تسجيل الدخول',
            ],
        ],
        'auth.verifyTwoFactor' => [
            'summary' => [
                'Finish sign-in with a two-step code',
                'إتمام تسجيل الدخول برمز التحقق بخطوتين',
            ],
            'description' => [
                'The challenge from sign-in + a code from the app (or a recovery code).
A wrong code counts toward the same lockouts as a wrong password, and
toward the account\'s code lockout, which a right password never clears;
after accounts.two_factor_challenge_max_attempts wrong codes the
challenge is closed. A new password or a sign-out everywhere closes it too.',
                'تحدي التحقق الناتج عن تسجيل الدخول + رمز من التطبيق (أو رمز استرداد).
الرمز الخاطئ يُحتسب ضمن حالات القفل نفسها التي تحتسب فيها كلمة المرور الخاطئة، وضمن قفل الرموز الخاص بالحساب، الذي لا تمسحه كلمة المرور الصحيحة أبدًا؛
وبعد accounts.two_factor_challenge_max_attempts من الرموز الخاطئة يُغلق التحدي. وتغلقه أيضًا كلمة مرور جديدة أو تسجيل الخروج من كل الأجهزة.',
            ],
        ],
        'auth.forgotPassword' => [
            'summary' => [
                'Ask for a password-reset link',
                'طلب رابط إعادة تعيين كلمة المرور',
            ],
            'description' => [
                'Always answers the same way, so this endpoint cannot be used to find
out which emails have accounts.',
                'يجيب دائمًا بالطريقة نفسها، فلا يمكن استخدام هذه النقطة لمعرفة عناوين البريد التي لها حسابات.',
            ],
        ],
        'auth.resetPassword' => [
            'summary' => [
                'Reset the password',
                'إعادة تعيين كلمة المرور',
            ],
        ],
        'auth.verifyEmail' => [
            'summary' => [
                'Verify the email address',
                'تأكيد عنوان البريد الإلكتروني',
            ],
            'description' => [
                'The link in the verification email. The "signed" middleware has
already proven the link was issued by us and has not expired.',
                'الرابط الوارد في رسالة التأكيد. وقد أثبتت الطبقة الوسيطة "signed" مسبقًا أن الرابط صادر عنا ولم تنتهِ صلاحيته.',
            ],
        ],
        'auth.me' => [
            'summary' => [
                'The signed-in account',
                'الحساب المسجَّل دخوله',
            ],
        ],
        'auth.updateProfile' => [
            'summary' => [
                'Update my profile',
                'تعديل ملفي الشخصي',
            ],
            'description' => [
                'The signed-in person\'s own name, phone and language (locale: ar | en,
for messages when the site sends no Accept-Language, and for emails).
(The email is the sign-in itself and is not changed here.)',
                'اسم الشخص المسجَّل دخوله وهاتفه ولغته (locale: ar | en، للرسائل حين لا يرسل الموقع Accept-Language، وللرسائل البريدية).
(البريد الإلكتروني هو وسيلة تسجيل الدخول نفسها ولا يُغيَّر هنا.)',
            ],
        ],
        'auth.logout' => [
            'summary' => [
                'Sign out',
                'تسجيل الخروج',
            ],
        ],
        'auth.logoutAll' => [
            'summary' => [
                'Sign out everywhere',
                'تسجيل الخروج من كل مكان',
            ],
        ],
        'auth.refresh' => [
            'summary' => [
                'Refresh the token',
                'تجديد الرمز',
            ],
            'description' => [
                'Swap the current token for a fresh one before it expires.',
                'استبدال الرمز الحالي برمز جديد قبل انتهاء صلاحيته.',
            ],
        ],
        'auth.changePassword' => [
            'summary' => [
                'Change my password',
                'تغيير كلمة المرور',
            ],
        ],
        'auth.resendVerification' => [
            'summary' => [
                'Resend the verification email',
                'إعادة إرسال رسالة التأكيد',
            ],
        ],
        'auth.setupTwoFactor' => [
            'summary' => [
                'Start setting up two-step sign-in',
                'بدء إعداد التحقق بخطوتين',
            ],
            'description' => [
                'Needs the account\'s current password (audit IDN-02): a stolen session
alone cannot put two-step sign-in on someone else\'s phone. Wrong
passwords count toward the sign-in lockout.',
                'يتطلب كلمة المرور الحالية للحساب (التدقيق IDN-02): لا تكفي جلسة مسروقة وحدها لربط التحقق بخطوتين بهاتف شخص آخر. وتُحتسب كلمات المرور الخاطئة ضمن قفل تسجيل الدخول.',
            ],
            'body' => [
                'password' => [
                    'The account\'s current password.',
                    'كلمة المرور الحالية للحساب.',
                ],
            ],
        ],
        'auth.confirmTwoFactor' => [
            'summary' => [
                'Turn two-step sign-in on',
                'تفعيل التحقق بخطوتين',
            ],
        ],
        'auth.disableTwoFactor' => [
            'summary' => [
                'Turn two-step sign-in off',
                'إيقاف التحقق بخطوتين',
            ],
            'body' => [
                'password' => [
                    'The account\'s current password.',
                    'كلمة المرور الحالية للحساب.',
                ],
                'code' => [
                    'A code from the authenticator app. Send it or recovery_code.',
                    'رمز من تطبيق المصادقة. أرسله أو أرسل recovery_code.',
                ],
                'recovery_code' => [
                    'One of the recovery codes, instead of code.',
                    'أحد رموز الاسترداد، بدلًا من code.',
                ],
            ],
        ],
        'auth.regenerateRecoveryCodes' => [
            'summary' => [
                'New recovery codes',
                'رموز استرداد جديدة',
            ],
            'body' => [
                'password' => [
                    'The account\'s current password.',
                    'كلمة المرور الحالية للحساب.',
                ],
                'code' => [
                    'A code from the authenticator app. Send it or recovery_code.',
                    'رمز من تطبيق المصادقة. أرسله أو أرسل recovery_code.',
                ],
                'recovery_code' => [
                    'One of the recovery codes, instead of code.',
                    'أحد رموز الاسترداد، بدلًا من code.',
                ],
            ],
        ],
        'platform.systemJobs.index' => [
            'summary' => [
                'The scheduled jobs',
                'المهام المجدولة',
            ],
            'description' => [
                'Every job the scheduler runs, with: key (the command), description,
schedule {cron, timezone, every_minutes, daily_at}, last_started_at,
last_finished_at, last_status (never_ran | running | succeeded |
failed), status_label, last_error (short, secrets removed; \'\' unless
failed), duration_ms, next_due_at, due_at (when it was last due) and
overdue (not started jobs.overdue_grace_minutes after it was due).',
                'كل مهمة يشغّلها المُجدوِل، مع: key (الأمر) وdescription وschedule {cron, timezone, every_minutes, daily_at} وlast_started_at وlast_finished_at وlast_status (never_ran | running | succeeded | failed) وstatus_label وlast_error (مختصر، بلا أسرار؛ وقيمته \'\' ما لم تفشل) وduration_ms وnext_due_at وdue_at (موعدها الأخير) وoverdue (لم تبدأ بعد مرور jobs.overdue_grace_minutes على موعدها).',
            ],
        ],
        'platform.systemJobs.runs' => [
            'summary' => [
                'One scheduled job\'s runs',
                'سجل تشغيل مهمة مجدولة',
            ],
            'description' => [
                'Newest first: run_id, status (running | succeeded | failed),
status_label, started_at, finished_at, duration_ms, exit_code, error.',
                'الأحدث أولًا: run_id وstatus (running | succeeded | failed) وstatus_label وstarted_at وfinished_at وduration_ms وexit_code وerror.',
            ],
        ],
        'platform.auditLog.index' => [
            'summary' => [
                'The platform\'s audit log',
                'سجل عمليات المنصة',
            ],
            'description' => [
                'Each entry has the same shape as a store\'s log (audit IDN-15): id,
action, subject_id, actor {type: platform_admin | system, id, name},
details (an object, {} when nothing was sent), ip, at. admin_id,
admin_name and created_at are the previous release\'s fields, kept for
one release.

Filters: subject_id, admin_id, action (contains the text as typed: "%"
and "_" are not wildcards), from / to (dates, Y-m-d, inclusive).',
                'لكل عنصر الشكل نفسه الذي في سجل المتجر (التدقيق IDN-15): id وaction وsubject_id وactor {type: platform_admin | system, id, name} وdetails (كائن، و{} حين لم يُرسل شيء) وip وat. الحقول admin_id وadmin_name وcreated_at من الإصدار السابق، وتبقى لإصدار واحد.

عوامل التصفية: subject_id وadmin_id وaction (يحتوي على النص كما كُتب: لا يُعامَل "%" و"_" كرموز بدل) وfrom / to (تواريخ بصيغة Y-m-d، شاملة).',
            ],
            'parameters' => [
                'subject_id' => [
                    'A store, plan or add-on id: everything that was done to it.',
                    'معرّف متجر أو باقة أو إضافة: كل ما أُجري عليه.',
                ],
            ],
        ],
        'platform.role.permissions' => [
            'summary' => [
                'Platform permissions',
                'صلاحيات المنصة',
            ],
        ],
        'platform.role.index' => [
            'summary' => [
                'List platform roles',
                'عرض أدوار المنصة',
            ],
        ],
        'platform.role.store' => [
            'summary' => [
                'Create a platform role',
                'إنشاء دور للمنصة',
            ],
        ],
        'platform.role.update' => [
            'summary' => [
                'Update a platform role',
                'تعديل دور للمنصة',
            ],
        ],
        'platform.role.destroy' => [
            'summary' => [
                'Delete a platform role',
                'حذف دور للمنصة',
            ],
        ],
        'platform.admin.index' => [
            'summary' => [
                'List administrators',
                'عرض مديري المنصة',
            ],
        ],
        'platform.admin.store' => [
            'summary' => [
                'Add an administrator',
                'إضافة مدير للمنصة',
            ],
            'body' => [
                'password' => [
                    'Platform accounts reach every store: a longer minimum than merchants.',
                    'حسابات المنصة تصل إلى كل متجر: حدٌّ أدنى للطول أكبر مما للتجار.',
                ],
            ],
        ],
        'platform.admin.show' => [
            'summary' => [
                'Show an administrator',
                'عرض مدير المنصة',
            ],
        ],
        'platform.admin.update' => [
            'summary' => [
                'Update an administrator',
                'تعديل مدير المنصة',
            ],
            'body' => [
                'status' => [
                    'active | disabled',
                    'active | disabled',
                ],
                'password_reason' => [
                    'Why another administrator\'s password is being set (audit IDN-17): needed with "password".',
                    'سبب تعيين كلمة مرور مدير آخر (التدقيق IDN-17): مطلوب مع "password".',
                ],
            ],
        ],
        'platform.admin.resetTwoFactor' => [
            'summary' => [
                'Reset an administrator\'s two-step sign-in',
                'إعادة تعيين التحقق بخطوتين لمدير المنصة',
            ],
            'description' => [
                'A super administrator clears another administrator\'s two-factor
sign-in (a lost phone, no recovery codes left). Their sessions end;
while the platform requires it they set it up again at next sign-in.',
                'يمسح المدير الأعلى التحقق بخطوتين لمدير آخر (هاتف مفقود، أو لم تبقَ رموز استرداد). تنتهي جلساته؛ وما دامت المنصة تشترطه فإنه يعيد إعداده عند تسجيل الدخول التالي.',
            ],
        ],
        'platform.auth.login' => [
            'summary' => [
                'Administrator sign-in',
                'تسجيل دخول مدير المنصة',
            ],
            'description' => [
                'Password first. With two-factor sign-in on, the answer is a challenge
(no session yet): POST /platform/auth/2fa/verify finishes it.
Without it while the platform requires it, the session can only set it up.',
                'كلمة المرور أولًا. إذا كان التحقق بخطوتين مفعّلًا، فالاستجابة تحدي تحقق (دون جلسة بعد): ويُتمّه POST /platform/auth/2fa/verify.
وإن لم يكن مفعّلًا والمنصة تشترطه، فلا تستطيع الجلسة إلا إعداده.',
            ],
        ],
        'platform.auth.verifyTwoFactor' => [
            'summary' => [
                'Finish sign-in with a two-step code',
                'إتمام تسجيل الدخول برمز التحقق بخطوتين',
            ],
            'description' => [
                'The challenge from sign-in + a code from the app (or a recovery code).
A wrong code counts toward the same lockouts as a wrong password, and
toward the account\'s code lockout, which a right password never clears;
after accounts.two_factor_challenge_max_attempts wrong codes the
challenge is closed. A new password or a sign-out everywhere closes it too.',
                'تحدي التحقق الناتج عن تسجيل الدخول + رمز من التطبيق (أو رمز استرداد).
الرمز الخاطئ يُحتسب ضمن حالات القفل نفسها التي تحتسب فيها كلمة المرور الخاطئة، وضمن قفل الرموز الخاص بالحساب، الذي لا تمسحه كلمة المرور الصحيحة أبدًا؛
وبعد accounts.two_factor_challenge_max_attempts من الرموز الخاطئة يُغلق التحدي. وتغلقه أيضًا كلمة مرور جديدة أو تسجيل الخروج من كل الأجهزة.',
            ],
        ],
        'platform.auth.me' => [
            'summary' => [
                'The signed-in administrator',
                'مدير المنصة المسجَّل دخوله',
            ],
        ],
        'platform.auth.updateProfile' => [
            'summary' => [
                'Update my settings',
                'تعديل إعداداتي',
            ],
            'description' => [
                'The administrator\'s own settings: locale (ar | en), the language of the
panel\'s messages when it sends no Accept-Language, and of their emails.',
                'إعدادات مدير المنصة الخاصة به: locale (ar | en)، وهي لغة رسائل اللوحة حين لا ترسل Accept-Language، ولغة رسائله البريدية.',
            ],
        ],
        'platform.auth.logout' => [
            'summary' => [
                'Sign out',
                'تسجيل الخروج',
            ],
        ],
        'platform.auth.changePassword' => [
            'summary' => [
                'Change my password',
                'تغيير كلمة المرور',
            ],
            'description' => [
                'Every administrator changes their own password; all their other sessions end.',
                'كل مدير يغيّر كلمة مروره بنفسه؛ وتنتهي جميع جلساته الأخرى.',
            ],
        ],
        'platform.auth.setupTwoFactor' => [
            'summary' => [
                'Start setting up two-step sign-in',
                'بدء إعداد التحقق بخطوتين',
            ],
            'description' => [
                'Needs the administrator\'s current password (audit IDN-02). Wrong
passwords count toward the sign-in lockout.',
                'يتطلب كلمة المرور الحالية للمشرف (التدقيق IDN-02). وتُحتسب كلمات المرور الخاطئة ضمن قفل تسجيل الدخول.',
            ],
            'body' => [
                'password' => [
                    'The account\'s current password.',
                    'كلمة المرور الحالية للحساب.',
                ],
            ],
        ],
        'platform.auth.confirmTwoFactor' => [
            'summary' => [
                'Turn two-step sign-in on',
                'تفعيل التحقق بخطوتين',
            ],
        ],
        'platform.auth.disableTwoFactor' => [
            'summary' => [
                'Turn two-step sign-in off',
                'إيقاف التحقق بخطوتين',
            ],
            'body' => [
                'password' => [
                    'The account\'s current password.',
                    'كلمة المرور الحالية للحساب.',
                ],
                'code' => [
                    'A code from the authenticator app. Send it or recovery_code.',
                    'رمز من تطبيق المصادقة. أرسله أو أرسل recovery_code.',
                ],
                'recovery_code' => [
                    'One of the recovery codes, instead of code.',
                    'أحد رموز الاسترداد، بدلًا من code.',
                ],
            ],
        ],
        'platform.auth.regenerateRecoveryCodes' => [
            'summary' => [
                'New recovery codes',
                'رموز استرداد جديدة',
            ],
            'body' => [
                'password' => [
                    'The account\'s current password.',
                    'كلمة المرور الحالية للحساب.',
                ],
                'code' => [
                    'A code from the authenticator app. Send it or recovery_code.',
                    'رمز من تطبيق المصادقة. أرسله أو أرسل recovery_code.',
                ],
                'recovery_code' => [
                    'One of the recovery codes, instead of code.',
                    'أحد رموز الاسترداد، بدلًا من code.',
                ],
            ],
        ],
        'platform.plan.catalog' => [
            'summary' => [
                'Entitlement keys',
                'مفاتيح الميزات',
            ],
            'description' => [
                'The keys a plan can set (config/entitlements.php), for building the form.',
                'المفاتيح التي يمكن أن تحددها الباقة (config/entitlements.php)، لبناء النموذج.',
            ],
        ],
        'platform.plan.index' => [
            'summary' => [
                'List plans',
                'عرض الباقات',
            ],
        ],
        'platform.plan.store' => [
            'summary' => [
                'Create a plan',
                'إنشاء باقة',
            ],
        ],
        'platform.plan.show' => [
            'summary' => [
                'Show a plan',
                'عرض باقة',
            ],
        ],
        'platform.plan.update' => [
            'summary' => [
                'Update a plan',
                'تعديل باقة',
            ],
            'description' => [
                'Prices, commission and policies (the plan\'s terms) are frozen on each
store\'s subscription: a change reaches the stores already on the plan
only when their terms are refreshed (refresh_terms on the store), and
needs a reason (at least 3 characters). Entitlements reach every store
on the plan at once: lowering one is previewed (dry_run) and confirmed
(confirm), and the impact is worked out in a queued job (impact.run;
poll GET admin/plans/{id}/impact-runs/{runId}). Every field changed is
kept in the plan\'s history (GET admin/plans/{id}/changes).',
                'الأسعار والعمولة والسياسات (شروط الباقة) مثبّتة على اشتراك كل متجر: لا يصل تغييرها إلى المتاجر المشتركة في الباقة إلا عند تحديث شروطها (refresh_terms على المتجر)، ويتطلب سببًا (3 أحرف على الأقل). أما المزايا فتصل إلى كل متاجر الباقة فورًا: إنقاص أيٍّ منها يُعرض أثره أولًا (dry_run) ثم يُؤكَّد (confirm)، ويُحسب أثره في مهمة في قائمة الانتظار (impact.run؛ تُتابَع عبر GET admin/plans/{id}/impact-runs/{runId}). ويُحفظ كل حقل تغيّر في سجل الباقة (GET admin/plans/{id}/changes).',
            ],
        ],
        'platform.plan.destroy' => [
            'summary' => [
                'Retire a plan (DELETE)',
                'إيقاف باقة (DELETE)',
            ],
            'description' => [
                'Plans are never deleted (audit BIL-10, BIL-15): this retires it
(is_active and is_public false), keeps the row and its key for ever and
records it with the reason. Refused (409 plan_in_use) while any store
is on it, has a downgrade scheduled or an upgrade waiting to be paid to
it, or would be given it back after paying (a platform-wide check), and
for the default and the trial plan.',
                'لا تُحذف الباقات أبدًا (التدقيق BIL-10 وBIL-15): هذا الطلب يوقف الباقة (is_active وis_public بقيمة false)، ويُبقي صفّها ومفتاحها إلى الأبد، ويسجّل ذلك مع السبب. ويُرفض (409 plan_in_use) ما دام أي متجر مشتركًا فيها، أو لديه نزول مجدول أو ترقية تنتظر الدفع إليها، أو ستُعاد إليه بعد الدفع (فحص على مستوى المنصة كلها)، كما يُرفض للباقة الافتراضية والباقة التجريبية.',
            ],
        ],
        'platform.plan.impactRun' => [
            'summary' => [
                'A plan-impact run',
                'حساب أثر تغيير باقة',
            ],
            'description' => [
                'Where the working-out of a plan change\'s impact stands (queued,
running, completed, failed) and, once completed, the impact.',
                'أين وصل حساب أثر تغيير الباقة (queued أو running أو completed أو failed)، والأثر نفسه بعد اكتماله.',
            ],
        ],
        'platform.plan.changes' => [
            'summary' => [
                'A plan\'s history',
                'سجل تغييرات باقة',
            ],
            'description' => [
                'Every change to the plan, newest first: the field, the old and new
value, the platform admin and the reason (audit BIL-15).',
                'كل تغيير على الباقة، الأحدث أولًا: الحقل، والقيمة القديمة والجديدة، ومسؤول المنصة، والسبب (التدقيق BIL-15).',
            ],
        ],
        'platform.addon.index' => [
            'summary' => [
                'List add-ons',
                'عرض الإضافات',
            ],
        ],
        'platform.addon.store' => [
            'summary' => [
                'Create an add-on',
                'إنشاء إضافة',
            ],
        ],
        'platform.addon.update' => [
            'summary' => [
                'Update an add-on',
                'تعديل إضافة',
            ],
            'description' => [
                'Stores that already have it keep the price and the entitlements they
were given it at: a change reaches new grants, and the holders only
when they are refreshed (POST /platform/admin/addons/{id}/refresh-holders).
Taking something out of what it gives needs confirm: true once stores
hold it; dry_run: true only says what the change would do. A change of
price, currency or interval needs a reason; every field changed is
kept in its history (GET admin/addons/{id}/changes, audit BIL-15).',
                'المتاجر التي لديها الإضافة بالفعل تحتفظ بالسعر والمزايا التي مُنحتها بها: يصل التغيير إلى المنح الجديدة فقط، ولا يصل إلى المتاجر الحالية إلا عند تحديثها (POST /platform/admin/addons/{id}/refresh-holders). إنقاص ما تمنحه الإضافة يتطلب confirm: true ما دامت هناك متاجر لديها؛ و dry_run: true يعرض أثر التغيير فقط دون حفظه. وتغيير السعر أو العملة أو المدة يتطلب سببًا، ويُحفظ كل حقل تغيّر في سجلها (GET admin/addons/{id}/changes، التدقيق BIL-15).',
            ],
        ],
        'platform.addon.refreshHolders' => [
            'summary' => [
                'Refresh the holders of an add-on',
                'تحديث المتاجر التي لديها إضافة',
            ],
            'description' => [
                'POST /platform/admin/addons/{id}/refresh-holders {reason, confirm?, dry_run?}:
every store that has the add-on now moves to its price and entitlements
as they are today. A billing decision: it needs the "billing" permission
and a reason, and each store\'s change is kept in its billing changes.
If it takes something away from any store, it needs confirm: true.',
                'POST /platform/admin/addons/{id}/refresh-holders {reason, confirm?, dry_run?}: تنتقل كل المتاجر التي لديها الإضافة إلى سعرها ومزاياها كما هي اليوم. هذا قرار مالي: يتطلب صلاحية "billing" وسببًا، ويُحفظ تغيير كل متجر في سجل تغييراته المالية. وإن كان يسحب شيئًا من أي متجر، فإنه يتطلب confirm: true.',
            ],
        ],
        'platform.addon.destroy' => [
            'summary' => [
                'Retire an add-on (DELETE)',
                'إيقاف إضافة (DELETE)',
            ],
            'description' => [
                'Add-ons are never deleted (audit BIL-15): this retires it (is_active
and is_public false), keeps the row and its key for ever and records
it with the reason. Refused (409 addon_in_use) while any store holds
it (a platform-wide check): end it on those stores first, or retire it
with PATCH is_active: false, which lets the holders keep it.',
                'لا تُحذف الإضافات أبدًا (التدقيق BIL-15): هذا الطلب يوقف الإضافة (is_active وis_public بقيمة false)، ويُبقي صفّها ومفتاحها إلى الأبد، ويسجّل ذلك مع السبب. ويُرفض (409 addon_in_use) ما دام أي متجر يملكها (فحص على مستوى المنصة كلها): أنهِها لدى تلك المتاجر أولًا، أو أوقِفها عبر PATCH is_active: false فتحتفظ بها المتاجر التي لديها.',
            ],
        ],
        'platform.addon.changes' => [
            'summary' => [
                'An add-on\'s history',
                'سجل تغييرات إضافة',
            ],
            'description' => [
                'Every change to the add-on, newest first: the field, the old and new
value, the platform admin and the reason (audit BIL-15).',
                'كل تغيير على الإضافة، الأحدث أولًا: الحقل، والقيمة القديمة والجديدة، ومسؤول المنصة، والسبب (التدقيق BIL-15).',
            ],
        ],
        'platform.billing.catalog' => [
            'summary' => [
                'Plans and prices',
                'الباقات والأسعار',
            ],
            'description' => [
                'The pricing page: public, no store and no sign-in.',
                'صفحة الأسعار: عامة، دون متجر ودون تسجيل دخول.',
            ],
        ],
        'platform.blueprints' => [
            'summary' => [
                'Store kinds',
                'أنواع المتاجر',
            ],
        ],
        'platform.terms' => [
            'summary' => [
                'The platform\'s terms',
                'شروط المنصة',
            ],
            'description' => [
                'The platform\'s terms in force: sign-up sends accept_terms with this version.',
                'شروط المنصة السارية: يرسل التسجيل accept_terms مع هذا الإصدار.',
            ],
        ],
        'platform.slugAvailability' => [
            'summary' => [
                'Check a store slug',
                'التحقق من المعرّف النصي للمتجر',
            ],
        ],
        'platform.role.storePermissions' => [
            'summary' => [
                'Store permissions for ready-made roles',
                'صلاحيات المتجر للأدوار الجاهزة',
            ],
            'description' => [
                'What a STORE role can be made of, for the screen that edits the ready-made
roles new stores start with (roles.store_presets).',
                'ما يمكن أن يتكوّن منه دور في المتجر، لشاشة تعديل الأدوار الجاهزة التي تبدأ بها المتاجر الجديدة (roles.store_presets).',
            ],
        ],
        'platform.settings.show' => [
            'summary' => [
                'Platform settings',
                'إعدادات المنصة',
            ],
        ],
        'platform.settings.update' => [
            'summary' => [
                'Update platform settings',
                'تعديل إعدادات المنصة',
            ],
            'description' => [
                'Partial: what is not sent stays as it is. Takes effect at once;
invoices already issued keep the due date they were given.

reason (3 to 300 characters) is required when a billing or terms
setting, or an outbound address, would really change (422 otherwise);
optional for the other groups. With dry_run nothing is saved and the
impact is worked out on the new values, with failed_stores in each section.

security.platform_allowed_cidrs (where the platform API may be called
from) is changed only by a super administrator (403 otherwise), with a
reason; a list that leaves out the address of the caller is refused (422)
unless confirm_own_ip_excluded is true.',
                'تعديل جزئي: ما لا يُرسل يبقى كما هو. يسري فورًا؛ والفواتير الصادرة مسبقًا تحتفظ بتاريخ الاستحقاق الذي أُعطي لها.

السبب reason (من 3 إلى 300 حرف) مطلوب عندما يتغير فعلًا إعداد من إعدادات الفوترة أو الشروط، أو عنوان يتصل به الخادم (وإلا فالرد 422)؛ واختياري لبقية المجموعات. مع dry_run لا يُحفظ شيء، ويُحسب الأثر على القيم الجديدة، مع قائمة failed_stores في كل قسم.

لا يغيّر security.platform_allowed_cidrs (العناوين التي يُسمح منها باستدعاء API المنصة) إلا المشرف العام (وإلا فالرد 403)، مع ذكر سبب؛ وتُرفض القائمة التي لا تشمل عنوان المستدعي نفسه (422) ما لم تكن confirm_own_ip_excluded تساوي true.',
            ],
        ],
        'platform.settings.history' => [
            'summary' => [
                'Settings history',
                'سجل الإعدادات',
            ],
            'description' => [
                'Every change ever made, newest first: group, key, old → new, who, when.',
                'كل تغيير أُجري على الإطلاق، الأحدث أولًا: المجموعة، والمفتاح، والقيمة القديمة ← الجديدة، ومن، ومتى.',
            ],
        ],
        'platform.storeBilling.show' => [
            'summary' => [
                'A store\'s billing',
                'فوترة متجر',
            ],
            'parameters' => [
                'status' => [
                    'open | partly_paid | paid | void',
                    'open | partly_paid | paid | void',
                ],
            ],
        ],
        'platform.storeBilling.run' => [
            'summary' => [
                'Run billing for a store',
                'تشغيل الفوترة لمتجر',
            ],
            'description' => [
                'Run this store\'s billing now instead of waiting for tonight, exactly as
the nightly run does (audit BIL-04): every invoice that has fallen due,
the trial\'s status and the over-limit state. Answers every invoice
issued (oldest cycle first) and the standing worked out again.

Only an operating store (active or winding down) is billed: a closed one
answers 409 store_not_operating.closed; a suspended one answers 409
store_not_operating.suspended unless force: true is sent with a reason
(kept in the store\'s billing changes as billing_run_forced).',
                'تشغيل فوترة هذا المتجر الآن بدلًا من انتظار الليلة، تمامًا كما يفعل التشغيل الليلي (التدقيق BIL-04): كل فاتورة حلّ موعدها، وحالة الفترة التجريبية، وحالة تجاوز الحدود. ويعيد كل الفواتير الصادرة (الأقدم دورةً أولًا) والوضع المالي بعد إعادة حسابه.

لا يُفوتر إلا متجر عامل (نشط أو في مرحلة الإنهاء): المغلق يعيد 409 store_not_operating.closed، والموقوف يعيد 409 store_not_operating.suspended ما لم يُرسل force: true مع سبب (يُحفظ في التغييرات المالية للمتجر باسم billing_run_forced).',
            ],
        ],
        'platform.storeBilling.pay' => [
            'summary' => [
                'Record an invoice payment',
                'تسجيل دفعة لفاتورة',
            ],
            'description' => [
                'Confirm that money arrived for an invoice: one payment of exactly
`amount` (never implied, never above what is still owed). Less than
the balance leaves the invoice partly_paid; only paid in full settles
it (and starts the plan an upgrade was for).',
                'تأكيد وصول مال لفاتورة: دفعة واحدة بقيمة `amount` تمامًا (لا تُفترض أبدًا، ولا تتجاوز أبدًا ما بقي مستحقًا). الأقل من الرصيد المتبقي يترك الفاتورة partly_paid؛ ولا يسدّدها إلا الدفع الكامل (ويبدأ معه الباقة التي كانت الترقية من أجلها).',
            ],
            'body' => [
                'amount' => [
                    'In minor units. Required: the platform says how much arrived.',
                    'بأصغر وحدة للعملة. مطلوب: المنصة تحدد المبلغ الذي وصل.',
                ],
                'reference' => [
                    'The bank\'s reference. When not sent: the one the merchant reported, if any.',
                    'مرجع البنك. إن لم يُرسل: المرجع الذي أبلغ عنه التاجر، إن وُجد.',
                ],
                'confirm_duplicate' => [
                    'The reference is already on another payment, and this is not the same transfer.',
                    'المرجع مستخدم بالفعل في دفعة أخرى، وهذا ليس التحويل نفسه.',
                ],
            ],
        ],
        'platform.storeBilling.reversePayment' => [
            'summary' => [
                'Reverse an invoice payment',
                'عكس دفعة فاتورة',
            ],
            'description' => [
                'Take back a payment that was confirmed by mistake. The invoice is
owed again for that amount, and the store\'s standing is worked out again.',
                'استرجاع دفعة أُكّدت عن طريق الخطأ. تصبح الفاتورة مستحقة مجددًا بهذا المبلغ، ويُعاد احتساب وضع المتجر.',
            ],
        ],
        'platform.storeBilling.void' => [
            'summary' => [
                'Void an invoice',
                'إلغاء فاتورة',
            ],
            'description' => [
                'Write an invoice off.',
                'شطب فاتورة.',
            ],
        ],
        'platform.storeBilling.rejectClaim' => [
            'summary' => [
                'Reject a payment claim',
                'رفض إفادة دفع',
            ],
            'description' => [
                'The transfer the merchant reported could not be found: the invoice
counts as unpaid again and the merchant sees the reason.',
                'تعذّر العثور على التحويل الذي أبلغ عنه التاجر: تُحتسب الفاتورة غير مدفوعة مجددًا ويرى التاجر السبب.',
            ],
        ],
        'platform.store.index' => [
            'summary' => [
                'List stores',
                'عرض قائمة المتاجر',
            ],
            'parameters' => [
                'search' => [
                    'Store name, slug, or the owner\'s email.',
                    'اسم المتجر، أو المعرّف النصي، أو البريد الإلكتروني لمالك المتجر.',
                ],
                'billing_status' => [
                    'active | past_due | restricted',
                    'active | past_due | restricted',
                ],
                'payment_claimed' => [
                    'true: stores with a reported transfer waiting to be confirmed, oldest first.',
                    'true: المتاجر التي أبلغت عن تحويل ينتظر التأكيد، الأقدم أولًا.',
                ],
            ],
        ],
        'platform.store.show' => [
            'summary' => [
                'Show a store',
                'عرض متجر',
            ],
        ],
        'platform.store.update' => [
            'summary' => [
                'Update a store',
                'تحديث متجر',
            ],
            'description' => [
                'Change a store\'s plan, wind it down, suspend or reopen it, or move the end of its trial.
(Closing goes through POST /platform/stores/{id}/close. A closed store is reopened
only by POST /platform/stores/{id}/reopen.)

The whole change is one transaction with the store\'s row locked (audit PLT-06):
if any part fails (the plan switch, say), nothing of it is kept. Sending the
status a store already has, when the billing run put it there, makes it a
platform decision (status_reason platform, a history row from = to, paying no
longer reopens it): it needs a reason like any change of status (audit TEN-05).',
                'تغيير باقة المتجر، أو تصفيته تدريجيًا، أو تعليقه أو إعادة فتحه، أو تعديل موعد انتهاء فترته التجريبية.
(الإغلاق عبر POST /platform/stores/{id}/close. ولا يُعاد فتح متجر مغلق إلا عبر POST /platform/stores/{id}/reopen.)

التغيير كله معاملة واحدة وصف المتجر مقفل (التدقيق PLT-06): إن فشل أي جزء منه (تبديل الباقة مثلًا) لا يُحفظ منه شيء. وإرسال الحالة نفسها التي وضع تشغيلُ الفوترة المتجرَ فيها يجعلها قرارًا من المنصة (status_reason platform، وسطر في السجل من = إلى، ولم يعد الدفع يعيد فتحه): ويتطلب سببًا مثل أي تغيير للحالة (التدقيق TEN-05).',
            ],
            'body' => [
                'status' => [
                    'active | winding_down | suspended. Every change is kept, with the reason.',
                    'active | winding_down | suspended. يُحفظ كل تغيير مع سببه.',
                ],
                'trial_ends_at' => [
                    'null ends the trial now.',
                    'القيمة null تُنهي الفترة التجريبية الآن.',
                ],
                'paid_through' => [
                    'How far the fixed fee counts as covered: a date in the future is free time
until then; null means it is invoiced on the next billing run.',
                    'الحد الذي تُعدّ الرسوم الثابتة مغطاة حتى بلوغه: التاريخ المستقبلي يعني مدة مجانية حتى ذلك الحين؛ والقيمة null تعني أنها تُفوتر في دورة الفوترة التالية.',
                ],
                'refresh_terms' => [
                    'true: move this store to its plan\'s prices as they are today
(a store otherwise keeps the prices it took the plan at).',
                    'true: نقل هذا المتجر إلى أسعار باقته كما هي اليوم
(وإلا يحتفظ المتجر بالأسعار التي اشترك بها في الباقة).',
                ],
                'auto_suspend_exempt' => [
                    'true: this store is never suspended automatically for not paying.',
                    'true: لا يُعلَّق هذا المتجر تلقائيًا أبدًا بسبب عدم الدفع.',
                ],
                'order_limit_policy' => [
                    'Past the monthly order allowance, for this store only; null = what its plan\'s terms say.',
                    'ما يحدث بعد تجاوز الحد الشهري للطلبات، لهذا المتجر فقط؛ null = ما تنص عليه شروط باقته.',
                ],
                'order_limit_policy_ends_at' => [
                    'Until when that policy applies; null (or not sent with the policy) = until changed.
After it, the store\'s terms apply again by themselves.',
                    'حتى متى تسري هذه السياسة؛ null (أو عدم إرسالها مع السياسة) = حتى تغييرها.
بعدها تعود شروط المتجر للسريان تلقائيًا.',
                ],
                'reason' => [
                    'Why: required when the status, the plan, the prices, the paid time, the trial,
the order-limit policy (or its end date) or the exemption change.',
                    'السبب: مطلوب عند تغيير الحالة أو الباقة أو الأسعار أو المدة المدفوعة أو الفترة التجريبية أو سياسة حد الطلبات (أو تاريخ انتهائها) أو الإعفاء.',
                ],
            ],
        ],
        'platform.storeCapability.show' => [
            'summary' => [
                'A store\'s capabilities',
                'قدرات متجر',
            ],
            'description' => [
                'The same list as GET /admin/store/capabilities, for the store {id}.',
                'القائمة نفسها التي يردّها GET /admin/store/capabilities، للمتجر {id}.',
            ],
        ],
        'platform.storeCapability.update' => [
            'summary' => [
                'Switch a store\'s capabilities',
                'تفعيل قدرات متجر أو إيقافها',
            ],
            'description' => [
                '{capabilities: {key: "on" | "off"}, reason (3-300)}: recorded with
source platform and the administrator\'s id and name. Not counted in the
store\'s daily allowance, and not bound by its plan (the capability is
still blocked by the plan where an entitlement gates it: blocked_by
plan). What a capability needs must stay on (409 capability_requires,
capability_required_by). Nothing is deleted.',
                '{capabilities: {key: "on" | "off"}, reason (3-300)}: يُسجَّل بالمصدر platform ومعرّف المشرف واسمه. لا يُحسب ضمن الحد اليومي للمتجر، ولا تقيّده باقته (وتبقى القدرة ممنوعة بالباقة حيث تتحكم فيها ميزة من الباقة: blocked_by plan). وما تحتاج إليه القدرة يجب أن يبقى مفعَّلًا (409 capability_requires وcapability_required_by). لا يُحذف شيء.',
            ],
        ],
        'platform.storeReport.index' => [
            'summary' => [
                'Stores report',
                'تقرير المتاجر',
            ],
            'parameters' => [
                'from' => [
                    'Orders placed from the start of `from` to the end of `to`: days in the time zone of the report (meta.timezone).',
                    'الطلبات المُنشأة من بداية `from` حتى نهاية `to`: أيام بالمنطقة الزمنية للتقرير (meta.timezone).',
                ],
                'base' => [
                    'placed (default): order rates over the orders placed in the range · closed: over those that have ended.',
                    'placed (الافتراضي): معدلات الطلبات من الطلبات المُنشأة في المدة · closed: من الطلبات التي انتهت فقط.',
                ],
                'status' => [
                    'Only stores in these states (comma separated), on this plan, in this currency, or whose name or address contains this.',
                    'المتاجر في هذه الحالات فقط (مفصولة بفواصل)، أو على هذه الباقة، أو بهذه العملة، أو التي يتضمن اسمها أو عنوانها هذا النص.',
                ],
                'flagged_only' => [
                    'true: only stores with at least one rate flagged.',
                    'true: المتاجر التي لديها معدل واحد مُعلَّم على الأقل فقط.',
                ],
            ],
        ],
        'platform.store.transferOwner' => [
            'summary' => [
                'Transfer a store\'s ownership',
                'نقل ملكية متجر',
            ],
            'description' => [
                'POST /platform/stores/{id}/owner {email, name?, reason}: a super
administrator only (the owner\'s decision D-14). The store\'s ownership
moves to one of its team members, or to a new account. The old owner
stays, as a team member with no permissions until the new owner gives
some, and is signed out everywhere. The old owner, the new owner and the
store\'s contact email are emailed, each in their language. A new account
gets its own invitation to set its password (valid
accounts.passwords.new_owner_invite_minutes) and can sign in only after
accounts.ownership.new_owner_delay_hours. The new owner accepts the
platform\'s terms at their first request. Kept, with who and why.',
                'POST /platform/stores/{id}/owner {email, name?, reason}: للمشرف العام فقط (قرار المالك D-14). تنتقل ملكية المتجر إلى أحد أعضاء فريقه، أو إلى حساب جديد. يبقى المالك السابق عضو فريق بلا صلاحيات حتى يمنحه المالك الجديد بعضها، ويُسجَّل خروجه من كل الجلسات. يُرسَل بريد إلى المالك السابق والمالك الجديد وبريد التواصل الخاص بالمتجر، كلٌّ بلغته. ويتلقى الحساب الجديد دعوة خاصة لتعيين كلمة المرور (صالحة accounts.passwords.new_owner_invite_minutes) ولا يمكنه تسجيل الدخول إلا بعد accounts.ownership.new_owner_delay_hours. ويقبل المالك الجديد شروط المنصة عند أول طلب له. يُحفظ الإجراء مع منفّذه وسببه.',
            ],
        ],
        'platform.store.close' => [
            'summary' => [
                'Close a store',
                'إغلاق متجر',
            ],
            'description' => [
                'POST /platform/stores/{id}/close {reason, basis?}:

  basis owner_request (the default): only after the owner asked and
  acknowledged what the store still owes (as it stands now). If it
  changed since, the request goes back to the owner (409
  close_obligations_changed, kept as a "reset" step of the request).

  basis platform (the owner\'s decision D-04): the platform closes the
  store on its own, with a reason, in any status but closed (an
  abandoned or suspended store). Recorded with reason code "platform";
  an open request of the owner is confirmed with it.

Before the status changes, what the store has run up with the platform
and is not invoiced yet goes on a last invoice (audit TEN-08). The store
is closed: nothing is deleted, its storefront is gone, and its owner can
still sign in to read and export.',
                'POST /platform/stores/{id}/close {reason, basis?}:

  basis owner_request (الافتراضي): فقط بعد أن يطلب المالك الإغلاق ويُقرّ بما لا يزال على المتجر (كما هو الآن). وإن تغيّر ذلك منذئذ يعود الطلب إلى المالك (409 close_obligations_changed، ويُحفظ خطوةَ "reset" في الطلب).

  basis platform (قرار المالك D-04): تُغلق المنصة المتجر من تلقاء نفسها، مع سبب، في أي حالة عدا الإغلاق (متجر مهجور أو معلّق). يُسجَّل برمز السبب "platform"؛ ويُؤكَّد معه أي طلب مفتوح من المالك.

قبل تغيير الحالة، يوضع ما تراكم على المتجر للمنصة ولم يُفوتَر بعد على فاتورة أخيرة (التدقيق TEN-08). يُغلق المتجر: لا يُحذف شيء، وتختفي واجهة المتجر، ويظل بإمكان مالكه تسجيل الدخول للاطلاع والتصدير.',
            ],
            'body' => [
                'basis' => [
                    'owner_request | platform',
                    'owner_request | platform',
                ],
            ],
        ],
        'platform.store.reopen' => [
            'summary' => [
                'Reopen a closed store',
                'إعادة فتح متجر مغلق',
            ],
            'description' => [
                'POST /platform/stores/{id}/reopen {reason}: a super administrator only
(the owner\'s decision D-03). The store becomes active again; the change
is kept in its status history, the close request that closed it is
marked "reopened" with who and why, and its billing starts again from
today: a fixed fee whose paid time ran out is invoiced from the reopening
(not for the time it was closed), and the cycles spent closed carry no
add-on charges.',
                'POST /platform/stores/{id}/reopen {reason}: للمشرف العام فقط (قرار المالك D-03). يعود المتجر نشطًا؛ ويُحفظ التغيير في سجل حالاته، ويُعلَّم طلب الإغلاق الذي أُغلق به بأنه "reopened" مع منفّذه وسببه، وتبدأ فوترته من جديد من اليوم: الرسوم الثابتة التي انتهت مدتها المدفوعة تُفوتر من تاريخ إعادة الفتح (لا عن مدة الإغلاق)، ولا تُحتسب رسوم إضافات عن الدورات التي قضاها مغلقًا.',
            ],
        ],
        'platform.store.resetUserTwoFactor' => [
            'summary' => [
                'Reset a store account\'s two-step sign-in',
                'إعادة ضبط التحقق بخطوتين لحساب في متجر',
            ],
            'description' => [
                'POST /platform/stores/{id}/users/{userId}/2fa/reset {reason}: a store
account lost its phone and its recovery codes. The owner\'s needs a
super administrator (D-14), and the store\'s contact email is told. Its two-factor sign-in is
cleared and its sessions end; it signs in with its password and may set
two-factor up again. Kept in the store\'s audit log, with who and why.',
                'POST /platform/stores/{id}/users/{userId}/2fa/reset {reason}: فقد حساب في المتجر هاتفه ورموز الاسترداد الخاصة به. حساب المالك يتطلب مشرفًا عامًّا (D-14)، ويُبلَّغ بريد التواصل الخاص بالمتجر. يُمسح التحقق بخطوتين للحساب وتنتهي جلساته؛ فيسجّل الدخول بكلمة المرور ويمكنه إعداد التحقق بخطوتين مجددًا. يُحفظ في سجل العمليات للمتجر مع منفّذه وسببه.',
            ],
        ],
        'platform.store.setOverride' => [
            'summary' => [
                'Set an entitlement override',
                'تعيين استثناء لميزة',
            ],
            'description' => [
                'Give this one store something its plan does not (or take something
away), optionally until a date. One override in force per key:
setting it again ends the one in force (kept, with who and why) and
starts the new one. Nothing is overwritten. On a billed key
(max_orders_per_month, max_messages_per_month) it is a billing
decision: it needs the "billing" permission and is kept in the
store\'s billing changes.',
                'منح هذا المتجر وحده شيئًا لا تتيحه باقته (أو سحب شيء منه)، مع إمكانية تحديده بتاريخ. استثناء واحد سارٍ لكل مفتاح: تعيينه مجددًا يُنهي الاستثناء الساري (ويُحفظ مع منفّذه وسببه) ويبدأ الجديد. لا يُكتب فوق أي شيء. وعلى مفتاح مفوتر (max_orders_per_month و max_messages_per_month) يكون قرارًا ماليًا: يتطلب صلاحية "billing" ويُحفظ في سجل التغييرات المالية للمتجر.',
            ],
        ],
        'platform.store.removeOverride' => [
            'summary' => [
                'Remove an entitlement override',
                'إزالة استثناء لميزة',
            ],
            'description' => [
                'It ends now, with who and why ({reason}); the row is kept.',
                'ينتهي الآن، مع منفّذه وسببه ({reason})؛ ويبقى السجل محفوظًا.',
            ],
        ],
        'platform.store.addAddon' => [
            'summary' => [
                'Give a store an add-on',
                'منح متجر إضافة',
            ],
            'description' => [
                'A billing decision, gift or not: it needs the "billing" permission and
a reason, and is kept in the store\'s billing changes. The add-on\'s
price, currency, interval and what it gives are frozen on the store\'s
copy: a later change to the add-on does not reach it.',
                'قرار مالي، هدية كانت أم لا: يتطلب صلاحية "billing" وسببًا، ويُحفظ في سجل التغييرات المالية للمتجر. يُثبَّت سعر الإضافة وعملتها ومدتها وما تمنحه على نسخة المتجر: أي تغيير لاحق للإضافة لا يصل إليها.',
            ],
            'body' => [
                'billable' => [
                    'false = a gift: the store gets it and is never invoiced for it.',
                    'false = هدية: يحصل عليها المتجر ولا يُفوتر عليها أبدًا.',
                ],
                'ends_at' => [
                    'null = until removed.',
                    'null = حتى الإزالة.',
                ],
            ],
        ],
        'platform.store.removeAddon' => [
            'summary' => [
                'Remove a store\'s add-on',
                'إزالة إضافة من متجر',
            ],
            'description' => [
                'It ends now (ends_at), with who and why ({reason}); the row is kept.
A billing decision: it needs the "billing" permission.',
                'تنتهي الآن (ends_at)، مع منفّذها وسببها ({reason})؛ ويبقى السجل محفوظًا. وهذا قرار مالي: يتطلب صلاحية "billing".',
            ],
        ],
        'storefront.checkout.quote' => [
            'summary' => [
                'Price a cart',
                'تسعير السلة',
            ],
        ],
        'storefront.checkout.place' => [
            'summary' => [
                'Place an order',
                'إنشاء طلب',
            ],
        ],
        'storefront.checkout.trackByToken' => [
            'summary' => [
                'Track an order by its link',
                'تتبع طلب عبر رابطه',
            ],
            'description' => [
                'The tracking link: an unguessable token handed out when the order
was placed. This is the way to follow an order.',
                'رابط التتبع: رمز يتعذّر تخمينه يُسلَّم عند إنشاء الطلب. وهو الطريقة المعتمدة لمتابعة الطلب.',
            ],
        ],
        'storefront.checkout.track' => [
            'summary' => [
                'Track an order by number and phone',
                'تتبع طلب برقمه ورقم الهاتف',
            ],
            'description' => [
                'Fallback for a shopper who lost the link: the order number plus the
phone number it was placed with. Order numbers are sequential, so
this one is rate-limited hard.',
                'بديل للمتسوق الذي فقد الرابط: رقم الطلب مع رقم الهاتف الذي أُنشئ به. أرقام الطلبات متسلسلة، لذا يخضع هذا المسار لحد طلبات صارم.',
            ],
        ],
        'storefront.orderConfirmation.confirm' => [
            'summary' => [
                'Confirm an order from its tracking link',
                'تأكيد طلب من رابط تتبعه',
            ],
            'description' => [
                'The shopper\'s "Confirm", as the button on the WhatsApp message: a pending order whose
confirmation was asked moves to confirmed (or the answer is only recorded, when the store
set on_confirm to mark_only). An order that already moved, or was already answered, changes
nothing: outcome late_answer.',
                '«تأكيد» المتسوق، كالزر الموجود في رسالة واتساب: الطلب المعلّق الذي طُلب تأكيده ينتقل إلى مؤكَّد (أو يُسجَّل الرد فقط إذا ضبط المتجر on_confirm على mark_only). والطلب الذي تغيّرت حالته أو سبق الرد عليه لا يتغير فيه شيء: النتيجة late_answer.',
            ],
        ],
        'storefront.orderConfirmation.decline' => [
            'summary' => [
                'Decline an order from its tracking link',
                'رفض طلب من رابط تتبعه',
            ],
            'description' => [
                'The shopper\'s "Cancel", as the button on the WhatsApp message: the pending order is
cancelled with the close reason declined_on_confirmation (or the answer is only recorded,
on_cancel mark_only). By default it does not count against the customer.',
                '«إلغاء» المتسوق، كالزر الموجود في رسالة واتساب: يُلغى الطلب المعلّق بسبب الإغلاق declined_on_confirmation (أو يُسجَّل الرد فقط مع on_cancel ‏mark_only). ولا يُحتسب ذلك على العميل افتراضيًا.',
            ],
        ],
        'storefront.unsubscribe.show' => [
            'summary' => [
                'Unsubscribe page',
                'صفحة إلغاء الاشتراك',
            ],
        ],
        'storefront.unsubscribe.unsubscribe' => [
            'summary' => [
                'Unsubscribe from marketing',
                'إلغاء الاشتراك في الرسائل التسويقية',
            ],
        ],
        'storefront.review.index' => [
            'summary' => [
                'A product\'s reviews',
                'تقييمات منتج',
            ],
            'description' => [
                'The published reviews of one product, with its numbers in "meta".',
                'التقييمات المنشورة لمنتج واحد، مع أرقامه في "meta".',
            ],
        ],
        'storefront.review.reviewable' => [
            'summary' => [
                'What the shopper can review',
                'ما يمكن للمتسوق تقييمه',
            ],
            'description' => [
                '"What can I review?" — for a signed-in shopper everything delivered
to them, for a guest what was in the order whose link they hold
(?tracking_token=). Each with the review already written, if any.',
                '"ماذا يمكنني أن أقيّم؟" — للمتسوق المسجّل دخوله: كل ما سُلِّم إليه، وللزائر: ما كان في الطلب الذي يملك رابطه (?tracking_token=). ومع كلٍّ منها التقييم المكتوب بالفعل، إن وُجد.',
            ],
            'parameters' => [
                'status' => [
                    'pending (default): not reviewed yet · reviewed · all',
                    'pending (الافتراضي): لم يُقيَّم بعد · reviewed · all',
                ],
            ],
        ],
        'storefront.review.store' => [
            'summary' => [
                'Write a review',
                'كتابة تقييم',
            ],
        ],
        'storefront.review.upload' => [
            'summary' => [
                'Upload a review photo',
                'رفع صورة لتقييم',
            ],
            'description' => [
                'Upload one photo, then send its id in "media_ids" with the review.
Cleaned and re-encoded like every other image the platform stores.',
                'ارفع صورة واحدة، ثم أرسل معرّفها في "media_ids" مع التقييم.
تُنظَّف ويُعاد ترميزها مثل أي صورة أخرى تخزنها المنصة.',
            ],
        ],
        'storefront.review.update' => [
            'summary' => [
                'Edit a review',
                'تعديل تقييم',
            ],
        ],
        'storefront.review.destroy' => [
            'summary' => [
                'Delete a review',
                'حذف تقييم',
            ],
        ],
        'storefront.review.helpful' => [
            'summary' => [
                'Mark a review helpful',
                'تعليم تقييم بأنه مفيد',
            ],
        ],
        'storefront.review.notHelpful' => [
            'summary' => [
                'Take back a helpful vote',
                'سحب تصويت "مفيد"',
            ],
        ],
        'storefront.review.report' => [
            'summary' => [
                'Report a review',
                'الإبلاغ عن تقييم',
            ],
        ],
        'storefront.review.mine' => [
            'summary' => [
                'My reviews',
                'تقييماتي',
            ],
            'description' => [
                'Everything the signed-in shopper has written, whatever its state.',
                'كل ما كتبه المتسوق المسجّل دخوله، أيًّا كانت حالته.',
            ],
        ],
        'storefront.loyalty.show' => [
            'summary' => [
                'My rewards',
                'مكافآتي',
            ],
            'description' => [
                'Everything for the "my rewards" page in one call.',
                'كل ما تحتاجه صفحة "مكافآتي" في طلب واحد.',
            ],
        ],
        'storefront.loyalty.credit' => [
            'summary' => [
                'My store credit',
                'رصيد المتجر الخاص بي',
            ],
        ],
        'storefront.loyalty.points' => [
            'summary' => [
                'My points',
                'نقاطي',
            ],
        ],
        'storefront.loyalty.redeem' => [
            'summary' => [
                'Redeem points',
                'استبدال النقاط',
            ],
            'description' => [
                'Turn points into store credit.',
                'تحويل النقاط إلى رصيد المتجر.',
            ],
        ],
        'storefront.account.show' => [
            'summary' => [
                'My account',
                'حسابي',
            ],
        ],
        'storefront.account.update' => [
            'summary' => [
                'Update my account',
                'تحديث حسابي',
            ],
            'description' => [
                'The phone number is the account\'s identity and cannot be changed here.',
                'رقم الهاتف هو هوية الحساب ولا يمكن تغييره من هنا.',
            ],
        ],
        'storefront.account.orders' => [
            'summary' => [
                'My orders',
                'طلباتي',
            ],
        ],
        'storefront.account.order' => [
            'summary' => [
                'Show one of my orders',
                'عرض أحد طلباتي',
            ],
        ],
        'storefront.account.reorder' => [
            'summary' => [
                'Order again',
                'الطلب مجددًا',
            ],
            'description' => [
                '"Order again": the lines of a past order that can still be bought,
ready to drop into the cart, and the names of those that cannot.
Prices are not copied; the cart is priced afresh by checkout/quote.',
                '"الطلب مجددًا": بنود طلب سابق التي لا يزال شراؤها ممكنًا، جاهزة لإضافتها إلى السلة، وأسماء البنود التي لا يمكن شراؤها.
لا تُنسخ الأسعار؛ تُسعَّر السلة من جديد عبر checkout/quote.',
            ],
        ],
        'storefront.account.addresses' => [
            'summary' => [
                'My addresses',
                'عناويني',
            ],
        ],
        'storefront.account.addAddress' => [
            'summary' => [
                'Add an address',
                'إضافة عنوان',
            ],
            'body' => [
                'label' => [
                    'A name for the address (Home, Work ...).',
                    'اسم للعنوان (المنزل، العمل ...).',
                ],
                'is_default' => [
                    'Make it the default address (the first address always is).',
                    'جعله العنوان الافتراضي (العنوان الأول افتراضي دائمًا).',
                ],
                'region' => [
                    'A region code of the store country (GET /storefront/shipping/regions), or unknown.',
                    'رمز منطقة من دولة المتجر (GET /storefront/shipping/regions)، أو unknown.',
                ],
            ],
        ],
        'storefront.account.updateAddress' => [
            'summary' => [
                'Update an address',
                'تحديث عنوان',
            ],
            'body' => [
                'label' => [
                    'A name for the address (Home, Work ...).',
                    'اسم للعنوان (المنزل، العمل ...).',
                ],
                'is_default' => [
                    'Make it the default address (the first address always is).',
                    'جعله العنوان الافتراضي (العنوان الأول افتراضي دائمًا).',
                ],
                'region' => [
                    'A region code of the store country (GET /storefront/shipping/regions), or unknown.',
                    'رمز منطقة من دولة المتجر (GET /storefront/shipping/regions)، أو unknown.',
                ],
            ],
        ],
        'storefront.account.removeAddress' => [
            'summary' => [
                'Remove an address',
                'إزالة عنوان',
            ],
        ],
        'storefront.customerAuth.requestOtp' => [
            'summary' => [
                'Send a verification code',
                'إرسال رمز التحقق',
            ],
        ],
        'storefront.customerAuth.verifyOtp' => [
            'summary' => [
                'Check a verification code',
                'التحقق من رمز التحقق',
            ],
            'description' => [
                'Confirms the code and hands back the proof to present to register,
reset-password or checkout.',
                'يؤكد الرمز ويعيد الإثبات الذي يُقدَّم إلى register أو reset-password أو checkout.',
            ],
        ],
        'storefront.customerAuth.register' => [
            'summary' => [
                'Create a shopper account',
                'إنشاء حساب متسوق',
            ],
        ],
        'storefront.customerAuth.login' => [
            'summary' => [
                'Shopper sign-in',
                'تسجيل دخول المتسوق',
            ],
        ],
        'storefront.customerAuth.resetPassword' => [
            'summary' => [
                'Reset a shopper\'s password',
                'إعادة تعيين كلمة مرور المتسوق',
            ],
            'description' => [
                'Forgot password: the proof from otp/verify stands in for the old password.',
                'نسيان كلمة المرور: يحلّ الإثبات الصادر من otp/verify محل كلمة المرور القديمة.',
            ],
        ],
        'storefront.customerAuth.logout' => [
            'summary' => [
                'Shopper sign-out',
                'تسجيل خروج المتسوق',
            ],
        ],
        'storefront.customerAuth.changePassword' => [
            'summary' => [
                'Change the shopper\'s password',
                'تغيير كلمة مرور المتسوق',
            ],
        ],
        'storefront.category.index' => [
            'summary' => [
                'List categories',
                'عرض قائمة التصنيفات',
            ],
            'description' => [
                'The categories shoppers can open (see Category::visible), each with
the number of products a shopper finds by opening it: its own and
those of the visible categories under it, as ?category= returns them.',
                'التصنيفات التي يمكن للمتسوقين فتحها (انظر Category::visible)، ومع كلٍّ منها عدد المنتجات التي يجدها المتسوق عند فتحه: منتجاته ومنتجات التصنيفات الظاهرة تحته، كما يُرجعها ?category=.',
            ],
        ],
        'storefront.filter' => [
            'summary' => [
                'Product filters',
                'مرشحات المنتجات',
            ],
            'description' => [
                'The filter sidebar: every filterable product field with its values
and how many products (optionally within one category) have each.
Values no product has are left out.

Counts are tallied from the products\' custom_fields and kept for a
while per store (see FilterCounts); beyond catalogs in the thousands
this moves to a search index.',
                'الشريط الجانبي للتصفية: كل حقل منتج قابل للتصفية مع قيمه وعدد المنتجات (اختياريًا ضمن تصنيف واحد) التي تحمل كل قيمة.
تُستبعد القيم التي لا يحملها أي منتج.

تُحتسب الأعداد من custom_fields للمنتجات وتُحفظ لفترة لكل متجر (انظر FilterCounts)؛ وعند تجاوز الكتالوجات بضعة آلاف ينتقل ذلك إلى فهرس بحث.',
            ],
        ],
        'storefront.product.index' => [
            'summary' => [
                'List products',
                'عرض قائمة المنتجات',
            ],
            'parameters' => [
                'min_rating' => [
                    '"4 stars and up": products with no reviews yet are left out.',
                    '"4 نجوم فأكثر": تُستبعد المنتجات التي لا تقييمات لها بعد.',
                ],
            ],
        ],
        'storefront.product.show' => [
            'summary' => [
                'Show a product',
                'عرض منتج',
            ],
        ],
        'storefront.store.show' => [
            'summary' => [
                'The store',
                'المتجر',
            ],
            'description' => [
                'Everything a storefront needs to boot: identity, theme, shipping
rules, and the merchant-defined fields it has to render.',
                'كل ما تحتاجه واجهة المتجر للإقلاع: الهوية، والسمة، وقواعد الشحن، والحقول التي عرّفها التاجر ويجب عرضها.',
            ],
        ],
        'admin.themeCatalog.index' => [
            'summary' => [
                'List the template catalogue',
                'عرض معرض القوالب',
            ],
            'description' => [
                'Published templates with a released version. Filters: pricing (free |
paid), tag, search (in the name, Arabic or English). sort: featured
(the default template first, then free before paid, then by key; the
default), newest (latest release first) or name (in the request\'s
language). Paged: per_page up to the themes.max_per_page setting (themes.catalog_per_page by default). Each with:
in_library_count (the store\'s themes on it outside the archive);
license_status none | not_required (free) | trial (a paid template the
store is trying) | licensed; addable and add_blocked_reason (none |
library_full | not_available); license (the store\'s licence that has
not ended: id, status pending_payment | active, invoice_id,
activated_at; or null); purchasable and purchase_blocked_reason (none
| free | not_published | already_licensed | request_open).
meta.library: the library\'s use against the plan.',
                'القوالب المنشورة التي لها نسخة صادرة. التصفية: pricing (free |
paid)، وtag، وsearch (في الاسم بالعربية أو الإنجليزية). والترتيب sort: featured
(القالب الافتراضي أولًا، ثم المجانية قبل المدفوعة، ثم بالمفتاح؛ وهو
الافتراضي)، أو newest (الأحدث إصدارًا أولًا)، أو name (بلغة الطلب).
مقسّمة إلى صفحات: per_page حتى إعداد themes.max_per_page (وافتراضيًا themes.catalog_per_page). ومع كل قالب:
in_library_count (ثيمات المتجر المبنية عليه خارج الأرشيف)؛ وlicense_status
none | not_required (مجاني) | trial (قالب مدفوع يجربه المتجر) | licensed؛
وaddable وadd_blocked_reason (none | library_full | not_available)؛
وlicense (ترخيص المتجر الذي لم ينتهِ: id، وstatus pending_payment | active،
وinvoice_id، وactivated_at؛ أو null)؛ وpurchasable وpurchase_blocked_reason (none
| free | not_published | already_licensed | request_open). وmeta.library: استخدام
المكتبة مقابل حد الباقة.',
            ],
        ],
        'admin.themeCatalog.show' => [
            'summary' => [
                'Show a template',
                'عرض قالب',
            ],
            'description' => [
                'Its catalogue entry, its released versions with their changelogs
(newest first), and the sections (each with its name in both
languages), setting groups and presets of its latest version.',
                'بيانات القالب في المعرض، ونسخه الصادرة مع سجل تغييراتها (الأحدث أولًا)،
وأقسام آخر نسخة منه (ولكل قسم اسمه باللغتين) ومجموعات إعداداتها
وإعداداتها الجاهزة.',
            ],
        ],
        'admin.theme.index' => [
            'summary' => [
                'List the theme library',
                'عرض مكتبة الثيمات',
            ],
            'description' => [
                'The published theme first, then the others, newest first. role:
published | unpublished | archived | all (the default). meta says how
many themes the plan allows outside the archive (null = no limit) and
how many there are.',
                'الثيم المنشور أولًا، ثم البقية من الأحدث. role:
published | unpublished | archived | all (الافتراضي). يذكر meta عدد
الثيمات التي تسمح بها الباقة خارج الأرشيف (null = بلا حد) وعدد
الموجود منها.',
            ],
        ],
        'admin.theme.store' => [
            'summary' => [
                'Add a template to the library',
                'إضافة قالب إلى المكتبة',
            ],
            'description' => [
                'An unpublished theme on the template\'s latest version, with its
default settings and page templates. A free template needs no licence
(license_status not_required); a paid one is added as a trial, which
can be edited but not published before it is bought.',
                'ثيم غير منشور على آخر نسخة من القالب، بإعداداته وقوالب صفحاته
الافتراضية. القالب المجاني لا يحتاج إلى ترخيص (license_status
not_required)؛ والمدفوع يُضاف كتجربة تُعدَّل ولا تُنشر قبل شرائه.',
            ],
        ],
        'admin.theme.show' => [
            'summary' => [
                'Show a theme',
                'عرض ثيم',
            ],
            'description' => [
                'With its history (added, renamed, published, archived, settings saved
and published ...) and every time it was published.',
                'مع سجله (الإضافة وإعادة التسمية والنشر والأرشفة وحفظ الإعدادات
ونشرها ...) وكل مرة نُشر فيها.',
            ],
        ],
        'admin.theme.update' => [
            'summary' => [
                'Rename a theme',
                'إعادة تسمية ثيم',
            ],
        ],
        'admin.theme.duplicate' => [
            'summary' => [
                'Duplicate a theme',
                'نسخ ثيم',
            ],
            'description' => [
                'A full unpublished copy (settings and page templates, draft and
published) that records its source.',
                'نسخة كاملة غير منشورة (الإعدادات وقوالب الصفحات، المسودة
والمنشور) تسجّل مصدرها.',
            ],
        ],
        'admin.theme.publish' => [
            'summary' => [
                'Publish a theme',
                'نشر ثيم',
            ],
            'description' => [
                'It replaces the published theme at once (which stays in the library,
unpublished), is recorded in the publication record, and the
storefront is told to refresh. A trial theme cannot be published
(theme_license_required). When products, categories or pages ask for
an alternate template (template_suffix) this theme has no active
template for, it is refused with 409 theme_missing_alternates listing
each type, suffix and how many ask for it; send confirm_fallback: true
to publish anyway: they are shown with the default template, and the
publication\'s note records which.',
                'يحل محل الثيم المنشور فورًا (ويبقى السابق في المكتبة غير منشور)،
ويُسجَّل في سجل النشر، ويُبلَّغ واجهة المتجر بالتحديث. لا يُنشر
ثيم التجربة (theme_license_required). وإن طلبت منتجات أو تصنيفات أو صفحات
قالبًا بديلًا (template_suffix) ليس في هذا الثيم قالب نشط له، يُرفض بـ
409 theme_missing_alternates مع كل نوع واسم وعدد ما يطلبه؛ وأرسل
confirm_fallback: true للنشر رغم ذلك: فتظهر بالقالب الافتراضي، وتسجّل
ملاحظة النشر أيها.',
            ],
        ],
        'admin.theme.archive' => [
            'summary' => [
                'Archive a theme',
                'أرشفة ثيم',
            ],
            'description' => [
                'Not the published one (theme_is_published). Archived themes do not
count toward the plan\'s limit; nothing is deleted.',
                'ليس الثيم المنشور (theme_is_published). الثيمات المؤرشفة لا تُحسب
من حد الباقة؛ ولا يُحذف شيء.',
            ],
        ],
        'admin.theme.restore' => [
            'summary' => [
                'Restore an archived theme',
                'استرجاع ثيم مؤرشف',
            ],
            'description' => [
                'Back to unpublished, if the plan has room for it.',
                'يعود غير منشور، إن كان في الباقة متسع له.',
            ],
        ],
        'admin.theme.settings' => [
            'summary' => [
                'Theme settings',
                'إعدادات الثيم',
            ],
            'description' => [
                'The form to build (the version manifest\'s groups and fields, and its
presets), the working draft, the published values, and whether the
draft has changes not yet published. media lists the images the draft
and the published values point at.',
                'النموذج المطلوب بناؤه (مجموعات ملف تعريف النسخة وحقولها،
وإعداداتها الجاهزة)، والمسودة، والقيم المنشورة، وهل في المسودة
تغييرات لم تُنشر. يذكر media الصور التي تشير إليها المسودة
والقيم المنشورة.',
            ],
        ],
        'admin.theme.updateSettings' => [
            'summary' => [
                'Save the settings draft',
                'حفظ مسودة الإعدادات',
            ],
            'description' => [
                'settings: field id => value; fields left out keep their draft value.
Every value is checked against its field in the manifest (type,
bounds, options, both languages for text) and every image must be an
active image of the store\'s media library ({"mediaId": id}). Saving
adds a "saved" revision; the storefront still shows the published values.',
                'settings: معرّف الحقل => القيمة؛ والحقول غير المرسلة تبقى على قيمتها
في المسودة. تُفحص كل قيمة على حقلها في ملف التعريف (النوع والحدود
والخيارات واللغتين للنصوص)، ويجب أن تكون كل صورة صورة نشطة من
مكتبة وسائط المتجر ({"mediaId": id}). الحفظ يضيف مراجعة "saved"؛
وتظل واجهة المتجر تعرض القيم المنشورة.',
            ],
        ],
        'admin.theme.publishSettings' => [
            'summary' => [
                'Publish the settings',
                'نشر الإعدادات',
            ],
            'description' => [
                'The draft becomes the published values (a "published" revision). On
the store\'s published theme the storefront shows them at once and is
told to refresh.',
                'تصبح المسودة هي القيم المنشورة (مراجعة "published"). وعلى الثيم
المنشور للمتجر تعرضها واجهة المتجر فورًا ويُبلَّغ بالتحديث.',
            ],
        ],
        'admin.themeUpdate.index' => [
            'summary' => [
                'List a theme\'s available updates',
                'عرض التحديثات المتاحة لثيم',
            ],
            'description' => [
                'The newer released versions of its template, newest first, each with
its changelog, the versions it migrates from, chain (the versions an
update passes through, in order; null when none leads from this
theme\'s version) and blocked_reason. latest_version is where an update
without "version" goes (the newest one a chain reaches).
update_blocked_reason: none | no_newer_version | no_migration_path |
license_required (a paid template without an active licence; updates
are free with one) | library_full (the plan\'s max_store_themes).
license: not_required | licensed | missing; library: {limit, used,
full}; reports: the updates already made from this theme.',
                'النسخ الصادرة الأحدث من قالبه، الأحدث أولًا، ومع كل منها سجل تغييراتها،
والنسخ التي تُرحَّل منها، وchain (النسخ التي يمر بها التحديث بالترتيب؛ وnull
إن لم توصل سلسلة من نسخة هذا الثيم) وblocked_reason. وlatest_version هي ما
يذهب إليه التحديث بلا "version" (أحدث نسخة تصلها سلسلة).
update_blocked_reason: none | no_newer_version | no_migration_path |
license_required (قالب مدفوع بلا ترخيص نشط؛ والتحديثات مجانية معه) |
library_full (حد max_store_themes في الباقة). وlicense: not_required |
licensed | missing؛ وlibrary: {limit, used, full}؛ وreports: التحديثات التي
أُجريت من هذا الثيم.',
            ],
        ],
        'admin.themeUpdate.store' => [
            'summary' => [
                'Update a theme to a newer version',
                'تحديث ثيم إلى نسخة أحدث',
            ],
            'description' => [
                'version: a released version newer than the theme\'s (the newest one
reachable when left out). Makes a NEW unpublished theme (origin
updated, parent_store_theme_id the theme updated, named after it with
the version) on that version: the settings and every page template,
alternates included with their state, are carried by the version\'s
migrations, the published document and the draft each on their own
(published documents become "migrated" revisions, drafts its drafts),
then checked against the new version: whatever cannot be carried is
dropped and listed with its reason. The theme updated stays in the
library as it was. A paid template needs the store\'s active licence
(402 theme_license_required; updates are free with it); the plan\'s
max_store_themes applies (402 theme_library_full). Answers the new
theme and the migration report: per document (target settings or
template, template_type, suffix, template_status, document published
or draft) carried, renamed, defaulted, removed, dropped (with reason
and details) and added_sections, and totals. dry_run: true answers the
report alone (id null) with update_blocked_reason, and makes nothing.',
                'version: نسخة صادرة أحدث من نسخة الثيم (أحدث نسخة يمكن الوصول إليها إن لم
تُرسل). يُنشئ ثيمًا جديدًا غير منشور (origin updated، وparent_store_theme_id
الثيم الذي حُدِّث، واسمه اسمه مع النسخة) على تلك النسخة: تُنقل الإعدادات وكل
قوالب الصفحات، ومنها البدائل بحالتها، بترحيلات النسخة، المستند المنشور
والمسودة كلٌّ على حدة (المستندات المنشورة تصبح مراجعات "migrated"
والمسودات مسوداته)، ثم تُفحص بالنسخة الجديدة: وما لا يمكن نقله يُحذف ويُذكر
مع سببه. ويبقى الثيم الذي حُدِّث في المكتبة كما كان. القالب المدفوع يحتاج إلى
ترخيص نشط للمتجر (402 theme_license_required؛ والتحديثات مجانية معه)، ويسري
حد max_store_themes في الباقة (402 theme_library_full). ويعيد الثيم الجديد
وتقرير الترحيل: لكل مستند (target settings أو template، وtemplate_type،
وsuffix، وtemplate_status، وdocument published أو draft) ما نُقل carried وما
أُعيدت تسميته renamed وما أخذ قيمة افتراضية defaulted وما أُزيل removed وما
حُذف dropped (مع السبب والتفاصيل) والأقسام المضافة added_sections، والمجاميع
totals. ومع dry_run: true يعيد التقرير وحده (id null) مع update_blocked_reason
ولا يُنشئ شيئًا.',
            ],
        ],
        'admin.themeUpdate.show' => [
            'summary' => [
                'Show a migration report',
                'عرض تقرير ترحيل',
            ],
            'description' => [
                'One update\'s report, read from the theme updated or from the theme it
made: the versions and the chain, totals, and per document what was
carried, renamed, defaulted, removed, dropped (with the reason) and the
sections added.',
                'تقرير تحديث واحد، يُقرأ من الثيم الذي حُدِّث أو من الثيم الذي أنشأه: النسخ
والسلسلة، والمجاميع، ولكل مستند ما نُقل وما أُعيدت تسميته وما أخذ قيمة
افتراضية وما أُزيل وما حُذف (مع السبب) والأقسام المضافة.',
            ],
        ],
        'admin.media.index' => [
            'summary' => [
                'List media',
                'عرض الوسائط',
            ],
            'description' => [
                'Newest first. status: active (the default) | archived | all. search
looks in the alt text of either language.',
                'الأحدث أولًا. status: active (الافتراضي) | archived | all. ويبحث search
في النص البديل بأي من اللغتين.',
            ],
        ],
        'admin.media.show' => [
            'summary' => [
                'Show a media item',
                'عرض صورة من الوسائط',
            ],
            'description' => [
                'With its history: uploaded, alt text changed, archived, restored.',
                'مع سجلها: الرفع وتغيير النص البديل والأرشفة والاسترجاع.',
            ],
        ],
        'admin.media.update' => [
            'summary' => [
                'Update a media item',
                'تحديث صورة من الوسائط',
            ],
            'description' => [
                'The alt text, in either language or both (a language left out keeps its text).',
                'النص البديل، بإحدى اللغتين أو كلتيهما (واللغة غير المرسلة يبقى نصها).',
            ],
        ],
        'admin.media.archive' => [
            'summary' => [
                'Archive a media item',
                'أرشفة صورة من الوسائط',
            ],
            'description' => [
                'It leaves the library\'s default list; a theme still pointing at it shows a safe fallback.
Nothing is deleted. The optional reason is kept on its history.
Archiving one already archived: 409 media_state.archived, nothing recorded.',
                'تخرج من القائمة الافتراضية للمكتبة؛ والثيم الذي ما زال يشير إليها يعرض بديلًا آمنًا.
لا يُحذف شيء. ويُحفظ السبب الاختياري في سجلها.
أرشفة صورة مؤرشفة بالفعل: 409 media_state.archived، ولا يُسجَّل شيء.',
            ],
        ],
        'admin.media.restore' => [
            'summary' => [
                'Restore a media item',
                'استرجاع صورة من الوسائط',
            ],
            'description' => [
                'The optional reason is kept on its history.',
                'يُحفظ السبب الاختياري في سجلها.',
            ],
        ],
        'platform.theme.index' => [
            'summary' => [
                'List templates',
                'عرض القوالب',
            ],
            'description' => [
                'Every state. Filters: status (draft | in_review | published |
retired), pricing (free | paid), tag, search (in the name, Arabic or
English, or the key). The default template first, then by key; paged
(per_page up to the themes.max_per_page setting, themes.list_per_page by default). Each with versions_count and
released_versions_count, latest_version (the released one stores get),
stores (published: stores whose published theme is on it; in_library:
stores with a theme on it outside the archive; ever: stores that ever
had one) and history (every change of its state, price, default or
images, oldest first, with the reason).',
                'كل الحالات. التصفية: status (draft | in_review | published | retired)،
وpricing (free | paid)، وtag، وsearch (في الاسم بالعربية أو الإنجليزية، أو
المفتاح). القالب الافتراضي أولًا ثم بالمفتاح؛ مقسّمة إلى صفحات (per_page حتى
إعداد themes.max_per_page، وافتراضيًا themes.list_per_page). ومع كل قالب versions_count وreleased_versions_count،
وlatest_version (النسخة الصادرة التي تحصل عليها المتاجر)، وstores (published:
المتاجر التي ثيمها المنشور عليه؛ وin_library: المتاجر التي لها ثيم عليه خارج
الأرشيف؛ وever: المتاجر التي كان لها ثيم عليه يومًا) وhistory (كل تغيير في
حالته أو سعره أو كونه الافتراضي أو صوره، الأقدم أولًا، مع السبب).',
            ],
        ],
        'platform.theme.store' => [
            'summary' => [
                'Create a template',
                'إنشاء قالب',
            ],
            'description' => [
                'Starts as a draft. A free template costs 0; a paid one has a price in
minor units in one of the platform\'s billing currencies (as plans are
priced). Paid templates are not sold before phase D. preview_images:
platform image ids (upload them with POST /platform/media), in display
order; the template keeps each one\'s id, address, size and alt text.',
                'يبدأ مسودة. القالب المجاني سعره 0؛ والمدفوع له سعر بالوحدات الصغرى
بإحدى عملات الفوترة في المنصة (كما تُسعَّر الباقات). لا تُباع القوالب
المدفوعة قبل المرحلة D. وpreview_images: معرّفات صور المنصة (ارفعها عبر
POST /platform/media) بترتيب العرض؛ ويحفظ القالب لكل صورة معرّفها وعنوانها
ومقاسها ونصها البديل.',
            ],
        ],
        'platform.theme.show' => [
            'summary' => [
                'Show a template',
                'عرض قالب',
            ],
            'description' => [
                'With every version (newest first) and every change of its state,
price or default, with the reason.',
                'مع كل نسخه (الأحدث أولًا) وكل تغيير في حالته أو سعره أو كونه
الافتراضي، مع السبب.',
            ],
        ],
        'platform.theme.update' => [
            'summary' => [
                'Update a template',
                'تحديث قالب',
            ],
            'description' => [
                'Details, price, state and the default. A change of price (pricing_type,
price_amount, currency), of state (draft → in_review → published →
retired, back from in_review to draft, back from retired to published)
or of the default needs a reason. Publishing needs a released version.
The default template is free and published, and there is always one.
preview_images replaces the catalogue images with these platform image
ids, in order (recorded in the history with the ids before and after).',
                'التفاصيل والسعر والحالة والافتراضي. أي تغيير في السعر (pricing_type
وprice_amount وcurrency) أو الحالة (draft ← in_review ← published ←
retired، والعودة من in_review إلى draft، ومن retired إلى published) أو
في الافتراضي يحتاج إلى سبب. النشر يحتاج إلى نسخة صادرة. والقالب
الافتراضي مجاني ومنشور، ويوجد دائمًا قالب افتراضي. وتستبدل preview_images
صور المعرض بمعرّفات صور المنصة هذه بترتيبها (وتُسجَّل في السجل مع المعرّفات
قبل التغيير وبعده).',
            ],
        ],
        'platform.theme.storeVersion' => [
            'summary' => [
                'Upload a version',
                'رفع نسخة',
            ],
            'description' => [
                'manifest: the version manifest (JSON, schemaVersion 1), checked against
the canonical JSON Schema (resources/theme-schema/manifest.schema.json)
and the rules it cannot express; refused with theme_document_invalid
and the problems by path. Kept as a draft until released. Its optional
"migrations" say how a store theme on an earlier version is carried to
this one ([{from, steps}], declarative steps only: rename_setting,
set_default, remove_setting, map_value, rename_section_type,
upgrade_section, add_section_to_template, remove_section_type; an
empty list means compatible as it is): each step is checked against
the version it comes from and this one. migrates_from: the earlier
versions stores may update from, each needing a chain of migrations to
this one; left out, every earlier version a chain reaches.',
                'manifest: ملف تعريف النسخة (JSON، schemaVersion 1)، يُفحص بمخطط
JSON المعتمد (resources/theme-schema/manifest.schema.json) وبالقواعد
التي لا يعبّر عنها؛ ويُرفض بـ theme_document_invalid مع المشكلات
حسب المسار. ويبقى مسودة حتى يُصدر. وحقل "migrations" الاختياري فيه يحدد كيف يُنقل ثيم متجر على نسخة
سابقة إلى هذه النسخة ([{from, steps}]، خطوات وصفية فقط: rename_setting
وset_default وremove_setting وmap_value وrename_section_type
وupgrade_section وadd_section_to_template وremove_section_type؛ والقائمة
الفارغة تعني أنها متوافقة كما هي): وتُفحص كل خطوة بالنسخة التي تأتي منها وبهذه
النسخة. وmigrates_from: النسخ السابقة التي يمكن للمتاجر التحديث منها، وكل منها
يحتاج إلى سلسلة ترحيلات إلى هذه النسخة؛ وإن لم تُرسل فهي كل نسخة سابقة تصلها
سلسلة.',
            ],
        ],
        'platform.theme.showVersion' => [
            'summary' => [
                'Show a version',
                'عرض نسخة',
            ],
            'description' => [
                'With its full manifest.',
                'مع ملف تعريفها كاملًا.',
            ],
        ],
        'platform.theme.release' => [
            'summary' => [
                'Release a version',
                'إصدار نسخة',
            ],
            'description' => [
                'After the storefront compatibility check. With the platform setting
themes.storefront_capabilities_url set, every section must be one the
deployed storefront supports, or the release is refused
(theme_version_unsupported_sections, listing them). Without it, the
release needs confirm_unchecked: true and a reason, and the version
records compatibility unchecked_confirmed with who and why. A released
version never changes. Every version in migrates_from must reach it
through released versions. Once released, the owners of the stores
with a theme (outside the archive) on an older version of the template
that may update (a free template, or a paid one with an active
licence) are told by mail in their language, once per store and
version, from the queue.',
                'بعد فحص توافق واجهة المتجر. إذا كان إعداد المنصة
themes.storefront_capabilities_url مضبوطًا، يجب أن يكون كل قسم مما
تدعمه واجهة المتجر المنشورة، وإلا رُفض الإصدار
(theme_version_unsupported_sections مع قائمتها). وبدونه يحتاج الإصدار
إلى confirm_unchecked: true وسبب، وتسجّل النسخة التوافق
unchecked_confirmed مع من فعل ولماذا. والنسخة الصادرة لا تتغير أبدًا. ويجب أن تصل إليها كل نسخة في migrates_from عبر نسخ
صادرة. وبعد الإصدار يُبلَّغ بالبريد، بلغته، مالكو المتاجر التي لها ثيم (خارج
الأرشيف) على نسخة أقدم من القالب ويمكنها التحديث (قالب مجاني، أو مدفوع
بترخيص نشط)، مرة واحدة لكل متجر ونسخة، من قائمة المهام.',
            ],
        ],
        'platform.theme.withdraw' => [
            'summary' => [
                'Withdraw a version',
                'سحب نسخة',
            ],
            'description' => [
                'With a reason, while no store has a theme on it.',
                'مع سبب، ما دام لا يوجد متجر لديه ثيم عليها.',
            ],
        ],
        'storefront.theme.show' => [
            'summary' => [
                'The published theme',
                'الثيم المنشور',
            ],
            'description' => [
                'What the storefront renders every page with: the template\'s key, the
version, the published settings, the published header and footer
documents, and their revision numbers (revision: the newest of them,
for the cache key). Published values only, never a draft. media lists
every image they point at, by id; data what the header and footer
point at (products, categories, pages, images), as /storefront/render
gives it; cache_tags name the store and the theme. logo_source
(store_branding | custom) says where the logo and primary colour come
from, and brand holds them as they are to be shown ({logo: {source,
media_id, url, status}, color_primary: {source, value},
logo_source_setting}): with store_branding, the store\'s branding logo
and primary colour; with custom (and on a version without the
setting), the theme\'s own logo and color_primary. logo.status: none |
active | archived | missing; url is null unless active (an archived
image gives no address). settings stays the theme\'s own values. With a
preview token: the previewed theme with its draft settings, header and footer
(preview true, preview_kind store_theme, never cached or indexed); with
a catalogue preview token, the version\'s default settings, header and
footer before it is added (preview_kind catalog_version, store_theme_id
null, revisions null).',
                'ما تعرض به واجهة المتجر كل صفحة: مفتاح القالب، والنسخة، والإعدادات
المنشورة، ومستندا الرأس والتذييل المنشوران، وأرقام مراجعاتها
(revision: أحدثها، لمفتاح التخزين المؤقت). القيم المنشورة فقط، لا
مسودة أبدًا. ويذكر media كل صورة تشير إليها، بالمعرّف؛ وdata ما يشير إليه
الرأس والتذييل (منتجات وتصنيفات وصفحات وصور) كما يعطيه /storefront/render؛
وتسمّي cache_tags المتجر والثيم. ويذكر logo_source
(store_branding | custom) مصدر الشعار واللون الأساسي، ويحملهما brand كما
يُعرضان ({logo: {source, media_id, url, status}، وcolor_primary: {source,
value}، وlogo_source_setting}): مع store_branding شعار هوية المتجر ولونها
الأساسي، ومع custom (وعلى نسخة بلا هذا الإعداد) شعار الثيم وcolor_primary
الخاصان به. وlogo.status: none | active | archived | missing؛ وurl يكون
null ما لم تكن الصورة active (الصورة المؤرشفة لا عنوان لها). وتبقى settings
قيم الثيم نفسه. ومع رمز معاينة: الثيم المعايَن بمسودات
إعداداته ورأسه وتذييله (preview true وpreview_kind store_theme، لا يُخزَّن
مؤقتًا ولا يُفهرس أبدًا)؛ ومع رمز معاينة من المعرض: الإعدادات والرأس والتذييل
الافتراضية للنسخة قبل إضافتها (preview_kind catalog_version، وstore_theme_id
null، والمراجعات null).',
            ],
        ],
        'admin.template.index' => [
            'summary' => [
                'List a theme\'s page templates',
                'عرض قوالب صفحات الثيم',
            ],
            'description' => [
                'The default of every type (index, product, category, page, cart,
search, account, not_found, and the header and footer groups) and the
alternates (product.offer), each with its published revision, whether
its draft has unpublished changes, and how many products, categories
or pages chose it. status: active | archived | all (the default).
meta.alternate_templates says whether the plan allows alternates.',
                'القالب الافتراضي لكل نوع (index وproduct وcategory وpage وcart
وsearch وaccount وnot_found ومجموعتا الرأس والتذييل) والقوالب البديلة
(product.offer)، ولكل قالب مراجعته المنشورة، وهل في مسودته تغييرات لم
تُنشر، وعدد المنتجات أو التصنيفات أو الصفحات التي اختارته. status:
active | archived | all (الافتراضي). ويذكر meta.alternate_templates هل
تسمح الباقة بالقوالب البديلة.',
            ],
        ],
        'admin.template.store' => [
            'summary' => [
                'Create an alternate template',
                'إنشاء قالب بديل',
            ],
            'description' => [
                'template_type: product | category | page. suffix: its name, lower-case
letters, digits, "_" and "-" (not "default"), unique in the theme for
that type, archived ones included (409 template_suffix_taken).
copy_from_template_id: another template of the same type to start
from; otherwise the type\'s default. The source\'s published document
is published at once, so products can be pointed at it, and the
source\'s draft becomes the new template\'s draft; both are checked
(422 theme_document_invalid | theme_reference_invalid). Needs a plan
with alternate templates (402 feature_not_in_plan).',
                'template_type: product | category | page. suffix: اسمه، بحروف لاتينية
صغيرة وأرقام و"_" و"-" (وليس "default")، فريد في الثيم لهذا النوع
بما فيه المؤرشف (409 template_suffix_taken). copy_from_template_id:
قالب آخر من النوع نفسه يُبدأ منه؛ وإلا فالقالب الافتراضي للنوع. يُنشر
المستند المنشور للمصدر فورًا ليمكن ربط المنتجات به، وتصبح مسودة المصدر
مسودةَ القالب الجديد؛ ويُفحص كلاهما (422 theme_document_invalid |
theme_reference_invalid). يحتاج إلى باقة تسمح بالقوالب البديلة
(402 feature_not_in_plan).',
            ],
        ],
        'admin.template.show' => [
            'summary' => [
                'Show a page template',
                'عرض قالب صفحة',
            ],
            'description' => [
                'The draft and the published document, the last revision, and for the
editor: the sections that may be placed on this type with their
settings and blocks, the locked sections, the platform\'s limits, and
the images both documents point at.',
                'المسودة والمستند المنشور وآخر مراجعة، وللمحرر: الأقسام التي يمكن وضعها
في هذا النوع بإعداداتها وكتلها، والأقسام المقفلة، وحدود المنصة، والصور
التي يشير إليها المستندان.',
            ],
        ],
        'admin.template.update' => [
            'summary' => [
                'Save a template\'s draft',
                'حفظ مسودة قالب',
            ],
            'description' => [
                'document: the whole page-template document ({"schemaVersion": 1,
"sections": [...]}), checked against the theme version\'s manifest:
only its sections, on the types they allow, at their version, within
maxPerPage; only the blocks a section allows, within its maximum;
the platform\'s limits (sections per template, blocks per section,
document size); locked sections kept once each; every image, product,
category and page the store\'s own. Saving adds a "saved" revision; the
storefront still shows the published one.',
                'document: مستند قالب الصفحة كاملًا ({"schemaVersion": 1, "sections": [...]})،
ويُفحص بملف تعريف نسخة الثيم: أقسامه فقط، في الأنواع التي تسمح بها،
بنسختها، وفي حدود maxPerPage؛ والكتل التي يسمح بها القسم فقط في حدود
أقصاه؛ وحدود المنصة (الأقسام لكل قالب، والكتل لكل قسم، وحجم المستند)؛
والأقسام المقفلة مرة واحدة لكل منها؛ وكل صورة ومنتج وتصنيف وصفحة من
المتجر نفسه. يضيف الحفظ مراجعة "saved"؛ وتظل واجهة المتجر تعرض المنشورة.',
            ],
        ],
        'admin.template.publish' => [
            'summary' => [
                'Publish a template',
                'نشر قالب',
            ],
            'description' => [
                'The draft, checked again, becomes the published revision. On the
store\'s published theme the storefront shows it at once and is told
to refresh.',
                'تُفحص المسودة مرة أخرى ثم تصبح المراجعة المنشورة. وفي الثيم المنشور للمتجر
تعرضها واجهة المتجر فورًا ويُرسل إليها إشعار بالتحديث.',
            ],
        ],
        'admin.template.archive' => [
            'summary' => [
                'Archive an alternate template',
                'أرشفة قالب بديل',
            ],
            'description' => [
                'Never a type\'s default (409 template_is_default). The products,
categories or pages that chose it are shown with the default template
from now on: falls_back lists them. Nothing is deleted; restoring it
brings it back.',
                'لا يُؤرشف القالب الافتراضي لأي نوع أبدًا (409 template_is_default). المنتجات
أو التصنيفات أو الصفحات التي اختارته تُعرض بالقالب الافتراضي من الآن:
ويذكرها falls_back. لا يُحذف شيء، والاسترجاع يعيده.',
            ],
        ],
        'admin.template.restore' => [
            'summary' => [
                'Restore an archived alternate template',
                'استرجاع قالب بديل مؤرشف',
            ],
            'description' => [
                'Needs a plan with alternate templates.',
                'يحتاج إلى باقة تسمح بالقوالب البديلة.',
            ],
        ],
        'admin.template.revisions' => [
            'summary' => [
                'List a theme\'s revisions',
                'عرض مراجعات الثيم',
            ],
            'description' => [
                'Newest first. target: settings | template (with template_id: one
template\'s). status: active (the default) | archived (moved to the
archive beyond themes.revisions_kept) | all. kind: created | saved |
published | restored | migrated.',
                'الأحدث أولًا. target: settings | template (ومع template_id: مراجعات قالب
واحد). status: active (الافتراضي) | archived (نُقلت إلى الأرشيف بعد تجاوز
themes.revisions_kept) | all. kind: created | saved | published |
restored | migrated.',
            ],
        ],
        'admin.template.revision' => [
            'summary' => [
                'Show a revision',
                'عرض مراجعة',
            ],
            'description' => [
                'With its full document and the images it points at, to preview it
before rolling back.',
                'بمستندها كاملًا والصور التي يشير إليها، لمعاينتها قبل الرجوع إليها.',
            ],
        ],
        'admin.template.restoreRevision' => [
            'summary' => [
                'Roll back to a revision',
                'الرجوع إلى مراجعة',
            ],
            'description' => [
                'Its document becomes the draft (of the settings, or of its template),
checked against the manifest again, and a new "restored" revision
records it; the old revision never changes. Nothing is published:
publish the draft the usual way. An archived revision can be restored too.',
                'يصبح مستندها المسودة (مسودة الإعدادات أو مسودة قالبها) بعد فحصه بملف
التعريف مرة أخرى، وتُسجَّل مراجعة جديدة "restored"؛ ولا تتغير المراجعة
القديمة أبدًا. لا يُنشر شيء: انشر المسودة بالطريقة المعتادة. ويمكن
استرجاع مراجعة مؤرشفة أيضًا.',
            ],
        ],
        'admin.template.previewToken' => [
            'summary' => [
                'Get a preview token',
                'الحصول على رمز معاينة',
            ],
            'description' => [
                'A short-lived token (themes.preview_token_minutes) bound to this store
and this theme, which may be unpublished or a trial: the storefront
shows the theme\'s drafts with it. Send it in the X-Preview-Token
header (or, for the first page opened, the preview_token query
parameter) to GET /storefront/theme, /storefront/render and
/storefront/pages/{slug}. Not an archived theme. Each token issued is
recorded (hashed) with who and when.',
                'رمز قصير العمر (themes.preview_token_minutes) مرتبط بهذا المتجر وهذا
الثيم، ولو كان غير منشور أو تجربة: تعرض به واجهة المتجر مسودات الثيم.
أرسله في الترويسة X-Preview-Token (أو لأول صفحة تُفتح في معامل الاستعلام
preview_token) إلى GET /storefront/theme و/storefront/render
و/storefront/pages/{slug}. لا يُصدر لثيم مؤرشف. ويُسجَّل كل رمز يُصدر
(مُجزَّأً) مع من طلبه ومتى.',
            ],
        ],
        'admin.page.index' => [
            'summary' => [
                'List pages',
                'عرض الصفحات',
            ],
            'description' => [
                'Newest first. status: draft | published | archived | all (the
default). search matches the slug or the title in either language. meta says how
many pages the plan allows outside the archive (null = no limit) and
how many there are.',
                'الأحدث أولًا. status: draft | published | archived | all (الافتراضي).
يطابق search العنوان المختصر أو العنوان بأي من اللغتين. ويذكر meta عدد
الصفحات التي تسمح بها الباقة خارج الأرشيف (null = بلا حد) وعدد الموجود منها.',
            ],
        ],
        'admin.page.store' => [
            'summary' => [
                'Create a page',
                'إنشاء صفحة',
            ],
            'description' => [
                'A draft. slug: lower-case letters and digits in words joined by "-",
unique in the store (409 page_slug_taken) and not a reserved path
(422 page_slug_reserved: themes.reserved_paths). title in both
languages (at least one filled in); body: rich text in both languages
with only the allowed tags; template_suffix: default, or an active
page alternate of the published theme; seo: title and description in
both languages. Counts toward the plan\'s max_pages (402 plan_limit_reached).',
                'مسودة. slug: حروف لاتينية صغيرة وأرقام في كلمات يصل بينها "-"، فريد في
المتجر (409 page_slug_taken) وليس مسارًا محجوزًا (422 page_slug_reserved:
themes.reserved_paths). title باللغتين (واحدة على الأقل مملوءة)؛ body:
نص منسق باللغتين بالوسوم المسموحة فقط؛ template_suffix: default أو قالب
صفحة بديل نشط في الثيم المنشور؛ seo: عنوان ووصف باللغتين. تُحسب من
حد الباقة max_pages (402 plan_limit_reached).',
            ],
        ],
        'admin.page.show' => [
            'summary' => [
                'Show a page',
                'عرض صفحة',
            ],
            'description' => [
                'With every change made to it.',
                'مع كل تغيير أُجري عليها.',
            ],
        ],
        'admin.page.update' => [
            'summary' => [
                'Update a page',
                'تعديل صفحة',
            ],
            'description' => [
                'Fields left out stay as they are. An archived page cannot be changed
(409 page_is_archived): restore it first. A published page changes on
the storefront at once.',
                'الحقول غير المرسلة تبقى كما هي. ولا تُعدَّل الصفحة المؤرشفة
(409 page_is_archived): استرجعها أولًا. وتتغير الصفحة المنشورة في واجهة
المتجر فورًا.',
            ],
        ],
        'admin.page.publish' => [
            'summary' => [
                'Publish a page',
                'نشر صفحة',
            ],
            'description' => [
                'A draft goes on the storefront at /pages/{slug}.',
                'تظهر المسودة في واجهة المتجر على /pages/{slug}.',
            ],
        ],
        'admin.page.unpublish' => [
            'summary' => [
                'Unpublish a page',
                'إلغاء نشر صفحة',
            ],
            'description' => [
                'Back to a draft: off the storefront, still edited here.',
                'تعود مسودة: تختفي من واجهة المتجر، وتظل قابلة للتعديل هنا.',
            ],
        ],
        'admin.page.archive' => [
            'summary' => [
                'Archive a page',
                'أرشفة صفحة',
            ],
            'description' => [
                'Off the storefront and out of the plan\'s count; nothing is deleted,
and its slug stays taken.',
                'تختفي من واجهة المتجر ولا تُحسب من حد الباقة؛ لا يُحذف شيء، ويبقى
عنوانها المختصر محجوزًا لها.',
            ],
        ],
        'admin.page.restore' => [
            'summary' => [
                'Restore an archived page',
                'استرجاع صفحة مؤرشفة',
            ],
            'description' => [
                'Back as a draft, if the plan has room for it.',
                'تعود مسودة، إن كان في الباقة متسع لها.',
            ],
        ],
        'admin.storefrontNotification.index' => [
            'summary' => [
                'List storefront notifications',
                'عرض إشعارات واجهة المتجر',
            ],
            'description' => [
                'Newest first, each with its delivery (status, attempts, the
storefront\'s answer, the last error) and every resend. status:
pending | sent | failed | skipped_not_configured. event: one event name
(template_published, product_price_changed ...).',
                'الأحدث أولًا، ولكل إشعار تسليمه (الحالة والمحاولات ورد واجهة المتجر وآخر
خطأ) وكل إعادة إرسال. status: pending | sent | failed |
skipped_not_configured. event: اسم حدث واحد (template_published،
product_price_changed ...).',
            ],
        ],
        'admin.storefrontNotification.retry' => [
            'summary' => [
                'Send a failed notification again',
                'إعادة إرسال إشعار فشل',
            ],
            'description' => [
                'Only a failed one (409 notification_not_failed). Its attempts are
counted afresh; the resend is recorded with who asked.',
                'الإشعار الفاشل فقط (409 notification_not_failed). تُعدّ محاولاته من جديد،
وتُسجَّل إعادة الإرسال مع من طلبها.',
            ],
        ],
        'platform.storefrontNotification.index' => [
            'summary' => [
                'List a store\'s storefront notifications',
                'عرض إشعارات واجهة متجر',
            ],
            'description' => [
                'The same list the store sees (filters status and event), newest first.',
                'القائمة نفسها التي يراها المتجر (بمرشحي status وevent)، الأحدث أولًا.',
            ],
        ],
        'platform.storefrontNotification.retry' => [
            'summary' => [
                'Send a store\'s failed notification again',
                'إعادة إرسال إشعار فشل لمتجر',
            ],
            'description' => [
                'Recorded with the administrator who asked.',
                'تُسجَّل مع المسؤول الذي طلبها.',
            ],
        ],
        'storefront.render.render' => [
            'summary' => [
                'Render a storefront path',
                'عرض مسار في واجهة المتجر',
            ],
            'description' => [
                'path: the storefront address ("/", "/products/{slug}",
"/categories/{slug}", "/pages/{slug}", "/cart", "/search",
"/account..."), resolved to a page type and the page template that
shows it (the product\'s, category\'s or page\'s template_suffix when
the theme has that alternate and the plan allows alternates; the
default otherwise, with template.fallback true). Answers the
template\'s published document, the entity (the product with its live
price and stock, the category or the page), and in data everything
the document points at, loaded together: products (the grids\'
products resolved in data.sections), categories, pages and images. A
reference missing from data is not available: render its fallback.
cache_tags name everything the answer holds (store, theme, template,
products, categories, pages) for the storefront\'s cache, which the
refresh notifications clear by the same tags. An unknown path, or a
product, category or page that is not on sale, visible or published,
answers 404 with the not_found template. With a preview token: the
previewed theme\'s drafts (draft pages found too), template picks an
alternate to preview, and the answer is never cached or indexed. With
a catalogue preview token: the version\'s default template for the page
type with the store\'s own content (document_source catalog_default,
preview_kind catalog_version), before the template is added.',
                'path: عنوان واجهة المتجر ("/" و"/products/{slug}" و"/categories/{slug}"
و"/pages/{slug}" و"/cart" و"/search" و"/account...")، ويُحوَّل إلى نوع
صفحة وقالب الصفحة الذي يعرضها (template_suffix للمنتج أو التصنيف أو
الصفحة إن كان في الثيم ذلك القالب البديل وتسمح به الباقة؛ وإلا
الافتراضي مع template.fallback true). يعيد المستند المنشور للقالب،
والكيان (المنتج بسعره ومخزونه الحاليين، أو التصنيف، أو الصفحة)، وفي data
كل ما يشير إليه المستند محمَّلًا معًا: المنتجات (ومنتجات الشبكات في
data.sections)، والتصنيفات، والصفحات، والصور. المرجع الغائب عن data غير
متاح: اعرض بديله الآمن. وتسمّي cache_tags كل ما يحويه الرد (المتجر والثيم
والقالب والمنتجات والتصنيفات والصفحات) لذاكرة واجهة المتجر المؤقتة، التي
تمسحها إشعارات التحديث بالوسوم نفسها. المسار المجهول، أو المنتج أو
التصنيف أو الصفحة غير المعروض أو غير الظاهر أو غير المنشور، يُرد عليه بـ
404 مع قالب not_found. ومع رمز معاينة: مسودات الثيم المعايَن (وتُوجد
الصفحات المسودة أيضًا)، ويختار template قالبًا بديلًا للمعاينة، ولا يُخزَّن
الرد مؤقتًا ولا يُفهرس أبدًا. ومع رمز معاينة من المعرض: القالب الافتراضي
للنسخة لنوع الصفحة مع محتوى المتجر نفسه (document_source catalog_default
وpreview_kind catalog_version) قبل إضافة القالب.',
            ],
        ],
        'storefront.render.page' => [
            'summary' => [
                'Show a free-form page',
                'عرض صفحة حرة',
            ],
            'description' => [
                'A published page by its slug (with a theme\'s preview token, a draft
too; with a catalogue preview token, published pages only).',
                'صفحة منشورة بعنوانها المختصر (ومع رمز معاينة ثيم، المسودة أيضًا؛ ومع رمز
معاينة من المعرض، الصفحات المنشورة فقط).',
            ],
        ],
        'admin.themeCatalog.previewToken' => [
            'summary' => [
                'Preview a template',
                'معاينة قالب',
            ],
            'description' => [
                'A short-lived preview token for a released version of the template
(the latest, or version), before it is added: /storefront/theme and
/storefront/render then show the version\'s default settings and
templates with the store\'s own products, categories and published
pages, never cached or indexed. Nothing is added to the library. The
token works for themes.preview_token_minutes, in this store only, and
is kept hashed with who asked for it.',
                'رمز معاينة قصير الأجل لنسخة صادرة من القالب (الأحدث، أو version) قبل
إضافته: يعرض بعده /storefront/theme و/storefront/render الإعدادات والقوالب
الافتراضية للنسخة مع منتجات المتجر وتصنيفاته وصفحاته المنشورة، ولا يُخزَّن
مؤقتًا ولا يُفهرس أبدًا. لا يُضاف شيء إلى المكتبة. يعمل الرمز مدة
themes.preview_token_minutes، في هذا المتجر فقط، ويُحفظ مُجزَّأً مع من طلبه.',
            ],
        ],
        'admin.themeCatalog.previewTokens' => [
            'summary' => [
                'List a template\'s preview tokens',
                'عرض رموز معاينة قالب',
            ],
            'description' => [
                'Every catalogue preview token this store issued for the template\'s
versions, newest first, with its status (active | expired | revoked).
status filters (all by default). Listed even after the template left
the catalogue.',
                'كل رمز معاينة من المعرض أصدره هذا المتجر لنسخ القالب، الأحدث أولًا، مع
حالته (active | expired | revoked). ويُصفّى بـ status (الكل افتراضيًا). وتُعرض
حتى بعد خروج القالب من المعرض.',
            ],
        ],
        'admin.themeCatalog.revokePreviewToken' => [
            'summary' => [
                'Revoke a template\'s preview token',
                'إلغاء رمز معاينة قالب',
            ],
            'description' => [
                'It stops working at once (401 preview_token_invalid, reason revoked),
with a reason; recorded once, never undone.',
                'يتوقف عن العمل فورًا (401 preview_token_invalid بالسبب revoked)، مع سبب؛
ويُسجَّل مرة واحدة ولا يُتراجع عنه.',
            ],
        ],
        'admin.template.previewTokens' => [
            'summary' => [
                'List a theme\'s preview tokens',
                'عرض رموز معاينة ثيم',
            ],
            'description' => [
                'Every token issued for this theme, newest first, with its status
(active | expired | revoked), who issued it and, when revoked, who,
when and why. status filters (all by default). The tokens themselves
are never shown again.',
                'كل رمز أُصدر لهذا الثيم، الأحدث أولًا، مع حالته (active | expired |
revoked)، ومن أصدره، وعند إلغائه من ألغاه ومتى ولماذا. ويُصفّى بـ status
(الكل افتراضيًا). ولا تُعرض الرموز نفسها مرة أخرى أبدًا.',
            ],
        ],
        'admin.template.revokePreviewToken' => [
            'summary' => [
                'Revoke a preview token',
                'إلغاء رمز معاينة',
            ],
            'description' => [
                'It stops working at once (401 preview_token_invalid, reason revoked),
with a reason; recorded once, never undone (409
preview_token_already_revoked the second time).',
                'يتوقف عن العمل فورًا (401 preview_token_invalid بالسبب revoked)، مع سبب؛
ويُسجَّل مرة واحدة ولا يُتراجع عنه (409 preview_token_already_revoked في
المرة الثانية).',
            ],
        ],
        'platform.theme.stores' => [
            'summary' => [
                'List the stores using a template',
                'عرض المتاجر التي تستخدم قالبًا',
            ],
            'description' => [
                'usage: in_library (the default: stores with a theme on it outside the
archive, published or not) | published (its theme is the store\'s
published one) | any (also stores whose themes on it are all archived).
Each with the store, how many of its themes are on the template
(library_count outside the archive, archived_count), whether it is
published and on which version, and when the store first added it and
last changed. Most recently changed first; paged (per_page up to the
themes.max_per_page setting, themes.list_per_page by default).',
                'usage: in_library (الافتراضي: المتاجر التي لها ثيم عليه خارج
الأرشيف، منشورًا أو لا) | published (ثيمه هو المنشور في المتجر) | any
(وكذلك المتاجر التي ثيماتها عليه كلها مؤرشفة). ومع كلٍّ المتجر، وعدد ثيماته
على القالب (library_count خارج الأرشيف، وarchived_count)، وهل هو منشور
وعلى أي نسخة، ومتى أضافه المتجر أول مرة ومتى تغيّر آخر مرة. الأحدث تغيرًا
أولًا؛ مقسّمة إلى صفحات (per_page حتى إعداد themes.max_per_page، وافتراضيًا
themes.list_per_page).',
            ],
        ],
        'platform.media.index' => [
            'summary' => [
                'List platform images',
                'عرض صور المنصة',
            ],
            'description' => [
                'Newest first; status filters (active | archived; both by default);
paged (per_page up to the themes.max_per_page setting, themes.list_per_page by default).',
                'الأحدث أولًا؛ التصفية بـ status (active | archived؛ والافتراضي كلاهما)؛
مقسّمة إلى صفحات (per_page حتى إعداد themes.max_per_page، وافتراضيًا themes.list_per_page).',
            ],
        ],
        'platform.media.store' => [
            'summary' => [
                'Upload a platform image',
                'رفع صورة للمنصة',
            ],
            'description' => [
                'One image (jpg, png or webp, up to media\'s max_upload_kb setting), with
its alt text in both languages. It is decoded and re-encoded before it
is stored, so what is served is a plain image with no metadata, under a
name we chose. Returns its id, to put in a template\'s preview_images.',
                'صورة واحدة (jpg أو png أو webp، حتى إعداد max_upload_kb للوسائط)، مع نصها
البديل باللغتين. تُفك وتُعاد ترميزها قبل حفظها، فيكون المعروض صورة عادية
بلا بيانات وصفية، باسم نختاره نحن. ويعيد معرّفها لوضعه في preview_images
للقالب.',
            ],
        ],
        'platform.media.show' => [
            'summary' => [
                'Show a platform image',
                'عرض صورة للمنصة',
            ],
            'description' => [
                'With its history.',
                'مع سجلها.',
            ],
        ],
        'admin.themeLicense.index' => [
            'summary' => [
                'List the store\'s template licences',
                'عرض تراخيص القوالب الخاصة بالمتجر',
            ],
            'description' => [
                'Every licence, newest first, each with its history (requested,
cancelled, activated, refunded, revoked, transferred_out,
transferred_in, granted, fallback_scheduled, fallback_applied,
fallback_not_needed: the amount, the reason, who and when). Filters:
status (pending_payment | active | refunded | revoked | transferred |
cancelled), theme (a template key). Paged (per_page up to the themes.max_per_page
setting, themes.list_per_page by default).',
                'كل ترخيص، الأحدث أولًا، ومع كلٍّ سجله (requested،
cancelled، activated، refunded، revoked، transferred_out،
transferred_in، granted، fallback_scheduled، fallback_applied،
fallback_not_needed: المبلغ، والسبب، ومن قام به، ومتى). التصفية:
status (pending_payment | active | refunded | revoked | transferred |
cancelled)، وtheme (مفتاح قالب). مقسّمة إلى صفحات (per_page حتى إعداد themes.max_per_page،
وافتراضيًا themes.list_per_page).',
            ],
        ],
        'admin.themeLicense.store' => [
            'summary' => [
                'Buy a paid template',
                'شراء قالب مدفوع',
            ],
            'description' => [
                'The store owner only. A pending_payment licence and an immediate
invoice (kind theme_license, one theme_license line at the template\'s
price, due in billing.due_days), returned as license and invoice (with
how to pay it, as an upgrade\'s invoice is). Pay it
like any invoice: transfer, then report it (POST
/admin/billing/invoices/{id}/claim); the platform records the payment,
in parts if need be. Paid in full, the licence becomes active and the
store\'s trial themes on the template become licensed (they can be
published). Unpaid past its due date, the request lapses (cancelled,
the invoice voided). Refused: owner_only (403), store_winding_down
(409, a store winding down creates no new invoice), store_not_active
(409, suspended or closed), billing_overdue (409,
settle the overdue invoices first), theme_not_purchasable (409, a free
template), theme_not_available (409), license_already_active (409),
license_request_open (409: a request is already waiting, with its
licence and invoice ids).',
                'لصاحب المتجر فقط. ترخيص بحالة pending_payment وفاتورة فورية
(kind theme_license، وفيها بند theme_license واحد بسعر القالب، تستحق
بعد billing.due_days)، تُعاد في license وinvoice (مع طريقة الدفع، كما
في فاتورة الترقية). تُدفع كأي فاتورة: حوّل المبلغ ثم أبلغ عنه (POST
/admin/billing/invoices/{id}/claim)؛ وتسجّل المنصة الدفعة، على أجزاء إن
لزم. فإذا دُفعت بالكامل صار الترخيص فعّالًا وصارت ثيمات المتجر التجريبية
على القالب مرخّصة (يمكن نشرها). وإن بقيت غير مدفوعة بعد تاريخ استحقاقها
سقط الطلب (يُلغى وتُلغى الفاتورة). يُرفض بـ: owner_only (403)، وstore_winding_down
(409، المتجر في مرحلة الإيقاف لا يُنشئ فاتورة جديدة)، وstore_not_active
(409، موقوف أو مغلق)، وbilling_overdue (409، سدّد الفواتير المتأخرة
أولًا)، وtheme_not_purchasable (409، قالب مجاني)، وtheme_not_available
(409)، وlicense_already_active (409)، وlicense_request_open (409: يوجد
طلب ينتظر بالفعل، مع معرّفي ترخيصه وفاتورته).',
            ],
        ],
        'admin.themeLicense.show' => [
            'summary' => [
                'Show a template licence',
                'عرض ترخيص قالب',
            ],
            'description' => [
                'license: the licence with its history; invoice: for a purchase, its
invoice (lines, payments, refunds, and how to pay it while it is
unpaid), null for a grant or a transfer. An account without the
settings permission (not the owner) sees only the invoice\'s id,
number and status, here and in license.invoice.',
                'license: الترخيص مع سجله؛ وinvoice: فاتورته في حالة الشراء
(البنود، والدفعات، والمبالغ المردودة، وطريقة الدفع ما دامت غير
مدفوعة)، أو null للترخيص الممنوح أو المنقول. والحساب الذي لا يملك
صلاحية الإعدادات (غير صاحب المتجر) لا يرى من الفاتورة إلا معرّفها
ورقمها وحالتها، هنا وفي license.invoice.',
            ],
        ],
        'admin.themeLicense.cancel' => [
            'summary' => [
                'Cancel a template purchase request',
                'إلغاء طلب شراء قالب',
            ],
            'description' => [
                'The store owner only, while it waits for payment: the licence is
cancelled and its invoice voided, both recorded with the reason. Not
while a transfer the owner reported is being looked into or part of it
was paid (payment_being_confirmed): the platform answers that first.',
                'لصاحب المتجر فقط، ما دام الطلب ينتظر الدفع: يُلغى الترخيص
وتُلغى فاتورته، ويُسجَّل كلاهما مع السبب. ولا يُلغى ما دام تحويل أبلغ
عنه صاحب المتجر قيد المراجعة أو دُفع جزء منه (payment_being_confirmed):
تردّ المنصة على ذلك أولًا.',
            ],
        ],
        'platform.previewToken.index' => [
            'summary' => [
                'List a store\'s preview tokens',
                'عرض رموز معاينة متجر',
            ],
            'description' => [
                'Every preview token the store issued, newest first: kind (store_theme
| catalog_version) and status (active | expired | revoked | all, the
default) filter; paged (per_page up to the themes.max_per_page
setting, themes.list_per_page by default). Each with who issued it and,
when revoked, who revoked it (a store account or a platform
administrator), when and why.',
                'كل رمز معاينة أصدره المتجر، الأحدث أولًا: التصفية بـ kind (store_theme
| catalog_version) وstatus (active | expired | revoked | all، وهو
الافتراضي)؛ مقسّمة إلى صفحات (per_page حتى إعداد themes.max_per_page،
وافتراضيًا themes.list_per_page). ومع كلٍّ من أصدره، وإن أُلغي: من ألغاه
(حساب في المتجر أو مسؤول في المنصة)، ومتى، ولماذا.',
            ],
        ],
        'platform.previewToken.revoke' => [
            'summary' => [
                'Revoke a store\'s preview token',
                'إلغاء رمز معاينة لمتجر',
            ],
            'description' => [
                'It stops working at once (401 preview_token_invalid, reason revoked),
with a reason; recorded once (by_type platform_admin, with the
administrator\'s id and name), never undone.',
                'يتوقف عن العمل فورًا (401 preview_token_invalid، والسبب revoked)،
مع سبب؛ ويُسجَّل مرة واحدة (by_type platform_admin، مع معرّف المسؤول
واسمه)، ولا يُتراجع عنه.',
            ],
        ],
        'platform.themeLicense.index' => [
            'summary' => [
                'List template licences across stores',
                'عرض تراخيص القوالب في كل المتاجر',
            ],
            'description' => [
                'From the platform\'s copy of every store\'s licences. Filters: status
(pending_payment | active | refunded | revoked | transferred |
cancelled), source (purchase | grant | transfer | free), theme (a
template key), store_id, fallback_status (none | scheduled | applied |
not_needed), payment_state (awaiting | overdue_unpaid: past due with
nothing paid, it lapses at the store\'s next billing run |
overdue_partly_paid: past due with part of it paid, it waits for the
platform: record the rest, or refund-and-cancel). Newest first; paged (per_page up to the themes.max_per_page setting, themes.list_per_page by default).
Each with its store and template; open one for its history.',
                'من نسخة المنصة لتراخيص كل المتاجر. التصفية: status
(pending_payment | active | refunded | revoked | transferred |
cancelled)، وsource (purchase | grant | transfer | free)، وtheme (مفتاح
قالب)، وstore_id، وfallback_status (none | scheduled | applied |
not_needed)، وpayment_state (awaiting | overdue_unpaid: تجاوز موعد
استحقاقه ولم يُدفع منه شيء، فيسقط في تشغيل الفوترة التالي للمتجر |
overdue_partly_paid: تجاوز موعد استحقاقه ودُفع جزء منه، فينتظر قرار
المنصة: تسجيل الباقي، أو refund-and-cancel). الأحدث أولًا؛ مقسّمة إلى صفحات (per_page حتى إعداد themes.max_per_page، وافتراضيًا themes.list_per_page).
ومع كلٍّ متجره وقالبه؛ افتح أحدها لترى سجله.',
            ],
        ],
        'platform.themeLicense.show' => [
            'summary' => [
                'Show a template licence',
                'عرض ترخيص قالب',
            ],
            'description' => [
                'With its store, its full history and, for a purchase, its invoice.',
                'مع متجره، وسجله كاملًا، وفاتورته في حالة الشراء.',
            ],
        ],
        'platform.themeLicense.refund' => [
            'summary' => [
                'Refund a template licence',
                'استرداد ترخيص قالب',
            ],
            'description' => [
                'Needs the "billing" permission as well as themes.manage (403
forbidden with errors.requires): it gives money back.
A purchase only, within themes.refund_window_days of its activation
(refund_window_passed after that; there is no override), with a
reason; amount in minor units (the price paid when left out; never
more than was paid). Recorded on its invoice as a "refunded" entry with
the amount, the reason and who: the money itself is returned outside
the system, and the invoice stays paid. The licence becomes refunded,
the store\'s themes on the template trials, and themes.license_fallback_days
later the store switches to the default template if it still shows
this one (fallback_at). The owner is told the date.',
                'يحتاج إلى صلاحية "billing" إلى جانب themes.manage (403
forbidden مع errors.requires): فهو يردّ مالًا.
للترخيص المشترى فقط، خلال themes.refund_window_days من تفعيله
(وبعدها refund_window_passed؛ ولا استثناء)، مع سبب؛ وamount بالوحدات
الصغرى (السعر المدفوع إن لم يُرسل؛ ولا يزيد أبدًا على ما دُفع). يُسجَّل
على فاتورته قيدًا من نوع "refunded" بالمبلغ والسبب ومن قام به: أما المال
نفسه فيُردّ خارج النظام، وتبقى الفاتورة مدفوعة. ويصبح الترخيص refunded،
وتعود ثيمات المتجر على القالب تجريبية، وبعد themes.license_fallback_days
يتحول المتجر إلى القالب الافتراضي إن ظل يعرض هذا القالب (fallback_at).
ويُبلَّغ صاحب المتجر بالتاريخ.',
            ],
        ],
        'platform.themeLicense.revoke' => [
            'summary' => [
                'Revoke a template licence',
                'سحب ترخيص قالب',
            ],
            'description' => [
                'Needs the "billing" permission as well as themes.manage (403
forbidden with errors.requires): what was paid is forfeited.
An active licence taken away (fraud, a dispute), with a reason.
Nothing is given back. As on a refund: the store\'s themes on the
template become trials and the switch to the default template is
scheduled.',
                'يحتاج إلى صلاحية "billing" إلى جانب themes.manage (403
forbidden مع errors.requires): فما دُفع يضيع على المتجر.
سحب ترخيص فعّال (احتيال، أو نزاع)، مع سبب. لا يُردّ شيء.
وكما في الاسترداد: تعود ثيمات المتجر على القالب تجريبية ويُجدوَل
التحول إلى القالب الافتراضي.',
            ],
        ],
        'platform.themeLicense.refundAndCancel' => [
            'summary' => [
                'Refund what was paid on a request and cancel it',
                'ردّ ما دُفع من طلب وإلغاؤه',
            ],
            'description' => [
                'A request waiting for payment with part of its invoice paid (usually
one past due: payment_state overdue_partly_paid), with a reason: every
amount paid and not given back is recorded on the invoice as a
"refunded" entry (the money is returned outside the system), the
invoice is written off, and the licence is cancelled (end_reason_code
paid_refunded_cancelled, refunded_amount the amount given back), all
recorded with who. Needs the "billing" permission as well as
themes.manage. A request with nothing paid is cancelled with
/cancel instead (invoice_nothing_paid). The other way out of an
overdue request is to record the rest of the payment, which activates
it.',
                'طلب ينتظر الدفع دُفع جزء من فاتورته (غالبًا طلب تجاوز موعد استحقاقه:
payment_state overdue_partly_paid)، مع سبب: كل مبلغ دُفع ولم يُردّ يُسجَّل
على الفاتورة قيدًا من نوع "refunded" (والمال يُردّ خارج النظام)، وتُشطب
الفاتورة، ويُلغى الترخيص (end_reason_code paid_refunded_cancelled،
وrefunded_amount المبلغ المردود)، وكل ذلك مسجّل مع من قام به. يحتاج إلى
صلاحية "billing" إلى جانب themes.manage. والطلب الذي لم يُدفع منه شيء
يُلغى عبر /cancel بدلًا من ذلك (invoice_nothing_paid). والطريق الآخر
للطلب المتأخر هو تسجيل باقي الدفع، فيُفعَّل.',
            ],
        ],
        'platform.themeLicense.transfer' => [
            'summary' => [
                'Transfer a template licence',
                'نقل ترخيص قالب',
            ],
            'description' => [
                'An active licence moved to another store, with a reason. It ends
here (transferred, transferred_out; the themes on it become trials and
the switch to the default template is scheduled, as on a revocation)
and an active licence starts in to_store_id (source transfer,
transferred_in; its trial themes become licensed). Both record each
other\'s store and licence. Returns both licences. Refused when
to_store_id is not active (409 store_not_active: winding down,
suspended or closed); the licence then stays where it is.',
                'نقل ترخيص فعّال إلى متجر آخر، مع سبب. ينتهي هنا (transferred،
وtransferred_out؛ وتعود ثيماته تجريبية ويُجدوَل التحول إلى القالب
الافتراضي، كما في السحب) ويبدأ ترخيص فعّال في to_store_id (source
transfer، وtransferred_in؛ وتصبح ثيماته التجريبية مرخّصة). ويسجّل كلٌّ
منهما متجر الآخر وترخيصه. يُعيد الترخيصين. ويُرفض إن لم يكن
to_store_id نشطًا (409 store_not_active: في مرحلة الإيقاف أو موقوف أو
مغلق)، ويبقى الترخيص حينئذٍ مكانه.',
            ],
        ],
        'platform.themeLicense.cancel' => [
            'summary' => [
                'Cancel a template purchase request',
                'إلغاء طلب شراء قالب',
            ],
            'description' => [
                'A request still waiting for payment, withdrawn by the platform with a
reason: the licence is cancelled and its invoice voided (recorded with
who). Not once part of it was paid (invoice_has_payments: reverse the
payments first).',
                'طلب ما زال ينتظر الدفع، تسحبه المنصة مع سبب: يُلغى الترخيص
وتُلغى فاتورته (ويُسجَّل من قام بذلك). ولا يُلغى إن دُفع جزء منه
(invoice_has_payments: ألغِ الدفعات أولًا).',
            ],
        ],
        'platform.themeLicense.storeIndex' => [
            'summary' => [
                'List a store\'s template licences',
                'عرض تراخيص قوالب متجر',
            ],
            'description' => [
                'Every licence of the store, newest first, each with its history.',
                'كل تراخيص المتجر، الأحدث أولًا، ومع كلٍّ سجله.',
            ],
        ],
        'platform.themeLicense.grant' => [
            'summary' => [
                'Grant a template licence',
                'منح ترخيص قالب',
            ],
            'description' => [
                'A paid template\'s licence given to the store (source grant), active
at once: its trial themes on the template become licensed. With a
reason. Refused when the store already holds one (license_already_active)
or has a request waiting for payment (license_request_open: cancel it
first), and when the store is not active (409 store_not_active:
winding down, suspended or closed).',
                'ترخيص قالب مدفوع يُمنح للمتجر (source grant)، فعّال فورًا:
وتصبح ثيماته التجريبية على القالب مرخّصة. مع سبب. ويُرفض إن كان لدى
المتجر ترخيص بالفعل (license_already_active) أو طلب ينتظر الدفع
(license_request_open: ألغِه أولًا)، وإن لم يكن المتجر نشطًا
(409 store_not_active: في مرحلة الإيقاف أو موقوف أو مغلق).',
            ],
        ],
        'platform.themeReport.index' => [
            'summary' => [
                'Themes report',
                'تقرير القوالب',
            ],
            'description' => [
                'One row per template (filters: theme, a template key; pricing, free |
paid), the default first, then by key. from and to (dates, both
optional, inclusive; to on or after from) bound what happened:
licenses.activated / purchased / granted / transferred_in count the
licences that started in the range, refunded / revoked /
transferred_out / cancelled those that ended in it. licenses.active_now
and pending_now, and stores (published: stores whose published theme
is on it; in_library: with a theme on it outside the archive; ever),
are as of now. revenue, per currency: sales_amount (the price of the
purchases activated in the range), refunded_amount (given back on the
licences refunded in the range) and net_amount. A payment reversed
after activation is not taken off: the invoice is then a debt the
billing system collects. meta.totals adds the revenue up per currency.',
                'صف لكل قالب (التصفية: theme، مفتاح قالب؛ وpricing، free |
paid)، الافتراضي أولًا ثم بالمفتاح. from وto (تاريخان، كلاهما
اختياري وشامل؛ وto في يوم from أو بعده) يحدّان ما حدث:
licenses.activated / purchased / granted / transferred_in تعدّ
التراخيص التي بدأت في المدة، وrefunded / revoked /
transferred_out / cancelled ما انتهى فيها. أما licenses.active_now
وpending_now، وstores (published: متاجر ثيمها المنشور عليه؛ وin_library:
لها ثيم عليه خارج الأرشيف؛ وever) فهي كما الآن. وrevenue لكل
عملة: sales_amount (سعر المشتريات المفعّلة في المدة)، وrefunded_amount
(ما رُدّ على التراخيص المستردة في المدة)، وnet_amount. والدفعة التي
تُلغى بعد التفعيل لا تُخصم: تصبح الفاتورة دينًا يحصّله نظام الفوترة.
وmeta.totals يجمع الإيراد لكل عملة.',
            ],
        ],
        'platform.media.update' => [
            'summary' => [
                'Change a platform image\'s alt text',
                'تعديل النص البديل لصورة من صور المنصة',
            ],
            'description' => [
                'alt in both languages; a language left out keeps its text. The
templates showing it get the new text in their preview_images too.
Recorded (alt_changed, before and after, and the templates updated).',
                'alt باللغتين؛ واللغة التي لا تُرسل يبقى نصها. والقوالب التي
تعرضها يصلها النص الجديد في preview_images أيضًا. ويُسجَّل (alt_changed،
قبل وبعد، والقوالب التي حُدّثت).',
            ],
        ],
        'platform.media.archive' => [
            'summary' => [
                'Archive a platform image',
                'أرشفة صورة من صور المنصة',
            ],
            'description' => [
                'It can no longer be put in a template\'s preview_images; templates
already showing it keep it (listed in the event, still_shown_by). With
an optional reason; recorded. Nothing is deleted.',
                'لا يعود ممكنًا وضعها في preview_images لقالب؛ والقوالب التي
تعرضها بالفعل تبقيها (تُذكر في السجل، still_shown_by). مع سبب
اختياري؛ ويُسجَّل. ولا يُحذف شيء.',
            ],
        ],
        'platform.media.restore' => [
            'summary' => [
                'Restore a platform image',
                'استرجاع صورة من صور المنصة',
            ],
            'description' => [
                'Active again, with an optional reason; recorded.',
                'تعود نشطة، مع سبب اختياري؛ ويُسجَّل.',
            ],
        ],
        'admin.shippingZone.index' => [
            'summary' => [
                'The store\'s shipping zones',
                'نطاقات الشحن في المتجر',
            ],
            'description' => [
                'Every zone, active and archived (?status=active | archived | all, the
default), by position then age. Each: id, name {ar, en}, name_text,
regions [{code, name, name_text, status: active | archived (by the
platform: kept, no longer offered)}], fee_amount, free_shipping {mode:
none | over_amount, over_amount}, cod (allowed | not_allowed), eta
{mode: days | minutes, min, max}, status, position, archived_at. Also
the store\'s country, the mode in force (flat | zones), its active
regions with the zone each is in (zone_id, null when in none), and the
zones used against limits.max_shipping_zones.',
                'كل النطاقات، النشطة والمؤرشفة (?status=active | archived | all وهي الافتراضية)، حسب الترتيب ثم الأقدم. لكل نطاق: id وname {ar, en} وname_text وregions [{code, name, name_text, status: active | archived (أرشفتها المنصة: تبقى محفوظة ولا تُعرض)}] وfee_amount وfree_shipping {mode: none | over_amount, over_amount} وcod (allowed | not_allowed) وeta {mode: days | minutes, min, max} وstatus وposition وarchived_at. ومعها دولة المتجر، والوضع المعمول به (flat | zones)، ومناطقها النشطة مع النطاق الذي تقع فيه كل منطقة (zone_id، وnull إن لم تكن في أي نطاق)، وعدد النطاقات المستخدمة مقابل limits.max_shipping_zones.',
            ],
        ],
        'admin.shippingZone.store' => [
            'summary' => [
                'Add a shipping zone',
                'إضافة نطاق شحن',
            ],
            'description' => [
                '{name {ar, en}, regions [codes of the store\'s country, active], fee_amount,
free_shipping {mode, over_amount}, cod, eta {mode, min, max}, position}. A
region belongs to one active zone of the store (409 shipping_region_taken);
at most limits.max_shipping_zones active zones (409
shipping_zones_limit_reached); a region of another country, unknown or
archived answers 422 shipping_region_invalid. Recorded (created).',
                '{name {ar, en}, regions [رموز نشطة من دولة المتجر], fee_amount, free_shipping {mode, over_amount}, cod, eta {mode, min, max}, position}. لا تكون المنطقة إلا في نطاق نشط واحد في المتجر (409 shipping_region_taken)؛ وبحد أقصى limits.max_shipping_zones نطاقًا نشطًا (409 shipping_zones_limit_reached)؛ والمنطقة من دولة أخرى أو غير المعروفة أو المؤرشفة ترد بـ 422 shipping_region_invalid. ويُسجَّل (created).',
            ],
        ],
        'admin.shippingZone.update' => [
            'summary' => [
                'Change a shipping zone',
                'تعديل نطاق شحن',
            ],
            'description' => [
                'The fields sent change (regions is replaced whole; a region the zone
already has may stay after the platform archived it). An optional
reason is kept with the change. Orders already placed keep the fee and
the zone name they were placed with.',
                'تتغير الحقول المرسلة فقط (وتُستبدل regions كاملة؛ ويجوز أن تبقى في النطاق منطقة موجودة فيه بعد أن أرشفتها المنصة). ويُحفظ سبب اختياري مع التغيير. والطلبات السابقة تحتفظ بالرسوم واسم النطاق اللذين أُنشئت بهما.',
            ],
        ],
        'admin.shippingZone.archive' => [
            'summary' => [
                'Archive a shipping zone',
                'أرشفة نطاق شحن',
            ],
            'description' => [
                'With a reason (3-300). It is no longer quoted and its regions are free
for another zone; nothing is deleted, and orders keep it. 409
shipping_zone_state when it is archived already.',
                'مع سبب (3-300). لا يعود يُستخدم في التسعير وتصبح مناطقه متاحة لنطاق آخر؛ ولا يُحذف شيء، وتحتفظ به الطلبات. و409 shipping_zone_state إن كان مؤرشفًا بالفعل.',
            ],
        ],
        'admin.shippingZone.restore' => [
            'summary' => [
                'Restore a shipping zone',
                'استرجاع نطاق شحن',
            ],
            'description' => [
                'With a reason (3-300). Active again as it was, when its regions are
still free (409 shipping_region_taken) and the store is below
limits.max_shipping_zones (409 shipping_zones_limit_reached).',
                'مع سبب (3-300). يعود نشطًا كما كان، إذا كانت مناطقه ما زالت متاحة (409 shipping_region_taken) وكان المتجر دون limits.max_shipping_zones (409 shipping_zones_limit_reached).',
            ],
        ],
        'platform.geoRegion.index' => [
            'summary' => [
                'The platform\'s regions',
                'مناطق المنصة',
            ],
            'description' => [
                '?country (ISO 3166-1 alpha-2), ?status (active | archived | all, the
default), ordered by country, then position. Each: id, country, code
(ISO 3166-2), level, parent_code (none for a region), name {ar, en},
name_text, status, position, archived_at. Also the countries that have
a data file for geo:seed (seedable_countries), and, with ?code, that
region\'s changes newest first (history, the last
pagination.detail_history_limit). Paged (?page, ?per_page, meta).',
                '?country (ISO 3166-1 alpha-2)، و?status (active | archived | all وهي الافتراضية)، مرتبة حسب الدولة ثم الترتيب. لكل منطقة: id وcountry وcode (ISO 3166-2) وlevel وparent_code (none للمنطقة) وname {ar, en} وname_text وstatus وposition وarchived_at. ومعها الدول التي لها ملف بيانات للأمر geo:seed (seedable_countries)، ومع ?code تغييرات تلك المنطقة، الأحدث أولًا (history، آخر pagination.detail_history_limit منها). بصفحات (?page و?per_page وmeta).',
            ],
        ],
        'platform.geoRegion.store' => [
            'summary' => [
                'Add a region',
                'إضافة منطقة',
            ],
            'description' => [
                '{country, code (ISO 3166-2 of that country: "EG-C"), name {ar, en},
position, reason (3-300)}. 409 geo_region_exists for a code already
there (archived ones too: restore it instead), 422
geo_region_code_invalid for a code that is not of the country.
Recorded (created).',
                '{country, code (رمز ISO 3166-2 من تلك الدولة: "EG-C"), name {ar, en}, position, reason (3-300)}. و409 geo_region_exists لرمز موجود بالفعل (والمؤرشف كذلك: استرجعه بدلًا من ذلك)، و422 geo_region_code_invalid لرمز ليس من الدولة. ويُسجَّل (created).',
            ],
        ],
        'platform.geoRegion.update' => [
            'summary' => [
                'Change a region',
                'تعديل منطقة',
            ],
            'description' => [
                'Its name and position (the code and the country never change), with a
reason (3-300). Recorded (updated, the fields before and after).',
                'اسمها وترتيبها (لا يتغير الرمز ولا الدولة أبدًا)، مع سبب (3-300). ويُسجَّل (updated، والحقول قبل التغيير وبعده).',
            ],
        ],
        'platform.geoRegion.archive' => [
            'summary' => [
                'Archive a region',
                'أرشفة منطقة',
            ],
            'description' => [
                'With a reason (3-300). No longer offered to any store or shopper;
zones and orders keep the code, and nothing is deleted. 409
geo_region_state when archived already. Recorded.',
                'مع سبب (3-300). لا تُعرض بعد ذلك على أي متجر أو متسوق؛ وتحتفظ النطاقات والطلبات بالرمز، ولا يُحذف شيء. و409 geo_region_state إن كانت مؤرشفة بالفعل. ويُسجَّل.',
            ],
        ],
        'platform.geoRegion.restore' => [
            'summary' => [
                'Restore a region',
                'استرجاع منطقة',
            ],
            'description' => [
                'With a reason (3-300): offered again. 409 geo_region_state when it is
active already. Recorded.',
                'مع سبب (3-300): تُعرض مرة أخرى. و409 geo_region_state إن كانت نشطة بالفعل. ويُسجَّل.',
            ],
        ],
        'platform.courierCode.index' => [
            'summary' => [
                'Couriers\' codes for regions',
                'رموز شركات الشحن للمناطق',
            ],
            'description' => [
                '?courier, ?region_code, ?status (suggested | confirmed | rejected),
paged, suggested first, then by courier, region and age. Each: id,
courier, region_code, courier_ref, courier_ref_name, status, source
(suggested | platform), decided_by {id, name}, decided_at, reason.',
                '?courier و?region_code و?status (suggested | confirmed | rejected)، بصفحات، المقترحة أولًا ثم حسب شركة الشحن والمنطقة والأقدم. لكل رمز: id وcourier وregion_code وcourier_ref وcourier_ref_name وstatus وsource (suggested | platform) وdecided_by {id, name} وdecided_at وreason.',
            ],
        ],
        'platform.courierCode.store' => [
            'summary' => [
                'Confirm or reject a courier\'s code',
                'تأكيد رمز شركة شحن أو رفضه',
            ],
            'description' => [
                '{courier, region_code, courier_ref, courier_ref_name, status: confirmed
| rejected, reason (3-300)}. A suggested match is decided; one not
suggested is entered as decided (source platform). 422
geo_region_not_found for a region the platform does not have.
Recorded with the administrator and the reason.',
                '{courier, region_code, courier_ref, courier_ref_name, status: confirmed | rejected, reason (3-300)}. يُبتّ في المطابقة المقترحة؛ والرمز غير المقترح يُدخَل مبتوتًا فيه (source platform). و422 geo_region_not_found لمنطقة ليست لدى المنصة. ويُسجَّل مع المسؤول والسبب.',
            ],
        ],
        'storefront.shippingRegion.index' => [
            'summary' => [
                'The regions of the store\'s country',
                'مناطق دولة المتجر',
            ],
            'description' => [
                'Every active region of the store\'s country, in order, with what
shipping there costs: code, name {ar, en}, name_text, served (flat:
the store\'s one fee | zone | unlisted_flat_rate: in no zone, the flat
fee | not_served: in no zone and the store does not ship there),
fee_amount, free_shipping {mode: none | over_amount, over_amount}, eta
{mode: days | minutes | none, min, max}, cod (allowed | not_allowed |
not_applicable when not served) and zone {id, name, name_text} (nulls
outside a zone). Also the country and the mode in force (flat | zones:
zones needs the store\'s shipping_zones capability on).',
                'كل منطقة نشطة في دولة المتجر، بالترتيب، مع تكلفة الشحن إليها: code وname {ar, en} وname_text وserved (flat: رسوم المتجر الواحدة | zone | unlisted_flat_rate: ليست في أي نطاق، بالرسوم الثابتة | not_served: ليست في أي نطاق والمتجر لا يشحن إليها) وfee_amount وfree_shipping {mode: none | over_amount, over_amount} وeta {mode: days | minutes | none, min, max} وcod (allowed | not_allowed | not_applicable إن لم تكن مخدومة) وzone {id, name, name_text} (قيم null خارج النطاقات). ومعها الدولة والوضع المعمول به (flat | zones: يتطلب وضع zones تفعيل قدرة shipping_zones في المتجر).',
            ],
        ],
    ],
    'schemas' => [
        'RegisterStoreRequest' => [
            'slug' => [
                'Becomes the subdomain, so it follows DNS label rules.',
                'يصبح النطاق الفرعي، لذا يتبع قواعد تسمية DNS.',
            ],
            'currency' => [
                'Only a currency the platform bills in (config/billing.php).',
                'عملة تفوتر بها المنصة فقط (config/billing.php).',
            ],
            'country' => [
                'ISO 3166-1 alpha-2, e.g. EG, SA, AE. Decides how local phone numbers are read.',
                'ISO 3166-1 alpha-2، مثل EG وSA وAE. يحدد طريقة قراءة أرقام الهواتف المحلية.',
            ],
            'accept_terms' => [
                'The platform\'s terms (the owner\'s decision 16): accepted, at the version in force now.',
                'شروط المنصة (قرار المالك رقم 16): مقبولة، بالإصدار الساري حاليًا.',
            ],
        ],
    ],
];
