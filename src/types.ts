import { z } from "zod";

// ==========================================
// 1. PRODUCT & CATEGORY TYPES
// ==========================================

export type ProductType = {
  id: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  price: number;
  sizes: string[];
  colors: string[];
  images: Record<string, string>; // Maps color names to image URLs
  createdAt?: any; // Firebase serverTimestamp
};

export type ProductsType = ProductType[];

export type CategoryType = {
  id: string;
  name: string;
  slug: string;
  createdAt?: any;
};

export type CategoriesType = CategoryType[];

// ==========================================
// 2. USER & AUTHENTICATION TYPES
// ==========================================

export type UserRole = "admin" | "client";

export type UserType = {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  address?: string;
  city?: string;
  photoURL?: string;
  createdAt?: any;
};

export type UsersType = UserType[];

// ==========================================
// 3. ORDER & TRANSACTION TYPES
// ==========================================

export type OrderStatus = "pending" | "processing" | "success" | "failed";

export type OrderType = {
  id: string;
  amount: number;
  userId: string;
  userEmail?: string;
  userName?: string;
  status: OrderStatus;
  items?: CartItemsType;
  shippingAddress?: ShippingFormInputs;
  createdAt?: any;
};

export type OrdersType = OrderType[];

// ==========================================
// 4. CART TYPES
// ==========================================

export type CartItemType = ProductType & {
  quantity: number;
  selectedSize: string;
  selectedColor: string;
};

export type CartItemsType = CartItemType[];

// ==========================================
// 5. FORM SCHEMAS & INPUT TYPES
// ==========================================

// Shipping Address Validation
export const shippingFormSchema = z.object({
  name: z.string().min(1, "Name is required!"),
  email: z.string().email("Invalid email address!").min(1, "Email is required!"),
  phone: z
    .string()
    .min(7, "Phone number must be between 7 and 10 digits!")
    .max(10, "Phone number must be between 7 and 10 digits!")
    .regex(/^\d+$/, "Phone number must contain only numbers!"),
  address: z.string().min(1, "Address is required!"),
  city: z.string().min(1, "City is required!"),
});

export type ShippingFormInputs = z.infer<typeof shippingFormSchema>;

// Payment Form Validation
export const paymentFormSchema = z.object({
  cardHolder: z.string().min(1, "Card holder is required!"),
  cardNumber: z
    .string()
    .min(16, "Card Number must be exactly 16 digits!")
    .max(16, "Card Number must be exactly 16 digits!")
    .regex(/^\d+$/, "Card Number must contain only numbers!"),
  expirationDate: z
    .string()
    .regex(
      /^(0[1-9]|1[0-2])\/\d{2}$/,
      "Expiration date must be in MM/YY format!"
    ),
  cvv: z
    .string()
    .min(3, "CVV must be exactly 3 digits!")
    .max(3, "CVV must be exactly 3 digits!")
    .regex(/^\d+$/, "CVV must contain only numbers!"),
});

export type PaymentFormInputs = z.infer<typeof paymentFormSchema>;

// ==========================================
// 6. STORE TYPES (ZUSTAND STATE MANAGEMENT)
// ==========================================

export type CartStoreStateType = {
  cart: CartItemsType;
  hasHydrated: boolean;
};

export type CartStoreActionsType = {
  addToCart: (product: CartItemType) => void;
  removeFromCart: (product: CartItemType) => void;
  clearCart: () => void;
};
