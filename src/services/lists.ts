import { buildQuery, request } from "./api";
import type {
  DeletedResponse,
  ShoppingList,
  ShoppingListStatus,
} from "./types";

// A API devolve `createdAt`; o app usa `createDate`.
type ListResponse = Omit<ShoppingList, "createDate"> & {
  createdAt?: string;
  createDate?: string;
};

const normalizeList = (list: ListResponse): ShoppingList => ({
  ...list,
  createDate: list.createdAt ?? list.createDate ?? new Date().toISOString(),
});

export async function getLists(
  status?: ShoppingListStatus,
  signal?: AbortSignal,
): Promise<ShoppingList[]> {
  const lists = await request<ListResponse[]>(
    `/lists${buildQuery({ status })}`,
    { signal },
  );
  return lists.map(normalizeList);
}

export async function getListById(
  id: string,
  signal?: AbortSignal,
): Promise<ShoppingList> {
  return normalizeList(
    await request<ListResponse>(`/lists/${id}`, { signal }),
  );
}

export interface CreateListInput {
  name: string;
  emoji?: string | null;
  plannedDate?: string | null;
}

export function createList(name: string): Promise<ShoppingList> {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  const plannedDate = `${year}-${month}-${day}`;

  return request<ShoppingList>("/lists", {
    method: "POST",
    body: {
      name,
      plannedDate, // Envia também a data formatada em LocalDate (YYYY-MM-DD)
    },
  });
}

export function updateListStatus(
  id: string,
  status: ShoppingListStatus,
): Promise<ShoppingList> {
  return request<ShoppingList>(`/lists/${id}/status${buildQuery({ status })}`, {
    method: "PATCH",
  });
}

export async function updateListName(
  id: string,
  name: string,
): Promise<ShoppingList> {
  return normalizeList(
    await request<ListResponse>(`/lists/${id}/name`, {
      method: "PATCH",
      body: { name },
    }),
  );
}

export function duplicateLastList(): Promise<ShoppingList> {
  return request<ShoppingList>("/lists/duplicate-last", { method: "POST" });
}

export function deleteList(id: string): Promise<DeletedResponse> {
  return request<DeletedResponse>(`/lists/${id}`, { method: "DELETE" });
}
