const MAX_LABEL_LENGTH = 24;
const MAX_LABELS = 8;

export function normalizeTermLabel(value: string) {
  const label = value.trim().replaceAll(/\s+/g, " ");
  if (label.length < 1 || label.length > MAX_LABEL_LENGTH) return null;
  return label;
}

export function normalizeTermLabels(values: string[]) {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const value of values) {
    const label = normalizeTermLabel(value);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
    if (labels.length >= MAX_LABELS) break;
  }
  return labels;
}

export function termHasLabel(labels: string[] | undefined, label: string) {
  const needle = label.trim().toLowerCase();
  return (labels ?? []).some((item) => item.toLowerCase() === needle);
}
