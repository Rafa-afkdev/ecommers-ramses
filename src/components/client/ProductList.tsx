"use client";

import { useEffect, useState } from "react";
import { ProductsType } from "@/types";
import Categories from "./Categories";
import ProductCard from "./ProductCard";
import Link from "next/link";
import Filter from "./Filter";
import { getCollection, addDocument } from "@/lib/firebase";
import { Loader2 } from "lucide-react";

const defaultMockProducts = [
  {
    name: "Adidas CoreFit T-Shirt",
    category: "T-shirts",
    shortDescription: "Lorem ipsum dolor sit amet",
    description: "Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit.",
    price: 39.9,
    sizes: ["s", "m", "l", "xl", "xxl"],
    colors: ["gray", "purple", "green"],
    images: {
      gray: "/products/1g.png",
      purple: "/products/1p.png",
      green: "/products/1gr.png",
    },
  },
  {
    name: "Puma Ultra Warm Zip",
    category: "Jackets",
    shortDescription: "Lorem ipsum dolor sit amet",
    description: "Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit.",
    price: 59.9,
    sizes: ["s", "m", "l", "xl"],
    colors: ["gray", "green"],
    images: { gray: "/products/2g.png", green: "/products/2gr.png" },
  },
  {
    name: "Nike Air Essentials Pullover",
    category: "Jackets",
    shortDescription: "Lorem ipsum dolor sit amet",
    description: "Lorem ipsum dolor sit amet.",
    price: 69.9,
    sizes: ["s", "m", "l"],
    colors: ["green", "blue", "black"],
    images: {
      green: "/products/3gr.png",
      blue: "/products/3b.png",
      black: "/products/3bl.png",
    },
  },
  {
    name: "Nike Dri Flex T-Shirt",
    category: "T-shirts",
    shortDescription: "Lorem ipsum dolor sit amet",
    description: "Lorem ipsum dolor sit.",
    price: 29.9,
    sizes: ["s", "m", "l"],
    colors: ["white", "pink"],
    images: { white: "/products/4w.png", pink: "/products/4p.png" },
  },
  {
    name: "Under Armour StormFleece",
    category: "Jackets",
    shortDescription: "Lorem ipsum dolor sit amet",
    description: "Lorem ipsum dolor sit amet.",
    price: 49.9,
    sizes: ["s", "m", "l"],
    colors: ["red", "orange", "black"],
    images: {
      red: "/products/5r.png",
      orange: "/products/5o.png",
      black: "/products/5bl.png",
    },
  },
  {
    name: "Nike Air Max 270",
    category: "Shoes",
    shortDescription: "Lorem ipsum dolor sit amet",
    description: "Lorem ipsum dolor sit.",
    price: 59.9,
    sizes: ["40", "42", "43", "44"],
    colors: ["gray", "white"],
    images: { gray: "/products/6g.png", white: "/products/6w.png" },
  },
  {
    name: "Nike Ultraboost Pulse",
    category: "Shoes",
    shortDescription: "Lorem ipsum dolor sit amet",
    description: "Lorem ipsum dolor sit amet.",
    price: 69.9,
    sizes: ["40", "42", "43"],
    colors: ["gray", "pink"],
    images: { gray: "/products/7g.png", pink: "/products/7p.png" },
  },
  {
    name: "Levi’s Classic Denim",
    category: "Accessories",
    shortDescription: "Lorem ipsum dolor sit amet",
    description: "Lorem ipsum dolor sit amet.",
    price: 59.9,
    sizes: ["s", "m", "l"],
    colors: ["blue", "green"],
    images: { blue: "/products/8b.png", green: "/products/8gr.png" },
  },
];

const ProductList = ({ category, params }: { category: string, params: "homepage" | "products" }) => {
  const [products, setProducts] = useState<ProductsType>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        setIsLoading(true);
        let list: any = await getCollection("products");

        // Seed DB if it's empty
        if (!list || list.length === 0) {
          console.log("Seeding default products to Firestore...");
          for (const item of defaultMockProducts) {
            await addDocument("products", item);
          }
          list = await getCollection("products");
        }

        // Apply category filter client-side for ease
        if (category && category !== "all") {
          list = list.filter(
            (p: any) => p.category?.toLowerCase() === category.toLowerCase()
          );
        }

        setProducts(list);
      } catch (err) {
        console.error("Failed to load products from Firestore", err);
      } finally {
        setIsLoading(false);
      }
    };

    loadProducts();
  }, [category]);

  return (
    <div className="w-full">
      <Categories />
      {params === "products" && <Filter />}
      
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <Loader2 className="w-8 h-8 text-slate-800 animate-spin" />
          <p className="text-sm text-gray-500 font-medium">Loading products...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-gray-500">No products found in this category.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-12">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {params === "homepage" && (
        <Link
          href={category ? `/products/?category=${category}` : "/products"}
          className="flex justify-end mt-8 underline text-sm text-gray-500 hover:text-black font-medium transition-colors"
        >
          View all products
        </Link>
      )}
    </div>
  );
};

export default ProductList;
