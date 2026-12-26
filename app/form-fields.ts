/** Fields named with a trailing [] hold every ticked value; the rest hold one. */
export function readFields(formData: FormData): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith('$')) continue;
    fields[key.replace(/\[\]$/, '')] = key.endsWith('[]')
      ? formData.getAll(key).map(String).filter(Boolean)
      : String(formData.get(key));
  }
  return fields;
}
