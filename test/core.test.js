import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { defaults, detect, generate, safe, render } from '../dist/core.js';
async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'msg-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return dir;
}
test('mixed stack detection never executes project scripts', async (t) => {
  const dir = await fixture(t);
  await fs.writeFile(
    path.join(dir, 'package.json'),
    JSON.stringify({
      dependencies: { next: '1', react: '1', typescript: '1' },
      scripts: { test: 'false' },
    }),
  );
  await fs.writeFile(path.join(dir, 'app.tsx'), 'export const App = () => null;');
  assert.deepEqual((await detect(dir)).stack, ['typescript', 'nextjs', 'react']);
});

test('generated workflow separates languages and explains framework requirements', async (t) => {
  const dir = await fixture(t);
  const config = { ...defaults(), stack: ['laravel'] };
  const files = await render(dir, config);
  assert.match(
    files[`${config.output}/project/workflow.md`],
    /Languages: PHP \(required by Laravel\)/u,
  );
  assert.match(files[`${config.output}/project/workflow.md`], /Frameworks: Laravel/u);
});

const gitWorkflowExpectations = {
  en: {
    bases: {
      existing: /designated integration branch, or its default branch/u,
      'feature-pr': /integration branch that the PR will target/u,
      staging: /Create work branches from `staging`/u,
    },
    shared: [
      /synced, long-lived integration branch.*even if a feature or fix branch is checked out/u,
      /Ask which base to use if it is unclear/u,
      /Ask before committing, pushing, opening a PR, merging/u,
      /A request to merge into `main` covers the Git steps/u,
      /When asked to merge into `main`, open or reuse a matching pull request.*required checks and reviews, then squash and merge/u,
      /check that the worktree is clean and the local branch tip matches the merged PR head before deleting it/u,
      /Verify remote deletion.*delete it only if its tip matches the merged PR head/u,
      /Keep integration branches and report any work branch kept because its tip changed/u,
    ],
    staging: [
      /PR from the work branch to `staging` and follow the repository’s merge method for `staging`/u,
      /Promote `staging` through a PR to `main`.*unrelated changes.*ask for confirmation/u,
    ],
  },
  id: {
    bases: {
      existing: /branch integrasi yang ditetapkan repo, atau branch default/u,
      'feature-pr': /branch integrasi tujuan PR/u,
      staging: /Buat branch kerja dari `staging`/u,
    },
    shared: [
      /branch integrasi jangka panjang yang sudah disinkronkan.*meskipun branch fitur atau fix sedang aktif/u,
      /Tanyakan branch dasar jika pilihannya belum jelas/u,
      /Minta izin sebelum commit, push, membuka PR, merge/u,
      /Permintaan merge ke `main` mencakup langkah Git/u,
      /Saat diminta merge ke `main`, buat atau gunakan kembali pull request yang sesuai.*pemeriksaan dan review wajib, lalu lakukan squash and merge/u,
      /worktree bersih dan ujung branch lokal cocok dengan head PR yang sudah merged sebelum menghapusnya/u,
      /Verifikasi penghapusan di remote.*hapus hanya jika ujungnya cocok dengan head PR/u,
      /Pertahankan branch integrasi dan laporkan branch kerja yang dipertahankan karena ujungnya berubah/u,
    ],
    staging: [
      /PR dari branch kerja ke `staging` dan ikuti metode merge repo untuk `staging`/u,
      /Promosikan `staging` melalui PR ke `main`.*perubahan di luar permintaan.*minta konfirmasi/u,
    ],
  },
};

for (const [docsLanguage, { bases, shared, staging }] of Object.entries(gitWorkflowExpectations)) {
  for (const [git, base] of Object.entries(bases)) {
    test(`generated Git workflow describes the ${git} policy in ${docsLanguage}`, async (t) => {
      const dir = await fixture(t);
      const config = { ...defaults(), docsLanguage, git };
      const files = await render(dir, config);
      const workflow = files[`${config.output}/project/workflow.md`];
      for (const expectation of [base, ...shared]) assert.match(workflow, expectation);
      for (const expectation of staging) {
        if (git === 'staging') assert.match(workflow, expectation);
        else assert.doesNotMatch(workflow, expectation);
      }
    });
  }
}

test('dry-run, repeatability, edited content preservation', async (t) => {
  const dir = await fixture(t),
    c = defaults();
  await generate(dir, c, true);
  assert.deepEqual(await fs.readdir(dir), []);
  await generate(dir, c);
  assert.equal((await generate(dir, c, true)).changes.length, 0);
  const f = path.join(dir, c.output, 'engineering', 'quality.md');
  await fs.appendFile(f, 'User note\n');
  await generate(dir, c);
  assert.match(await fs.readFile(f, 'utf8'), /User note/);
  await fs.writeFile(f, (await fs.readFile(f, 'utf8')).replace('Keep modules', 'Edited modules'));
  const merged = await generate(dir, c);
  assert.deepEqual(merged.conflicts, []);
  assert.match(await fs.readFile(f, 'utf8'), /Edited modules/u);
  assert.match(await fs.readFile(f, 'utf8'), /User note/u);
});
test('existing AGENTS content and custom folder remain portable', async (t) => {
  const dir = await fixture(t),
    c = defaults();
  c.output = 'custom docs';
  await fs.writeFile(path.join(dir, 'AGENTS.md'), 'Existing instructions\n');
  await generate(dir, c);
  assert.match(await fs.readFile(path.join(dir, 'AGENTS.md'), 'utf8'), /^Existing instructions/);
  const files = await render(dir, c);
  assert.ok(files['.github/skills/my-skill-gweh/SKILL.md']);
  assert.throws(() => safe(dir, '../outside'));
});
