export interface Category {
  id: number;
  name: string;
  active: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: Category | null;
  lastPrice: number | null;
  saleType?: "UNIT" | "WEIGHT";
  active: boolean;
}

export type ShoppingListStatus = "PLANNING" | "SHOPPING" | "FINISHED";

export interface ShoppingList {
  id: string;
  name: string;
  status: ShoppingListStatus;
  createDate: string;
}

/** O backend devolve `checked`, mas o PUT espera `isChecked`. */
export interface ListProduct {
  id: string;
  product: Product;
  saleType?: "UNIT" | "WEIGHT";
  plannedQuantity: number;
  currentPrice: number | null;
  actualQuantity: number | null;
  basePrice: number | null;
  checked: boolean;
}

export interface DeletedResponse {
  deleted?: boolean;
  message?: string;
}
