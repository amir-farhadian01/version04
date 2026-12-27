import { Prisma } from '@prisma/client';
import { z } from 'zod';

const text = (max: number) => z.string().trim().max(max).nullable();
/** Shown to other people as a link or a picture, so nothing that runs when it is opened. */
const address = (allowed: RegExp, message: string) =>
  z.string().trim().max(2000).refine((value) => !value || allowed.test(value), message).transform((value) => value || null).nullable();
const webAddress = address(/^https?:\/\/\S+$/i, 'Use an address that starts with http:// or https://');
const picture = address(/^(https?:\/\/\S+|\/(?!\/)\S*)$/i, 'Use the address of a picture');
/** An account name or a web address. */
const socialLink = z.string().trim().max(2000).regex(/^(https?:\/\/\S+|@?[\p{L}\p{N}_.-][\p{L}\p{N}_.\/-]*|)$/iu, 'Use a web address or an account name');

/**
 * What the owner may change about a business. Everything else has its own route and its own checks
 * (verification, payment accounts, deliveries); an unknown field is left out, never saved.
 */
const companyFields = z.object({
  name: z.string().trim().min(1, 'Enter the name of the business').max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/, 'Use 3 to 60 letters, numbers or dashes').nullable(),
  type: z.enum(['solo', 'business']),
  slogan: text(200),
  about: text(5000),
  logoUrl: picture,
  coverImageUrl: picture,
  address: text(300),
  phone: text(40),
  website: webAddress,
  socialLinks: z.record(z.string().max(40), socialLink).nullable(),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    address: z.string().trim().max(300).optional(),
  }).nullable(),
}).partial();

export type CompanyInput = z.infer<typeof companyFields>;

export function parseCompanyInput(body: unknown): { data: CompanyInput } | { error: string; field: string } {
  const parsed = companyFields.safeParse(body ?? {});
  if (parsed.success) return { data: parsed.data };
  const issue = parsed.error.issues[0];
  return { error: issue.message, field: String(issue.path[0] ?? '') };
}

/** A JSON column is emptied with a database null. */
export function toCompanyData<T extends CompanyInput>(input: T) {
  const { socialLinks, location, ...rest } = input;
  return {
    ...rest,
    ...(socialLinks !== undefined && { socialLinks: socialLinks ?? Prisma.DbNull }),
    ...(location !== undefined && { location: location ?? Prisma.DbNull }),
  };
}
