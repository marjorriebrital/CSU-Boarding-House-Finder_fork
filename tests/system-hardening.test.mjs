import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function unusedPort() {
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, '127.0.0.1', resolve));
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function startServer(port, dataDir, uploadsDir, nodeEnv, enableDemoData = false) {
  const child = spawn(process.execPath, ['--no-warnings', 'server/index.mjs'], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: nodeEnv,
      ENABLE_DEMO_DATA: enableDemoData ? 'true' : '',
      PORT: String(port),
      CSU_DATA_DIR: dataDir,
      CSU_UPLOADS_DIR: uploadsDir,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk.toString(); });
  child.stderr.on('data', (chunk) => { output += chunk.toString(); });

  const baseUrl = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`Server exited during startup:\n${output}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return { child, baseUrl, output: () => output };
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  child.kill();
  throw new Error(`Server did not become ready:\n${output}`);
}

async function stopServer(child) {
  if (child.exitCode !== null) return;
  child.kill();
  await once(child, 'exit');
}

async function request(baseUrl, route, { token, https = false, ...init } = {}) {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (https) headers.set('X-Forwarded-Proto', 'https');
  return fetch(`${baseUrl}${route}`, { ...init, headers });
}

async function json(response) {
  return response.json();
}

test('development demo data is opt-in', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'csu-bh-no-demo-'));
  const dataDir = path.join(tempDir, 'data');
  const uploadsDir = path.join(tempDir, 'uploads');
  const port = await unusedPort();
  let server;

  try {
    server = await startServer(port, dataDir, uploadsDir, 'development');
    assert.deepEqual(
      (await json(await request(server.baseUrl, '/api/auth/demo-accounts'))).accounts,
      []
    );
    assert.deepEqual((await json(await request(server.baseUrl, '/api/houses'))).houses, []);
    assert.equal((await request(server.baseUrl, '/api/auth/demo-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@carsu.edu.ph' }),
    })).status, 404);
    const registration = await json(await request(server.baseUrl, '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Owner Onboarding Test',
        email: 'owner.onboarding@example.test',
        password: 'test-owner-password-123',
      }),
    }));
    assert.equal(registration.user.role, 'owner');
    assert.deepEqual(
      (await json(await request(server.baseUrl, '/api/owner/houses', {
        token: registration.token,
      }))).houses,
      []
    );
  } finally {
    if (server) await stopServer(server.child);
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test('demo isolation, listing lifecycle, private documents, and production HTTPS', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'csu-bh-hardening-'));
  const dataDir = path.join(tempDir, 'data');
  const uploadsDir = path.join(tempDir, 'uploads');
  const port = await unusedPort();
  let server;

  try {
    server = await startServer(port, dataDir, uploadsDir, 'development', true);
    const accounts = await json(await request(server.baseUrl, '/api/auth/demo-accounts'));
    assert.equal(accounts.accounts.length, 11);

    const weakRegistration = await request(server.baseUrl, '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Owner',
        email: 'weak.owner@example.test',
        password: 'too-short',
      }),
    });
    assert.equal(weakRegistration.status, 400);

    const ownerLogin = await json(await request(server.baseUrl, '/api/auth/demo-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nina@spotmybh.ph' }),
    }));
    const ownerToken = ownerLogin.token;
    const ownerHouses = await json(await request(server.baseUrl, '/api/owner/houses', { token: ownerToken }));
    const house = ownerHouses.houses[0];
    assert.equal(house.isDemo, true);

    const publicResponse = await json(await request(server.baseUrl, '/api/houses'));
    assert.equal(publicResponse.houses.some((item) => item.id === house.id), true);
    assert.equal(Object.hasOwn(publicResponse.houses[0], 'docs'), false);

    const hidden = await request(server.baseUrl, `/api/owner/houses/${house.id}/status`, {
      method: 'PATCH',
      token: ownerToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'hidden' }),
    });
    assert.equal(hidden.status, 200);
    assert.equal((await json(await request(server.baseUrl, '/api/houses'))).houses.some((item) => item.id === house.id), false);
    assert.equal((await request(server.baseUrl, `/api/houses/${house.id}`)).status, 404);

    const restore = await request(server.baseUrl, `/api/owner/houses/${house.id}/status`, {
      method: 'PATCH',
      token: ownerToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'active' }),
    });
    assert.equal(restore.status, 200);

    const otherOwner = await json(await request(server.baseUrl, '/api/auth/demo-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'juliever@spotmybh.ph' }),
    }));
    const unauthorizedHide = await request(server.baseUrl, `/api/owner/houses/${house.id}/status`, {
      method: 'PATCH',
      token: otherOwner.token,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'hidden' }),
    });
    assert.equal(unauthorizedHide.status, 403);
    const unauthorizedDelete = await request(server.baseUrl, `/api/owner/houses/${house.id}`, {
      method: 'DELETE',
      token: ownerToken,
    });
    assert.equal(unauthorizedDelete.status, 403);

    const priceOnlyUpdate = await request(server.baseUrl, `/api/owner/houses/${house.id}`, {
      method: 'PUT',
      token: ownerToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomTypes: house.roomTypes.map((room) => ({ ...room, price: room.price + 100 })),
      }),
    });
    const priceOnlyResult = await json(priceOnlyUpdate);
    assert.equal(priceOnlyResult.house.accredited, true);

    const sensitiveUpdate = await request(server.baseUrl, `/api/owner/houses/${house.id}`, {
      method: 'PUT',
      token: ownerToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: `${house.name} Updated` }),
    });
    const sensitiveResult = await json(sensitiveUpdate);
    assert.equal(sensitiveResult.house.accredited, false);
    assert.equal(sensitiveResult.house.accreditationStatus, 'Under review');
    assert.match(sensitiveResult.house.logs[0].note, /returned to CSU review/);

    const demoAdmin = await json(await request(server.baseUrl, '/api/auth/demo-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@carsu.edu.ph' }),
    }));
    const approvalWithoutChecks = await request(server.baseUrl, `/api/admin/houses/${house.id}/decision`, {
      method: 'POST',
      token: demoAdmin.token,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Accredited' }),
    });
    assert.equal(approvalWithoutChecks.status, 400);
    const approvedWithChecks = await json(await request(server.baseUrl, `/api/admin/houses/${house.id}/decision`, {
      method: 'POST',
      token: demoAdmin.token,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Accredited',
        ownerIdentityVerified: true,
        documentsReviewed: true,
      }),
    }));
    assert.equal(approvedWithChecks.house.accredited, true);

    const invalidForm = new FormData();
    invalidForm.append('files', new Blob(['not a PDF'], { type: 'application/pdf' }), 'fake.pdf');
    const invalidUpload = await request(server.baseUrl, '/api/upload/documents', {
      method: 'POST',
      token: ownerToken,
      body: invalidForm,
    });
    assert.equal(invalidUpload.status, 400);

    const validForm = new FormData();
    validForm.append(
      'files',
      new Blob(['%PDF-1.7\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF'], { type: 'application/pdf' }),
      'permit.pdf'
    );
    const uploaded = await json(await request(server.baseUrl, '/api/upload/documents', {
      method: 'POST',
      token: ownerToken,
      body: validForm,
    }));
    const document = { ...uploaded.files[0], type: 'Business Permit' };
    assert.match(document.url, new RegExp(`/api/private-documents/${ownerLogin.user.id}/`));

    const savedDocs = await request(server.baseUrl, `/api/owner/houses/${house.id}`, {
      method: 'PUT',
      token: ownerToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ docs: [document] }),
    });
    assert.equal(savedDocs.status, 200);
    const savedDocsBody = await json(savedDocs);
    assert.equal(savedDocsBody.house.accreditationStatus, 'Under review');
    assert.equal(savedDocsBody.house.accredited, false);
    const privateDocument = await request(server.baseUrl, document.url, { token: ownerToken });
    assert.equal(privateDocument.status, 200);
    assert.match(privateDocument.headers.get('content-disposition'), /attachment/);
    assert.equal((await request(server.baseUrl, document.url)).status, 401);
    assert.equal((await request(server.baseUrl, document.url, { token: otherOwner.token })).status, 403);
    assert.equal((await request(server.baseUrl, `/uploads/${path.basename(document.url)}`)).status, 404);

    const photoForm = new FormData();
    photoForm.append(
      'files',
      new Blob(
        [Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lS8AAAAASUVORK5CYII=', 'base64')],
        { type: 'image/png' }
      ),
      'house.png'
    );
    const uploadedPhoto = await json(await request(server.baseUrl, '/api/upload/photos', {
      method: 'POST',
      token: ownerToken,
      body: photoForm,
    }));
    assert.match(uploadedPhoto.files[0].url, /^\/uploads\/photos\//);
    assert.equal((await request(server.baseUrl, uploadedPhoto.files[0].url)).status, 200);

    await request(server.baseUrl, `/api/admin/houses/${house.id}/decision`, {
      method: 'POST',
      token: demoAdmin.token,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Accredited',
        ownerIdentityVerified: true,
        documentsReviewed: true,
      }),
    });
    const pinUpdate = await json(await request(server.baseUrl, `/api/owner/houses/${house.id}`, {
      method: 'PUT',
      token: ownerToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: house.lat + 0.001 }),
    }));
    assert.equal(pinUpdate.house.accredited, false);
    assert.equal(pinUpdate.house.accreditationStatus, 'Under review');

    const adminHouses = await json(await request(server.baseUrl, '/api/owner/houses', {
      token: demoAdmin.token,
    }));
    const adminHouseId = adminHouses.houses.find((item) => item.id !== house.id).id;
    const adminDelete = await request(server.baseUrl, `/api/owner/houses/${adminHouseId}`, {
      method: 'DELETE',
      token: demoAdmin.token,
    });
    assert.equal(adminDelete.status, 200);

    await stopServer(server.child);
    server = null;

    const adminEnv = {
      ...process.env,
      CSU_DATA_DIR: dataDir,
      CSU_UPLOADS_DIR: uploadsDir,
      ADMIN_EMAIL: 'admin@carsu-test.example',
      ADMIN_PASSWORD: 'test-only-password-123',
    };
    execFileSync(process.execPath, ['--no-warnings', 'server/create-admin.mjs'], {
      cwd: root,
      env: adminEnv,
    });

    server = await startServer(port, dataDir, uploadsDir, 'production', true);
    assert.equal((await request(server.baseUrl, '/api/auth/demo-accounts', { https: true })).status, 200);
    assert.deepEqual(
      (await json(await request(server.baseUrl, '/api/auth/demo-accounts', { https: true }))).accounts,
      []
    );
    assert.equal((await request(server.baseUrl, '/api/auth/demo-accounts')).status, 426);
    assert.equal((await request(server.baseUrl, '/api/auth/demo-login', {
      https: true,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nina@spotmybh.ph' }),
    })).status, 404);
    assert.equal((await json(await request(server.baseUrl, '/api/houses', { https: true }))).houses.length, 0);
    assert.equal((await request(server.baseUrl, `/api/houses/${house.id}`, { https: true })).status, 404);

    const adminLogin = await json(await request(server.baseUrl, '/api/auth/login', {
      https: true,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEnv.ADMIN_EMAIL, password: adminEnv.ADMIN_PASSWORD }),
    }));
    assert.equal(adminLogin.user.role, 'admin');
    assert.equal((await request(server.baseUrl, `/api/admin/houses/${house.id}/decision`, {
      https: true,
      method: 'POST',
      token: adminLogin.token,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Accredited',
        ownerIdentityVerified: true,
        documentsReviewed: true,
      }),
    })).status, 404);
  } finally {
    if (server) await stopServer(server.child);
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});
