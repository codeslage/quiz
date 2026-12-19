import postgres from 'postgres';
import type { QuizContent } from '../src/domain/content.ts';

// Testdaten direkt in der E2E-Datenbank (Compose-Projekt quiz-e2e, Port aus compose.yaml). Nie gegen die
// lokale Arbeitsdatenbank: Playwright startet ein eigenes Compose-Projekt mit eigenem Volume.
// Je Aufruf eine eigene Verbindung, damit sich Testdateien nicht gegenseitig die Verbindung schließen.
export async function withSql<T>(work: (sql: postgres.Sql) => Promise<T>): Promise<T> {
  const password = process.env.POSTGRES_PASSWORD ?? '';
  const sql = postgres(`postgres://quiz:${password}@127.0.0.1:5433/quiz`, { onnotice: () => undefined });
  try {
    return await work(sql);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export function removeQuiz(slug: string): Promise<void> {
  return withSql(async (sql) => {
    await sql`delete from quizzes where slug = ${slug}`;
  });
}

export function insertQuiz(slug: string, content: QuizContent | null, title = `Test ${slug}`): Promise<void> {
  return withSql(async (sql) => {
    await sql`delete from quizzes where slug = ${slug}`;
    const [quiz] = await sql<{ id: string }[]>`
      insert into quizzes (slug, title, draft) values (${slug}, ${title}, ${sql.json(content ?? {})}) returning id`;
    if (content && quiz) {
      await sql`insert into quiz_versions (quiz_id, number, content) values (${quiz.id}, 1, ${sql.json(content)})`;
    }
  });
}

export function countRuns(): Promise<number> {
  return withSql(async (sql) => {
    const [row] = await sql<{ n: number }[]>`select count(*)::int as n from runs`;
    return row?.n ?? 0;
  });
}

// Gruppe für einen Gruppen-Link anlegen, bis die Admin-Oberfläche das kann (T-25).
export function insertGroup(quizSlug: string, playCode: string): Promise<void> {
  return withSql(async (sql) => {
    await sql`delete from groups where play_code = ${playCode}`;
    await sql`
      insert into groups (quiz_id, label, play_code, report_token_hash)
      select id, ${`E2E ${playCode}`}, ${playCode}, md5(random()::text) from quizzes where slug = ${quizSlug}`;
  });
}

// Durchgänge einer Gruppe direkt anlegen (für den Vergleich ab 5 anderen, AK-9).
export function insertGroupRuns(playCode: string, n: number, result: object): Promise<void> {
  return withSql(async (sql) => {
    for (let i = 0; i < n; i++) {
      await sql`
        insert into runs (quiz_version_id, group_id, answers, result)
        select v.id, g.id, ${sql.json({})}, ${sql.json(result)}
        from groups g join quiz_versions v on v.quiz_id = g.quiz_id
        where g.play_code = ${playCode} order by v.number desc limit 1`;
    }
  });
}

export function countGroupRuns(playCode: string): Promise<number> {
  return withSql(async (sql) => {
    const [row] = await sql<{ n: number }[]>`
      select count(*)::int as n from runs r join groups g on g.id = r.group_id where g.play_code = ${playCode}`;
    return row?.n ?? 0;
  });
}

// Admin-Sitzung direkt anlegen und signiertes Cookie bauen, wie Better Auth es tut (AK-13). Der echte Google-Login
// ist ein manueller Test (Runbook admin-login.md).
export function adminSessionCookie(email: string, secret: string): Promise<{ name: string; value: string }> {
  return withSql(async (sql) => {
    const userId = `e2e-${email}`;
    const token = `e2e-token-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await sql`delete from auth_user where id = ${userId}`;
    await sql`insert into auth_user (id, name, email, email_verified) values (${userId}, ${email}, ${email}, true)`;
    await sql`
      insert into auth_session (id, expires_at, token, user_id)
      values (${`s-${token}`}, now() + interval '1 hour', ${token}, ${userId})`;
    const { makeSignature } = await import('better-auth/crypto');
    return { name: 'better-auth.session_token', value: `${token}.${await makeSignature(token, secret)}` };
  });
}
