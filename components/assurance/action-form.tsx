'use client';

import type { ComponentProps } from 'react';

import { assuranceAction } from '@/app/workspaces/[workspaceSlug]/projects/[projectSlug]/assurance/actions';
import { WorkflowForm, type FormState } from '@/components/workflow-form';
import type { AssuranceAction } from '@/db/assurance';

export type Place = Readonly<{ workspaceSlug: string; projectSlug: string }>;

export function ActionForm({
  place,
  intent,
  hidden,
  ...form
}: Omit<ComponentProps<typeof WorkflowForm<FormState>>, 'send' | 'after'> &
  Readonly<{ place: Place; intent: AssuranceAction }>) {
  return (
    <WorkflowForm
      {...form}
      hidden={{ ...place, ...hidden, intent }}
      send={assuranceAction}
    />
  );
}
