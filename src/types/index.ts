export type FridgeUnit = "ml" | "L" | "g" | "kg" | "un";

export type FridgeCategory =
  | "meats"
  | "vegetables"
  | "drinks"
  | "dairy"
  | "fruits"
  | "grains"
  | "frozen"
  | "condiments"
  | "other";

export const CATEGORIES: Record<
  FridgeCategory,
  { label: string; emoji: string; units: FridgeUnit[] }
> = {
  meats: { label: "Carnes", emoji: "🥩", units: ["g", "kg", "un"] },
  vegetables: { label: "Verduras", emoji: "🥦", units: ["g", "kg", "un"] },
  drinks: { label: "Bebidas", emoji: "🥤", units: ["ml", "L", "un"] },
  dairy: {
    label: "Laticínios",
    emoji: "🥛",
    units: ["ml", "L", "g", "kg", "un"],
  },
  fruits: { label: "Frutas", emoji: "🍎", units: ["g", "kg", "un"] },
  grains: { label: "Grãos", emoji: "🌾", units: ["g", "kg", "un"] },
  frozen: { label: "Congelados", emoji: "🧊", units: ["g", "kg", "un"] },
  condiments: {
    label: "Temperos",
    emoji: "🧂",
    units: ["g", "kg", "ml", "un"],
  },
  other: { label: "Outros", emoji: "📦", units: ["un", "g", "kg", "ml", "L"] },
};

export const UNITS: FridgeUnit[] = ["ml", "L", "g", "kg", "un"];

export interface FridgeItem {
  id: string;
  name: string;
  category: FridgeCategory;
  quantity: number;
  unit: FridgeUnit;
  expiresAt: string | null;
  addedBy: string;
  createdAt: any;
}

export interface ShoppingItem {
  id: string;
  name: string;
  category: FridgeCategory;
  checked: boolean;
  store: string | null;
  addedBy: string;
  createdAt: any;
}
