# ADR-0086: معماری مدل یکپارچهٔ Offers, Orders, Jobs، سفارشی‌سازی فرم‌ها و خط لولهٔ CRM

- **شناسه:** ADR-0086
- **وضعیت:** پیش‌نویس (DRAFT / PROPOSED) — جهت ارزیابی و تأیید فنی مالک محصول (Amir)
- **تاریخ:** 2026-11-26
- **مالک فنی:** Chief Software Architect & AI Engineering Team
- **مرجع محصولی:** [`docs/product/offers-orders-jobs-product-decision.md`](../product/offers-orders-jobs-product-decision.md)
- **قاعدهٔ عدم مداخله:** این سند یک پیشنهاد معماری است و به تنهایی مجوز اعمال تغییرات در کد، مایگریشن Prisma، دیتابیس یا استقرار سرور نیست. هستهٔ الگوریتم‌های حساس (`lib/matching/`) و ماژول چت کاملاً دست‌نخورده باقی می‌مانند.

---

## ۱. زمینه و نیازمندی‌ها (Context & Drivers)

پلتفرم Neighborly نیازمند ارتقای جریان سفارش‌ها از یک ساختار ثابت به یک بستر انعطاف‌پذیر، ماژولار و قابل شخصی‌سازی است. بر اساس مصوبات محصولی:
1. **مدل Order واحد نوع‌دار:** تمام تعهدات مشتری اعم از خرید کالا، خدمات تک‌جلسه‌ای، پکیج‌های چندجلسه‌ای و سفارش‌های ترکیبی (Bundle) در یک مدل یکپارچه ثبت می‌شوند.
2. **سفارشی‌سازی توسط مشتری:** مشتری باید بتواند اقلام و خدمات را ترکیب کند و جزئیات نیازمندی‌های خود را مشخص سازد.
3. **CRM و فرم‌ساز اختصاصی کسب‌وکار:** هر Workspace باید بتواند فرم ورودی (حداکثر ۱۰ فیلد از ۶ نوع داده‌ای مجاز) و خط لولهٔ داخلی انجام کار را تعریف کند.
4. **نگاشت به وضعیت‌های پایه:** هر مرحلهٔ اختصاصی CRM باید به یکی از ۷ وضعیت پایه (`Draft`، `Submitted`، `In Review`، `Accepted`، `In Progress`، `Completed`، `Cancelled`) نگاشت شود.
5. **زمان‌بندی ترکیبی:** هر آیتم دارای زمان‌بندی مستقل است، در حالی که Order دارای تاریخ شروع و پایان کلی است.
6. **پرداخت توافقی / آفلاین:** در این فاز هیچ درگاه پرداخت آنلاینی فعال نمی‌شود و پیام راهنما در UI نمایش داده خواهد شد.
7. **لغو پایه:** قبل از ورود به `In Progress` مجاز، و پس از آن نیازمند فرآیند حل اختلاف است.

---

## ۲. مدل دادهٔ Prisma (Data Architecture)

مدل‌سازی با رعایت سازگاری با Prisma 5.x و بدون شکست ساختار جداول موجود (`Order`, `JobRecord`, `OrderSession`, `Quote`, `ProviderServicePackage`) پیشنهاد می‌شود.

```prisma
// ─── 1. فرم ورودی و فیلدهای سفارشی (Custom Intake Forms) ───────────────────

enum FormFieldType {
  text
  number
  date
  single_select
  multi_select
  file_upload
}

model CustomIntakeForm {
  id               String       @id @default(cuid())
  workspaceId      String       @map("workspace_id")
  workspace        Company      @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  serviceCatalogId String?      @map("service_catalog_id")
  name             String
  description      String?
  isActive         Boolean      @default(true) @map("is_active")
  fields           FormField[]
  createdAt        DateTime     @default(now()) @map("created_at")
  updatedAt        DateTime     @updatedAt @map("updated_at")

  @@index([workspaceId, isActive])
  @@map("custom_intake_forms")
}

model FormField {
  id           String          @id @default(cuid())
  formId       String          @map("form_id")
  form         CustomIntakeForm @relation(fields: [formId], references: [id], onDelete: Cascade)
  label        String
  fieldType    FormFieldType   @map("field_type")
  isRequired   Boolean         @default(false) @map("is_required")
  placeholder  String?
  options      Json?           // برای single_select و multi_select: string[]
  sortOrder    Int             @default(0) @map("sort_order")
  createdAt    DateTime        @default(now()) @map("created_at")

  @@index([formId, sortOrder])
  @@map("form_fields")
}

// ─── 2. مراحل سفارشی خط لولهٔ CRM کسب‌وکار (Workspace Pipeline Stages) ──────

enum BaseOrderStatus {
  Draft
  Submitted
  InReview
  Accepted
  InProgress
  Completed
  Cancelled
}

model WorkspacePipelineStage {
  id          String          @id @default(cuid())
  workspaceId String          @map("workspace_id")
  workspace   Company         @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  name        String          // نام مرحلهٔ دلخواه کسب‌وکار (مثلاً: در انتظار قطعه)
  baseStatus  BaseOrderStatus @map("base_status") // الزام نگاشت به یکی از ۷ وضعیت پایه
  sortOrder   Int             @default(0) @map("sort_order")
  isDefault   Boolean         @default(false) @map("is_default")
  createdAt   DateTime        @default(now()) @map("created_at")

  @@unique([workspaceId, name])
  @@index([workspaceId, baseStatus])
  @@map("workspace_pipeline_stages")
}

// ─── 3. مدل Order واحد نوع‌دار و اقلام ترکیبی (Order & Line Items) ─────────

enum OrderKind {
  service_request
  goods_purchase
  package_purchase
  custom_bundle
  mixed_order
}

// توسعهٔ مدل موجود Order بدون شکست فیلدهای قبلی
// فیلدهای زیر به مدل Order افزوده می‌شوند:
/*
  orderKind         OrderKind           @default(service_request) @map("order_kind")
  currentStageId    String?             @map("current_stage_id")
  currentStage      WorkspacePipelineStage? @relation(fields: [currentStageId], references: [id])
  overallStartAt    DateTime?           @map("overall_start_at")
  overallEndAt      DateTime?           @map("overall_end_at")
  lineItems         OrderLineItem[]
  intakeAnswers     Json?               @map("intake_answers") // پاسخ‌های فرم اختصاصی
*/

model OrderLineItem {
  id               String          @id @default(cuid())
  orderId          String          @map("order_id")
  order            Order           @relation(fields: [orderId], references: [id], onDelete: Cascade)
  packageId        String?         @map("package_id")
  packageSnapshot  Json?           @map("package_snapshot") // نسخهٔ snapshot شده پکیج
  title            String
  quantity         Int             @default(1)
  unitPriceCents   Int             @map("unit_price_cents")
  totalPriceCents  Int             @map("total_price_cents")
  scheduledStartAt DateTime?       @map("scheduled_start_at")
  scheduledEndAt   DateTime?       @map("scheduled_end_at")
  sessionIndex     Int?            @map("session_index")
  status           BaseOrderStatus @default(Draft)
  createdAt        DateTime        @default(now()) @map("created_at")

  @@index([orderId])
  @@map("order_line_items")
}
```

---

## ۳. نگاشت ماشین وضعیت و خط لوله (State Machine & Pipeline Mapping)

### ۳.۱ جدول نگاشت وضعیت‌های رسمی
هر چرخهٔ عملیاتی به یکی از ۷ وضعیت پایه تعلق دارد؛ کلاینت مشتری همواره وضعیت پایه (همراه با برچسب مرحلهٔ کسب‌وکار) را دریافت می‌کند:

| وضعیت پایه (Base State) | مفهوم محصولی | اقدامات مجاز مشتری | وضعیت لغو پایه |
| :--- | :--- | :--- | :---: |
| **`Draft`** | پیش‌نویس در حال ویرایش محلی یا سمت سرور | ویرایش جزئیات، حذف، ارسال | مجاز (حذف بدون تعهد) |
| **`Submitted`** | ارسال به کسب‌وکار جهت بررسی | مشاهده، درخواست لغو | مجاز |
| **`InReview`** | ارزیابی اولیه، استعلام موجودی یا صدور پیشنهاد قیمت | انتظار، مشاهدهٔ پیشنهادها، لغو | مجاز |
| **`Accepted`** | توافق نهایی طرفین، پیش از آغاز اجرای کار | مشاهدهٔ زمان‌بندی، لغو با ثبت دلیل | مجاز |
| **`InProgress`** | شروع اجرای کار (Job آغاز شده) | مشاهدهٔ پیشرفت، درخواست توقف/اختلاف | نیازمند سیاست حل اختلاف ⚠️ |
| **`Completed`** | اتمام کار و ارائهٔ خدمت/تحویل کالا | تأیید نهایی، ثبت نظر، ثبت شکایت | مسدود ⛔ |
| **`Cancelled`** | لغوشده در یکی از مراحل | مشاهدهٔ تاریخچه و علل لغو | غیرقابل بازگشت |

---

## ۴. منطق زمان‌بندی ترکیبی (Composite Scheduling)

1. **سطح آیتم (`OrderLineItem` / `OrderSession`):**
   - هر آیتم یا جلسه زمان شروع (`scheduledStartAt`) و پایان (`scheduledEndAt`) مستقل خود را دارد.
   - تداخل زمان‌بندی جلسات درون یک Order یا در تقویم کسب‌وکار در لایهٔ سرویس بررسی می‌شود.
2. **سطح سفارش (`Order`):**
   - فیلد `overallStartAt` برابر با حداقل زمان شروع آیتم‌ها (`MIN(lineItems.scheduledStartAt)`).
   - فیلد `overallEndAt` برابر با حداکثر زمان پایان آیتم‌ها (`MAX(lineItems.scheduledEndAt)`).
   - اعتبارسنجی: هیچ آیتمی نمی‌تواند تاریخی خارج از بازهٔ کلی مجاز سفارش داشته باشد.

---

## ۵. قراردادهای API در Express

تمام اندپوینت‌ها در ماژول `routes/orders.ts` و `routes/workspaces.ts` به صورت ماژولار پیاده‌سازی می‌شوند:

### ۵.۱ ایجاد سفارش سفارشی (Customer Custom Bundle)
- **مسیر:** `POST /api/orders/custom-bundle`
- **مجوز:** احرازشده (`requireAuth`, نقش `customer` یا `business_owner`)
- **بدنهٔ درخواست:**
```json
{
  "workspaceId": "clx...",
  "description": "نظافت و تعمیر شیرآلات",
  "items": [
    {
      "packageId": "pkg_123",
      "quantity": 1,
      "scheduledStartAt": "2026-12-01T10:00:00Z",
      "scheduledEndAt": "2026-12-01T12:00:00Z"
    },
    {
      "title": "سرویس دوره‌ای شیرآلات",
      "quantity": 1,
      "unitPriceCents": 4500,
      "scheduledStartAt": "2026-12-02T14:00:00Z",
      "scheduledEndAt": "2026-12-02T15:30:00Z"
    }
  ],
  "intakeAnswers": {
    "field_notes": "کلید نزد سرایدار است",
    "field_photos": ["uploads/photo1.jpg"]
  }
}
```
- **پاسخ:** `201 Created` شامل اطلاعات سفارش، محاسبهٔ `overallStartAt` و `overallEndAt` و وضعیت اولیه `Submitted`.

### ۵.۲ مدیریت فرم ورودی توسط کسب‌وکار (Workspace Intake Form)
- **مسیر:** `PUT /api/workspaces/:workspaceId/intake-form`
- **مجوز:** احرازشده (`requireRole(['owner', 'admin'])` در سطح Workspace)
- **اعتبارسنجی:**
  * بررسی تعداد فیلدها: `fields.length <= 10` (در صورت تخطی خطای `400 Bad Request` بازگردانده می‌شود).
  * بررسی انواع داده: فقط انواع ۶گانهٔ `FormFieldType`.

### ۵.۳ تغییر مرحلهٔ سفارش در CRM کسب‌وکار
- **مسیر:** `PATCH /api/orders/:orderId/pipeline-stage`
- **مجوز:** عضو مجاز Workspace مربوطه (`requireWorkspaceMember`)
- **بدنهٔ درخواست:** `{ "stageId": "stage_xyz", "internalNote": "قطعه خریداری شد" }`
- **پاسخ:** بازگرداندن وضعیت به‌روزرسانی‌شده، ثبت تغییر در لاگ سوابق (`audit`) و ارسال نوتیفیکیشن بدون مداخله در چت.

---

## ۶. ساختار کامپوننت‌های React و Flutter

### ۶.۱ کلاینت وب (React / Tailwind)
- **مسیرها:** `frontend/src/pages/customer/` و `frontend/src/pages/business/`
- **کامپوننت‌های جدید پیشنهادی:**
  1. `CustomBundleBuilder.tsx`: سازندهٔ سبد سفارش با انتخاب آیتم‌ها، تعیین تعداد و تقویم مستقل هر آیتم.
  2. `DynamicIntakeFormRenderer.tsx`: رندرر فرم پویا برای ۶ نوع فیلد بر اساس خروجی فرم‌ساز با پشتیبانی از Validation (Zod).
  3. `WorkspacePipelineBoard.tsx`: نمایش خط لولهٔ سفارش‌ها در داشبورد کسب‌وکار (مشابه کانبان CRM با فیلتر بر اساس ۷ وضعیت پایه).
  4. `OfflinePaymentNotice.tsx`: بنر استاندارد اطلاع‌رسانی پرداخت توافقی/آفلاین.

### ۶.۲ اپلیکیشن موبایل (Flutter)
- **مسیرها:** `flutter_project/lib/screens/` و `flutter_project/lib/widgets/`
- **ویجت‌های پیشنهادی:**
  1. `CustomBundleScreen`: انتخاب و ترکیب پکیج‌ها با کارت‌های زمان‌بندی مستقل.
  2. `DynamicFormFieldWidget`: رندر ویجت‌های مجزا برای DatePicker، FileUpload، Dropdown و TextField بر اساس متا دیتای فرم.
  3. `OrderStatusTimeline`: نمایش خط زمان پیشرفت کار بر پایهٔ ۷ وضعیت رسمی پایه.

### ۶.۳ قرارداد چهار حالت UI (States Contract)
هر مؤلفه ملزم به پیاده‌سازی مستقل ۴ حالت زیر است:
- **Loading:** نمایش Skeleton دقیق، دکمه‌های غیرفعال جهت ممانعت از ارسال تکراری (`double-submit protection`).
- **Empty:** نمایش پیام دوستانه و راهنما (مثلاً «هنوز فیلدی برای این فرم ایجاد نشده است») همراه با CTA واضح.
- **Error:** نمایش خطای صریح انسانی، عدم فاش‌سازی جزئیات داخلی سرور، و دکمهٔ `Retry` مجزا.
- **Success:** نمایش تأییدیه با انیمیشن ملایم و هدایت خودکار به گام بعد.

---

## ۷. مرزهای امنیتی و کنترل دسترسی (Security Boundaries)

1. **ایزوله‌سازی چندمستأجری (Tenant Isolation):** دسترسی به فیلدهای CRM، یادداشت‌های خصوصی و فرم‌های هر Workspace به اعضای معتبر همان Workspace محدود است (`WHERE workspaceId = req.workspace.id`).
2. **اعتبارسنجی ورودی فرم‌ها (Intake Form Sanitization):** جلوگیری از حملات XSS و Injection با پاک‌سازی ورودی‌های متنی و اعتبارسنجی شدید تایپ‌ها در لایهٔ Zod.
3. **محدودیت آپلود فایل:** فایل‌های آپلودی فقط به پسوندهای مجاز (JPEG, PNG, PDF) و سقف حجم مشخص (۱۰ مگابایت) محدود می‌شوند و در مسیر ایزولهٔ MinIO/S3 ذخیره می‌گردند.
4. **حفاظت از الگوریتم Matching و Chat:** تمام فیلدها و منطق این ADR در لایه‌های بیرونی سفارش عمل می‌کنند؛ جداول و کدهای `lib/matching/` و `routes/chat.ts` کاملاً دست‌نخورده باقی می‌مانند.

---

## ۸. Fixtureهای تست ایزوله (Isolated Test Fixtures)

برای اجرای آزمون‌های اعتبارسنجی بدون نیاز به پایگاه دادهٔ زنده یا ارتباط خارجی:
1. **`mockIntakeFormFixture`:** نمونهٔ استاندارد فرم ورودی با ۱۰ فیلد کامل از هر ۶ نوع داده‌ای مجاز.
2. **`mockCustomBundleOrderFixture`:** سفارش ترکیبی شامل ۲ خدمت تک‌جلسه‌ای و یک جلسه پکیج با تاریخ‌های مستقل و بازهٔ کلی معتبر.
3. **`mockPipelineMappingFixture`:** نگاشت ۳ مرحلهٔ سفارشی کسب‌وکار به وضعیت‌های پایهٔ `InReview`، `Accepted` و `InProgress`.
4. **`mockOfflinePaymentNoticeFixture`:** بررسی رندر صحیح پیام راهنمای پرداخت توافقی در تست‌های کامپوننت React و ویجت Flutter.

---

## ۹. گزینه‌های فنی و ماتریس ریسک (Technical Options & Risks)

| تصمیم فنی | گزینهٔ الف (پیشنهادی) | گزینهٔ ب (جایگزین) | ریسک و مقایسه |
| :--- | :--- | :--- | :--- |
| **ذخیره‌سازی فیلدهای فرم** | جدول رابطه‌ای نرمال‌شده (`FormField`) با سقف ۱۰ رکورد | ذخیره به‌صورت ساختار آزاد `Json` در فرم | **گزینه الف امن‌تر است؛** مانع تزریق داده‌های نامعتبر می‌شود و جستجوی پایگاه داده را بهینه نگه می‌دارد. گزینه ب امکان خطای فرمت دارد. |
| **محاسبهٔ زمان‌بندی کلی** | محاسبهٔ خودکار `overallStartAt` و `overallEndAt` در پایگاه داده/سرویس از روی آیتم‌ها | دریافت تاریخ کلی از کلاینت و اعتبارسنجی مجدد | **گزینه الف ناسازگاری زمانی را به صفر می‌رساند** و بار منطق را از روی کلاینت برمی‌دارد. |
| **نگاشت مراحل CRM** | ستون `baseStatus` از نوع Enum الزامی در جدول `WorkspacePipelineStage` | نگاشت مجازی در کلاینت یا تنظیمات فرانت‌اند | **گزینه الف تضمین می‌کند** که کلاینت‌های مختلف (وب، فلاتر، ادمین) رفتار هماهنگ و غیرقابل جعل داشته باشند. |

---

## ۱۰. موارد نیازمند تأیید نهایی کاربر (Approval Gates)

پیش از اقدام به هرگونه ایجاد فایل مایگریشن یا تغییر در کد، تأیید موارد زیر از مالک محصول الزامی است:
1. **تأیید ساختار جداول Prisma پیشنهادی:** آیا ایجاد جداول `CustomIntakeForm`، `FormField`، `WorkspacePipelineStage` و `OrderLineItem` مورد تأیید است؟
2. **قاعدهٔ سقف آپلود فایل:** آیا سقف حجم ۱۰ مگابایت و فرمت‌های استاندارد تصویر و PDF برای فیلد فایل ورودی مناسب است؟
3. **تعیین تقدم پیاده‌سازی:** آیا در نخستین گام اجرایی، تمرکز بر لایهٔ بک‌اند و مایگریشن باشد یا پروتوتایپ کامپوننت‌های فرانت‌اند؟
