/**
 * The questions an admin writes for a service in the form builder, and how publishing turns
 * them into the service's questionnaire, which the order wizard shows and the server checks.
 */
import { z } from 'zod';
import {
  isServiceQuestionnaireV1,
  type ServiceFieldDef,
  type ServiceQuestionnaireV1,
} from './serviceDefinitionTypes.js';

/** Only what the order wizard can show and send back. */
export const FORM_TYPES = ['text', 'textarea', 'number', 'select', 'boolean', 'date'] as const;
export type FormType = (typeof FORM_TYPES)[number];

/** The wizard keeps answers next to its own values, so a question cannot take these names. */
const RESERVED_KEYS = new Set([
  'categoryid', 'categoryname', 'servicecatalogid', 'serviceid', 'servicename', 'packageid',
  'packagename', 'businessid', 'businessname', 'description', 'photourls', 'address',
  'scheduleddate', 'urgency', 'budgetcents', 'orderid', 'rebooking', 'step', 'updatedat',
  'prototype',
]);

// Answers are looked up by key in plain objects, so the names every object has are taken too.
const isReservedKey = (key: string) => RESERVED_KEYS.has(key.toLowerCase()) || key in Object.prototype;

const FormField = z.object({
  key: z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,59}$/, 'A question needs a short key of letters, digits and _')
    .refine((k) => !isReservedKey(k), 'This key is used by the order form itself'),
  label: z.string().trim().min(1, 'Every question needs a text').max(200),
  type: z.enum(FORM_TYPES),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
});

export const FormSchema = z
  .array(FormField)
  .max(20)
  .superRefine((fields, ctx) => {
    const seen = new Set<string>();
    for (const field of fields) {
      if (seen.has(field.key)) ctx.addIssue({ code: 'custom', message: `Two questions have the key ${field.key}` });
      seen.add(field.key);
      if (field.type === 'select') {
        if (!field.options?.length) ctx.addIssue({ code: 'custom', message: `"${field.label}" needs choices` });
        else if (new Set(field.options).size !== field.options.length) {
          ctx.addIssue({ code: 'custom', message: `"${field.label}" has the same choice twice` });
        }
      }
    }
  });

export type FormFieldInput = z.infer<typeof FormField>;

/** The AI may answer with types the order form has no control for. */
const CLOSEST: Record<string, FormType | undefined> = {
  text: 'text', textarea: 'textarea', number: 'number', select: 'select', boolean: 'boolean', date: 'date',
  currency: 'number', range: 'number', rating: 'number',
  datetime: 'text', time: 'text', location: 'text', multiselect: 'textarea',
};

export function toFormFields(fields: { key: string; label: string; type: string; required: boolean; options?: string[] }[]): FormFieldInput[] {
  const kept: FormFieldInput[] = [];
  for (const f of fields) {
    const type = CLOSEST[f.type];
    // Photos are taken by the order form's own uploader.
    if (!type || kept.length >= 20) continue;
    // Keys cannot be edited on the page, so a bad one is repaired here.
    const key = `q_${f.key}`.replace(/[^A-Za-z0-9_]/g, '_').slice(0, 60);
    const options = type === 'select' ? [...new Set((f.options ?? []).map((o) => o.trim()).filter(Boolean))].slice(0, 30) : undefined;
    const field = FormField.safeParse({
      key: kept.some((k) => k.key === key) ? `${key.slice(0, 56)}_${kept.length}` : key,
      label: f.label.slice(0, 200),
      // A list with nothing to choose from is asked as a short answer.
      type: options && !options.length ? 'text' : type,
      required: f.required,
      ...(options?.length ? { options } : {}),
    });
    if (field.success) kept.push(field.data);
  }
  return kept;
}

/** A choice that was there keeps its stored value; no two choices get the same one. */
function choices(labels: string[], before: ServiceFieldDef['options']) {
  const taken = new Set(before?.filter((o) => labels.includes(o.label)).map((o) => o.value));
  return labels.map((label) => {
    const old = before?.find((o) => o.label === label);
    if (old) return old;
    let value = label;
    for (let n = 2; taken.has(value); n++) value = `${label} (${n})`;
    taken.add(value);
    return { value, label };
  });
}

/**
 * The questionnaire that publishing `fields` leaves on the service. A question that was
 * there before keeps what the builder does not edit (limits, sections, conditions), and
 * questions of kinds the builder cannot edit, such as photos, stay as they are.
 */
export function toQuestionnaire(
  fields: FormFieldInput[],
  previous: unknown,
  serviceName: string,
): ServiceQuestionnaireV1 {
  const before = isServiceQuestionnaireV1(previous) ? previous : null;
  const old = new Map((before?.fields ?? []).map((f) => [f.id, f]));

  const written: ServiceFieldDef[] = fields.map((f, order) => {
    const was = old.get(f.key);
    const kept: Partial<ServiceFieldDef> = !was
      ? {}
      : was.type === f.type
        ? was
        : { section: was.section, showIf: was.showIf, helpText: was.helpText, placeholder: was.placeholder };
    return {
      ...kept,
      id: f.key,
      label: f.label,
      type: f.type,
      required: f.required,
      order,
      options: f.type === 'select' ? choices(f.options!, was?.options) : undefined,
    };
  });

  const untouched = (before?.fields ?? [])
    .filter((f) => !(FORM_TYPES as readonly string[]).includes(f.type) && !written.some((w) => w.id === f.id))
    .map((f, i) => ({ ...f, order: written.length + i }));

  const all = [...written, ...untouched];
  const ids = new Set(all.map((f) => f.id));
  return JSON.parse(JSON.stringify({
    ...before,
    version: 1,
    title: before?.title ?? serviceName,
    sections: before?.sections ?? [],
    // A condition on a removed question would hide this one for good.
    fields: all.map((f) => (f.showIf && !ids.has(f.showIf.fieldId) ? { ...f, showIf: undefined } : f)),
  })) as ServiceQuestionnaireV1;
}
