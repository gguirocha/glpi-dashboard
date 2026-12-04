import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const admin = { rpc: vi.fn(), from: vi.fn() };
const guard = vi.fn();
vi.mock('@/lib/requireApiKey', () => ({ requireApiKey: (r: unknown) => guard(r) }));

import { POST } from '../route';

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest('http://localhost/api/projetos', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers,
  });

beforeEach(() => {
  admin.rpc.mockReset();
  admin.from.mockReset();
  guard.mockReset();
  guard.mockResolvedValue({ ok: true, admin, keyId: 9, author: 'Ana' });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('POST /api/projetos', () => {
  it('sem chave válida devolve a resposta do guard e não toca no banco', async () => {
    guard.mockResolvedValue({ ok: false, response: NextResponse.json({ error: 'Não autorizado' }, { status: 401 }) });
    const r = await POST(post({ project: { title: 'X' } }));
    expect(r.status).toBe(401);
    expect(admin.rpc).not.toHaveBeenCalled();
    expect(admin.from).not.toHaveBeenCalled();
  });

  it('grava via rpc api_write_project com author e keyId do guard, nunca insert direto', async () => {
    admin.rpc.mockResolvedValue({ data: { id: 5, title: 'Novo' }, error: null });
    const r = await POST(post({ project: { title: ' Novo ' }, event: { kind: 'aberto', summary: 'Abertura' } }));
    expect(r.status).toBe(201);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    expect(await r.json()).toEqual({ project: { id: 5, title: 'Novo' } });
    expect(admin.rpc).toHaveBeenCalledTimes(1);
    expect(admin.rpc).toHaveBeenCalledWith('api_write_project', {
      p_id: null,
      p_project: { title: 'Novo' },
      p_event: { kind: 'aberto', summary: 'Abertura' },
      p_author: 'Ana',
      p_key_id: 9,
    });
    expect(admin.from).not.toHaveBeenCalled();
  });

  it('sem event envia p_event null', async () => {
    admin.rpc.mockResolvedValue({ data: {}, error: null });
    await POST(post({ project: { title: 'X' } }));
    expect(admin.rpc.mock.calls[0][1].p_event).toBeNull();
  });

  it('autor vem da chave, não do corpo (campo author é rejeitado)', async () => {
    const r = await POST(post({ project: { title: 'X', author: 'Fraude' } }));
    expect(r.status).toBe(400);
    expect(admin.rpc).not.toHaveBeenCalled();
  });

  it.each([
    ['sem title', { project: {} }],
    ['sem project', {}],
    ['campo desconhecido no topo', { project: { title: 'X' }, extra: 1 }],
    ['array', []],
  ])('corpo inválido (%s) -> 400 sem tocar no banco', async (_n, corpo) => {
    const r = await POST(post(corpo));
    expect(r.status).toBe(400);
    expect(admin.rpc).not.toHaveBeenCalled();
  });

  it('JSON malformado -> 400', async () => {
    expect((await POST(post('{nao-json'))).status).toBe(400);
    expect(admin.rpc).not.toHaveBeenCalled();
  });

  it('corpo vazio -> 400', async () => {
    expect((await POST(post('   '))).status).toBe(400);
  });

  it('corpo > 16 KB -> 413 sem tocar no banco', async () => {
    const r = await POST(post({ project: { title: 'X', next_step: 'a'.repeat(17 * 1024) } }));
    expect(r.status).toBe(413);
    expect(admin.rpc).not.toHaveBeenCalled();
  });

  it('Content-Length declarado acima do limite -> 413', async () => {
    const r = await POST(post({ project: { title: 'X' } }, { 'content-length': String(16 * 1024 + 1) }));
    expect(r.status).toBe(413);
  });

  it.each([
    ['22023', 422],
    ['23514', 422],
    ['42501', 403],
    ['P0002', 404],
    ['55P03', 503],
    ['XX000', 500],
  ])('erro do banco %s -> %i sem vazar a mensagem', async (code, status) => {
    admin.rpc.mockResolvedValue({ data: null, error: { code, message: 'detalhe-secreto' } });
    const r = await POST(post({ project: { title: 'X' } }));
    expect(r.status).toBe(status);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    expect(JSON.stringify(await r.json())).not.toContain('detalhe-secreto');
  });
});

// ---- GET /api/projetos?titulo= — busca por título (PRJ-2026-106, mudança nº 2) ----
import { GET } from '../route';

const get = (qs: string) => new NextRequest(`http://localhost/api/projetos${qs}`, { method: 'GET' });
function cadeia(resultado: { data: unknown; error: unknown }) {
  const c: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const m of ['select', 'ilike', 'order']) c[m] = vi.fn(() => c);
  c.limit = vi.fn(() => Promise.resolve(resultado));
  return c;
}

describe('GET /api/projetos?titulo=', () => {
  it('sem chave válida devolve a resposta do guard e não toca no banco', async () => {
    guard.mockResolvedValue({ ok: false, response: NextResponse.json({ error: 'Não autorizado' }, { status: 401 }) });
    const r = await GET(get('?titulo=9920'));
    expect(r.status).toBe(401);
    expect(admin.from).not.toHaveBeenCalled();
  });

  it('busca por trecho do título, no máximo 20, mais recentes primeiro', async () => {
    const c = cadeia({ data: [{ id: 7, code: 'PRJ-2026-007', title: 'Rotina 9920', owner: 'Ana', phase: 'execucao' }], error: null });
    admin.from.mockReturnValue(c);
    const r = await GET(get('?titulo=%20rotina%209920%20'));
    expect(r.status).toBe(200);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    expect(await r.json()).toEqual({ projects: [{ id: 7, code: 'PRJ-2026-007', title: 'Rotina 9920', owner: 'Ana', phase: 'execucao' }] });
    expect(admin.from).toHaveBeenCalledWith('dashboard_projects');
    expect(c.ilike).toHaveBeenCalledWith('title', '%rotina 9920%');
    expect(c.order).toHaveBeenCalledWith('id', { ascending: false });
    expect(c.limit).toHaveBeenCalledWith(20);
  });

  it('curingas do usuário (% _ e barra invertida) são escapados', async () => {
    const c = cadeia({ data: [], error: null });
    admin.from.mockReturnValue(c);
    const barra = String.fromCharCode(92);
    await GET(get('?titulo=' + encodeURIComponent(`50%_a${barra}b`)));
    expect(c.ilike).toHaveBeenCalledWith('title', `%50${barra}%${barra}_a${barra}${barra}b%`);
  });

  it.each([
    ['sem titulo', ''],
    ['titulo curto', '?titulo=a'],
    ['titulo só espaços', '?titulo=%20%20%20'],
    ['titulo longo', '?titulo=' + 'x'.repeat(81)],
    ['parâmetro desconhecido', '?titulo=9920&id=1'],
    ['titulo repetido', '?titulo=9920&titulo=9921'],
    ['asterisco (curinga do PostgREST)', '?titulo=**'],
    ['asterisco no meio', '?titulo=ro*ina'],
    ['caractere de controle', '?titulo=99%0020'],
  ])('consulta inválida (%s) -> 400 sem tocar no banco', async (_n, qs) => {
    const r = await GET(get(qs));
    expect(r.status).toBe(400);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    expect(admin.from).not.toHaveBeenCalled();
  });

  it('titulo com exatamente 80 caracteres é aceito', async () => {
    admin.from.mockReturnValue(cadeia({ data: [], error: null }));
    const r = await GET(get('?titulo=' + 'x'.repeat(80)));
    expect(r.status).toBe(200);
  });

  it('banco sem dados e sem erro -> 500 (não finge "nenhum resultado")', async () => {
    admin.from.mockReturnValue(cadeia({ data: null, error: null }));
    const r = await GET(get('?titulo=9920'));
    expect(r.status).toBe(500);
  });

  it('erro do banco -> 500 genérico, sem vazar a mensagem', async () => {
    admin.from.mockReturnValue(cadeia({ data: null, error: { code: 'XX000', message: 'segredo interno' } }));
    const r = await GET(get('?titulo=9920'));
    expect(r.status).toBe(500);
    expect(JSON.stringify(await r.json())).not.toContain('segredo interno');
  });
});
