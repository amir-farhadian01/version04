import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendEmail, type EmailMessage } from './emailSender.js';

const message: EmailMessage = {
  purpose: 'password_reset', to: 'person@example.test', subject: 'Reset\r\nBcc: x', text: 'secret-link',
};
const fetchMock = vi.fn();
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

describe('sendEmail', () => {
  let errorLog: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.stubEnv('POSTMARK_SERVER_TOKEN', 'postmark-test');
    vi.stubEnv('POSTMARK_FROM_EMAIL', 'hello@example.test');
    vi.stubEnv('POSTMARK_MESSAGE_STREAM', '');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('hands the message to the provider with link tracking off', async () => {
    fetchMock.mockResolvedValue(reply(200, { ErrorCode: 0, MessageID: 'm-1' }));
    await sendEmail({ ...message, attachments: [{ filename: 'a.pdf', contentType: 'application/pdf', content: Buffer.from('pdf') }] });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit & { headers: Record<string, string> }];
    expect(url).toBe('https://api.postmarkapp.com/email');
    expect(init.headers['x-postmark-server-token']).toBe('postmark-test');
    expect(JSON.parse(String(init.body))).toEqual({
      From: 'hello@example.test', To: 'person@example.test', Subject: 'Reset Bcc: x', TextBody: 'secret-link',
      MessageStream: 'outbound', TrackOpens: false, TrackLinks: 'None',
      Attachments: [{ Name: 'a.pdf', ContentType: 'application/pdf', Content: Buffer.from('pdf').toString('base64') }],
    });
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('fails without contacting the provider when settings are missing', async () => {
    vi.stubEnv('POSTMARK_SERVER_TOKEN', '');
    await expect(sendEmail(message)).rejects.toMatchObject({ code: 'EMAIL_NOT_CONFIGURED', status: 503 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['a rejected recipient', () => Promise.resolve(reply(422, { ErrorCode: 406, Message: 'person@example.test inactive' })), 'EMAIL_RECIPIENT_REJECTED'],
    ['a bad server token', () => Promise.resolve(reply(401, { ErrorCode: 10 })), 'EMAIL_DELIVERY_FAILED'],
    ['an error inside a 200 reply', () => Promise.resolve(reply(200, { ErrorCode: 300 })), 'EMAIL_DELIVERY_FAILED'],
    ['an unreadable reply', () => Promise.resolve(new Response('<html>', { status: 200 })), 'EMAIL_DELIVERY_FAILED'],
    ['a network failure or timeout', () => Promise.reject(new Error('person@example.test timeout')), 'EMAIL_DELIVERY_FAILED'],
  ])('reports %s and logs no personal data', async (_case, respond, code) => {
    fetchMock.mockImplementation(respond);
    await expect(sendEmail(message)).rejects.toMatchObject({ code });
    const logged = errorLog.mock.calls.flat().join(' ');
    expect(logged).toContain(code);
    expect(logged).not.toMatch(/person@example\.test|secret-link|postmark-test/);
  });
});
