import { request } from "./api";
import type { DeletedResponse, ListProduct } from "./types";

type ListProductResponse = Omit<
  ListProduct,
  "checked" | "basePrice" | "currentPrice"
> & {
  checked?: boolean;
  isChecked?: boolean;
  checkedAt?: string | null;
  estimatedPrice?: number | null;
  actualPrice?: number | null;
  basePrice?: number | null;
  currentPrice?: number | null;
};

const normalize = (item: ListProductResponse): ListProduct => ({
  ...item,
  checked: item.isChecked ?? item.checked ?? (item.checkedAt != null),
  basePrice: item.estimatedPrice ?? item.basePrice ?? null,
  currentPrice: (item.actualPrice ?? 0) > 0 ? item.actualPrice! : (item.currentPrice ?? null),
});

export async function getListProducts(
  listId: string,
  signal?: AbortSignal,
): Promise<ListProduct[]> {
  const items = await request<ListProductResponse[]>(
    `/list-products/list/${listId}`,
    { signal },
  );
  return items.map(normalize);
}

export async function addListProduct(payload: {
  shoppingListId: string;
  productId: string;
  plannedQuantity: number;
  basePrice: number;
}): Promise<ListProduct> {
  return normalize(
    await request<ListProductResponse>("/list-products", {
      method: "POST",
      body: {
        listId: payload.shoppingListId,
        productId: payload.productId,
        plannedQuantity: payload.plannedQuantity,
        estimatedPrice: payload.basePrice,
      },
    }),
  );
}

export async function updateListProduct(
  id: string,
  payload: {
    plannedQuantity: number;
    actualQuantity?: number | null;
    currentPrice: number;
    isChecked: boolean;
    // No mercado o valor editado é o preço pago, não a estimativa.
    priceField?: "estimatedPrice" | "actualPrice";
  },
): Promise<ListProduct> {
  return normalize(
    await request<ListProductResponse>(`/list-products/${id}`, {
      method: "PUT",
      body: {
        plannedQuantity: payload.plannedQuantity,
        actualQuantity: payload.actualQuantity,
        [payload.priceField ?? "estimatedPrice"]: payload.currentPrice,
      },
    }),
  );
}

export async function toggleListProductCheck(id: string): Promise<ListProduct> {
  return normalize(
    await request<ListProductResponse>(`/list-products/${id}/toggle-check`, {
      method: "POST",
    }),
  );
}

export function deleteListProduct(id: string): Promise<DeletedResponse> {
  return request<DeletedResponse>(`/list-products/${id}`, { method: "DELETE" });
}
