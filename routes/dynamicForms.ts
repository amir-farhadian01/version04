import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import prisma from '../lib/db.js';
import { authenticate, isAdmin, requireRole, type AuthRequest } from '../lib/auth.middleware.js';
import { FormSchema, toFormFields, toQuestionnaire } from '../lib/serviceForm.js';
import { generateFormSchema, type DynamicFieldSpec } from '../lib/aiFormGenerator.js';

const router = Router();

// ─── Zod Schemas ─────────────────────────────────────────────────────────────

const GenerateFormSchema = z.object({
  serviceName: z.string().min(2).max(200),
  category: z.string().min(1).max(100),
  description: z.string().min(10).max(2000),
  businessType: z.string().min(1).max(100),
  existingSchema: z.array(z.record(z.string(), z.unknown())).optional(),
});

/** Answers 400 with the first problem, or gives back the checked questions. */
function checkedForm(schema: unknown, res: Response) {
  const parsed = FormSchema.safeParse(schema);
  if (parsed.success) return parsed.data;
  res.status(400).json({ code: 'INVALID_FORM', message: parsed.error.issues[0]?.message ?? 'Invalid form' });
  return null;
}

/** Two writers can take the same version number; the second is told to try again. */
function isVersionTaken(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2002';
}

/** Publishing and editing of one service's questions wait for each other. */
function lockService(tx: Prisma.TransactionClient, serviceCatalogId: string) {
  return tx.$queryRaw`SELECT id FROM "ServiceCatalog" WHERE id = ${serviceCatalogId} FOR UPDATE`;
}

async function nextVersion(serviceCatalogId: string): Promise<number> {
  const latest = await prisma.serviceFormTemplate.findFirst({
    where: { serviceCatalogId },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  return (latest?.version ?? 0) + 1;
}

// ─── Routes ──────────────────────────────────────────────────────────────────

/**
 * GET /api/service-catalog/:catalogId/form-template
 * Get active form template for a service.
 * Used by order wizard to render dynamic fields.
 * PUBLIC — no auth required (customer-facing).
 */
router.get(
  '/:catalogId/form-template',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { catalogId } = req.params as { catalogId: string };

      const template = await prisma.serviceFormTemplate.findFirst({
        where: { serviceCatalogId: catalogId, isActive: true },
        orderBy: { version: 'desc' },
        select: {
          id: true,
          version: true,
          schema: true,
          generatedByAi: true,
          publishedAt: true,
        },
      });

      if (!template) {
        // Fallback: return the catalog's existing dynamicFieldsSchema if no versioned template
        const catalog = await prisma.serviceCatalog.findUnique({
          where: { id: catalogId },
          select: { dynamicFieldsSchema: true },
        });
        if (!catalog) {
          res.status(404).json({ code: 'NOT_FOUND', message: 'Service catalog not found' });
          return;
        }
        res.json({
          data: {
            source: 'catalog_legacy',
            schema: catalog.dynamicFieldsSchema ?? [],
          },
        });
        return;
      }

      res.json({
        data: {
          source: 'versioned_template',
          templateId: template.id,
          version: template.version,
          schema: template.schema,
          generatedByAi: template.generatedByAi,
          publishedAt: template.publishedAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/admin/service-catalog/:catalogId/form-template/generate
 * Admin triggers AI generation of a form schema.
 * Returns the generated schema for review — does NOT publish automatically.
 */
router.post(
  '/admin/:catalogId/form-template/generate',
  authenticate,
  requireRole('owner', 'platform_admin'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { catalogId } = req.params as { catalogId: string };
      const input = GenerateFormSchema.parse(req.body);

      const catalog = await prisma.serviceCatalog.findUnique({
        where: { id: catalogId },
        select: { id: true, name: true, category: true },
      });
      if (!catalog) {
        res.status(404).json({ code: 'NOT_FOUND', message: 'Service catalog not found' });
        return;
      }

      // Generate schema using Gemini
      const generated = await generateFormSchema({
        serviceName: input.serviceName || catalog.name,
        category: input.category || catalog.category || 'General',
        description: input.description,
        businessType: input.businessType,
        existingSchema: input.existingSchema as unknown as DynamicFieldSpec[],
      });

      // Save as draft (isActive: false — admin must publish explicitly)
      const fields = toFormFields(generated.fields);
      const template = await prisma.serviceFormTemplate.create({
        data: {
          serviceCatalogId: catalogId,
          version: await nextVersion(catalogId),
          isActive: false,
          schema: fields as object[],
          generatedByAi: true,
          aiPrompt: input.description,
          aiModel: generated.aiModel,
        },
      });

      res.status(201).json({
        data: {
          templateId: template.id,
          version: template.version,
          schema: fields,
          generatedByAi: true,
          aiModel: generated.aiModel,
          status: 'draft',
          message: 'Schema generated. Review and publish when ready.',
        },
      });
    } catch (error) {
      if (isVersionTaken(error)) {
        res.status(409).json({ code: 'VERSION_TAKEN', message: 'Someone else saved at the same time. Try again.' });
        return;
      }
      next(error);
    }
  }
);

/**
 * POST /api/admin/service-catalog/:catalogId/form-template
 * Admin saves hand-written questions as a new draft.
 */
router.post(
  '/admin/:catalogId/form-template',
  authenticate,
  requireRole('owner', 'platform_admin'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { catalogId } = req.params as { catalogId: string };
      const fields = checkedForm(req.body?.schema, res);
      if (!fields) return;

      const catalog = await prisma.serviceCatalog.findUnique({ where: { id: catalogId }, select: { id: true } });
      if (!catalog) {
        res.status(404).json({ code: 'NOT_FOUND', message: 'Service catalog not found' });
        return;
      }

      const template = await prisma.serviceFormTemplate.create({
        data: {
          serviceCatalogId: catalogId,
          version: await nextVersion(catalogId),
          isActive: false,
          schema: fields as object[],
        },
      });
      res.status(201).json({ data: template });
    } catch (error) {
      if (isVersionTaken(error)) {
        res.status(409).json({ code: 'VERSION_TAKEN', message: 'Someone else saved at the same time. Try again.' });
        return;
      }
      next(error);
    }
  }
);

/**
 * POST /api/admin/service-catalog/:catalogId/form-template/:templateId/publish
 * Makes a version the live one: the order wizard shows it and the server checks answers against it.
 * Orders already sent keep the questions they were sent with.
 */
router.post(
  '/admin/:catalogId/form-template/:templateId/publish',
  authenticate,
  requireRole('owner', 'platform_admin'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { catalogId, templateId } = req.params as { catalogId: string; templateId: string };

      // Read and written under one lock, so what is published is what customers get.
      const published = await prisma.$transaction(async (tx) => {
        await lockService(tx, catalogId);
        const template = await tx.serviceFormTemplate.findUnique({ where: { id: templateId } });
        const catalog = await tx.serviceCatalog.findUnique({
          where: { id: catalogId },
          select: { name: true, dynamicFieldsSchema: true },
        });
        if (!template || !catalog || template.serviceCatalogId !== catalogId) {
          res.status(404).json({ code: 'NOT_FOUND', message: 'Template not found' });
          return null;
        }
        const fields = checkedForm(template.schema, res);
        if (!fields) return null;

        await tx.serviceFormTemplate.updateMany({
          where: { serviceCatalogId: catalogId, isActive: true },
          data: { isActive: false },
        });
        await tx.serviceCatalog.update({
          where: { id: catalogId },
          data: { dynamicFieldsSchema: toQuestionnaire(fields, catalog.dynamicFieldsSchema, catalog.name) as object },
        });
        return tx.serviceFormTemplate.update({
          where: { id: templateId },
          data: { isActive: true, publishedAt: new Date(), publishedById: (req as AuthRequest).user?.userId },
        });
      });
      if (!published) return;

      res.json({ data: published });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PUT /api/admin/service-catalog/:catalogId/form-template/:templateId
 * Admin manually edits a draft. A version that was ever published stays as it was.
 */
router.put(
  '/admin/:catalogId/form-template/:templateId',
  authenticate,
  requireRole('owner', 'platform_admin'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { catalogId, templateId } = req.params as { catalogId: string; templateId: string };
      const fields = checkedForm(req.body?.schema, res);
      if (!fields) return;

      const updated = await prisma.$transaction(async (tx) => {
        await lockService(tx, catalogId);
        const template = await tx.serviceFormTemplate.findUnique({ where: { id: templateId } });
        if (!template || template.serviceCatalogId !== catalogId) {
          res.status(404).json({ code: 'NOT_FOUND', message: 'Template not found' });
          return null;
        }
        if (template.isActive || template.publishedAt) {
          res.status(409).json({
            code: 'CANNOT_EDIT_PUBLISHED',
            message: 'A published version cannot be edited. Save a new one instead.',
          });
          return null;
        }
        return tx.serviceFormTemplate.update({ where: { id: templateId }, data: { schema: fields as object[] } });
      });
      if (!updated) return;

      res.json({ data: updated });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/admin/service-catalog/:catalogId/form-template
 * Admin: List all template versions for a service.
 */
router.get(
  '/admin/:catalogId/form-template',
  authenticate,
  isAdmin,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { catalogId } = req.params as { catalogId: string };

      const templates = await prisma.serviceFormTemplate.findMany({
        where: { serviceCatalogId: catalogId },
        orderBy: { version: 'desc' },
      });

      const catalog = await prisma.serviceCatalog.findUnique({
        where: { id: catalogId },
        select: { dynamicFieldsSchema: true },
      });

      // `current` is what customers are asked now, whoever wrote it.
      res.json({
        data: templates,
        current: catalog?.dynamicFieldsSchema ?? null,
        aiAvailable: Boolean(process.env.GEMINI_API_KEY ?? process.env.VITE_GEMINI_API_KEY),
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
