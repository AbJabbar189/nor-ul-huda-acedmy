import test from 'node:test';
import assert from 'node:assert/strict';

// Replicate the pure getSafeRedirect function for Node test suite verification
function getSafeRedirect(redirect, locale) {
  if (!redirect) return null;

  const trimmed = redirect.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.startsWith("\\") ||
    trimmed.includes(":") ||
    trimmed.includes("\\") ||
    trimmed.includes("\r") ||
    trimmed.includes("\n")
  ) {
    return null;
  }

  const expectedPrefix = `/${locale}/`;
  if (!trimmed.startsWith(expectedPrefix) && trimmed !== `/${locale}`) {
    return null;
  }

  const safeUrlPattern = /^\/[a-zA-Z0-9_\-\/]+(\?[a-zA-Z0-9_\-=&%]*)?$/;
  if (!safeUrlPattern.test(trimmed)) {
    return null;
  }

  return trimmed;
}

test('Login Redirect Security — Open Redirect & Protocol-Relative Prevention', async (t) => {
  await t.test('rejects protocol-relative URL //evil.com', () => {
    assert.equal(getSafeRedirect('//evil.com', 'ur'), null);
    assert.equal(getSafeRedirect('//evil.com/path', 'en'), null);
  });

  await t.test('rejects backslash-relative URL /\\evil.com and \\\\evil.com', () => {
    assert.equal(getSafeRedirect('/\\evil.com', 'ur'), null);
    assert.equal(getSafeRedirect('\\\\evil.com', 'en'), null);
    assert.equal(getSafeRedirect('/ur/\\evil.com', 'ur'), null);
  });

  await t.test('rejects absolute external URLs with protocols', () => {
    assert.equal(getSafeRedirect('https://evil.com', 'en'), null);
    assert.equal(getSafeRedirect('http://evil.com/ur/portal', 'ur'), null);
    assert.equal(getSafeRedirect('ftp://evil.com', 'en'), null);
  });

  await t.test('rejects javascript: and data: pseudo-protocols', () => {
    assert.equal(getSafeRedirect('javascript:alert(document.cookie)', 'ur'), null);
    assert.equal(getSafeRedirect('data:text/html,<script>alert(1)</script>', 'en'), null);
  });

  await t.test('rejects mismatched locale prefixes', () => {
    // Current user in Urdu locale cannot be bounced into an unexpected locale path without proper prefix
    assert.equal(getSafeRedirect('/en/portal/teacher', 'ur'), null);
    assert.equal(getSafeRedirect('/ar/portal/student', 'en'), null);
  });

  await t.test('rejects control characters and newlines (CRLF injection)', () => {
    assert.equal(getSafeRedirect('/ur/portal\r\nSet-Cookie: evil=1', 'ur'), null);
  });

  await t.test('rejects null, empty, or whitespace-only inputs', () => {
    assert.equal(getSafeRedirect(null, 'ur'), null);
    assert.equal(getSafeRedirect(undefined, 'ur'), null);
    assert.equal(getSafeRedirect('', 'ur'), null);
    assert.equal(getSafeRedirect('   ', 'ur'), null);
  });

  await t.test('accepts safe internal relative paths matching the active locale', () => {
    assert.equal(getSafeRedirect('/ur/portal/student', 'ur'), '/ur/portal/student');
    assert.equal(getSafeRedirect('/en/portal/teacher', 'en'), '/en/portal/teacher');
    assert.equal(getSafeRedirect('/ar/courses/tajweed-basics', 'ar'), '/ar/courses/tajweed-basics');
    assert.equal(
      getSafeRedirect('/ur/courses/tajweed?lesson=1&retry=true', 'ur'),
      '/ur/courses/tajweed?lesson=1&retry=true'
    );
  });
});
