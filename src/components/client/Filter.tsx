"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const Filter = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const handleFilter = (value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("sort", value);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const currentSort = searchParams.get("sort") || "newest";

  return (
    <div className="flex items-center justify-end gap-3 text-sm my-6">
      <span className="font-semibold text-slate-500">Sort by:</span>
      <Select onValueChange={handleFilter} defaultValue={currentSort}>
        <SelectTrigger className="w-[180px] bg-white border-slate-200 hover:border-slate-300 rounded-xl shadow-sm h-9 text-slate-700 font-medium cursor-pointer">
          <SelectValue placeholder="Sort order" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="newest" className="cursor-pointer">Newest</SelectItem>
          <SelectItem value="oldest" className="cursor-pointer">Oldest</SelectItem>
          <SelectItem value="asc" className="cursor-pointer">Price: Low to High</SelectItem>
          <SelectItem value="desc" className="cursor-pointer">Price: High to Low</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
};

export default Filter;
