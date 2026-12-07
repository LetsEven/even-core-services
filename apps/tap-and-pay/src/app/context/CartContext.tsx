"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useParams } from "next/navigation";
import { useAuth } from "./AuthContext";
import { cartApi } from "../services/cart.service";
import type { CartCustomField, CartLine } from "../types/menu";

interface AddInput {
  menuItemId: number;
  quantity: number;
  customFields: CartCustomField[];
  extraPrice: number;
  price: number;
  specialInstructions?: string | null;
}

interface CartContextType {
  items: CartLine[];
  totalAmount: number;
  totalItems: number;
  isLoading: boolean;
  refresh: () => Promise<void>;
  addItem: (input: AddInput) => Promise<boolean>;
  setQuantity: (cartItemId: string, quantity: number) => Promise<void>;
  clear: () => Promise<void>;
  hasLoaded: boolean;
  orderNotes: string;
  setOrderNotes: (notes: string) => void;
  updateOrderNotes: (notes: string) => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const params = useParams();
  const { user, isLoading: authLoading } = useAuth();
  const [items, setItems] = useState<CartLine[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [orderNotes, setOrderNotes] = useState("");

  const restaurantId = parseInt(String(params?.restaurantId ?? ""), 10);
  const branchNumber = parseInt(String(params?.branchNumber ?? ""), 10);
  const ready = !authLoading && !Number.isNaN(restaurantId) && !Number.isNaN(branchNumber);

  useEffect(() => {
    if (ready) cartApi.setContext(user?.id ?? null, restaurantId, branchNumber);
  }, [ready, user?.id, restaurantId, branchNumber]);

  const refresh = useCallback(async () => {
    if (!ready) return;
    cartApi.setContext(user?.id ?? null, restaurantId, branchNumber);
    setIsLoading(true);
    try {
      const cart = await cartApi.getCart();
      setItems(cart.items);
      setTotalAmount(cart.totalAmount);
      setOrderNotes(cart.orderNotes);
    } finally {
      setIsLoading(false);
      setHasLoaded(true);
    }
  }, [ready, user?.id, restaurantId, branchNumber]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addItem = useCallback(
    async (input: AddInput) => {
      const res = await cartApi.addToCart(input);
      await refresh();
      return res.success;
    },
    [refresh],
  );

  const setQuantity = useCallback(
    async (cartItemId: string, quantity: number) => {
      if (quantity <= 0) await cartApi.removeItem(cartItemId);
      else await cartApi.updateQuantity(cartItemId, quantity);
      await refresh();
    },
    [refresh],
  );

  const clear = useCallback(async () => {
    await cartApi.clear();
    setItems([]);
    setTotalAmount(0);
    setOrderNotes("");
  }, []);

  const updateOrderNotes = useCallback(async (notes: string) => {
    await cartApi.updateOrderNotes(notes.trim() || null);
  }, []);

  const value = useMemo(
    () => ({
      items,
      totalAmount,
      totalItems: items.reduce((n, i) => n + i.quantity, 0),
      isLoading,
      refresh,
      addItem,
      setQuantity,
      clear,
      hasLoaded,
      orderNotes,
      setOrderNotes,
      updateOrderNotes,
    }),
    [items, totalAmount, isLoading, refresh, addItem, setQuantity, clear, hasLoaded, orderNotes, updateOrderNotes],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
