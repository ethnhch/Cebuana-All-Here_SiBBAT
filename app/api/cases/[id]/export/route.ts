import { getStaff } from '@/lib/auth';
import { caseMarkdown } from '@/lib/detect/export';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCase } from '@/lib/supabase/queries';

/** One-click Markdown case summary for compliance (FR-11). Every export is audit-logged. */
export async function GET(_req: Request, { params }: RouteContext<'/api/cases/[id]/export'>) {
  const staff = await getStaff();
  if (!staff || !['investigator', 'hq', 'admin'].includes(staff.role)) return new Response('Not allowed', { status: 403 });

  const { id } = await params;
  if (!/^C-[0-9a-f]{8}$/.test(id)) return new Response('Invalid case ID', { status: 400 });

  const detail = await getCase(id); // user client, so RLS applies
  if (!detail) return new Response('Case not found', { status: 404 });

  // audit_log has no insert policy for users; the role was checked above.
  await createAdminClient().from('audit_log').insert({ user_id: staff.id, action: 'export', object: id });

  const markdown = caseMarkdown({ ...detail, branchIds: detail.stats.branchIds ?? [] }, new Date());
  return new Response(markdown, {
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      'content-disposition': `attachment; filename="case-${id}.md"`,
    },
  });
}
