import { useState, useEffect } from "react";

export type CartItem = {
  productId: string;
  variantId?: string | null | undefined;
  name: string;
  variantTitle?: string | null | undefined;
  price: number;
  quantity: number;
  imageUrl?: string | null | undefined;
  maxStock: number;
};

const CART_KEY = "smartstationery_cart";

export function getStoredCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveStoredCart(cart: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    window.dispatchEvent(new Event("cart-updated"));
  } catch {
    // Ignore storage errors
  }
}

export function addToCart(item: Omit<CartItem, "quantity">, quantity = 1): void {
  const current = getStoredCart();
  const index = current.findIndex(
    (it) => it.productId === item.productId && (it.variantId || null) === (item.variantId || null),
  );

  if (index >= 0 && current[index]) {
    const existing = current[index]!;
    const newQty = Math.min(existing.maxStock, existing.quantity + quantity);
    current[index] = { ...existing, quantity: newQty };
  } else {
    current.push({ ...item, quantity: Math.min(item.maxStock, quantity) });
  }

  saveStoredCart(current);
}

export function updateCartQuantity(productId: string, variantId: string | null | undefined, quantity: number): void {
  const current = getStoredCart();
  const index = current.findIndex(
    (it) => it.productId === productId && (it.variantId || null) === (variantId || null),
  );

  if (index >= 0 && current[index]) {
    if (quantity <= 0) {
      current.splice(index, 1);
    } else {
      const existing = current[index]!;
      current[index] = { ...existing, quantity: Math.min(existing.maxStock, quantity) };
    }
    saveStoredCart(current);
  }
}

export function clearCart(): void {
  saveStoredCart([]);
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    setItems(getStoredCart());
    const onUpdate = () => setItems(getStoredCart());
    window.addEventListener("cart-updated", onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener("cart-updated", onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, []);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return {
    items,
    totalCount,
    totalPrice,
    add: addToCart,
    updateQuantity: updateCartQuantity,
    clear: clearCart,
  };
}
