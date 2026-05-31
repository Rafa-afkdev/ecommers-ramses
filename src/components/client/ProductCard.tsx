"use client";

import useCartStore from "@/stores/cartStore";
import { ProductType } from "@/types";
import { ShoppingBag, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "react-toastify";

const ProductCard = ({ product }: { product: ProductType }) => {
  const [productTypes, setProductTypes] = useState({
    size: product.sizes[0],
    color: product.colors[0],
  });

  const { addToCart } = useCartStore();

  const handleProductType = ({
    type,
    value,
  }: {
    type: "size" | "color";
    value: string;
  }) => {
    setProductTypes((prev) => ({
      ...prev,
      [type]: value,
    }));
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault(); // Prevent navigating to detail page when clicking button
    addToCart({
      ...product,
      quantity: 1,
      selectedSize: productTypes.size,
      selectedColor: productTypes.color,
    });
    toast.success(`${product.name} added to cart!`);
  };

  // Generate a custom badge based on product attributes
  const getBadge = () => {
    if (product.price > 60) return { text: "Premium", className: "bg-amber-500 text-white" };
    if (product.colors.length > 2) return { text: "Multi-color", className: "bg-teal-500 text-white" };
    return { text: "New", className: "bg-slate-900 text-white" };
  };

  const badge = getBadge();

  return (
    <div className="group border border-slate-100 hover:border-slate-200/60 rounded-2xl bg-white overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col h-full relative">
      
      {/* BADGE */}
      <span className={`absolute top-4 left-4 z-10 text-[10px] uppercase font-bold tracking-widest px-2.5 py-1 rounded-full shadow-sm ${badge.className}`}>
        {badge.text}
      </span>

      {/* IMAGE */}
      <Link href={`/products/${product.id}`} className="relative aspect-[3/4] bg-slate-50 block overflow-hidden">
        <Image
          src={product.images[productTypes.color] || "/featured.png"}
          alt={product.name}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
        />
        {/* Subtle hover overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/[0.02] transition-colors duration-300" />
      </Link>

      {/* PRODUCT DETAIL */}
      <div className="flex flex-col flex-grow gap-4.5 p-5">
        <div className="space-y-1.5">
          <Link href={`/products/${product.id}`} className="block">
            <h1 className="font-bold text-slate-800 text-base line-clamp-1 group-hover:text-slate-900 transition-colors">
              {product.name}
            </h1>
          </Link>
          <p className="text-xs text-gray-500 line-clamp-2 min-h-[32px] leading-relaxed">
            {product.shortDescription}
          </p>
        </div>

        {/* INTERACTIVE SELECTIONS */}
        <div className="space-y-3.5 border-t border-slate-50 pt-3.5 flex-grow">
          {/* SIZES */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Available Sizes</span>
            <div className="flex flex-wrap gap-1.5">
              {product.sizes.map((size) => (
                <button
                  type="button"
                  key={size}
                  onClick={() => handleProductType({ type: "size", value: size })}
                  className={`min-w-[28px] h-7 px-2 flex items-center justify-center rounded-lg text-xs font-semibold uppercase border transition-all cursor-pointer ${
                    productTypes.size === size
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {/* COLORS */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Colors</span>
            <div className="flex items-center gap-2">
              {product.colors.map((color) => (
                <button
                  type="button"
                  className={`cursor-pointer border rounded-full p-[2px] transition-all ${
                    productTypes.color === color
                      ? "border-slate-800 scale-110 shadow-sm"
                      : "border-transparent hover:scale-105"
                  }`}
                  key={color}
                  onClick={() => handleProductType({ type: "color", value: color })}
                >
                  <div
                    className="w-3.5 h-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: color }}
                    title={color}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* PRICE AND ADD TO CART BUTTON */}
        <div className="flex items-center justify-between border-t border-slate-50 pt-4 mt-auto">
          <div className="flex flex-col">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Price</span>
            <p className="font-extrabold text-slate-900 text-lg">${product.price.toFixed(2)}</p>
          </div>
          <button
            onClick={handleAddToCart}
            className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-3.5 py-2.5 rounded-xl transition-all duration-300 flex items-center gap-1.5 shadow-md shadow-slate-900/10 cursor-pointer active:scale-95"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Add to Bag
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
