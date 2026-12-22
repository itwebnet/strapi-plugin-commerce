export type CategoryParentTreeNode = {
  documentId: string;
  name: string | null;
  parentDocumentId: string | null;
  published: boolean;
  children: CategoryParentTreeNode[];
};

export type CategoryParentOption = { documentId: string; label: string };

export function isCategoryParentTree(value: unknown): value is CategoryParentTreeNode[] {
  if (!Array.isArray(value)) return false;
  const documentIds = new Set<string>();
  const visit = (nodes: unknown[], expectedParentId: string | null): boolean => nodes.every((value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const node = value as Record<string, unknown>;
    if (typeof node.documentId !== 'string' || !node.documentId || documentIds.has(node.documentId) ||
      (node.name !== null && typeof node.name !== 'string') || node.parentDocumentId !== expectedParentId ||
      typeof node.published !== 'boolean' || !Array.isArray(node.children)) return false;
    documentIds.add(node.documentId);
    return visit(node.children, node.documentId);
  });
  return visit(value, null);
}

export function buildCategoryParentOptions(
  tree: CategoryParentTreeNode[],
  excludedDocumentId?: string,
): { options: CategoryParentOption[]; hasExcludedCategory: boolean } {
  const options: CategoryParentOption[] = [];
  let hasExcludedCategory = false;

  const visit = (nodes: CategoryParentTreeNode[], parentPath: string[], excluded: boolean) => {
    for (const node of nodes) {
      const isExcluded = excluded || node.documentId === excludedDocumentId;
      if (node.documentId === excludedDocumentId) hasExcludedCategory = true;
      const path = [...parentPath, node.name?.trim() ? node.name : '(Untitled)'];
      if (!isExcluded) options.push({ documentId: node.documentId, label: path.join(' → ') });
      visit(node.children, path, isExcluded);
    }
  };

  visit(tree, [], false);
  return { options, hasExcludedCategory };
}
