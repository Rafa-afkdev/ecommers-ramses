"use client";

import { useEffect, useState } from "react";
import { Product, columns } from "./columns";
import { DataTable } from "./data-table";
import { getCollection } from "@/lib/firebase";
import { Loader2 } from "lucide-react";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import AddProduct from "@/components/admin/AddProduct";

const ProductsPage = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProducts = async () => {
    try {
      setIsLoading(true);
      const data: any = await getCollection("products");
      setProducts(data || []);
    } catch (error) {
      console.error("Error fetching products from Firestore:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  return (
    <div className="space-y-4">
      <div className="mb-8 px-4 py-3 bg-secondary rounded-md flex items-center justify-between">
        <h1 className="font-semibold text-lg text-slate-800 dark:text-slate-100">All Products</h1>
        <Sheet>
          <SheetTrigger asChild>
            <Button className="cursor-pointer">Add Product</Button>
          </SheetTrigger>
          <AddProduct onSuccess={fetchProducts} />
        </Sheet>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <Loader2 className="w-8 h-8 text-slate-800 animate-spin" />
          <p className="text-sm text-gray-500 font-medium">Loading products...</p>
        </div>
      ) : (
        <DataTable columns={columns} data={products} />
      )}
    </div>
  );
};

export default ProductsPage;
