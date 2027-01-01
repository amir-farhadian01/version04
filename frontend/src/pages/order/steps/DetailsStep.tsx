import { useEffect, useState, useRef } from 'react';
import { useLanguage } from '../../../i18n/index.js';
import api from '../../../lib/api.js';
import { NHCard } from '../../../components/ui/NHCard.js';
import { NHButton } from '../../../components/ui/NHButton.js';
import { NHInput } from '../../../components/ui/NHInput.js';
import { keptAnswers, type OrderDraft } from '../../../services/orderDraft.js';

interface QuestionnaireField {
  id: string;
  label: string;
  type: string;
  required?: boolean;
  options?: { value: string; label: string }[];
}

interface DetailsStepProps {
  draft: OrderDraft;
  onUpdate: (patch: Partial<OrderDraft>) => void;
  onNext: () => void;
  onBack: () => void;
}

const MIN_DESC_LENGTH = 20;
const MAX_DESC_LENGTH = 2000;
const MAX_PHOTOS = 5;

/** An answer of an earlier order in words. */
function answerText(value: unknown, options: QuestionnaireField['options']): string {
  const parts = Array.isArray(value) ? value : typeof value === 'object' && value !== null ? Object.values(value) : [value];
  return parts.map((part) => options?.find((option) => option.value === part)?.label ?? String(part)).join(', ');
}

export default function DetailsStep({ draft, onUpdate, onNext, onBack }: DetailsStepProps) {
  const { t, number } = useLanguage();
  const [description, setDescription] = useState(draft.description ?? '');
  const [photos, setPhotos] = useState<string[]>(draft.photoUrls ?? []);
  const [questionnaire, setQuestionnaire] = useState<QuestionnaireField[]>([]);
  const [questionnaireLoading, setQuestionnaireLoading] = useState(false);
  // Going on without the questions would end in a refused order.
  const [questionsFailed, setQuestionsFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(false);
  const [formErrors, setFormErrors] = useState<ReadonlySet<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const descLength = description.trim().length;

  const kept = keptAnswers(draft);

  useEffect(() => {
    if (!draft.serviceCatalogId && !draft.serviceId) return;
    const catalogId = draft.serviceCatalogId ?? draft.serviceId;
    if (!catalogId) return;

    let cancelled = false;
    async function fetchQuestionnaire() {
      setQuestionnaireLoading(true);
      setQuestionsFailed(false);
      try {
        const res = await api.get<{ schema?: { properties?: Record<string, { type: string; title?: string; description?: string }>; required?: string[] }; fields?: QuestionnaireField[] }>(
          `/service-catalog/${catalogId}/schema`,
        );
        if (!cancelled) {
          // ServiceQuestionnaireV1 (canonical): response.schema is the V1 object.
          const v1 = (res.data as { schema?: { fields?: QuestionnaireField[] } | null })?.schema;
          if (v1 && Array.isArray(v1.fields)) {
            // The wizard has one generic photo uploader; schema photo fields
            // are satisfied by it (fieldId mapping happens at submit time).
            setQuestionnaire(v1.fields.filter((f) => f && f.type !== 'photo'));
          } else if (res.data?.fields) {
            setQuestionnaire(res.data.fields);
          } else if (res.data?.schema?.properties) {
            const legacy = res.data.schema as { properties?: Record<string, { type?: string; title?: string; description?: string }>; required?: string[] };
            const requiredFields = new Set(legacy.required ?? []);
            const fields: QuestionnaireField[] = Object.entries(legacy.properties ?? {}).map(([key, prop]) => ({
              id: key,
              label: prop.title ?? prop.description ?? key,
              type: prop.type === 'number' || prop.type === 'integer' ? 'number' : 'text',
              required: requiredFields.has(key),
            }));
            setQuestionnaire(fields);
          } else {
            setQuestionnaire([]);
          }
        }
      } catch (err: unknown) {
        // A service that is gone has no questions; the last step says so.
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (!cancelled && status !== 404) setQuestionsFailed(true);
      } finally {
        if (!cancelled) setQuestionnaireLoading(false);
      }
    }
    fetchQuestionnaire();
    return () => {
      cancelled = true;
    };
  }, [draft.serviceCatalogId, draft.serviceId, attempt]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) return;

    const toUpload = Array.from(files).slice(0, remaining);
    setUploading(true);

    const newUrls: string[] = [];
    let failedCount = 0;

    for (const file of toUpload) {
      try {
        const formData = new FormData();
        formData.append('file', file);
        // Backend mounts the single-file multer upload at POST /api/upload and answers { url }.
        const res = await api.post<{ url: string }>('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const url = res.data?.url;
        if (url) newUrls.push(url);
        else failedCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    setPhotos((prev) => [...prev, ...newUrls].slice(0, MAX_PHOTOS));
    setUploadError(failedCount > 0);
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const validate = (): boolean => {
    const missing = new Set<string>();
    if (descLength < MIN_DESC_LENGTH) missing.add('description');
    for (const field of questionnaire) {
      if (field.required) {
        const val = (Object.prototype.hasOwnProperty.call(kept, field.id) ? kept[field.id] : draft[field.id as keyof OrderDraft]);
        if (!val || (typeof val === 'string' && val.trim().length === 0)) {
          missing.add(field.id);
        }
      }
    }
    setFormErrors(missing);
    return missing.size === 0;
  };

  const handleNext = () => {
    onUpdate({ description: description.trim(), photoUrls: photos });
    if (validate()) {
      onNext();
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="mb-1 text-2xl font-extrabold text-nh-text">{t('order.dTitle')}</h2>
        <p className="text-base text-nh-text-secondary">
          {t('order.dNote')}
        </p>
      </div>

      {/* Description */}
      <div>
        <label htmlFor="order-desc" className="block text-base font-medium text-nh-text-secondary mb-1.5">
          {t('order.description')} <span className="text-nh-danger">*</span>
        </label>
        <textarea
          id="order-desc"
          // Empty, the example is in the language of the page.
          dir={description ? 'auto' : undefined}
          maxLength={MAX_DESC_LENGTH}
          className="w-full rounded-nh-input bg-nh-surface px-4 py-3 text-base text-nh-text placeholder:text-nh-text-muted border border-nh-border transition-all duration-200 focus:border-nh-primary focus:outline-none focus:ring-1 focus:ring-nh-primary min-h-[100px] resize-y"
          placeholder={draft.serviceName
            ? t('order.dFor', { name: draft.serviceName })
            : t('order.dExample')
          }
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
        />
        {descLength < MIN_DESC_LENGTH && (
          <p className={`mt-1 text-sm ${descLength > 0 || formErrors.has('description') ? 'text-nh-danger' : 'text-nh-text-muted'}`}>
            {t('order.dShort', { n: number(MIN_DESC_LENGTH), have: number(descLength) })}
          </p>
        )}
      </div>

      {/* Photo Upload */}
      <div>
        <p className="text-base font-medium text-nh-text-secondary mb-2">
          {t('order.photosUpTo', { n: number(MAX_PHOTOS) })}
        </p>
        {uploadError && (
          <p className="text-sm text-nh-danger mb-2" role="alert">{t('order.photosFailed')}</p>
        )}
        {photos.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {photos.map((url, i) => (
              <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden border border-nh-border">
                <img src={url} alt={t('order.photo', { n: number(i + 1) })} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  className="absolute top-0.5 end-0.5 bg-black/60 rounded-full p-0.5 text-white hover:bg-black/80"
                  aria-label={t('request.removePhoto', { n: number(i + 1) })}
                >
                  <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
        {photos.length < MAX_PHOTOS && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoUpload}
              className="hidden"
              id="photo-upload"
            />
            <NHButton
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              loading={uploading}
              type="button"
            >
              {t(uploading ? 'request.sending' : 'request.addPhoto')}
            </NHButton>
          </>
        )}
      </div>

      {/* Dynamic Questionnaire */}
      {questionsFailed && (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className="text-base text-nh-danger">{t('order.questionsFailed')}</p>
          <NHButton type="button" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            {t('biz.retry')}
          </NHButton>
        </div>
      )}
      {questionnaireLoading && (
        <NHCard>
          <div className="p-4 flex items-center justify-center">
            <div className="animate-spin h-5 w-5 border-2 border-nh-primary border-t-transparent rounded-full" />
          </div>
        </NHCard>
      )}
      {questionnaire.length > 0 && (
        <NHCard>
          <div className="p-4 space-y-3">
            <p className="text-base font-medium text-nh-text-secondary">{t('order.more')}</p>
            {questionnaire.map((field) => {
              const err = formErrors.has(field.id) ? t('order.needed', { name: field.label }) : undefined;
              const currentValue = draft[field.id as keyof OrderDraft];
              if (Object.prototype.hasOwnProperty.call(kept, field.id)) {
                return (
                  <p key={field.id} className="text-base text-nh-text">
                    {field.label}: {answerText(kept[field.id], field.options)}{' '}
                    <span className="text-nh-text-muted">{t('order.asBefore')}</span>
                  </p>
                );
              }
              if (field.type === 'select') {
                return (
                  <div key={field.id}>
                    <label htmlFor={`q-${field.id}`} className="block text-base font-medium text-nh-text-secondary mb-1.5">
                      {field.label}{field.required && <span className="text-nh-danger"> *</span>}
                    </label>
                    <select
                      id={`q-${field.id}`}
                      className="w-full rounded-nh-input bg-nh-surface px-4 py-3 text-base text-nh-text border border-nh-border transition-colors focus:border-nh-primary focus:outline-none focus:ring-1 focus:ring-nh-primary"
                      value={typeof currentValue === 'string' ? currentValue : ''}
                      onChange={(e) => onUpdate({ [field.id]: e.target.value } as Partial<OrderDraft>)}
                    >
                      <option value="">{t('order.choose')}</option>
                      {(field.options ?? []).map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                    {err && <p className="text-sm text-nh-danger mt-1">{err}</p>}
                  </div>
                );
              }
              if (field.type === 'boolean') {
                return (
                  <fieldset key={field.id}>
                    <legend className="text-base font-medium text-nh-text-secondary">
                      {field.label}{field.required && <span className="text-nh-danger"> *</span>}
                    </legend>
                    <div className="flex gap-6">
                      {(['true', 'false'] as const).map((value) => (
                        <label key={value} className="flex min-h-11 items-center gap-2 text-base text-nh-text">
                          <input
                            type="radio"
                            name={`q-${field.id}`}
                            checked={currentValue !== undefined && String(currentValue) === value}
                            onChange={() => onUpdate({ [field.id]: value } as Partial<OrderDraft>)}
                          />
                          {t(value === 'true' ? 'order.answerYes' : 'order.answerNo')}
                        </label>
                      ))}
                    </div>
                    {err && <p className="text-sm text-nh-danger">{err}</p>}
                  </fieldset>
                );
              }
              if (field.type === 'date') {
                return (
                  <div key={field.id}>
                    <label htmlFor={`q-${field.id}`} className="block text-base font-medium text-nh-text-secondary mb-1.5">
                      {field.label}{field.required && <span className="text-nh-danger"> *</span>}
                    </label>
                    <input
                      id={`q-${field.id}`}
                      type="date"
                      className="w-full rounded-nh-input bg-nh-surface px-4 py-3 text-base text-nh-text border border-nh-border"
                      value={typeof currentValue === 'string' ? currentValue : ''}
                      onChange={(e) => onUpdate({ [field.id]: e.target.value } as Partial<OrderDraft>)}
                    />
                    {err && <p className="text-sm text-nh-danger mt-1">{err}</p>}
                  </div>
                );
              }
              if (field.type === 'textarea') {
                return (
                  <div key={field.id}>
                    <label htmlFor={`q-${field.id}`} className="block text-base font-medium text-nh-text-secondary mb-1.5">
                      {field.label}{field.required && <span className="text-nh-danger"> *</span>}
                    </label>
                    <textarea
                      id={`q-${field.id}`}
                      rows={3}
                      className="w-full rounded-nh-input bg-nh-surface px-4 py-3 text-base text-nh-text border border-nh-border"
                      value={typeof currentValue === 'string' ? currentValue : ''}
                      onChange={(e) => onUpdate({ [field.id]: e.target.value } as Partial<OrderDraft>)}
                    />
                    {err && <p className="text-sm text-nh-danger mt-1">{err}</p>}
                  </div>
                );
              }
              return (
                <NHInput
                  key={field.id}
                  label={field.label}
                  error={err}
                  type={field.type === 'number' ? 'number' : 'text'}
                  value={typeof currentValue === 'string' ? currentValue : ''}
                  onChange={(e) => onUpdate({ [field.id]: e.target.value } as Partial<OrderDraft>)}
                />
              );
            })}
          </div>
        </NHCard>
      )}

      {/* Navigation */}
      <div className="flex gap-3 pt-2">
        <NHButton variant="secondary" onClick={onBack} type="button">
          {t('order.back')}
        </NHButton>
        <NHButton onClick={handleNext} type="button" disabled={questionnaireLoading || questionsFailed} className="flex-1">
          {t('order.continue')}
        </NHButton>
      </div>
    </div>
  );
}
