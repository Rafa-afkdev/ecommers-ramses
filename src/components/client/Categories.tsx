"use client";

import { useEffect, useState } from "react";
import * as Icons from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

const Categories = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();
  const [dbCategories, setDbCategories] = useState<any[]>([]);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const { data, error } = await supabase
          .from("categories")
          .select("name, slug, icon")
          .eq("is_active", true)
          .order("name", { ascending: true });

        if (error) throw error;
        setDbCategories(data || []);
      } catch (err) {
        console.error("Error loading categories from Supabase:", err);
      }
    };

    fetchCategories();
  }, []);

  const selectedCategory = searchParams.get("category") || "all";

  const handleChange = (value: string | null) => {
    const params = new URLSearchParams(searchParams);
    params.set("category", value || "all");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const renderIcon = (iconName?: string) => {
    if (!iconName) return <Icons.LayoutGrid className="w-4 h-4" />;
    const IconComponent = (Icons as any)[iconName];
    if (IconComponent) {
      return <IconComponent className="w-4 h-4" />;
    }
    return <Icons.LayoutGrid className="w-4 h-4" />;
  };

  const allCategories = [
    {
      name: "All",
      slug: "all",
      icon: "ShoppingBasket",
    },
    ...dbCategories,
  ];

  return (
    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 py-4 mb-6 border-y border-slate-100">
      {allCategories.map((category) => {
        const isActive = category.slug === selectedCategory;
        return (
          <button
            type="button"
            key={category.slug}
            onClick={() => handleChange(category.slug)}
            className={`flex items-center justify-center gap-2 cursor-pointer px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all duration-300 active:scale-95 border select-none ${
              isActive
                ? "bg-slate-900 text-white border-slate-900 shadow-md shadow-slate-950/10 scale-[1.02]"
                : "bg-white text-slate-500 hover:text-slate-800 border-slate-200/80 hover:border-slate-300"
            }`}
          >
            {renderIcon(category.icon)}
            <span>{category.name}</span>
          </button>
        );
      })}
    </div>
  );
};

export default Categories;
