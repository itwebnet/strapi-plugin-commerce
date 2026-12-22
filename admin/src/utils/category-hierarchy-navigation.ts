const CATEGORY_LIST_SUFFIX = '/content-manager/collection-types/plugin::commerce.category';

// ListView injection is shared by all content types. Keep the actual admin
// prefix and encoded URL, without importing a second router context.
export function categoryHierarchyListPath(pathname: string): string | undefined {
  const path = pathname.replace(/\/+$/, '');
  try {
    if (path.startsWith('/') && decodeURIComponent(path).endsWith(CATEGORY_LIST_SUFFIX)) return path;
  } catch {
    // Invalid URL encoding is not a Category list.
  }
  return undefined;
}

export function categoryHierarchyEntryHref(listPath: string, documentId: string): string {
  return `${listPath}/${encodeURIComponent(documentId)}`;
}
