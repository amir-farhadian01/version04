import { useState, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import api from '../lib/api'
import { ArrowLeft, Sparkles, Plus, Trash2, Save, Send, ChevronUp, ChevronDown, Loader2 } from 'lucide-react'

type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'boolean' | 'date'

interface Field {
  key: string
  label: string
  type: FieldType
  required: boolean
  options?: string[]
}

interface Version {
  id: string
  version: number
  isActive: boolean
  schema: Field[]
  publishedAt?: string | null
  createdAt: string
}

/** The service's questionnaire, as customers are asked it. */
interface Questionnaire {
  fields: { id: string; label: string; type: string; required: boolean; order: number; options?: { label: string }[] }[]
}

interface FormList {
  data: Version[]
  current: Questionnaire | null
  aiAvailable: boolean
}

const TYPES: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Short answer' },
  { value: 'textarea', label: 'Long answer' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'One of a list' },
  { value: 'boolean', label: 'Yes or no' },
  { value: 'date', label: 'Date' },
]

// Questions of other kinds, such as photos, stay on the service; this page does not edit them.
const fromQuestionnaire = (current: Questionnaire | null): Field[] =>
  [...(current?.fields ?? [])]
    .sort((a, b) => a.order - b.order)
    .filter((f) => TYPES.some((t) => t.value === f.type))
    .map((f) => ({
      key: f.id,
      label: f.label,
      type: f.type as FieldType,
      required: f.required,
      ...(f.type === 'select' ? { options: (f.options ?? []).map((o) => o.label) } : {}),
    }))

const errorText = (err: unknown, fallback: string) => {
  const data = (err as { response?: { data?: { message?: string; error?: string } } })?.response?.data
  return data?.message ?? data?.error ?? fallback
}

// Empty lines are kept while typing and dropped when the questions are sent.
const cleaned = (fields: Field[]) =>
  fields.map(({ options, ...field }) =>
    field.type === 'select'
      ? { ...field, options: (options ?? []).map((o) => o.trim()).filter(Boolean) }
      : field,
  )

const input =
  'w-full rounded-lg border border-nh-admin-border bg-nh-admin-bg px-3 py-2 text-sm text-nh-admin-text focus:border-nh-admin-primary focus:outline-none focus:ring-1 focus:ring-nh-admin-primary'
const button =
  'flex items-center gap-2 rounded-xl border border-nh-admin-border bg-nh-admin-surface px-4 py-2.5 text-sm font-bold text-nh-admin-text hover:border-nh-admin-primary disabled:opacity-50'

export default function FormBuilder() {
  const { catalogId } = useParams<{ catalogId: string }>()
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [versions, setVersions] = useState<Version[]>([])
  const [fields, setFields] = useState<Field[]>([])
  /** The version on screen; null means the questions customers have now. */
  const [openId, setOpenId] = useState<string | null>(null)
  const [changed, setChanged] = useState(false)
  /** How many questions the service has of kinds this page cannot edit. */
  const [others, setOthers] = useState(0)
  const [current, setCurrent] = useState<Questionnaire | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [aiAvailable, setAiAvailable] = useState(false)
  const [aiPrompt, setAiPrompt] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const show = (next: Field[], id: string | null) => {
    setFields(next)
    setOpenId(id)
    setChanged(false)
  }

  const load = useCallback(async () => {
    const res = await api.get<FormList>(`/service-catalog/admin/${catalogId}/form-template`)
    const list = res.data.data
    setVersions(list)
    setAiAvailable(res.data.aiAvailable)
    setCurrent(res.data.current)
    setOthers((res.data.current?.fields ?? []).filter((f) => !TYPES.some((t) => t.value === f.type)).length)
    const live = list.find((v) => v.isActive)
    // A draft newer than what was published is the work in progress.
    const draft = list.find((v) => !v.publishedAt && v.version > (live?.version ?? 0))
    if (draft) show(draft.schema, draft.id)
    else show(fromQuestionnaire(res.data.current), null)
  }, [catalogId])

  useEffect(() => {
    setLoading(true)
    setFailed(false)
    Promise.all([
      api.get<{ name: string; category: string }>(`/admin/service-definitions/${catalogId}`).then((res) => {
        setName(res.data.name)
        setCategory(res.data.category)
      }),
      load(),
    ])
      .catch(() => setFailed(true))
      .finally(() => setLoading(false))
  }, [catalogId, load])

  const edit = (next: Field[]) => {
    setFields(next)
    setChanged(true)
    setMessage(null)
  }
  const update = (index: number, patch: Partial<Field>) =>
    edit(fields.map((f, i) => (i === index ? { ...f, ...patch } : f)))
  const move = (from: number, to: number) => {
    const next = [...fields]
    next.splice(to, 0, ...next.splice(from, 1))
    edit(next)
  }

  const opened = versions.find((v) => v.id === openId)
  const isDraft = Boolean(opened && !opened.publishedAt && !opened.isActive)

  /** Stores what is on screen and answers the id of the version that holds it. */
  const store = async (): Promise<string> => {
    const body = { schema: cleaned(fields) }
    const base = `/service-catalog/admin/${catalogId}/form-template`
    if (isDraft) {
      await api.put(`${base}/${openId}`, body)
      return openId as string
    }
    const res = await api.post<{ data: { id: string } }>(base, body)
    return res.data.data.id
  }

  const run = async (work: () => Promise<string>, fallback: string) => {
    setBusy(true)
    setMessage(null)
    try {
      const done = await work()
      await load()
      setMessage({ ok: true, text: done })
    } catch (err) {
      setMessage({ ok: false, text: errorText(err, fallback) })
    } finally {
      setBusy(false)
    }
  }

  const save = () =>
    run(async () => {
      await store()
      return 'Draft saved. Customers do not see it until you publish.'
    }, 'Could not save.')

  const publish = () =>
    run(async () => {
      // An older version shown unchanged is published as it is.
      const id = opened && !opened.isActive && !changed ? opened.id : await store()
      await api.post(`/service-catalog/admin/${catalogId}/form-template/${id}/publish`)
      return 'Published. New orders are asked these questions.'
    }, 'Could not publish.')

  const generate = () =>
    run(async () => {
      await api.post(`/service-catalog/admin/${catalogId}/form-template/generate`, {
        serviceName: name,
        category: category || 'General',
        description: aiPrompt,
        businessType: 'General',
      })
      return 'Suggested questions are saved as a draft. Check them before publishing.'
    }, 'Could not suggest questions.')

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-nh-admin-primary" />
      </div>
    )
  }

  const back = (
    <Link to="/admin/service-forms" className="inline-flex items-center gap-1 text-sm font-semibold text-nh-admin-text-muted hover:text-nh-admin-text">
      <ArrowLeft className="h-4 w-4" /> All services
    </Link>
  )

  if (failed) {
    return (
      <div className="space-y-4 px-4 py-10 text-center">
        <p role="alert" className="text-nh-admin-text-secondary">This service could not be loaded.</p>
        {back}
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-4 sm:py-6">
      <div>
        {back}
        <h1 className="mt-2 text-2xl font-black text-nh-admin-text font-heading">{name}</h1>
        <p className="text-sm text-nh-admin-text-secondary">
          Questions a customer answers when ordering this service.
          {others > 0 && ` ${others} more (photo or another kind) stay as they are.`}
        </p>
        <p className="mt-1 text-sm font-semibold text-nh-admin-text" data-testid="form-state">
          {openId === null
            ? 'Showing what customers are asked now.'
            : `Showing version ${opened?.version ?? ''}${isDraft ? ' (draft, not published)' : opened?.isActive ? ' (published)' : ' (older)'}.`}
        </p>
      </div>

      {versions.length > 0 && (
        <label className="block text-sm text-nh-admin-text-secondary">
          Version
          <select
            value={openId ?? ''}
            onChange={(e) => {
              const version = versions.find((v) => v.id === e.target.value)
              if (changed && !window.confirm('Leave your unsaved changes?')) return
              if (version) show(version.schema, version.id)
              else show(fromQuestionnaire(current), null)
              setMessage(null)
            }}
            disabled={busy}
            className={input}
          >
            <option value="">What customers see now</option>
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                Version {v.version} · {v.isActive ? 'published' : v.publishedAt ? 'older' : 'draft'} ·{' '}
                {new Date(v.createdAt).toLocaleDateString()}
              </option>
            ))}
          </select>
        </label>
      )}

      {aiAvailable && (
        <div className="space-y-2 rounded-2xl border border-nh-admin-border bg-nh-admin-surface p-4">
          <label className="block text-sm text-nh-admin-text-secondary">
            Let AI suggest questions: describe what to ask
            <textarea value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} rows={2} className={input} />
          </label>
          <button onClick={generate} disabled={busy || changed || aiPrompt.trim().length < 10} className={button}>
            <Sparkles className="h-4 w-4" /> Suggest questions
          </button>
          {changed && <p className="text-xs text-nh-admin-text-muted">Save your changes first.</p>}
        </div>
      )}

      <fieldset disabled={busy} className="space-y-3">
        {fields.map((field, index) => (
          <div key={field.key} className="space-y-3 rounded-2xl border border-nh-admin-border bg-nh-admin-surface p-4">
            <label className="block text-sm text-nh-admin-text-secondary">
              Question {index + 1}
              <input value={field.label} maxLength={200} onChange={(e) => update(index, { label: e.target.value })} className={input} />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-sm text-nh-admin-text-secondary">
                <span className="sr-only">Kind of answer</span>
                <select value={field.type} onChange={(e) => update(index, { type: e.target.value as FieldType })} className={input}>
                  {TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm text-nh-admin-text">
                <input type="checkbox" checked={field.required} onChange={(e) => update(index, { required: e.target.checked })} />
                Must answer
              </label>
              <div className="ml-auto flex gap-1">
                <button type="button" title="Move up" aria-label="Move up" disabled={index === 0} onClick={() => move(index, index - 1)} className={button}>
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button type="button" title="Move down" aria-label="Move down" disabled={index === fields.length - 1} onClick={() => move(index, index + 1)} className={button}>
                  <ChevronDown className="h-4 w-4" />
                </button>
                <button type="button" title="Remove question" aria-label="Remove question" onClick={() => edit(fields.filter((_, i) => i !== index))} className={button}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            {field.type === 'select' && (
              <label className="block text-sm text-nh-admin-text-secondary">
                Choices, one per line
                <textarea
                  rows={3}
                  value={(field.options ?? []).join('\n')}
                  onChange={(e) => update(index, { options: e.target.value.split('\n') })}
                  className={input}
                />
              </label>
            )}
          </div>
        ))}
        {fields.length === 0 && (
          <p className="text-sm text-nh-admin-text-secondary">No questions yet.</p>
        )}
        <button
          type="button"
          onClick={() => edit([...fields, { key: `q_${Date.now()}`, label: '', type: 'text', required: false }])}
          disabled={fields.length >= 20}
          className={button}
        >
          <Plus className="h-4 w-4" /> Add question
        </button>
      </fieldset>

      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={
            message.ok
              ? 'rounded-xl bg-nh-admin-success-bg px-4 py-3 text-sm font-semibold text-nh-admin-success'
              : 'rounded-xl bg-nh-admin-danger-bg px-4 py-3 text-sm font-semibold text-nh-admin-danger'
          }
        >
          {message.text}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button onClick={save} disabled={busy || (fields.length === 0 && !changed)} className={button}>
          <Save className="h-4 w-4" /> Save draft
        </button>
        <button
          onClick={publish}
          disabled={busy || (fields.length === 0 && !changed) || Boolean(opened?.isActive && !changed)}
          className={button}
        >
          <Send className="h-4 w-4" /> Publish
        </button>
      </div>
    </div>
  )
}
