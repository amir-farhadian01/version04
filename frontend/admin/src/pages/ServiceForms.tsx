import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import api from '../lib/api'

interface Row {
  id: string
  name: string
  category: string
}

/** Every service, so that the questions of each can be opened. */
export default function ServiceForms() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const pageSize = 30

  useEffect(() => {
    let cancelled = false
    api
      .get<{ items: Row[]; total: number }>('/admin/service-definitions', {
        params: { q: search.trim(), page, pageSize, sortBy: 'name', sortDir: 'asc' },
      })
      .then((res) => {
        if (cancelled) return
        setRows(res.data.items)
        setTotal(res.data.total)
        setState('ready')
      })
      .catch(() => !cancelled && setState('failed'))
    return () => {
      cancelled = true
    }
  }, [search, page])

  const pages = Math.max(1, Math.ceil(total / pageSize))
  const button =
    'rounded-xl border border-nh-admin-border bg-nh-admin-surface px-4 py-2.5 text-sm font-bold text-nh-admin-text disabled:opacity-50'

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4 sm:py-6">
      <h1 className="text-2xl font-black text-nh-admin-text font-heading">Order questions</h1>
      <input
        type="search"
        aria-label="Search services"
        placeholder="Search services"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value)
          setPage(1)
        }}
        className="w-full rounded-lg border border-nh-admin-border bg-nh-admin-bg px-3 py-2 text-sm text-nh-admin-text"
      />
      {state === 'failed' && <p role="alert" className="text-sm text-nh-admin-danger">The services could not be loaded.</p>}
      {state === 'ready' && rows.length === 0 && <p className="text-sm text-nh-admin-text-secondary">No service found.</p>}
      <ul className="divide-y divide-nh-admin-border rounded-2xl border border-nh-admin-border bg-nh-admin-surface empty:hidden">
        {rows.map((row) => (
          <li key={row.id}>
            <Link to={`/admin/services/${row.id}/form-builder`} className="block px-4 py-3 hover:bg-nh-admin-surface-hover">
              <span className="block text-sm font-bold text-nh-admin-text">{row.name}</span>
              <span className="block text-xs text-nh-admin-text-muted">{row.category}</span>
            </Link>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="flex items-center gap-3 text-sm text-nh-admin-text-secondary">
          <button className={button} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          {page} / {pages}
          <button className={button} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  )
}
