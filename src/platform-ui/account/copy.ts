import type { OrderStatus } from '@/core/contract/curated'
import type { Locale } from '@/core/shared/i18n'

/** The account pages' words. Templates: {name}, {phone}, {s} seconds, {n} a count, {m} a total, {number} an order. */
export interface AccountCopy {
  pageTitle: string
  needsJs: string
  loading: string
  // shell
  hello: string
  nav: string
  orders: string
  addresses: string
  profile: string
  rewards: string
  reviews: string
  invite: string
  writeReview: string
  editReview: string
  /* rewards (spec 2026-12-17 §5) */
  creditTitle: string
  creditHint: string
  pointsTitle: string
  pointsWorth: string
  pointsExpire: string
  redeemLabel: string
  redeemButton: string
  redeemNeedMore: string
  redeemTooFew: string
  redeemTooMany: string
  redeemWhole: string
  redeemDone: string
  statement: string
  pointsTab: string
  creditTab: string
  noMoves: string
  balanceAfter: string
  /* invite (spec 2026-12-17 §6) */
  inviteTitle: string
  inviteHow: string
  inviteMin: string
  inviteCode: string
  inviteLink: string
  copyLink: string
  copied: string
  share: string
  shareText: string
  inviteStats: string
  inviteOff: string
  // «تقييماتي» (spec 2026-12-17 §9)
  toReviewTab: string
  reviewedTab: string
  rate: string
  stars: string
  reviewPending: string
  reviewPublished: string
  reviewRejected: string
  reviewHidden: string
  reviewPoints: string
  editUntil: string
  editOver: string
  reviewEdit: string
  reviewDelete: string
  reviewDeleteConfirm: string
  reviewDeletePoints: string
  reviewDeleteYes: string
  allReviewed: string
  noReviews: string
  reviewsOff: string
  // the review form (spec 2026-12-17 §10)
  yourRating: string
  rating1: string
  rating2: string
  rating3: string
  rating4: string
  rating5: string
  ratingRequired: string
  reviewTitle: string
  reviewBody: string
  counter: string
  bought: string
  photos: string
  addPhoto: string
  removePhoto: string
  photoAlt: string
  uploading: string
  photoBad: string
  photoTooMany: string
  photosAgain: string
  photosMax: string
  approvalNote: string
  editDaysNote: string
  noEditNote: string
  rewardNote: string
  sendReview: string
  saveReview: string
  sending: string
  donePublished: string
  doneEarned: string
  donePending: string
  nextReview: string
  backToReviews: string
  backToPurchases: string
  identityNeeded: string
  signInToReview: string
  notPending: string
  reviewNotFound: string
  reviewExists: string
  purchaseRequired: string
  notAllowed: string
  tooManyReviews: string
  signOut: string
  expired: string
  // phone and password fields
  phone: string
  password: string
  newPassword: string
  passwordHint: string
  passwordWeak: string
  required: string
  phoneInvalid: string
  // sign in
  signInTitle: string
  signInLead: string
  signIn: string
  wrongCredentials: string
  locked: string
  forgot: string
  noAccount: string
  createAccount: string
  // sign up
  signUpTitle: string
  signUpLead: string
  steps: { phone: string; code: string; details: string }
  stepsLabel: string
  sendCode: string
  haveAccount: string
  alreadyAccount: string
  name: string
  email: string
  optional: string
  emailInvalid: string
  marketing: string
  confirmedPhone: string
  createButton: string
  // reset
  resetTitle: string
  resetLead: string
  resetButton: string
  noAccountForPhone: string
  // code
  codeSent: string
  codeLabel: string
  codeCheck: string
  codeBad: string
  codeInvalid: string
  codeExpired: string
  codeResend: string
  codeResendIn: string
  codeNew: string
  codeLimit: string
  codeCantSend: string
  changePhone: string
  proofExpired: string
  // common
  failed: string
  tooMany: string
  retry: string
  saved: string
  save: string
  cancel: string
  // orders
  ordersEmpty: string
  ordersEmptyHint: string
  findOrder: string
  orderNumber: string
  items: string
  paidInFull: string
  due: string
  details: string
  orderAgain: string
  addedAll: string
  addedSome: string
  noneAvailable: string
  unavailable: string
  goToCart: string
  notTaking: string
  more: string
  status: Record<OrderStatus, string>
  // addresses
  addressesEmpty: string
  newAddress: string
  editAddress: string
  defaultBadge: string
  makeDefault: string
  edit: string
  remove: string
  removeConfirm: string
  removeYes: string
  removeNote: string
  lastUsed: string
  label: string
  labelHint: string
  city: string
  area: string
  street: string
  building: string
  notes: string
  region: string
  choose: string
  defaultRequired: string
  // profile
  profileTitle: string
  passwordTitle: string
  currentPassword: string
  currentWrong: string
  passwordChanged: string
  sessionNote: string
  phoneFixed: string
  updatePassword: string
}

const ar: AccountCopy = {
  pageTitle: 'حسابي | {store}',
  needsJs: 'الصفحة دي محتاجة JavaScript يكون شغال في المتصفح.',
  loading: 'بنحمّل…',
  hello: 'أهلًا، {name}',
  nav: 'حسابي',
  orders: 'طلباتي',
  addresses: 'عناويني',
  profile: 'بياناتي والأمان',
  rewards: 'نقاطي ورصيدي',
  reviews: 'تقييماتي',
  invite: 'ادعي صاحبك',
  writeReview: 'اكتب تقييم',
  editReview: 'عدّل تقييمك',
  creditTitle: 'رصيدك في المتجر',
  creditHint: 'بتستخدمه في الدفع من «استخدم رصيدي».',
  pointsTitle: 'نقطك',
  pointsWorth: '= {amount}',
  pointsExpire: 'نقطك بتنتهي يوم {date} لو مكسبتش أو حوّلت قبلها.',
  redeemLabel: 'حوّل نقط لرصيد (الحد الأدنى {min})',
  redeemButton: 'حوّل لـ {amount}',
  redeemNeedMore: 'الحد الأدنى للتحويل {min} نقطة، ومعاك {balance}.',
  redeemTooFew: 'الحد الأدنى للتحويل {min} نقطة.',
  redeemTooMany: 'معاك {balance} نقطة بس.',
  redeemWhole: 'اكتب عدد نقط صحيح.',
  redeemDone: 'ضفنا {amount} لرصيدك.',
  statement: 'كشف الحساب',
  pointsTab: 'النقاط',
  creditTab: 'الرصيد',
  noMoves: 'لسه مفيش حركة.',
  balanceAfter: 'الرصيد بعدها {balance}',
  inviteTitle: '{friend} لصاحبك و{reward} ليك',
  inviteHow: 'صاحبك بياخد خصم على أول طلب، وإنت بتاخد رصيد لما طلبه يوصل.',
  inviteMin: 'على طلب من {amount} أو أكتر.',
  inviteCode: 'كودك',
  inviteLink: 'رابط الدعوة',
  copyLink: 'انسخ الرابط',
  copied: 'اتنسخ',
  share: 'شارك',
  shareText: 'خصم {amount} على أول طلب ليك من الرابط ده',
  inviteStats: '{invited} دعوة · {rewarded} خدوا المكافأة · كسبت {earned}',
  inviteOff: 'الدعوات مش شغّالة في المتجر دلوقتي.',
  toReviewTab: 'مستني تقييمك ({total})',
  reviewedTab: 'اتقيّمت ({total})',
  rate: 'قيّم',
  stars: '{n} من 5',
  reviewPending: 'مستني مراجعة المتجر',
  reviewPublished: 'منشور',
  reviewRejected: 'متنشرش',
  reviewHidden: 'مش ظاهر دلوقتي',
  reviewPoints: 'كسبت {n} نقطة',
  editUntil: 'تقدر تعدّله لحد {date}',
  editOver: 'خلصت مدة التعديل',
  reviewEdit: 'عدّل',
  reviewDelete: 'احذف',
  reviewDeleteConfirm: 'تحذف التقييم ده؟',
  reviewDeletePoints: 'والـ {n} نقطة اللي كسبتها هتتسحب.',
  reviewDeleteYes: 'أيوه، احذفه',
  allReviewed: 'قيّمت كل مشترياتك، شكرًا!',
  noReviews: 'لسه مكتبتش تقييمات.',
  reviewsOff: 'المتجر مش بياخد تقييمات دلوقتي.',
  yourRating: 'تقييمك',
  rating1: 'وحش جدًا',
  rating2: 'وحش',
  rating3: 'متوسط',
  rating4: 'كويس',
  rating5: 'ممتاز',
  ratingRequired: 'اختار عدد النجوم',
  reviewTitle: 'العنوان',
  reviewBody: 'رأيك',
  counter: '{n} / {max}',
  bought: 'اشتريت: {options}',
  photos: 'الصور',
  addPhoto: 'ضيف صورة',
  removePhoto: 'شيل',
  photoAlt: 'صورة {n}',
  uploading: 'بنرفع الصورة…',
  photoBad: 'الصورة {name} أكبر من {n} ميجا أو نوعها مش مدعوم (JPG أو PNG أو WebP)',
  photoTooMany: 'رفعت صور كتير، استنى شوية',
  photosAgain: 'الصور محتاجة تترفع تاني',
  photosMax: 'لحد {n} صور',
  approvalNote: 'تقييمك هيظهر بعد ما المتجر يراجعه',
  editDaysNote: 'تقدر تعدّله خلال {n} يوم',
  noEditNote: 'مش هتقدر تعدّله بعد ما تبعته',
  rewardNote: 'اكسب {n} نقطة لما تقييمك يتنشر (مرة واحدة لكل منتج)',
  sendReview: 'ابعت التقييم',
  saveReview: 'احفظ التعديل',
  sending: 'بنبعت…',
  donePublished: 'شكرًا! تقييمك اتنشر',
  doneEarned: 'وكسبت {n} نقطة',
  donePending: 'شكرًا! تقييمك هيظهر بعد ما المتجر يراجعه',
  nextReview: 'قيّم المنتج اللي بعده',
  backToReviews: 'ارجع لتقييماتي',
  backToPurchases: 'رجوع لمشترياتك',
  identityNeeded: 'عشان تقيّم، ادخل حسابك أو افتح رابط تتبع طلبك',
  signInToReview: 'ادخل حسابك عشان تكمّل',
  notPending: 'المنتج ده مش في مشترياتك اللي مستنية تقييم',
  reviewNotFound: 'مش لاقيين التقييم ده',
  reviewExists: 'قيّمت المنتج ده قبل كده',
  purchaseRequired: 'التقييم للي استلم المنتج بس',
  notAllowed: 'معرفناش نبعت تقييمك، كلّم المتجر',
  tooManyReviews: 'كتبت تقييمات كتير النهارده، كمّل بكرة',
  signOut: 'تسجيل الخروج',
  expired: 'جلستك انتهت، ادخل تاني.',
  phone: 'رقم الموبايل',
  password: 'كلمة السر',
  newPassword: 'كلمة السر الجديدة',
  passwordHint: '8 حروف على الأقل، فيها حروف وأرقام.',
  passwordWeak: 'كلمة السر لازم تبقى 8 حروف على الأقل وفيها حروف وأرقام.',
  required: 'اكتب {name}',
  phoneInvalid: 'رقم الموبايل مش مظبوط',
  signInTitle: 'أهلًا بعودتك',
  signInLead: 'ادخل برقم موبايلك وكلمة السر، من غير أكواد.',
  signIn: 'دخول',
  wrongCredentials: 'رقم الموبايل أو كلمة السر غلط.',
  locked: 'حاولت كتير. جرّب تاني بعد {s} ثانية.',
  forgot: 'نسيت كلمة السر؟',
  noAccount: 'مالكش حساب؟',
  createAccount: 'اعمل حساب',
  signUpTitle: 'اعمل حساب',
  signUpLead: 'هنبعتلك كود على رقمك نتأكد بيه مرة واحدة بس.',
  steps: { phone: 'الرقم', code: 'الكود', details: 'البيانات' },
  stepsLabel: 'خطوات إنشاء الحساب',
  sendCode: 'ابعت الكود',
  haveAccount: 'عندك حساب؟',
  alreadyAccount: 'الرقم ده عليه حساب بالفعل.',
  name: 'الاسم',
  email: 'الإيميل',
  optional: 'اختياري',
  emailInvalid: 'الإيميل مش مظبوط',
  marketing: 'ابعتولي العروض والجديد',
  confirmedPhone: 'الرقم اتأكد',
  createButton: 'اعمل الحساب',
  resetTitle: 'نسيت كلمة السر',
  resetLead: 'هنبعتلك كود على رقمك، وبعدها تختار كلمة سر جديدة.',
  resetButton: 'غيّر كلمة السر وادخل',
  noAccountForPhone: 'الرقم ده مالوش حساب.',
  codeSent: 'اكتب الكود اللي وصلك على ',
  codeLabel: 'الكود',
  codeCheck: 'تأكيد',
  codeBad: 'الكود من 4 لـ 8 أرقام',
  codeInvalid: 'الكود غلط، فاضلك {n} محاولات',
  codeExpired: 'الكود خلص وقته.',
  codeResend: 'ابعت الكود تاني',
  codeResendIn: 'ابعت تاني بعد {s} ثانية',
  codeNew: 'ابعت كود جديد',
  codeLimit: 'بعتنا أكواد كتير للرقم ده، جرّب بعد ساعة.',
  codeCantSend: 'مش قادرين نبعت الكود دلوقتي، جرّب بعدين.',
  changePhone: 'غيّر الرقم',
  proofExpired: 'تأكيد الرقم خلص وقته، أكّده تاني.',
  failed: 'حصلت مشكلة، جرّب تاني.',
  tooMany: 'حاولت كتير، استنى دقيقة وجرّب تاني.',
  retry: 'جرّب تاني',
  saved: 'اتحفظ',
  save: 'احفظ',
  cancel: 'إلغاء',
  ordersEmpty: 'لسه مطلبتش حاجة بالحساب ده.',
  ordersEmptyHint: 'الطلبات اللي اتعملت من غير دخول مش بتظهر هنا، بس تقدر تتابعها برقمها.',
  findOrder: 'تتبع طلب برقمه',
  orderNumber: 'طلب #{number}',
  items: '{n} قطعة',
  paidInFull: 'مدفوع بالكامل',
  due: 'المطلوب عند الاستلام {amount}',
  details: 'التفاصيل',
  orderAgain: 'اطلبه تاني',
  addedAll: 'ضفنا كل المنتجات للسلة.',
  addedSome: 'ضفنا {n} من {m} منتجات للسلة.',
  noneAvailable: 'المنتجات دي مش متاحة دلوقتي.',
  unavailable: 'مش متاح: {names}',
  goToCart: 'روح للسلة',
  notTaking: 'المتجر مش بياخد طلبات دلوقتي.',
  more: 'عرض المزيد',
  status: {
    pending: 'مستني التأكيد',
    confirmed: 'اتأكد',
    processing: 'بيتجهز',
    shipped: 'اتشحن',
    delivered: 'اتسلّم',
    cancelled: 'ملغي',
    returned: 'مرتجع',
    ready_for_pickup: 'جاهز للاستلام',
    collected: 'اتاستلم',
  },
  addressesEmpty: 'مفيش عناوين محفوظة لسه.',
  newAddress: 'عنوان جديد',
  editAddress: 'تعديل العنوان',
  defaultBadge: 'الافتراضي',
  makeDefault: 'خليه الافتراضي',
  edit: 'تعديل',
  remove: 'إزالة',
  removeConfirm: 'تشيل العنوان ده؟',
  removeYes: 'أيوه، شيله',
  removeNote: 'الإزالة بتخفي العنوان من دفترك بس، وطلباتك القديمة محتفظة بنسختها.',
  lastUsed: 'آخر استخدام {date}',
  label: 'اسم العنوان',
  labelHint: 'زي البيت أو الشغل',
  city: 'المدينة',
  area: 'المنطقة',
  street: 'الشارع',
  building: 'العمارة والدور',
  notes: 'ملاحظات للمندوب',
  region: 'المحافظة',
  choose: 'اختار',
  defaultRequired: 'اختار عنوان تاني يبقى الافتراضي الأول.',
  profileTitle: 'بياناتي',
  passwordTitle: 'تغيير كلمة السر',
  currentPassword: 'كلمة السر الحالية',
  currentWrong: 'كلمة السر الحالية غلط.',
  passwordChanged: 'اتغيّرت كلمة السر، وخرجنا من الأجهزة التانية.',
  sessionNote: 'الدخول بيفضل 90 يوم. تغيير كلمة السر بيخرّجك من الأجهزة التانية.',
  phoneFixed: 'رقم الموبايل هو حسابك ومينفعش يتغيّر.',
  updatePassword: 'غيّر كلمة السر',
}

const en: AccountCopy = {
  pageTitle: 'My account | {store}',
  needsJs: 'This page needs JavaScript turned on in your browser.',
  loading: 'Loading…',
  hello: 'Hi, {name}',
  nav: 'My account',
  orders: 'My orders',
  addresses: 'Addresses',
  profile: 'Profile & security',
  rewards: 'Points & credit',
  reviews: 'My reviews',
  invite: 'Invite a friend',
  writeReview: 'Write a review',
  editReview: 'Edit your review',
  creditTitle: 'Store credit',
  creditHint: 'Use it at checkout with “Use my credit”.',
  pointsTitle: 'Your points',
  pointsWorth: '= {amount}',
  pointsExpire: 'Your points expire on {date} unless you earn or redeem before then.',
  redeemLabel: 'Turn points into credit (min. {min})',
  redeemButton: 'Convert to {amount}',
  redeemNeedMore: 'The minimum is {min} points and you have {balance}.',
  redeemTooFew: 'The minimum is {min} points.',
  redeemTooMany: 'You have {balance} points.',
  redeemWhole: 'Enter a whole number of points.',
  redeemDone: 'We added {amount} to your credit.',
  statement: 'Statement',
  pointsTab: 'Points',
  creditTab: 'Credit',
  noMoves: 'Nothing here yet.',
  balanceAfter: 'Balance after: {balance}',
  inviteTitle: '{friend} for your friend and {reward} for you',
  inviteHow: 'Your friend gets money off their first order; you get credit once it is delivered.',
  inviteMin: 'On an order of {amount} or more.',
  inviteCode: 'Your code',
  inviteLink: 'Invite link',
  copyLink: 'Copy the link',
  copied: 'Copied',
  share: 'Share',
  shareText: '{amount} off your first order with this link',
  inviteStats: '{invited} invited · {rewarded} rewarded · you earned {earned}',
  inviteOff: 'Invites are not on in this store right now.',
  toReviewTab: 'To review ({total})',
  reviewedTab: 'Reviewed ({total})',
  rate: 'Rate it',
  stars: '{n} out of 5',
  reviewPending: 'Waiting for the store to read it',
  reviewPublished: 'Published',
  reviewRejected: 'Not published',
  reviewHidden: 'Not shown right now',
  reviewPoints: 'You earned {n} points',
  editUntil: 'You can change it until {date}',
  editOver: 'It can no longer be changed',
  reviewEdit: 'Edit',
  reviewDelete: 'Delete',
  reviewDeleteConfirm: 'Delete this review?',
  reviewDeletePoints: 'The {n} points it earned will be taken back.',
  reviewDeleteYes: 'Yes, delete it',
  allReviewed: 'You have rated everything you bought. Thank you!',
  noReviews: 'You haven’t written any reviews yet.',
  reviewsOff: 'This store isn’t taking reviews right now.',
  yourRating: 'Your rating',
  rating1: 'Very bad',
  rating2: 'Bad',
  rating3: 'OK',
  rating4: 'Good',
  rating5: 'Excellent',
  ratingRequired: 'Pick the stars',
  reviewTitle: 'Title',
  reviewBody: 'Your review',
  counter: '{n} / {max}',
  bought: 'You bought: {options}',
  photos: 'Photos',
  addPhoto: 'Add a photo',
  removePhoto: 'Remove',
  photoAlt: 'Photo {n}',
  uploading: 'Uploading the photo…',
  photoBad: "The photo {name} is over {n} MB or isn't a supported type (JPG, PNG or WebP)",
  photoTooMany: 'Too many photos. Wait a little.',
  photosAgain: 'The photos need to be uploaded again',
  photosMax: 'Up to {n} photos',
  approvalNote: 'Your review appears once the store has read it',
  editDaysNote: 'You can change it for {n} days',
  noEditNote: "You can't change it once sent",
  rewardNote: 'Earn {n} points when it is published (once per product)',
  sendReview: 'Send the review',
  saveReview: 'Save the change',
  sending: 'Sending…',
  donePublished: 'Thank you! Your review is published',
  doneEarned: 'and you earned {n} points',
  donePending: 'Thank you! Your review appears once the store has read it',
  nextReview: 'Rate the next product',
  backToReviews: 'Back to my reviews',
  backToPurchases: 'Back to your purchases',
  identityNeeded: 'To review, sign in or open your order tracking link',
  signInToReview: 'Sign in to your account to continue',
  notPending: "This product isn't among your purchases waiting for a review",
  reviewNotFound: "We can't find this review",
  reviewExists: 'You already reviewed this product',
  purchaseRequired: 'Only someone who received the product can review it',
  notAllowed: "We couldn't send your review. Contact the store",
  tooManyReviews: 'You wrote many reviews today. Carry on tomorrow',
  signOut: 'Sign out',
  expired: 'Your session has ended. Sign in again.',
  phone: 'Mobile number',
  password: 'Password',
  newPassword: 'New password',
  passwordHint: 'At least 8 characters, letters and numbers.',
  passwordWeak: 'The password needs at least 8 characters, with letters and numbers.',
  required: 'Enter your {name}',
  phoneInvalid: 'This mobile number doesn’t look right',
  signInTitle: 'Welcome back',
  signInLead: 'Sign in with your mobile and password, no codes.',
  signIn: 'Sign in',
  wrongCredentials: 'Wrong mobile number or password.',
  locked: 'Too many tries. Try again in {s} seconds.',
  forgot: 'Forgot password?',
  noAccount: 'No account?',
  createAccount: 'Create one',
  signUpTitle: 'Create an account',
  signUpLead: 'We’ll text a code to confirm your number, just once.',
  steps: { phone: 'Number', code: 'Code', details: 'Details' },
  stepsLabel: 'Account steps',
  sendCode: 'Send the code',
  haveAccount: 'Have an account?',
  alreadyAccount: 'This number already has an account.',
  name: 'Name',
  email: 'Email',
  optional: 'optional',
  emailInvalid: 'This email doesn’t look right',
  marketing: 'Send me offers and news',
  confirmedPhone: 'Number confirmed',
  createButton: 'Create account',
  resetTitle: 'Forgot password',
  resetLead: 'We’ll text you a code, then you pick a new password.',
  resetButton: 'Change password and sign in',
  noAccountForPhone: 'This number has no account.',
  codeSent: 'Enter the code sent to ',
  codeLabel: 'Code',
  codeCheck: 'Confirm',
  codeBad: 'The code is 4 to 8 digits',
  codeInvalid: 'Wrong code, {n} tries left',
  codeExpired: 'The code has expired.',
  codeResend: 'Send the code again',
  codeResendIn: 'Send again in {s}s',
  codeNew: 'Send a new code',
  codeLimit: 'Too many codes for this number. Try again in an hour.',
  codeCantSend: 'We can’t send the code right now. Try later.',
  changePhone: 'Change number',
  proofExpired: 'The confirmation has expired. Confirm the number again.',
  failed: 'Something went wrong. Try again.',
  tooMany: 'Too many tries. Wait a minute and try again.',
  retry: 'Try again',
  saved: 'Saved',
  save: 'Save',
  cancel: 'Cancel',
  ordersEmpty: 'No orders on this account yet.',
  ordersEmptyHint: 'Orders placed without signing in don’t show here, but you can track them by number.',
  findOrder: 'Track an order by number',
  orderNumber: 'Order #{number}',
  items: '{n} items',
  paidInFull: 'Fully paid',
  due: 'Due on delivery {amount}',
  details: 'Details',
  orderAgain: 'Order again',
  addedAll: 'We added everything to your cart.',
  addedSome: 'We added {n} of {m} items to your cart.',
  noneAvailable: 'These items aren’t available now.',
  unavailable: 'Not available: {names}',
  goToCart: 'Go to cart',
  notTaking: 'The store isn’t taking orders right now.',
  more: 'Show more',
  status: {
    pending: 'Awaiting confirmation',
    confirmed: 'Confirmed',
    processing: 'Processing',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    returned: 'Returned',
    ready_for_pickup: 'Ready for pickup',
    collected: 'Collected',
  },
  addressesEmpty: 'No saved addresses yet.',
  newAddress: 'New address',
  editAddress: 'Edit address',
  defaultBadge: 'Default',
  makeDefault: 'Make default',
  edit: 'Edit',
  remove: 'Remove',
  removeConfirm: 'Remove this address?',
  removeYes: 'Yes, remove it',
  removeNote: '“Remove” hides it from your book; past orders keep their own copy.',
  lastUsed: 'Last used {date}',
  label: 'Address name',
  labelHint: 'e.g. Home or Work',
  city: 'City',
  area: 'Area',
  street: 'Street',
  building: 'Building and floor',
  notes: 'Notes for the courier',
  region: 'Governorate',
  choose: 'Choose',
  defaultRequired: 'Make another address the default first.',
  profileTitle: 'Profile',
  passwordTitle: 'Change password',
  currentPassword: 'Current password',
  currentWrong: 'The current password is incorrect.',
  passwordChanged: 'Password changed. Other devices were signed out.',
  sessionNote: 'Sessions last 90 days. Changing the password signs out other devices.',
  phoneFixed: 'Your mobile number is your account and can’t be changed.',
  updatePassword: 'Update password',
}

/** A restaurant delivers, it does not ship (spec 2026-12-22): the pages pass { delivery: isRestaurant(store) }. */
export const accountCopy = (locale: Locale, opts: { delivery?: boolean } = {}): AccountCopy => {
  const base = locale === 'ar' ? ar : en
  if (!opts.delivery) return base
  return { ...base, status: { ...base.status, shipped: locale === 'ar' ? 'خرج للتوصيل' : 'Out for delivery' } }
}
