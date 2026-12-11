export type BreadcrumbItem = { label: string; href?: string };

/** Normalises raw crumbs: drops empties and marks the last item as current. */
export function buildBreadcrumbs(items: BreadcrumbItem[]): (BreadcrumbItem & { current: boolean })[] {
  const cleaned = items.filter((item) => item.label.trim().length > 0);
  return cleaned.map((item, index) => ({
    label: item.label,
    href: index === cleaned.length - 1 ? undefined : item.href,
    current: index === cleaned.length - 1,
  }));
}
