import { request } from "./api";
import type { DeletedResponse, Product } from "./types";

export function getFavorites(signal?: AbortSignal): Promise<Product[]> {
  return request<Product[]>("/favorites", { signal });
}

export function addFavorite(productId: string): Promise<Product> {
  return request<Product>(`/favorites/${productId}`, { method: "POST" });
}

export function removeFavorite(productId: string): Promise<DeletedResponse> {
  return request<DeletedResponse>(`/favorites/${productId}`, {
    method: "DELETE",
  });
}
