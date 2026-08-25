export type PrivateProjectCreationDecision =
  | Readonly<{ allowed: true; canonical: false; fictional: true }>
  | Readonly<{
      allowed: false;
      reason:
        | 'fictional-declaration-required'
        | 'published-template-required'
        | 'invalid-target-date';
    }>;

export function evaluatePrivateProjectCreation(
  input: Readonly<{
    fictionalDeclaration: boolean;
    templateVersionPublished: boolean;
    targetGoLiveDate: string | null;
  }>,
): PrivateProjectCreationDecision {
  if (!input.fictionalDeclaration) {
    return { allowed: false, reason: 'fictional-declaration-required' };
  }
  if (!input.templateVersionPublished) {
    return { allowed: false, reason: 'published-template-required' };
  }
  if (
    input.targetGoLiveDate !== null &&
    !/^\d{4}-\d{2}-\d{2}$/.test(input.targetGoLiveDate)
  ) {
    return { allowed: false, reason: 'invalid-target-date' };
  }
  return { allowed: true, canonical: false, fictional: true };
}
