import { useEffect, useRef, useState } from 'react';
import { Box, Button, Flex, Modal, Typography } from '@strapi/design-system';
import { useFetchClient, useRBAC } from '@strapi/strapi/admin';
import { CategoryTree, type CategoryTreeNode } from '../../components/category-tree';
import { categoryHierarchyListPath } from '../../utils/category-hierarchy-navigation';

const permissions = [
  { action: 'plugin::content-manager.explorer.read', subject: 'plugin::commerce.category' },
  { action: 'plugin::content-manager.explorer.update', subject: 'plugin::commerce.category' },
];

export function CategoryHierarchyAction() {
  const listPath = categoryHierarchyListPath(window.location.pathname);
  return listPath ? <CategoryHierarchyModal listPath={listPath} /> : null;
}

function CategoryHierarchyModal({ listPath }: { listPath: string }) {
  const { allowedActions, isLoading, error } = useRBAC(permissions);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const writeAttempted = useRef(false);

  if (isLoading || error || !allowedActions.canRead) return null;

  const changeOpen = (next: boolean) => {
    if (!next && saving) return;
    setOpen(next);
    if (!next && writeAttempted.current) {
      // Refresh the native list after any placement attempt, even if the
      // response was ambiguous. Preserve its URL, filters and pagination.
      window.location.reload();
    }
  };

  return <Modal.Root open={open} onOpenChange={changeOpen}>
    <Modal.Trigger><Button type="button" variant="secondary">Manage hierarchy</Button></Modal.Trigger>
    {open && <Modal.Content aria-describedby={undefined} style={{ width: '90vw', maxWidth: '1100px' }}>
      <Modal.Header><Modal.Title>Category hierarchy</Modal.Title></Modal.Header>
      <Modal.Body>
        <CategoryHierarchyEditor listPath={listPath} canUpdate={Boolean(allowedActions.canUpdate)}
          saving={saving} onSavingChange={setSaving} onWriteAttempt={() => { writeAttempted.current = true; }} />
      </Modal.Body>
      <Modal.Footer justifyContent="flex-end">
        <Modal.Close><Button type="button" variant="secondary" disabled={saving}>Close</Button></Modal.Close>
      </Modal.Footer>
    </Modal.Content>}
  </Modal.Root>;
}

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

type EditorProps = {
  listPath: string;
  canUpdate: boolean;
  saving: boolean;
  onSavingChange: (saving: boolean) => void;
  onWriteAttempt: () => void;
};

function CategoryHierarchyEditor({ listPath, canUpdate, saving, onSavingChange, onWriteAttempt }: EditorProps) {
  const { get, put } = useFetchClient();
  const [tree, setTree] = useState<CategoryTreeNode[]>([]);
  const [openIds, setOpenIds] = useState<Array<string | number>>([]);
  const [loading, setLoading] = useState(true);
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
    if (options.dragSourceId === undefined || saving || loading || !canUpdate) return;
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
    onSavingChange(true);
    onWriteAttempt();
    setError('');
    try {
      await put('/commerce/category-tree/placement', placement);
      await loadTree();
    } catch {
      await loadTree();
      setError('The placement could not be confirmed. Refresh to verify the saved order.');
    } finally { onSavingChange(false); }
  };

  return (
    <Flex direction="column" alignItems="stretch" gap={4}>
      <Typography variant="omega" textColor="neutral700">
        {canUpdate ? 'Drag categories to change their draft hierarchy. Changes save automatically. Publish affected categories in Content Manager to update the public catalog.' : 'You can view the hierarchy. Updating it requires Category update permission.'}
      </Typography>
      <Flex justifyContent="space-between" gap={2}>
        <Typography variant="delta" fontWeight="semiBold">Categories</Typography>
        <Button type="button" variant="secondary" onClick={() => void loadTree()} disabled={loading || saving}>Refresh</Button>
      </Flex>
      {error && <Box background="danger100" padding={3} hasRadius>
        <Typography textColor="danger700" role="alert">{error}</Typography>
      </Box>}
      {saving && <Typography role="status" textColor="neutral600">Saving placement…</Typography>}
      {loading && !saving && <Typography role="status" textColor="neutral600">Loading categories…</Typography>}
      {!loading && !error && tree.length === 0 && <Typography textColor="neutral600">No categories found. Create categories in Content Manager.</Typography>}
      {tree.length > 0 && <Box background="neutral100" padding={3} hasRadius overflow="auto">
        <CategoryTree tree={tree} openIds={openIds} listPath={listPath} canUpdate={canUpdate} busy={loading || saving}
          onOpenChange={setOpenIds} onDrop={(nextTree, options) => { void place(nextTree, options); }} />
      </Box>}
    </Flex>
  );
}
