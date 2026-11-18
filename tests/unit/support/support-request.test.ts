import { describe, expect, it } from 'vitest';
import { sendSupportRequest, supportEmail, type SupportRequest } from '@/modules/support';
import type { EmailProvider, OutboundEmail, SendResult } from '@/modules/notifications';

const REQUEST: SupportRequest = {
  reference: 'SUP-1A2B3C4D',
  name: 'Ada Learner',
  email: 'ada@example.com',
  subject: 'Certificate not showing\nin my profile',
  message: 'I finished the course but the certificate is missing. My order is <SN-1042> & I can share "proof".',
};

function provider(result: SendResult): EmailProvider & { sent: OutboundEmail[] } {
  const sent: OutboundEmail[] = [];
  return {
    name: 'fake',
    sent,
    async send(email: OutboundEmail) {
      sent.push(email);
      return result;
    },
  };
}

describe('support inbox routing (SN-MOD-020, P2-5)', () => {
  it('addresses the shared inbox with the reference in the subject and the sender as Reply-To', () => {
    const email = supportEmail(REQUEST, 'support@example.com');

    expect(email.to).toBe('support@example.com');
    expect(email.subject).toBe('[SUP-1A2B3C4D] Certificate not showing in my profile');
    expect(email.replyTo).toBe('ada@example.com');
  });

  it('carries every field and the message body in the plain-text part', () => {
    const { text } = supportEmail(REQUEST, 'support@example.com');

    expect(text).toContain('Reference: SUP-1A2B3C4D');
    expect(text).toContain('Name: Ada Learner');
    expect(text).toContain('Email: ada@example.com');
    expect(text).toContain('Subject: Certificate not showing in my profile');
    expect(text).toContain(REQUEST.message);
    expect(text).not.toContain('\nSubject: Certificate not showing\n');
  });

  it('escapes user text in the HTML part so a message cannot inject markup', () => {
    const { html } = supportEmail(REQUEST, 'support@example.com');

    expect(html).toContain('&lt;SN-1042&gt; &amp; I can share &quot;proof&quot;.');
    expect(html).not.toContain('<SN-1042>');
  });

  it('sends one message and reports the provider message id', async () => {
    const fake = provider({ ok: true, messageId: 'em_123' });

    const result = await sendSupportRequest(REQUEST, { inbox: ' support@example.com ', provider: fake });

    expect(result).toEqual({ ok: true, messageId: 'em_123' });
    expect(fake.sent).toHaveLength(1);
    expect(fake.sent[0]?.to).toBe('support@example.com');
  });

  it('refuses to send and says what is missing when no inbox is configured', async () => {
    const fake = provider({ ok: true, messageId: null });

    expect(await sendSupportRequest(REQUEST, { inbox: undefined, provider: fake })).toEqual({
      ok: false,
      reason: 'support inbox is not configured (SUPPORT_EMAIL)',
    });
    expect(await sendSupportRequest(REQUEST, { inbox: '   ', provider: fake })).toEqual({
      ok: false,
      reason: 'support inbox is not configured (SUPPORT_EMAIL)',
    });
    expect(fake.sent).toHaveLength(0);
  });

  it('reports a provider refusal instead of throwing, so the form still answers', async () => {
    const fake = provider({ ok: false, error: 'provider 403: domain is not verified' });

    expect(await sendSupportRequest(REQUEST, { inbox: 'support@example.com', provider: fake })).toEqual({
      ok: false,
      reason: 'provider 403: domain is not verified',
    });
  });
});
