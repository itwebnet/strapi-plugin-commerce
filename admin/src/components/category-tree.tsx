import { Link } from 'react-router-dom';
import { DndProvider } from 'react-dnd';
import { MultiBackend, Tree, getBackendOptions, type DropOptions, type NodeModel } from '@minoru/react-dnd-treeview';

export type CategoryTreeData = { documentId: string; published: boolean };
export type CategoryTreeNode = NodeModel<CategoryTreeData>;

type Props = {
  tree: CategoryTreeNode[];
  openIds: Array<string | number>;
  onOpenChange: (ids: Array<string | number>) => void;
  onDrop: (tree: CategoryTreeNode[], options: DropOptions<CategoryTreeData>) => void;
};

export function CategoryTree({ tree, openIds, onOpenChange, onDrop }: Props) {
  return (
    <DndProvider backend={MultiBackend} options={getBackendOptions()}>
      <Tree<CategoryTreeData>
        tree={tree}
        rootId={0}
        sort={false}
        insertDroppableFirst={false}
        canDrop={(_tree, { dragSource, dropTargetId }) => dragSource?.parent === dropTargetId ? true : undefined}
        dropTargetOffset={5}
        placeholderRender={(_node, { depth }) => (
          <div style={{ marginLeft: depth * 24, height: 3, background: '#4945ff' }} />
        )}
        initialOpen={openIds}
        onChangeOpen={onOpenChange}
        onDrop={onDrop}
        render={(node, { depth, isOpen, hasChild, onToggle, handleRef }) => (
          <div
            ref={handleRef as any}
            style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', marginLeft: depth * 24,
              borderBottom: '1px solid #eaeaef', cursor: 'grab' }}
          >
            {hasChild ? <button type="button" aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${node.text}`} onClick={onToggle}>
              {isOpen ? '−' : '+'}
            </button> : <span aria-hidden="true" style={{ width: 20 }} />}
            <Link to={`/content-manager/collection-types/plugin::commerce.category/${encodeURIComponent(node.data!.documentId)}`}>
              {node.text}
            </Link>
            <span aria-label={node.data!.published ? 'Published' : 'Draft'} style={{ color: node.data!.published ? '#328048' : '#666' }}>
              {node.data!.published ? 'Published' : 'Draft'}
            </span>
          </div>
        )}
      />
    </DndProvider>
  );
}
