# قرارداد UI — فاز ۲A

وضعیت: طراحیِ پیشنهادی؛ این سند به‌تنهایی مجوز نصب dependency، تغییر کد،
migration، یا تغییر رفتار محصول نیست.

## تصمیم مالک و دامنه

- **تصمیم viewport (مالک):** phone-first حفظ می‌شود و `PhoneContainer` باقی
  می‌ماند. هر بهبود responsive باید با این shell سازگار باشد؛ تبدیل آن به
  layout وبِ گسترده خارج از دامنهٔ این قرارداد است.
- قرارداد بر وب React موجود و tokenهای `nh-*` بنا می‌شود و جایگزین معماری یا
  قراردادهای API فعلی نیست.
- مسیرهای عمومی، مشتری و کسب‌وکار باید از همین قرارداد مشترک استفاده کنند؛
  Admin SPA فقط پس از بررسی مستقل در دامنهٔ migration قرار می‌گیرد.

## ۱. لایهٔ semantic token

Tokenهای فعلی `nh-*` منبع حقیقت visual باقی می‌مانند. لایهٔ semantic جدید
نباید رنگ، فاصله یا shadow خام جدید تعریف کند؛ هر نام semantic به یک یا چند
token موجود نگاشت می‌شود و در light/dark همان معنا را حفظ می‌کند.

| گروه semantic | قرارداد | نمونهٔ نگاشت به پایهٔ فعلی |
| --- | --- | --- |
| Surface | `surface.canvas`, `surface.default`, `surface.elevated`, `surface.input` | `nh-bg`, `nh-surface`, `nh-surface-elevated`, `nh-input` |
| Content | `content.primary`, `content.secondary`, `content.muted`, `content.inverse` | `nh-text`, `nh-text-secondary`, `nh-text-muted` |
| Feedback | `feedback.primary`, `success`, `warning`, `danger` | `nh-primary`, `nh-success`, `nh-warning`, `nh-danger` |
| Border/focus | `border.default`, `border.strong`, `focus.ring` | `nh-border`, `nh-border-elevated`, `nh-primary` |
| Geometry | `space.*`, `radius.*`, `shadow.*`, `zIndex.*`, `motion.*` | spacing/radius/shadowهای Tailwind و مقادیر قراردادی مشترک |

## ۲. قرارداد dialog

هر dialog یا sheet باید یک surface واحد با رفتار زیر باشد:

- **Portal:** در ریشهٔ overlay مشترک رندر شود تا clipping والد و stacking
  context صفحه آن را پنهان نکند.
- **نام:** عنوان قابل‌دسترس الزامی است؛ شرح برای context غیر بدیهی ارائه شود.
- **modal semantics:** `role="dialog"`، `aria-modal="true"` و اتصال title/
  description برقرار باشد.
- **تمرکز:** هنگام باز شدن، تمرکز به کنترل اولیهٔ معنادار برود؛ Tab و
  Shift+Tab در dialog بمانند؛ هنگام بستن به trigger معتبر بازگردد.
- **بستن:** Escape، کنترل Close، و backdrop فقط مطابق سیاست همان dialog عمل
  کنند؛ dialog مخرب نباید با backdrop ناخواسته بسته شود.
- **پس‌زمینه:** تعامل پس‌زمینه غیرفعال و scroll صفحه قفل باشد، سپس پس از بستن
  کامل بازیابی شود.
- **اندازه:** `sm` برای تأیید/پیام کوتاه، `md` برای فرم کوتاه، `lg` برای
  محتوای گسترده، و `sheet` برای تجربهٔ phone-first پایین‌صفحه. اندازه باید
  در viewport محدود بدون scroll افقی قابل استفاده باشد.
- **stacking:** هم‌زمان فقط یک dialog modal فعال است، مگر آن‌که یک الگوی
  nested-dialog صریح و آزموده تصویب شود.

## ۳. قرارداد فرم

هر field باید یک واحد قابل‌استفاده با keyboard و screen reader باشد:

- `label` صریح به کنترل از طریق `htmlFor`/`id` وصل است؛ placeholder جای label
  نیست.
- help text و error text شناسهٔ پایدار دارند و با `aria-describedby` متصل‌اند.
- خطا `aria-invalid="true"` را فعال می‌کند و متن آن، راه حل و در صورت وجود
  محدودیت field را بیان می‌کند.
- فرم نامعتبر error summary دارد؛ summary قابل تمرکز است و به fieldهای خطادار
  پیوند می‌دهد.
- ارسال فرم وضعیت `submitting` با کنترل disabled مناسب، جلوگیری از ارسال تکراری
  و اعلان non-disruptive دارد؛ success نتیجه و گام بعدی را روشن می‌کند.
- validation باید با قرارداد فعلی API سازگار بماند؛ پیام server-side جایگزین
  موفقیت حدسی نمی‌شود.

## ۴. الگوی async state

هر ناحیهٔ داده‌محور دقیقاً یکی از stateهای زیر را نمایش می‌دهد و نباید داده یا
موفقیت ساختگی نشان دهد:

| state | قرارداد رفتار و دسترس‌پذیری |
| --- | --- |
| `loading` | placeholder یا spinner نام‌دار با `role="status"` و `aria-live="polite"`؛ layout تا حد ممکن پایدار می‌ماند. |
| `error + retry` | دلیل قابل‌فهم، `role="alert"` در خطای مهم، و دکمهٔ semantic Retry با وضعیت disabled/pending روشن. |
| `empty` | علت تهی‌بودن، اثر آن و یک اقدام بعدی در صورت امکان؛ empty نباید با loading اشتباه شود. |
| `success` | دادهٔ فعلی و actionهای مجاز نمایش داده می‌شوند؛ success صرفاً پس از پاسخ معتبر است. |
| `refreshing` | دادهٔ آخرین وضعیت حفظ می‌شود و refresh در یک status غیرمزاحم اعلام می‌گردد؛ failure refresh دادهٔ قبلی را به «خالی» تبدیل نمی‌کند. |

## ۵. معیارهای پذیرش قابل آزمون

هر قرارداد باید در سه لایهٔ زیر پذیرفته شود. عبور یک لایه، جایگزین لایهٔ دیگر
نیست.

### Keyboard

- [ ] Trigger با Tab قابل رسیدن و با Enter/Space قابل فعال‌سازی است.
- [ ] Tab و Shift+Tab در dialog می‌مانند؛ Escape dialog مجاز را می‌بندد و focus
      به trigger معتبر بازمی‌گردد.
- [ ] ترتیب Tab فرم با ترتیب دیداری برابر است؛ submit نامعتبر به error summary
      یا نخستین field خطادار می‌رود و لینک summary همان field را focus می‌کند.
- [ ] در submitting، submit یا Retry دوباره فعال نمی‌شود؛ keyboard برای اصلاح،
      ارسال و recovery کامل کافی است.

### DOM/Semantic

- [ ] هیچ token semantic به literal رنگ یا spacing جدید متصل نیست و هر token در
      light/dark معنای ثابت دارد.
- [ ] dialog دارای Portal، نام/شرح متصل، `role="dialog"` و `aria-modal="true"`
      است؛ سیاست Close/backdrop از نوع dialog تبعیت می‌کند.
- [ ] هر field دارای `label` متصل، id پایدار برای help/error،
      `aria-describedby` و در خطا `aria-invalid="true"` است.
- [ ] loading نام‌دار `role="status"`/`aria-live="polite"` دارد؛ خطای مهم
      `role="alert"` و Retry یک button semantic با حالت pending/disabled دارد.

### Browser/AT

- [ ] screen reader نام و در صورت نیاز شرح dialog، نام/status field و تغییرهای
      loading/success را اعلام می‌کند.
- [ ] Portal/overlay-root از clipping و stacking ناخواسته جلوگیری می‌کند؛
      پس‌زمینه inert، scroll-lock و تعامل pointer پس از بستن درست بازیابی
      می‌شوند.
- [ ] در shell phone-first و اندازه‌های `sm`، `md`، `lg` و `sheet`، هیچ کنترل
      خارج از viewport یا scroll افقی ناخواسته وجود ندارد.
- [ ] refreshing دادهٔ معتبر قبلی و focus کاربر را حفظ می‌کند؛ error/empty/
      success از یکدیگر قابل تشخیص‌اند.

## ۶. inventory dialogهای فعلی و pilot

| خانواده | surfaceهای شناسایی‌شده | وضعیت فعلی | تصمیم پیشنهادی |
| --- | --- | --- |
| Profile | Edit Profile، Share، Address، Car، Clear Cache، Confirm Delete | semantics/focus در چند مسیر دستی و تکراری | پس از pilot، migration خانواده‌ای |
| Social | `CreatePostModal`، `CommentsSheet` | dialogهای دستی با منطق focus/Escape مستقل | **خانوادهٔ pilot پیشنهادی** |
| Social media | `StoryViewer` | dialog موجود؛ هم‌سطح سایر contractها نیست | پس از pilot، تکمیل semantics و کنترل‌ها |
| Business | mobile menu/drawer در `BusinessDashboard` | رفتار keyboard و بازگردانی focus دارد | الگوی مرجع تست؛ migration در فاز بعد |
| Admin SPA | mobile drawer در `frontend/admin` | خارج از دامنهٔ این قرارداد اجرایی | بررسی مستقل قبل از هر migration |

### علت انتخاب pilot

`CreatePostModal` و `CommentsSheet` یک خانوادهٔ محدود، پرکاربرد و مستقل از
قراردادهای API/route هستند. pilot باید یک خانواده را در هر گام منتقل کند و
پیش از گسترش، معیارهای dialog بالا را در unit و browser QA اثبات کند.

## ۷. یافته‌های بازبینی مستقل

این یافته‌ها شکاف‌های baseline فعلی‌اند، نه مجوز تغییر فوری کد:

- `StoryViewer` در `frontend/src/components/social/StoryViewer.tsx` فاقد
  `aria-modal`، focus trap و restore-focus است.
- `ConfirmDeleteModal` در `frontend/src/pages/customer/Profile.tsx` با backdrop
  بسته می‌شود؛ این رفتار با قرارداد dialog مخرب ناسازگار است.
- `NHInput` در `frontend/src/components/ui/NHInput.tsx` برای خطا
  `aria-invalid` و ارتباط `aria-describedby` ندارد.
- فرم‌های Profile و `CreatePostModal` error summary و ارتباط کامل label/help/
  error با field ندارند؛ برخی inputها placeholder-only یا label غیرمتصل‌اند.
- loading/error/retry بین surfaceها یکدست نیست؛ نمونه‌های `role="status"` در
  Address/Car Profile وجود دارند، اما همهٔ loadingها نام‌دار و همهٔ خطاها دارای
  Retry نیستند.
- overlay-root/Portal مشترک، scroll-lock و inert مشترک در modalهای دستی موجود
  نیست؛ focus/Escape/restore در چند فایل تکرار شده است.

## ۸. مرزهای اجرای بعدی

- استفاده از React Hook Form و Zod موجود، ساخت primitive داخلی، تغییر modalها
  یا افزودن تست، همگی **نیازمند تأیید اجرای کد** هستند.
- نصب Radix، React Aria، `eslint-plugin-jsx-a11y`، `jest-axe` یا
  `@axe-core/playwright`، و هر download یا تغییر lockfile، **نیازمند تأیید
  صریح** است.
- هیچ migration دیتابیس برای این قرارداد لازم نیست؛ هر migration احتمالی در
  آینده **نیازمند تأیید صریح** است.
