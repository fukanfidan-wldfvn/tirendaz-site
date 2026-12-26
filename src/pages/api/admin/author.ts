import type { APIRoute } from 'astro';
import { getAuthenticatedAdmin, logAudit } from '../../../lib/auth';
import { fold } from '../../../lib/article-admin';
import { getDb } from '../../../db/database';
import { slugifyForLang } from '../../../lib/translator';

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

// Yazı düzenlerken yeni yazar ekleme. Aynı adda biri varsa ikinci kez eklenmez, var olan döner.
export const POST: APIRoute = async ({ request, cookies }) => {
  const admin = getAuthenticatedAdmin(cookies);
  if (!admin) return json({ error: 'Oturumunuz kapanmış. Başka bir sekmede yeniden giriş yapın; yazınız duruyor.' }, 401);
  const body: any = await request.json().catch(() => null);
  const text = (k: string, max: number) => String(body?.[k] ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const name = text('name', 120);
  const email = text('email', 160).toLowerCase();
  const avatar = text('avatar_url', 300);
  if (name.length < 3) return json({ error: 'Yazarın adını ve soyadını yazın.' }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'E-posta adresi doğru görünmüyor. Bilmiyorsanız boş bırakın.' }, 400);

  const db = getDb();
  const same = (db.prepare('SELECT id, name FROM authors').all() as Array<{ id: number; name: string }>).find((a) => fold(a.name) === fold(name));
  if (same) return json({ ok: true, exists: true, ...same });

  const base = slugifyForLang(name).replace(/^-+|-+$/g, '');
  let slug = base;
  for (let n = 2; db.prepare('SELECT 1 FROM authors WHERE slug = ?').get(slug); n++) slug = `${base}-${n}`;
  const id = Number(db.prepare('INSERT INTO authors (slug, name, email, affiliation, avatar_url, bio_tr) VALUES (?, ?, ?, ?, ?, ?)')
    .run(slug, name, email, text('affiliation', 200), /^\/uploads\/[\w.-]+$/.test(avatar) ? avatar : '', text('bio_tr', 3000)).lastInsertRowid);
  logAudit(admin.id, 'create_author', 'author', String(id), name);
  return json({ ok: true, id, name }, 201);
};
