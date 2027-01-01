import { describe, expect, it } from 'vitest';
import { FormSchema, toFormFields, toQuestionnaire } from './serviceForm.js';
import { isServiceQuestionnaireV1 } from './serviceDefinitionTypes.js';
import { validateServiceAnswers } from './serviceQuestionnaireValidate.js';

const q = (key: string, extra: object = {}) => ({ key, label: `Question ${key}`, type: 'text' as const, required: true, ...extra });

describe('the questions of the form builder', () => {
  it('become a questionnaire that the order check enforces', () => {
    const made = toQuestionnaire(
      [q('rooms', { type: 'number' }), q('finish', { type: 'select', options: ['Matte', 'Gloss'] })],
      null,
      'Painting',
    );
    expect(isServiceQuestionnaireV1(made)).toBe(true);
    expect(validateServiceAnswers(made, {}, []).valid).toBe(false);
    expect(validateServiceAnswers(made, { rooms: '2', finish: 'Gloss' }, []).valid).toBe(true);
    expect(validateServiceAnswers(made, { rooms: '2', finish: 'Other' }, []).valid).toBe(false);
  });

  it('keep what the builder does not edit, and the photo questions', () => {
    const before = {
      version: 1,
      title: 'Wall painting',
      sections: [{ id: 'a', title: 'Room', order: 0 }],
      fields: [
        { id: 'rooms', label: 'Rooms', type: 'number', required: true, order: 0, min: 1, max: 9, section: 'a' },
        { id: 'colour', label: 'Colour', type: 'select', required: false, order: 1, options: [{ value: 'w', label: 'White' }] },
        { id: 'extra', label: 'Extra', type: 'text', required: false, order: 2, showIf: { fieldId: 'gone', equals: 'x' } },
        { id: 'pics', label: 'Photos', type: 'photo', required: false, order: 3 },
      ],
    };
    const made = toQuestionnaire(
      [q('rooms', { type: 'number' }), q('colour', { type: 'select', options: ['White', 'Blue'] }), q('extra')],
      before,
      'Painting',
    );
    expect(made.title).toBe('Wall painting');
    expect(made.fields[0]).toMatchObject({ min: 1, max: 9, section: 'a', label: 'Question rooms' });
    expect(made.fields[1].options).toEqual([{ value: 'w', label: 'White' }, { value: 'Blue', label: 'Blue' }]);
    expect(made.fields[2].showIf).toBeUndefined();
    expect(made.fields[3].id).toBe('pics');
    expect(isServiceQuestionnaireV1(made)).toBe(true);
  });

  it('can all be removed, and leave kinds the builder cannot edit', () => {
    expect(FormSchema.safeParse([]).success).toBe(true);
    const many = { id: 'days', label: 'Days', type: 'multiselect', required: true, order: 0, options: [{ value: 'mo', label: 'Monday' }] };
    const made = toQuestionnaire([], { version: 1, title: 'T', sections: [], fields: [many] }, 'T');
    expect(made.fields).toEqual([many]);
    const colour = { id: 'c', label: 'C', type: 'select', required: false, order: 0, options: [{ value: 'Blue', label: 'Navy' }] };
    const both = toQuestionnaire([q('c', { type: 'select', options: ['Navy', 'Blue'] })], { version: 1, title: 'T', sections: [], fields: [colour] }, 'T');
    expect(both.fields[0].options?.map((o) => o.value)).toEqual(['Blue', 'Blue (2)']);
  });

  it('refuse names the order form uses, repeats, lists without choices and unknown kinds', () => {
    for (const bad of [
      [q('toString')],
      [q('valueOf')],
      [q('hasOwnProperty')],
      [q('description')],
      [q('__proto__')],
      [q('a'), q('a')],
      [q('a', { type: 'select' })],
      [q('a', { type: 'select', options: ['x', 'x'] })],
      [q('a', { type: 'file' })],
      [q('a', { label: '  ' })],
    ]) {
      expect(FormSchema.safeParse(bad).success).toBe(false);
    }
  });

  it('turn what the AI suggests into kinds the order form shows', () => {
    const made = toFormFields([
      q('price', { type: 'currency' }),
      q('pics', { type: 'photo' }),
      q('when', { type: 'datetime' }),
    ]);
    expect(made.map((f) => [f.key, f.type])).toEqual([['q_price', 'number'], ['q_when', 'text']]);
    const messy = toFormFields([q('a-b'), q('a_b'), q('pick', { type: 'select' }), ...Array.from({ length: 30 }, (_, i) => q(`n${i}`))]);
    expect(FormSchema.safeParse(messy).success).toBe(true);
    expect(messy).toHaveLength(20);
  });
});
