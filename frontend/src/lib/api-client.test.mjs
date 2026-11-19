import test from 'node:test';
import assert from 'node:assert/strict';
import { apiFetch, ApiError, getCsrfToken } from './api-client.ts';

test('Stage 6.4.2 — API Client & CSRF Security Suite', async (t) => {
  const TEST_CSRF_TOKEN = 'secret-csrf-token-xyz-123';

  // Setup simulated browser environment
  t.beforeEach(() => {
    globalThis.document = {
      cookie: `session_id=abc; csrf_token=${encodeURIComponent(TEST_CSRF_TOKEN)}; theme=light`,
    };
  });

  t.afterEach(() => {
    delete globalThis.document;
  });

  await t.test('getCsrfToken correctly extracts token from document.cookie', () => {
    assert.equal(getCsrfToken(), TEST_CSRF_TOKEN);

    globalThis.document.cookie = 'other=1; csrf_token=another-token; foo=bar';
    assert.equal(getCsrfToken(), 'another-token');

    globalThis.document.cookie = 'no_csrf=1; foo=bar';
    assert.equal(getCsrfToken(), '');

    delete globalThis.document;
    assert.equal(getCsrfToken(), '');
  });

  await t.test('POST automatically includes X-CSRF-Token header and credentials: "include"', async () => {
    let capturedUrl = '';
    let capturedOptions = null;

    t.mock.method(globalThis, 'fetch', async (url, options) => {
      capturedUrl = url;
      capturedOptions = options;
      return new Response(JSON.stringify({ id: 'course-123' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const result = await apiFetch('/api/v1/lms/admin/courses', {
      method: 'POST',
      body: JSON.stringify({ slug: 'tajweed-intro' }),
    });

    assert.equal(result.id, 'course-123');
    assert.equal(capturedUrl, 'http://localhost:8000/api/v1/lms/admin/courses');
    assert.equal(capturedOptions.credentials, 'include');
    assert.equal(capturedOptions.headers.get('X-CSRF-Token'), TEST_CSRF_TOKEN);
    assert.equal(capturedOptions.headers.get('Content-Type'), 'application/json');
  });

  await t.test('PUT automatically includes X-CSRF-Token header and credentials: "include"', async () => {
    let capturedOptions = null;

    t.mock.method(globalThis, 'fetch', async (url, options) => {
      capturedOptions = options;
      return new Response(JSON.stringify({ id: 'course-123', updated: ['level'] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const result = await apiFetch('/api/v1/lms/admin/courses/course-123', {
      method: 'PUT',
      body: JSON.stringify({ level: 'Intermediate' }),
    });

    assert.deepEqual(result.updated, ['level']);
    assert.equal(capturedOptions.credentials, 'include');
    assert.equal(capturedOptions.headers.get('X-CSRF-Token'), TEST_CSRF_TOKEN);
  });

  await t.test('PATCH automatically includes X-CSRF-Token header', async () => {
    let capturedOptions = null;

    t.mock.method(globalThis, 'fetch', async (url, options) => {
      capturedOptions = options;
      return new Response(JSON.stringify({ status: 'DRAFT' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    await apiFetch('/api/v1/lms/admin/courses/course-123/status', {
      method: 'PATCH',
      body: JSON.stringify({ status: 'DRAFT' }),
    });

    assert.equal(capturedOptions.credentials, 'include');
    assert.equal(capturedOptions.headers.get('X-CSRF-Token'), TEST_CSRF_TOKEN);
  });

  await t.test('DELETE automatically includes X-CSRF-Token header', async () => {
    let capturedOptions = null;

    t.mock.method(globalThis, 'fetch', async (url, options) => {
      capturedOptions = options;
      return new Response(null, { status: 204 });
    });

    const result = await apiFetch('/api/v1/lms/admin/courses/course-123', {
      method: 'DELETE',
    });

    assert.equal(result, null);
    assert.equal(capturedOptions.credentials, 'include');
    assert.equal(capturedOptions.headers.get('X-CSRF-Token'), TEST_CSRF_TOKEN);
  });

  await t.test('GET does NOT attach X-CSRF-Token header', async () => {
    let capturedOptions = null;

    t.mock.method(globalThis, 'fetch', async (url, options) => {
      capturedOptions = options;
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    await apiFetch('/api/v1/lms/admin/assigned-courses');

    assert.equal(capturedOptions.credentials, 'include');
    assert.equal(capturedOptions.headers.get('X-CSRF-Token'), null, 'GET must not attach CSRF token header');
  });

  await t.test('Structured FastAPI errors are converted into ApiError with status and detail', async () => {
    t.mock.method(globalThis, 'fetch', async () => {
      return new Response(
        JSON.stringify({
          detail: 'Teachers cannot edit courses in PENDING_REVIEW status.',
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    });

    await assert.rejects(
      async () => {
        await apiFetch('/api/v1/lms/admin/courses/c1', {
          method: 'PUT',
          body: JSON.stringify({ level: 'Advanced' }),
        });
      },
      (err) => {
        assert(err instanceof ApiError, 'Error must be an instance of ApiError');
        assert.equal(err.status, 403);
        assert.equal(err.message, 'Teachers cannot edit courses in PENDING_REVIEW status.');
        assert.equal(err.detail, 'Teachers cannot edit courses in PENDING_REVIEW status.');
        return true;
      }
    );
  });

  await t.test('Network failures throw correctly', async () => {
    t.mock.method(globalThis, 'fetch', async () => {
      throw new Error('Failed to fetch: Connection refused');
    });

    await assert.rejects(
      async () => {
        await apiFetch('/api/v1/lms/admin/assigned-courses');
      },
      {
        message: 'Failed to fetch: Connection refused',
      }
    );
  });
});
