# طرح اجرایی فنی Backend و Migration: Offers, Orders, Jobs، فرم‌ساز سفارشی و خط لولهٔ CRM

- **شناسه:** PLAN-0086-BACKEND
- **وضعیت:** پیش‌نویس طرح اجرایی (DRAFT EXECUTION PLAN) — فاز برنامه‌ریزی بدون تغییر در کد یا پایگاه داده
- **تاریخ:** 2026-11-26
- **مرجع بالادستی:** [`docs/architecture/offers-orders-jobs-adr.md`](offers-orders-jobs-adr.md) و [`docs/product/offers-orders-jobs-product-decision.md`](../product/offers-orders-jobs-product-decision.md)
- **قاعدهٔ عدم مداخله:** این سند صرفاً نقشهٔ راه مهندسی است. هیچ دستور تغییر دیتابیس (`prisma migrate dev`، `db push`)، تغییر کد سرویس یا استقرار در این مرحله اجرا نخواهد شد.

---

## ۱. مدل‌های دادهٔ Prisma 5.x و روابط (Data Architecture)

طراحی مدل‌ها به صورت کاملاً افزایشی (Additive & Non-breaking) به گونه‌ای است که هیچ اختلالی در سفارش‌ها یا رکوردهای پیشین ایجاد نشود.

### ۱.۱ تعاریف Enum جدید
```prisma
enum FormFieldType {
  text
  number
  date
  single_select
  multi_select
  file_upload
}

enum BaseOrderStatus {
  Draft
  Submitted
  InReview
  Accepted
  InProgress
  Completed
  Cancelled
}

enum OrderKind {
  service_request
  goods_purchase
  package_purchase
  custom_bundle
  mixed_order
}
```

### ۱.۲ مدل‌های جدید در `prisma/schema.prisma`
```prisma
// ─── فرم ورودی و فیلدهای سفارشی کسب‌وکار ─────────────────────────────────────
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
  id           String           @id @default(cuid())
  formId       String           @map("form_id")
  form         CustomIntakeForm @relation(fields: [formId], references: [id], onDelete: Cascade)
  label        String
  fieldType    FormFieldType    @map("field_type")
  isRequired   Boolean          @default(false) @map("is_required")
  placeholder  String?
  options      Json?            // آرایه‌ای از گزینه‌ها برای single_select / multi_select
  sortOrder    Int              @default(0) @map("sort_order")
  createdAt    DateTime         @default(now()) @map("created_at")

  @@index([formId, sortOrder])
  @@map("form_fields")
}

// ─── مراحل سفارشی خط لولهٔ CRM ──────────────────────────────────────────────
model WorkspacePipelineStage {
  id          String          @id @default(cuid())
  workspaceId String          @map("workspace_id")
  workspace   Company         @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  name        String          // نام دلخواه مرحله در کسب‌وکار
  baseStatus  BaseOrderStatus @map("base_status") // الزام نگاشت به وضعیت پایه
  sortOrder   Int             @default(0) @map("sort_order")
  isDefault   Boolean         @default(false) @map("is_default")
  createdAt   DateTime        @default(now()) @map("created_at")

  @@unique([workspaceId, name])
  @@index([workspaceId, baseStatus])
  @@map("workspace_pipeline_stages")
}

// ─── اقلام سفارش‌های چندبخشی / ترکیبی ──────────────────────────────────────
model OrderLineItem {
  id               String          @id @default(cuid())
  orderId          String          @map("order_id")
  order            Order           @relation(fields: [orderId], references: [id], onDelete: Cascade)
  packageId        String?         @map("package_id")
  packageSnapshot  Json?           @map("package_snapshot")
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

### ۱.۳ فیلدهای الحاقی به مدل موجود `Order`
فیلدهای زیر به جدول موجود `Order` اضافه می‌شوند (به صورت nullable یا با مقدار پیش‌فرض تا داده‌های قبلی دچار شکست نشوند):
- `orderKind`: از نوع `OrderKind` با مقدار پیش‌فرض `service_request`.
- `currentStageId`: شناسهٔ مرحلهٔ فعلی در CRM (`String?`).
- `overallStartAt`: حداقل زمان شروع اجرای اقلام سفارش (`DateTime?`).
- `overallEndAt`: حداکثر زمان پایان اجرای اقلام سفارش (`DateTime?`).
- `intakeAnswers`: نگهداری پاسخ‌های فرم ورودی به‌صورت ساختاریافته (`Json?`).
- رابطه: `lineItems OrderLineItem[]`.

---

## ۲. برنامهٔ مهاجرت دیتابیس (Migration Plan)

### ۲.۱ استراتژی اجرا
1. **تولید فایل مهاجرت بدون اعمال بلادرنگ:**
   استفاده از فرمان `npx prisma migrate dev --create-only --name add_custom_intake_and_order_line_items` جهت بازبینی اسکریپت SQL پیش از اجرا.
2. **بررسی عدم وجود تداخل یا قفل طولانی (DDL Review):**
   اسکریپت SQL بازبینی می‌شود تا اطمینان حاصل شود تمام ستون‌های جدید روی جداول حجیم موجود (`orders`) دارای مقدار پیش‌فرض هستند یا `NULL`پذیر تعریف شده‌اند.
3. **Backfill داده‌های تاریخی:**
   اسکریپت مهاجرت به صورت خودکار مقادیر `order_kind` برای رکوردهای گذشته را برابر `service_request` تنظیم می‌کند و وضعیت‌های پیشین را با وضعیت‌های پایهٔ جدید همگام می‌سازد.
4. **استراتژی برگشت (Rollback Plan):**
   تهیهٔ فایل SQL معکوس (Down Migration) شامل حذف جدول‌های الحاقی (`DROP TABLE IF EXISTS ...`) و حذف ستون‌های اضافه‌شده از `orders`.

---

## ۳. قراردادهای API در Express و مسیرها

تمام مسیرها در فایل `routes/orders.ts` و فایل جدید `routes/workspaceCustomForms.ts` مستقر می‌شوند.

| متد | مسیر (Route) | سطح دسترسی | شرح عملکرد |
| :---: | :--- | :--- | :--- |
| **`GET`** | `/api/workspaces/:workspaceId/intake-form` | عمومی / احرازشده | دریافت ساختار فرم فعال ورودی کسب‌وکار |
| **`PUT`** | `/api/workspaces/:workspaceId/intake-form` | مدیر کسب‌وکار (`owner`/`admin`) | ایجاد یا ویرایش فرم ورودی (حداکثر ۱۰ فیلد) |
| **`GET`** | `/api/workspaces/:workspaceId/pipeline-stages` | اعضای کسب‌وکار | دریافت لیست مراحل سفارشی CRM همراه با نگاشت وضعیت پایه |
| **`POST`** | `/api/workspaces/:workspaceId/pipeline-stages` | مدیر کسب‌وکار | تعریف یا بازآرایی مراحل خط لولهٔ CRM |
| **`POST`** | `/api/orders/custom-bundle` | مشتری / کارمند | ثبت سفارش ترکیبی سفارشی (Bundle) شامل چند آیتم |
| **`PATCH`** | `/api/orders/:id/pipeline-stage` | اعضای مجاز کسب‌وکار | تغییر مرحلهٔ سفارش در خط لولهٔ CRM و ثبت لاگ داخلی |
| **`GET`** | `/api/orders/:id/bundle-details` | مشتری مرتبط / کسب‌وکار | دریافت لیست اقلام، زمان‌بندی آیتم‌ها و تاریخ کل سفارش |

---

## ۴. اعتبارسنجی با Zod (Validation Schemas)

تمام ورودی‌ها در فایل `lib/validations/customOrderValidation.ts` اعتبارسنجی می‌شوند:

### ۴.۱ اعتبارسنجی فرم ورودی (سقف ۱۰ فیلد و انواع ۶گانه)
```typescript
import { z } from 'zod';

export const FormFieldSchema = z.object({
  label: z.string().trim().min(1, 'عنوان فیلد الزامی است').max(100),
  fieldType: z.enum([
    'text',
    'number',
    'date',
    'single_select',
    'multi_select',
    'file_upload',
  ]),
  isRequired: z.boolean().default(false),
  placeholder: z.string().max(100).optional(),
  options: z.array(z.string().trim().min(1)).max(20).optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export const CustomIntakeFormSchema = z.object({
  name: z.string().trim().min(2, 'نام فرم الزامی است').max(100),
  description: z.string().max(500).optional(),
  fields: z
    .array(FormFieldSchema)
    .max(10, 'حداکثر تعداد فیلدهای مجاز ۱۰ عدد است')
    .refine(
      (fields) => {
        // فیلدهای انتخابی باید دارای حداقل یک گزینه باشند
        return fields.every((f) => {
          if (f.fieldType === 'single_select' || f.fieldType === 'multi_select') {
            return Array.isArray(f.options) && f.options.length > 0;
          }
          return true;
        });
      },
      { message: 'فیلدهای انتخابی باید دارای حداقل یک گزینه باشند' }
    ),
});
```

### ۴.۲ اعتبارسنجی ثبت سفارش ترکیبی و زمان‌بندی
```typescript
export const LineItemInputSchema = z.object({
  packageId: z.string().cuid().optional(),
  title: z.string().trim().min(1).max(150),
  quantity: z.number().int().positive().default(1),
  unitPriceCents: z.number().int().nonnegative(),
  scheduledStartAt: z.string().datetime().optional(),
  scheduledEndAt: z.string().datetime().optional(),
}).refine((item) => {
  if (item.scheduledStartAt && item.scheduledEndAt) {
    return new Date(item.scheduledEndAt) > new Date(item.scheduledStartAt);
  }
  return true;
}, { message: 'زمان پایان آیتم باید بعد از زمان شروع باشد' });

export const CustomBundleOrderSchema = z.object({
  workspaceId: z.string().cuid('شناسه کسب‌وکار نامعتبر است'),
  description: z.string().max(1000).optional(),
  items: z.array(LineItemInputSchema).min(1, 'سفارش باید حداقل یک آیتم داشته باشد').max(15),
  intakeAnswers: z.record(z.any()).optional(),
});
```

### ۴.۳ اعتبارسنجی فایل آپلودی
```typescript
export const FileUploadValidation = {
  maxSizeBytes: 10 * 1024 * 1024, // 10MB
  allowedMimeTypes: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ],
};
```

---

## ۵. کنترل دسترسی و ایزوله‌سازی محیط‌های کاری (`workspaceId` & Security)

1. **اعتبارسنجی شناسهٔ کسب‌وکار (`Tenant Isolation`):**
   هیچ فرم یا خط لوله‌ای بدون بررسی انطباق `req.user.workspaceId` با `workspaceId` درخواست قابل ایجاد یا خواندن نیست:
   ```typescript
   if (req.user.workspaceId !== targetWorkspaceId && req.user.role !== 'admin') {
     return res.status(403).json({ error: 'عدم دسترسی به داده‌های این کسب‌وکار' });
   }
   ```
2. **سیاست حریم خصوصی در پاسخ‌های فرم:**
   فیلدهای پاسخ فرم ورودی (`intakeAnswers`) تنها برای مشتری صاحب سفارش و پرسنل تأییدشدهٔ همان Workspace قابل خواندن است.

---

## ۶. نگاشت و چرخهٔ وضعیت‌ها (State Transitions)

```text
Draft -> Submitted -> InReview -> Accepted -> InProgress -> Completed
                                                |
                                        (Cancelled در صورت لغو)
```
- **قانون لغو پایه:**
  - وضعیت‌های `Draft`، `Submitted`، `InReview`، `Accepted`: متد لغو مستقیم مجاز است.
  - وضعیت `InProgress`: درخواست لغو مستقیم از سمت کلاینت با خطای `400` رد شده و به فرآیند حل اختلاف (`Dispute`) ارجاع می‌شود.

---

## ۷. فیچرها و موک‌های ایزوله برای تست (Isolated Test Fixtures)

در مسیر `tests/fixtures/offersOrdersJobsFixtures.ts`:
1. `validIntakeFormWithTenFields`: فرم استاندارد با دقیقاً ۱۰ فیلد شامل تمام ۶ نوع داده.
2. `invalidIntakeFormWithElevenFields`: فرم غیرمجاز با ۱۱ فیلد جهت اطمینان از رد درخواست توسط اعتبارسنج.
3. `validCustomBundleWithTwoItems`: سفارش ترکیبی شامل دو خدمت با زمان‌بندی مستقل (جلسه اول: ساعت ۱۰، جلسه دوم: فردا ساعت ۱۴) و بازهٔ کلی محاسبه‌شده.
4. `invalidSchedulingBundle`: آیتم با تاریخ پایان قبل از تاریخ شروع.
5. `mockPipelineStages`: مراحل فرضی «ثبت اولیه»، «در انتظار تأیید»، «تأمین قطعه»، «درحال اجرا»، «پایان» نگاشت‌شده به ۵ وضعیت پایه.

---

## ۸. تست‌های مورد نیاز در لایهٔ بک‌اند (Backend Test Suite)

تست‌ها در مسیرهای `routes/__tests__/customIntakeForm.test.ts` و `routes/__tests__/customBundleOrder.test.ts` اضافه می‌شوند:

1. **تست‌های واحد اعتبارسنجی Zod:**
   - پذیرش ۱۰ فیلد و رد ۱۱ فیلد.
   - رد فیلد انتخابی بدون آرایهٔ گزینه‌ها.
   - رد فایل‌های بزرگتر از ۱۰ مگابایت یا با فرمت اجرایی نامعتبر.
2. **تست‌های تجمیعی API (Integration Tests):**
   - ذخیره‌سازی موفق فرم ورودی با `PUT` و دریافت ساختار معتبر با `GET`.
   - ایجاد موفق سفارش ترکیبی و اطمینان از مقداردهی ترنزکشنال جدول‌های `Order` و `OrderLineItem`.
   - بررسی محاسبهٔ خودکار `overallStartAt` (حداقل تاریخ آیتم‌ها) و `overallEndAt` (حداکثر تاریخ آیتم‌ها).
   - اعتبارسنجی ایزولاسیون چندمستأجری: کاربر Workspace A نتواند فرم Workspace B را ویرایش کند (`403 Forbidden`).
3. **تست‌های پایستگی سیستم‌های حساس:**
   - تضمین اینکه اجرای تست‌ها هیچ تداخلی با `lib/matching/` و چت ایجاد نمی‌کند.

---

## ۹. ترتیب اجرای گام‌به‌گام (Step-by-Step Execution Sequence)

پس از تصویب این طرح توسط مالک پروژه (Amir)، فاز پیاده‌سازی طبق توالی زیر اجرا خواهد شد:

```mermaid
flowchart TD
    S1["گام ۱: افزودن مدل‌ها به prisma/schema.prisma"] --> S2["گام ۲: تولید فایل SQL با migrate dev --create-only"]
    S2 --> S3["گام ۳: پیاده‌سازی اسکیمای Zod در lib/validations/"]
    S3 --> S4["گام ۴: ایجاد فیچرهای تستی ایزوله در tests/fixtures/"]
    S4 --> S5["گام ۵: پیاده‌سازی مسیرهای API در routes/ و کنترلرها"]
    S5 --> S6["گام ۶: نگارش و اجرای تست‌های بک‌اند (Zod + Integration)"]
    S6 --> S7["گام ۷: اجرای typecheck و linting کامل پروژه"]
    S7 --> S8["گام ۸: گزارش نتایج به مدیر پروژه جهت تأیید پیش از مرحلهٔ فرانت‌اند"]
```

---

## ۱۰. ماتریس ریسک و تمهیدات پیشگیرانه (Risk Matrix)

| ریسک احتمالی | شدت | احتمال | تمهید پیشگیرانه |
| :--- | :---: | :---: | :--- |
| **قفل شدن جدول `orders` در مایگریشن** | بالا | پایین | تمام ستون‌های جدید اختیاری (`Nullable`) یا دارای مقدار پیش‌فرض هستند و نیازی به بازسازی جدول نیست. |
| **تناقض زمانی در زمان‌بندی آیتم‌ها** | متوسط | پایین | اعتبارسنجی دوگانه در Zod (سمت ورود) و محاسبهٔ خودکار فیلدهای کلی سفارش در تراکنش دیتابیس. |
| **ورود داده‌های حجیم در فیلدهای فرم** | متوسط | متوسط | سقف ۱۰ فیلد الزامی شده و طول متون فیلدها محدود به ۱۰۰ تا ۵۰۰ کاراکتر است. |
| **تداخل با الگوریتم‌های حساس سیستم** | بحرانی | صفر | منطق این طرح در لایهٔ سفارش و کاتالوگ است؛ `lib/matching/` و ماژول چت مسدود و ایزوله هستند. |
