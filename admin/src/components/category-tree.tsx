import { Badge, Box, Button, Flex, Typography } from '@strapi/design-system';
import { DndProvider } from 'react-dnd';
import { MultiBackend, Tree, getBackendOptions, type DropOptions, type NodeModel } from '@minoru/react-dnd-treeview';
import { categoryHierarchyEntryHref } from '../utils/category-hierarchy-navigation';

export type CategoryTreeData = { documentId: string; published: boolean };
export type CategoryTreeNode = NodeModel<CategoryTreeData>;

type Props = {
  tree: CategoryTreeNode[];
  openIds: Array<string | number>;
  listPath: string;
  busy: boolean;
  canUpdate: boolean;
  onOpenChange: (ids: Array<string | number>) => void;
  onDrop: (tree: CategoryTreeNode[], options: DropOptions<CategoryTreeData>) => void;
};

export function CategoryTree({ tree, openIds, listPath, busy, canUpdate, onOpenChange, onDrop }: Props) {
  return (
    <DndProvider backend={MultiBackend} options={getBackendOptions()}>
      <Tree<CategoryTreeData>
        tree={tree}
        rootId={0}
        sort={false}
        insertDroppableFirst={false}
        canDrag={() => canUpdate && !busy}
        canDrop={(_tree, { dragSource, dropTargetId }) =>
          busy || !canUpdate ? false : dragSource?.parent === dropTargetId ? true : undefined}
        dropTargetOffset={5}
        placeholderRender={(_node, { depth }) => (
          <Box background="primary600" height="3px" style={{ marginInlineStart: depth * 24 }} />
        )}
        initialOpen={openIds}
        onChangeOpen={onOpenChange}
        onDrop={onDrop}
        render={(node, { depth, isOpen, hasChild, onToggle, handleRef }) => (
          <Flex
            gap={3}
            padding={3}
            minHeight="52px"
            background="neutral0"
            borderColor="neutral200"
            borderStyle="solid"
            borderWidth="1px"
            hasRadius
            marginBottom={1}
            style={{ marginInlineStart: depth * 24, minWidth: 250 }}
          >
            {canUpdate && <div ref={handleRef as any} style={{ cursor: busy ? 'default' : 'grab' }} aria-hidden="true">
              <Typography variant="delta" textColor="neutral600">⋮⋮</Typography>
            </div>}
            {hasChild ? <Button type="button" variant="tertiary" aria-expanded={isOpen}
              aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${node.text}`} onClick={onToggle}>
              {isOpen ? '−' : '+'}
            </Button> : <Box width="32px" shrink={0} />}
            <Box flex="1" minWidth="0">
              {busy ? <Typography variant="omega" fontWeight="semiBold">{node.text}</Typography> :
                <Typography tag="a" variant="omega" fontWeight="semiBold" textColor="primary600"
                  href={categoryHierarchyEntryHref(listPath, node.data!.documentId)}
                  style={{ overflowWrap: 'anywhere' }}>{node.text}</Typography>}
            </Box>
            <Badge variant={node.data!.published ? 'success' : 'neutral'}>
              {node.data!.published ? 'Published' : 'Draft'}
            </Badge>
          </Flex>
        )}
      />
    </DndProvider>
  );
}
