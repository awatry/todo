import { useEffect, useState, ReactNode } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router';

// --- Type Definitions ---

/** Represents a single task or section item in the todo list. */
export interface TodoItem {
  id: number;
  type: 'SECTION' | 'LIST_ITEM';
  title: string;
  complete?: boolean /* Relevant for LIST_ITEM items */;
  itemText?: string /* Relevant for LIST_ITEM items */;
  parentId?: number;
  subItems?: TodoItem[];
}

/** Represents the entire todo list structure. */
export interface TodoListData {
  id: number;
  title: string;
  topLevelItems: TodoItem[];
}

// --- Props ---
interface TodoListProps {
  id: string;
}

const TodoList = (props: TodoListProps) => {
  const navigate = useNavigate();

  // --- Reactive State ---
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [tempTitle, setTempTitle] = useState<string>('');
  const [todoList, setTodoList] = useState<TodoListData | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // --- Lifecycle Hooks ---
  useEffect(() => {
    setTempTitle('');
    if (props.id) {
      // Fetch initial data using prop ID
      axios
        .get<TodoListData>(`/api/todo-lists/${props.id}`)
        .then((response) => {
          setTodoList(response.data);
        })
        .catch((error) => {
          if (error instanceof Error) {
            console.error('Error fetching todo list:', error);
          }
        });
    }
  }, [props.id]);

  const handleToggleCompletion = async (itemId: number) => {
    if (!todoList) return;

    // Optimistically update the local state
    const updatedItemIndex = todoList.topLevelItems.findIndex((item) => item.id === itemId);
    if (updatedItemIndex === -1) return;

    const updatedTopLevelItems = [...todoList.topLevelItems];
    updatedTopLevelItems[updatedItemIndex].complete =
      !todoList.topLevelItems[updatedItemIndex].complete;

    setTodoList({ ...todoList, topLevelItems: updatedTopLevelItems });

    try {
      await axios.put(`/api/list-items/${itemId}/toggle-completion`);
    } catch (error) {
      console.error('Error toggling completion:', error);
      // On error, we could re-fetch to revert, but for simplicity we leave it in the optimistic state
    }
  };

  // --- Methods ---
  const startEdit = () => {
    setIsEditing(true);
    if (todoList) {
      setTempTitle(todoList.title);
    }
  };

  const saveTitle = async () => {
    if (!todoList) return;

    // Optimistically update the local state
    const updatedList = { ...todoList, title: tempTitle };
    setTodoList(updatedList);

    try {
      // Attempt to update the backend
      await axios.put<TodoListData>(`/api/todo-lists/${props.id}`, updatedList);

      // Re-fetch or explicitly update local state to ensure consistency after API call
      const response = await axios.get<TodoListData>(`/api/todo-lists/${props.id}`);
      setTodoList(response.data);

      setIsEditing(false);
    } catch (error) {
      console.error('Error saving todo list:', error);
    }
  };

  const cancelEdit = () => {
    setIsEditing(false);
    // Reset temp title to the current state of the todoList title
    if (todoList) {
      setTempTitle(todoList.title);
    }
  };

  const renderItem = (item: TodoItem): ReactNode => {
    return (
      <li key={item.id} className="todo-item">
        {item.type === 'SECTION' ? (
          <h3 className="section-title">
            {/*
            TODO: Should sections be links?
            Need to at least be able to create items within.
            */}
            <Link to={`/todo/${props.id}/item/${item.id}`} className="todo-title">
              {item.title}
            </Link>
          </h3>
        ) : (
          <div className="todo-item-content">
            <input
              type="checkbox"
              checked={item.complete}
              onChange={() => handleToggleCompletion(item.id)}
              className="todo-checkbox"
            />
            <Link to={`/todo/${props.id}/item/${item.id}`} className="todo-title">
              {item.title}
            </Link>
          </div>
        )}
      </li>
    );
  };

  const handleDelete = async () => {
    if (!todoList) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete the todo list "${todoList.title}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      await axios.delete(`/api/todo-lists/${props.id}`);
      // Deleted successfully — navigate back to the parent route
      navigate('/');
    } catch (error) {
      console.error('Error deleting todo list:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  // --- Render ---
  if (!todoList) {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <div>
        {!isEditing ? (
          <>
            <h1 onClick={startEdit} className="component-title">
              List: {todoList.title}
            </h1>
          </>
        ) : (
          <>
            <h1 className="component-title">
              List:
              <input
                type="text"
                value={tempTitle}
                onChange={(e) => setTempTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveTitle();
                }}
                onBlur={saveTitle}
              />{' '}
            </h1>
            <button className="btn-primary" onClick={saveTitle}>
              Save
            </button>
            <button className="btn-cancel" onClick={cancelEdit}>
              Cancel
            </button>
          </>
        )}
      </div>

      {todoList.topLevelItems && (
        <ul className="todo-list-items">
          {todoList.topLevelItems.map((topLevelItem) => renderItem(topLevelItem))}
        </ul>
      )}

      <div style={{ marginTop: '20px' }}>
        <button
          className="btn-primary"
          onClick={() => navigate(`/todo/${props.id}/create-list-item`)}
        >
          Create New List Item
        </button>{' '}
        <button className="btn-danger" onClick={handleDelete} disabled={isDeleting}>
          {isDeleting ? 'Deleting...' : 'Delete'}
        </button>
      </div>

      <style>{`
        .component-title {
          margin-bottom: 20px;
        }
        .todo-list-items {
          list-style: none;
          padding: 0;
        }
        .todo-item {
          display: flex;
          align-items: center;
          margin-bottom: 10px;
          padding: 8px;
          border-radius: 6px;
          border: 1px solid var(--border);
        }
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

export default TodoList;
