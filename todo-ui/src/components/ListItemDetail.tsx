import { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router';

// --- Type Definitions ---

export interface ListItem {
  id: number;
  title: string;
  position: number;
  type: 'SECTION' | 'LIST_ITEM';
  itemText?: string;
  complete?: boolean;
  parentId?: number | null;
  todoListId: number;
  parentTitle?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number;
  updatedBy?: number;
  subItems?: ListItem[];
}

// --- Props ---
interface TodoListProps {
  id: string; //Todo List ID
  itemId: string; //List Item ID
}

const ListItemDetail = (props: TodoListProps) => {
  const [listItem, setListItem] = useState<ListItem | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState<boolean>(false);

  // Form state for editing (only title, itemText, and complete are editable)
  const [editTitle, setEditTitle] = useState('');
  const [editItemText, setEditItemText] = useState('');
  const [editComplete, setEditComplete] = useState(false);
  const [editPosition, setEditPosition] = useState(1);

  const fetchListItem = async (itemId: number) => {
    if (!itemId) return;

    console.warn('fetchListItem start');

    try {
      setLoading(true);
      setError(null);
      const response = await axios.get<ListItem>(`/api/list-items/${itemId}`);
      console.warn('Retrieved data: ', response.data);
      setListItem(response.data);

      // Initialize edit form with current values (but position is not editable)
      setEditTitle(response.data.title || '');
      setEditItemText(response.data.itemText || '');
      setEditComplete(response.data.complete || false);
      setEditPosition(response.data.position);
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
    console.warn('fetchListItem end');
  };

  useEffect(() => {
    fetchListItem(Number(props.itemId));
  }, [props.itemId]);

  let editing = isEditing;
  const setEditing = function (newValue: boolean) {
    editing = newValue;
    setIsEditing(newValue);
  };

  // Handle saving changes via PUT request
  const handleSave = async () => {
    try {
      if (listItem == null) {
        setError('Failed to update null list item.');
        return;
      }

      console.warn('handleSave');

      setEditing(false);

      const payload: Partial<ListItem> = {
        id: listItem?.id,
        todoListId: listItem?.todoListId,
        type: listItem?.type,
        title: editTitle.trim(),
        itemText: editItemText.trim() || undefined,
        complete: editComplete,
        position: editPosition,
      };

      // Only include itemText if type is LIST_ITEM and it's provided
      if (listItem?.type === 'LIST_ITEM' && editItemText.trim()) {
        payload.itemText = editItemText.trim();
      }

      await axios.put(`/api/list-items/${listItem.id}`, payload);

      // Refetch the list item from the API to get the updated state
      fetchListItem(listItem.id);

      setError(null);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response) {
        setError(`Failed to update list item: ${err.response.data?.message ?? err.message}`);
      } else {
        setError(
          `Failed to update list item: ${err instanceof Error ? err.message : 'Unknown error'}`
        );
      }
      setEditing(true); // Re-enable editing on failure
    }
  };

  const toggleCompleted = async (itemId?: number) => {
    if (listItem == null) {
      return;
    }

    // Otherwise, toggle the main list item's completion
    await axios.put(`/api/list-items/${itemId}/toggle-completion`);
    fetchListItem(listItem.id);
  };

  const handleDelete = async () => {
    if (!listItem) {
      return;
    }

    try {
      await axios.delete(`/api/list-items/${listItem.id}`);

      // On success, navigate back to the todo list
      const parentUrl = listItem.parentTitle ? `/todo/${listItem.todoListId}` : '/';
      window.location.href = parentUrl;
    } catch (err) {
      if (axios.isAxiosError(err) && err.response) {
        setError(`Failed to delete list item: ${err.response.data?.message ?? err.message}`);
      } else {
        setError(
          `Failed to delete list item: ${err instanceof Error ? err.message : 'Unknown error'}`
        );
      }
    }
  };

  // Handle canceling edit (reset form to current state)
  const handleCancel = () => {
    console.warn('handleCancel');
    if (listItem) {
      setEditTitle(listItem.title || '');
      setEditItemText(listItem.itemText || '');
      setEditComplete(listItem.complete || false);
      setEditPosition(listItem.position);
    }
    setEditing(false);
  };

  // Start editing mode when clicking on the title field
  const startEdit = () => {
    if (editing) {
      return;
    }
    console.warn('startEdit');
    if (listItem) {
      setEditTitle(listItem.title || '');
      setEditItemText(listItem.itemText || '');
      setEditComplete(listItem.complete || false);
      setEditPosition(listItem.position);

      //Always set parentId,
    }
    //Always set listItemType

    setEditing(true);
  };

  const renderSubItems = (items: ListItem[], depth: number) => {
    return (
      <ul style={{ paddingLeft: `${depth * 20}px`, listStyle: 'none' }}>
        {items.map((item) => (
          <li key={item.id} style={{ marginBottom: '10px' }}>
            {item.type === 'SECTION' ? (
              <h3 className="section-title">{item.title}</h3>
            ) : (
              <div className="todo-item-content">
                <input
                  type="checkbox"
                  checked={item.complete ?? false}
                  onChange={() => toggleCompleted(item.id)}
                />
                <span className="todo-title">{item.title}</span>
                {item.itemText && <p className="item-text">{item.itemText}</p>}
              </div>
            )}
            {item.subItems && item.subItems.length > 0 && renderSubItems(item.subItems, depth + 1)}
          </li>
        ))}
      </ul>
    );
  };

  if (listItem == null) {
    return null;
  }
  return (
    <div>
      <div className="p-4">
        {/* <RouteDisplay /> */}
        <div className="mb-4">
          {listItem.parentId ? (
            <Link
              to={`/todo/${listItem.todoListId}/item/${listItem.parentId}`}
              className="text-blue-600 hover:underline"
            >
              ← Back to Parent Item ({listItem.parentTitle})
            </Link>
          ) : (
            <Link to="/" className="text-blue-600 hover:underline">
              ← Back to All Lists
            </Link>
          )}
        </div>

        {/* Link to create a sub‑item under this item */}
        <div className="mb-4">
          <Link
            to={`/todo/${listItem.todoListId}/create-list-item?parent=${listItem.id}`}
            className="btn-primary"
          >
            Create Sub‑Item
          </Link>
          <button className="btn-danger" onClick={handleDelete}>
            Delete this item
          </button>
        </div>
      </div>

      <div className="border p-6 rounded-lg bg-card">
        <h1 className="text-2xl font-bold mb-4" onClick={startEdit}>
          {listItem.type === 'SECTION' ? 'Section' : 'List Item'}:
          {!isEditing ? (
            listItem.title
          ) : (
            <>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave();
                }}
                className="border p-2 rounded"
              />{' '}
            </>
          )}
        </h1>
        {isEditing && (
          <div className="space-y-2">
            <p>
              <strong>Complete:</strong>{' '}
              {listItem.type !== 'SECTION' && (
                <input
                  type="checkbox"
                  checked={editComplete}
                  onChange={(e) => setEditComplete(e.target.checked)}
                />
              )}
            </p>
            {listItem.type === 'LIST_ITEM' && (
              <div className="flex gap-4 items-start">
                <div className="flex items-center gap-2 flex-1">
                  <strong>Text:</strong>{' '}
                  <input
                    type="text"
                    value={editItemText}
                    onChange={(e) => setEditItemText(e.target.value)}
                    placeholder="Enter item text (optional)"
                    className="border p-2 rounded flex-1"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {!isEditing && (
          <div className="space-y-2">
            {listItem.type !== 'SECTION' && listItem.complete !== undefined && (
              <p>
                <strong>Complete:</strong>
                <input
                  type="checkbox"
                  checked={editComplete}
                  onChange={() => toggleCompleted(listItem.id)}
                />
              </p>
            )}
            <p>
              <strong>Text:</strong>
              <span onClick={startEdit}>{listItem.itemText ? listItem.itemText : 'None'}</span>
            </p>
            <p>
              <strong>List ID:</strong> {listItem.todoListId}
            </p>
            <p>
              <strong>Parent Item ID:</strong> {listItem.parentId ?? 'None'}
            </p>
          </div>
        )}

        {isEditing && (
          <>
            <button className="btn-primary" onClick={handleSave}>
              Save
            </button>
            <button className="btn-cancel" onClick={handleCancel}>
              Cancel
            </button>
          </>
        )}
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Sub-items</h2>
        {listItem.subItems && listItem.subItems.length > 0 ? (
          renderSubItems(listItem.subItems, 0)
        ) : (
          <p className="text-gray-500">No sub-items.</p>
        )}
      </div>

      <style>{`
        .section-title {
          font-weight: bold;
          margin-bottom: 5px;
        }
        .todo-item-content {
          display: flex;
          align-items: center;
          width: 100%;
        }
        .todo-checkbox {
          margin-right: 10px;
        }
        .todo-title {
          flex-grow: 1;
        }
        .item-text {
          margin: 0;
          font-size: 0.9em;
          color: var(--text);
          opacity: 0.8;
        }
      `}</style>
    </div>
  );
};

export default ListItemDetail;
