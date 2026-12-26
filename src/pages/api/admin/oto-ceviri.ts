import type { APIRoute } from 'astro';
import { getAuthenticatedAdmin, logAudit } from '../../../lib/auth';
import { job, pending, startJob } from '../../../lib/oto-ceviri';

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// Eksik İngilizce sayfaların durumu
export const GET: APIRoute = ({ cookies }) => {
  if (!getAuthenticatedAdmin(cookies)) return json({ error: 'Yetkisiz erişim' }, 401);
  return json({ ...job, pending: job.running ? job.total - job.done : pending().length });
};

// Eksikleri çevirmeye başlar (arka planda sürer)
export const POST: APIRoute = ({ cookies }) => {
  const admin = getAuthenticatedAdmin(cookies);
  if (!admin) return json({ error: 'Yetkisiz erişim' }, 401);
  if (!job.running) {
    startJob();
    logAudit(admin.id, 'auto_translate_all', 'article', '', `${job.total} yazı`);
  }
  return json({ ...job });
};
