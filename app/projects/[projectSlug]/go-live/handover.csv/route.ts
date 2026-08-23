import { buildHandoverWorkspace } from '@/modules/go-live/handover-workspace';

export function GET(
  _request: Request,
  context: { params: Promise<{ projectSlug: string }> },
) {
  return context.params.then(({ projectSlug }) => {
    const workspace = buildHandoverWorkspace(projectSlug);
    if (!workspace) return new Response('Not found', { status: 404 });
    return new Response(workspace.csv, {
      headers: {
        'Content-Disposition':
          'attachment; filename="juniper-metrics-fictional-handover.csv"',
        'Content-Type': 'text/csv; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });
}
