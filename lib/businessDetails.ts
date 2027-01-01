import { z } from 'zod';
import prisma from './db.js';

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** The whole week at once, times on the clock of the neighbourhood. */
export const weekSchema = z.object({
  hours: z.array(z.object({ dayOfWeek: z.number().int().min(0).max(6), isOpen: z.boolean(), openTime: clock, closeTime: clock }))
    .length(7)
    .refine((week) => new Set(week.map(({ dayOfWeek }) => dayOfWeek)).size === 7, 'Give each day once')
    .refine((week) => week.every((day) => !day.isOpen || day.openTime < day.closeTime), 'Close after opening'),
});

export async function businessDetails(workspaceId: string) {
  const [company, hours] = await Promise.all([
    prisma.company.findUnique({ where: { id: workspaceId }, select: { name: true, about: true, phone: true, address: true } }),
    prisma.businessHours.findMany({
      where: { workspaceId }, orderBy: { dayOfWeek: 'asc' },
      select: { dayOfWeek: true, isOpen: true, openTime: true, closeTime: true },
    }),
  ]);
  return { ...company, hours };
}

export async function saveWeek(workspaceId: string, { hours }: z.output<typeof weekSchema>) {
  await prisma.$transaction(hours.map(({ dayOfWeek, ...day }) => prisma.businessHours.upsert({
    where: { workspaceId_dayOfWeek: { workspaceId, dayOfWeek } },
    create: { workspaceId, dayOfWeek, ...day },
    update: day,
  })));
  return businessDetails(workspaceId);
}
