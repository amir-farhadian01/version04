import { Router, Response, type RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../lib/db.js';
import { authenticate, optionalAuthenticate, AuthRequest } from '../lib/auth.middleware.js';
import { parseCompanyInput, toCompanyData } from '../lib/companyInput.js';
import { setWorkspaceLocation } from '../lib/locationCache.js';
import { findOrderPlace, placeQueries } from '../lib/orderPlace.js';
import { placeSearchLimiter } from '../lib/placeSearch.js';
import {
  hasContractedOrderWithWorkspace,
  isAdminRole,
  CONTACT_FIELDS,
  PUBLIC_COMPANY_FIELDS,
  roughLocation,
} from '../lib/profileVisibility.js';

const router = Router();

/** Two businesses cannot have the same web address. Anything else is told to the log only. */
function sendError(res: Response, err: unknown) {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    return res.status(409).json({ error: 'Another business already has this', code: 'ALREADY_TAKEN' });
  }
  console.error('[companies] request failed', err);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
}

async function canManageMembers(companyId: string, userId: string): Promise<boolean> {
  const company = await prisma.company.findUnique({ where: { id: companyId }, select: { ownerId: true } });
  if (!company) return false;
  if (company.ownerId === userId) return true;
  const membership = await prisma.companyUser.findUnique({
    where: { companyId_userId: { companyId, userId } },
    select: { role: true },
  });
  return membership?.role === 'owner' || membership?.role === 'admin';
}

const PUBLIC_PERSON = { id: true, displayName: true, avatarUrl: true } as const;
const publicCompany = {
  ...(Object.fromEntries([...PUBLIC_COMPANY_FIELDS, ...CONTACT_FIELDS].map((field) => [field, true])) as Record<
    (typeof PUBLIC_COMPANY_FIELDS)[number] | (typeof CONTACT_FIELDS)[number], true>),
  ownerId: true,
  owner: { select: PUBLIC_PERSON },
  members: { select: { userId: true, role: true, user: { select: PUBLIC_PERSON } } },
} satisfies Prisma.CompanySelect;
type PublicCompany = Prisma.CompanyGetPayload<{ select: typeof publicCompany }>;

/** The exact place is for the business itself and admins. Contact details also for customers with a confirmed booking. */
async function forViewer(company: PublicCompany, viewer: AuthRequest['user']) {
  const { userId, role } = viewer ?? {};
  const inside = !!userId && (isAdminRole(role) || company.ownerId === userId
    || company.members.some((member) => member.userId === userId && member.role !== 'client'));
  if (inside) return company;
  const isCustomer = !!userId && await hasContractedOrderWithWorkspace(userId, company.id);
  return {
    ...company,
    ...(isCustomer ? {} : Object.fromEntries(CONTACT_FIELDS.map((field) => [field, null]))),
    location: roughLocation(company.location),
    members: company.members.filter((member) => member.role !== 'client'),
    ...(isCustomer ? {} : { contactHidden: true }),
  };
}

// GET /api/companies
router.get('/', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  const { kycStatus, search } = req.query as any;
  try {
    const where: any = {};
    if (kycStatus) where.kycStatus = kycStatus;
    if (search) where.name = { contains: search, mode: 'insensitive' };

    const companies = await prisma.company.findMany({
      where,
      select: publicCompany,
      orderBy: { createdAt: 'desc' },
    });

    res.json(await Promise.all(companies.map((company) => forViewer(company, req.user))));
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/companies/:id
router.get('/:id', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const company = await prisma.company.findUnique({
      where: { id: req.params.id },
      select: publicCompany,
    });
    if (!company) return res.status(404).json({ error: 'Not found' });

    res.json(await forViewer(company, req.user));
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/companies/by-slug/:slug
router.get('/by-slug/:slug', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const company = await prisma.company.findUnique({
      where: { slug: req.params.slug },
      select: publicCompany,
    });
    if (!company) return res.status(404).json({ error: 'Not found' });

    res.json(await forViewer(company, req.user));
  } catch (err) {
    sendError(res, err);
  }
});

/**
 * The map point of a written address, as good as its postal code or city: the street is not sent
 * out. Nothing when the place search does not know it, so an earlier point is not lost to that.
 */
async function pointOf(address: string | null | undefined) {
  if (!address) return undefined;
  const place = await findOrderPlace(address);
  return typeof place === 'string' ? undefined : place;
}

// A written address is searched on a map that everyone shares, so each person gets a few a minute.
const limitAddressSearch: RequestHandler = (req, res, next) =>
  (typeof req.body?.address === 'string' ? placeSearchLimiter(req, res, next) : next());

// POST /api/companies
router.post('/', authenticate, limitAddressSearch, async (req: AuthRequest, res: Response) => {
  const input = parseCompanyInput(req.body);
  if ('error' in input) return res.status(400).json(input);
  const { name } = input.data;
  if (!name) return res.status(400).json({ error: 'Enter the name of the business', field: 'name' });

  try {
    // Searched first: the wait must not sit between the check below and the write.
    const location = input.data.location ?? await pointOf(input.data.address);
    const existing = await prisma.company.findUnique({ where: { ownerId: req.user!.userId } });
    if (existing) return res.status(409).json({ error: 'Already have a company' });

    const company = await prisma.company.create({
      data: { ...toCompanyData({ ...input.data, location }), name, ownerId: req.user!.userId },
    });
    if (location) await setWorkspaceLocation(company.id, location.lat, location.lng);

    // Update user companyId
    await prisma.user.update({ where: { id: req.user!.userId }, data: { companyId: company.id } });

    res.status(201).json(company);
  } catch (err) {
    sendError(res, err);
  }
});

// PUT /api/companies/:id
router.put('/:id', authenticate, limitAddressSearch, async (req: AuthRequest, res: Response) => {
  try {
    const company = await prisma.company.findUnique({ where: { id: req.params.id } });
    if (!company) return res.status(404).json({ error: 'Not found' });

    const isOwner = company.ownerId === req.user!.userId;
    const isAdmin = ['owner', 'platform_admin'].includes(req.user!.role);
    if (!isOwner && !isAdmin) return res.status(403).json({ error: 'Forbidden' });

    const input = parseCompanyInput(req.body);
    if ('error' in input) return res.status(400).json(input);
    // A new postal code or city moves the point on the map, unless the point came with it. Anything
    // else in the address keeps the point, which may be more exact than a search would find.
    // Searched first: the wait must not sit between the check below and the write.
    const { address } = input.data;
    const areaChanged = Boolean(address) && placeQueries(address!).join() !== placeQueries(company.address ?? '').join();
    const location = input.data.location === undefined && areaChanged ? await pointOf(address) : input.data.location;
    // What was verified is this name; under another one it would vouch for a business nobody looked at.
    const renamed = (['name', 'type'] as const).some((field) => input.data[field] !== undefined && input.data[field] !== company[field]);
    const reviewed = renamed && !isAdmin && (company.kycStatus === 'verified'
      || await prisma.businessKycSubmission.count({ where: { companyId: company.id, status: 'pending' } }) > 0);
    if (reviewed) {
      return res.status(409).json({ error: 'Your business is verified or under review with this name. Contact us to change it.', code: 'VERIFIED_NAME' });
    }
    const updated = await prisma.company.update({ where: { id: req.params.id }, data: toCompanyData({ ...input.data, location }) });

    // If location was updated, sync to Redis cache and GEO index
    if (location) await setWorkspaceLocation(req.params.id, location.lat, location.lng);

    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/companies/:id/members
router.post('/:id/members', authenticate, async (req: AuthRequest, res: Response) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'Missing userId' });

  try {
    if (!(await canManageMembers(req.params.id, req.user!.userId))) {
      return res.status(403).json({ code: 'FORBIDDEN', message: 'Not authorized to manage workspace members' });
    }
    await prisma.companyUser.create({ data: { companyId: req.params.id, userId } });
    // Somebody who already has a business keeps it as their own.
    await prisma.user.updateMany({ where: { id: userId, companyId: null }, data: { companyId: req.params.id } });
    res.status(201).json({ success: true });
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE /api/companies/:id/members/:userId
router.delete('/:id/members/:userId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!(await canManageMembers(req.params.id, req.user!.userId))) {
      return res.status(403).json({ code: 'FORBIDDEN', message: 'Not authorized to manage workspace members' });
    }
    const company = await prisma.company.findUnique({ where: { id: req.params.id }, select: { ownerId: true } });
    if (company?.ownerId === req.params.userId) {
      return res.status(409).json({ code: 'OWNER_MEMBERSHIP_REQUIRED', message: 'The workspace owner cannot be removed' });
    }
    const liveDriverWork = await prisma.deliveryAssignment.count({
      where: {
        businessDriver: { companyId: req.params.id, userId: req.params.userId },
        status: { in: ['offered', 'accepted'] },
        fulfillment: { status: { in: ['assigned', 'accepted', 'picked_up', 'in_transit'] } },
      },
    });
    if (liveDriverWork > 0) {
      return res.status(409).json({ code: 'LIVE_DRIVER_WORK', message: 'Member has active delivery work' });
    }
    await prisma.companyUser.delete({
      where: { companyId_userId: { companyId: req.params.id, userId: req.params.userId } },
    });
    await prisma.user.updateMany({ where: { id: req.params.userId, companyId: req.params.id }, data: { companyId: null } });
    res.json({ success: true });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/companies/:id/staff — List company staff with profile photos
router.get('/:id/staff', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const members = await prisma.companyUser.findMany({
      where: { companyId: req.params.id, role: { not: 'client' } },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            kycLevel0Profile: { select: { id: true } },
          },
        },
      },
    });
    res.json(
      members.map((m) => ({
        id: m.user.id,
        displayName: m.user.displayName,
        firstName: m.user.firstName,
        lastName: m.user.lastName,
        avatarUrl: m.user.avatarUrl,
        role: m.role,
        hasProfilePhoto: !!m.user.avatarUrl,
        kycLevel0Complete: !!m.user.kycLevel0Profile,
      })),
    );
  } catch (err) {
    sendError(res, err);
  }
});

// PUT /api/companies/:id/portfolio — Update business portfolio (supplementary content only)
router.put('/:id/portfolio', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const company = await prisma.company.findUnique({ where: { id: req.params.id } });
    if (!company) return res.status(404).json({ error: 'Not found' });

    const isOwner = company.ownerId === req.user!.userId;
    const isAdmin = ['platform_admin', 'owner', 'support', 'finance'].includes(req.user!.role);
    if (!isOwner && !isAdmin) return res.status(403).json({ error: 'Forbidden' });

    // Only allow editing supplementary fields — reject KYC-critical fields
    const { history, mission, galleryUrls, businessHours, tags } = req.body;
    const { slogan, about, logoUrl, coverImageUrl, website, socialLinks } = req.body;
    const input = parseCompanyInput({ slogan, about, logoUrl, coverImageUrl, website, socialLinks });
    if ('error' in input) return res.status(400).json(input);

    // Update Company editable fields
    const companyData = toCompanyData(input.data);
    if (Object.keys(companyData).length > 0) {
      await prisma.company.update({
        where: { id: req.params.id },
        data: companyData,
      });
    }

    // Update BusinessPortfolio
    const portfolioData: Record<string, unknown> = {};
    if (history !== undefined) portfolioData.history = history;
    if (mission !== undefined) portfolioData.mission = mission;
    if (galleryUrls !== undefined) portfolioData.galleryUrls = galleryUrls;
    if (businessHours !== undefined) portfolioData.businessHours = businessHours;
    if (tags !== undefined) portfolioData.tags = tags;

    if (Object.keys(portfolioData).length > 0) {
      await prisma.businessPortfolio.upsert({
        where: { companyId: req.params.id },
        update: portfolioData,
        create: {
          companyId: req.params.id,
          ...portfolioData,
        },
      });
    }

    res.json({ success: true });
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
