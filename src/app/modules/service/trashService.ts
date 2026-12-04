// trashService.ts

export type ContentType = 'news' | 'quiz' | 'post' | 'poll' | 'reel' | 'ad'; // ✅ add 'ad'

export interface TrashItem {
  id: string;
  type: ContentType;
  data: any;
  deletedAt: string;
  deletedBy: string;
  hiddenForUsers?: string[]; // 🆕 usernames who have hidden this item from their view
}

const TRASH_STORAGE_KEY = 'app_trash';

export const getTrashItems = (): TrashItem[] => {
  const stored = localStorage.getItem(TRASH_STORAGE_KEY);
  return stored ? JSON.parse(stored) : [];
};

const saveTrashItems = (items: TrashItem[]) => {
  localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(items));
};

export const moveToTrash = (item: { id: string; type: ContentType; data: any }, username: string) => {
  const trash = getTrashItems();
  if (!trash.some(t => t.id === item.id && t.type === item.type)) {
    trash.push({
      id: item.id,
      type: item.type,
      data: item.data,
      deletedAt: new Date().toISOString(),
      deletedBy: username,
      hiddenForUsers: [], // initially empty
    });
    saveTrashItems(trash);
  }
};

export const restoreFromTrash = (id: string, type: ContentType): any | null => {
  const trash = getTrashItems();
  const index = trash.findIndex(t => t.id === id && t.type === type);
  if (index !== -1) {
    const item = trash[index];
    trash.splice(index, 1);
    saveTrashItems(trash);
    return item.data;
  }
  return null;
};

// 🆕 Hide from a specific user (does NOT remove from storage)
export const hideFromUser = (id: string, type: ContentType, username: string) => {
  const trash = getTrashItems();
  const item = trash.find(t => t.id === id && t.type === type);
  if (item) {
    if (!item.hiddenForUsers) item.hiddenForUsers = [];
    if (!item.hiddenForUsers.includes(username)) {
      item.hiddenForUsers.push(username);
      saveTrashItems(trash);
    }
  }
};

// ✅ Permanent delete – only admin should call this (removes from storage)
export const permanentDelete = (id: string, type: ContentType) => {
  const trash = getTrashItems();
  const updated = trash.filter(t => !(t.id === id && t.type === type));
  saveTrashItems(updated);
};

export const isInTrash = (id: string, type: ContentType): boolean => {
  return getTrashItems().some(t => t.id === id && t.type === type);
};
