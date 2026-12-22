import { useEffect, useState } from 'react';
import { useFetchClient } from '@strapi/strapi/admin';
import { CategoryTree, type CategoryTreeNode } from '../../components/category-tree';

type ServerNode = {
  documentId: string;
  name: string;
  parentDocumentId: string | null;
  sortOrder: number;
  published: boolean;
  children: ServerNode[];
};

function flattenTree(rows: ServerNode[], parent: string | number = 0): CategoryTreeNode[] {
  return rows.flatMap((row) => [
    { id: row.documentId, parent, text: row.name, droppable: true, data: { documentId: row.documentId, published: row.published } },
    ...flattenTree(row.children ?? [], row.documentId),
  ]);
}

export default function CategoryTreePage() {
  const { get, put } = useFetchClient();
  const [tree, setTree] = useState<CategoryTreeNode[]>([]);
  const [openIds, setOpenIds] = useState<Array<string | number>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadTree = async () => {
    setLoading(true);
    try {
      const response: any = await get('/commerce/category-tree');
      setTree(flattenTree(response.data.data));
      setError('');
    } catch {
      setTree([]);
      setOpenIds([]);
      setError('Category tree is unavailable.');
    } finally { setLoading(false); }
  };

  useEffect(() => { void loadTree(); }, []);

  const place = async (nextTree: CategoryTreeNode[], options: { dragSourceId?: string | number }) => {
    if (options.dragSourceId === undefined || saving) return;
    const moving = nextTree.find((node) => node.id === options.dragSourceId);
    const previous = tree.find((node) => node.id === options.dragSourceId);
    if (!moving || !previous) return;
    const parentDocumentId = moving.parent === 0 ? null : String(moving.parent);
    const placement: Record<string, string | null> = { documentId: String(moving.id), parentDocumentId };
    if (moving.parent === previous.parent) {
      const index = nextTree.findIndex((node) => node.id === moving.id);
      const nextSibling = nextTree.slice(index + 1).find((node) => node.parent === moving.parent);
      if (nextSibling) placement.beforeSiblingDocumentId = String(nextSibling.id);
    }
    setSaving(true);
    setError('');
    try {
      await put('/commerce/category-tree/placement', placement);
      await loadTree();
    } catch {
      await loadTree();
      setError('The placement could not be confirmed. Refresh to verify the saved order.');
    } finally { setSaving(false); }
  };

  return (
    <main style={{ padding: 32 }}>
      <header style={{ marginBottom: 24 }}>
        <h1>Category Tree</h1>
        <p>Arrange category drafts. Publish each category in Content Manager to update its public placement.</p>
        <button type="button" onClick={() => void loadTree()} disabled={loading || saving}>Refresh</button>
      </header>
      {error && <p role="alert">{error}</p>}
      {loading && tree.length === 0 ? <p>Loading categories…</p> : tree.length === 0 ? <p>No categories found.</p> :
        <CategoryTree tree={tree} openIds={openIds} onOpenChange={setOpenIds} onDrop={(nextTree, options) => { void place(nextTree, options); }} />}
      {saving && <p aria-live="polite">Saving placement…</p>}
    </main>
  );
}
