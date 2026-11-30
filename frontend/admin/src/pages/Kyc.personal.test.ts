import { describe, expect, it } from 'vitest'
import {
  buildPersonalReviewRequest,
  PERSONAL_REVIEW_ACTIONS,
  validatePersonalReviewNote,
} from './Kyc'

// Contract tests for the personal KYC review UI helpers in Kyc.tsx.
// The backend contract lives in routes/adminKyc.ts:
//   POST /api/admin/kyc/personal/:id/review  { action: 'approve'|'reject'|'request_resubmit', note? }
//   reject / request_resubmit require a non-blank note (400 otherwise).

describe('personal KYC review contract', () => {
  it('exposes exactly the actions the backend accepts', () => {
    expect([...PERSONAL_REVIEW_ACTIONS].sort()).toEqual(['approve', 'reject', 'request_resubmit'])
  })

  it('builds the personal review endpoint and payload', () => {
    expect(buildPersonalReviewRequest('submission-1', 'approve', '   ')).toEqual({
      endpoint: '/admin/kyc/personal/submission-1/review',
      body: { action: 'approve' },
    })
    expect(buildPersonalReviewRequest('submission-2', 'reject', 'ID document is unreadable.')).toEqual({
      endpoint: '/admin/kyc/personal/submission-2/review',
      body: { action: 'reject', note: 'ID document is unreadable.' },
    })
  })

  it('requires a non-blank reason for negative decisions only', () => {
    expect(validatePersonalReviewNote('reject', '   ')).toContain('reason is required')
    expect(validatePersonalReviewNote('request_resubmit', '')).toContain('reason is required')
    expect(validatePersonalReviewNote('reject', 'Declared name does not match document.')).toBeNull()
    expect(validatePersonalReviewNote('request_resubmit', 'Please upload a current ID.')).toBeNull()
    expect(validatePersonalReviewNote('approve', '')).toBeNull()
  })
})
