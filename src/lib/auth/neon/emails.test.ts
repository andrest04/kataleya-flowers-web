import { describe, expect, it } from 'bun:test';

import { invitationEmail, recoveryEmail } from './emails';

const URL = 'https://example.com/restablecer-contrasena?userId=a&secret=b';

describe('password emails', () => {
  it.each([invitationEmail, recoveryEmail])('escapes the recipient name and the link', (build) => {
    const { html } = build('<img src=x onerror=alert(1)>', URL);
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
    expect(html).toContain('userId=a&amp;secret=b');
  });

  it('states when each link expires', () => {
    expect(invitationEmail('Ana', URL).html).toContain('48 horas');
    expect(recoveryEmail('Ana', URL).html).toContain('1 hora ');
  });
});
