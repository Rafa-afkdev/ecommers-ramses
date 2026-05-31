"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { DataTable } from "@/components/admin/DataTable";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowUpDown, MoreHorizontal, Loader2, LayoutGrid, Plus } from "lucide-react";
import * as Icons from "lucide-react";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import AddCategory from "@/components/admin/AddCategory";

export type Category = {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  description?: string;
};

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState<Category | null>(null);

  const supabase = createClient();

  const fetchCategories = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from("categories")
        .select("id, name, slug, icon, description")
        .order("name", { ascending: true });

      if (error) throw error;
      setCategories(data || []);
    } catch (error) {
      console.error("Error fetching categories from Supabase:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("¿Estás seguro de que deseas eliminar esta categoría?")) return;
    try {
      const { error } = await supabase.from("categories").delete().eq("id", id);
      if (error) throw error;
      fetchCategories();
    } catch (err) {
      console.error("Error deleting category:", err);
    }
  };

  const handleBulkDelete = async (selectedRows: Category[]) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar ${selectedRows.length} categorías?`)) return;
    try {
      const ids = selectedRows.map((row) => row.id);
      const { error } = await supabase.from("categories").delete().in("id", ids);
      if (error) throw error;
      fetchCategories();
    } catch (err) {
      console.error("Error in bulk deleting categories:", err);
    }
  };

  const handleEditClick = (category: Category) => {
    setCategoryToEdit(category);
    setIsSheetOpen(true);
  };

  const handleCreateClick = () => {
    setCategoryToEdit(null);
    setIsSheetOpen(true);
  };

  const renderIcon = (iconName?: string) => {
    if (!iconName) return <LayoutGrid className="w-5 h-5" />;
    const IconComponent = (Icons as any)[iconName];
    if (IconComponent) {
      return <IconComponent className="w-5 h-5" />;
    }
    return <LayoutGrid className="w-5 h-5" />;
  };

  const columns: ColumnDef<Category>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          checked={row.getIsSelected()}
        />
      ),
    },
    {
      accessorKey: "icon",
      header: "Icono",
      cell: ({ row }) => {
        const category = row.original;
        return (
          <div className="w-9 h-9 rounded-lg bg-secondary flex items-center justify-center text-secondary-foreground border">
            {renderIcon(category.icon)}
          </div>
        );
      },
    },
    {
      accessorKey: "name",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="-ml-4 font-semibold"
          >
            Nombre
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
    },
    {
      accessorKey: "slug",
      header: "Slug",
    },
    {
      accessorKey: "description",
      header: "Descripción",
      cell: ({ row }) => {
        const desc = row.original.description;
        return <span className="text-muted-foreground truncate max-w-[200px] block">{desc || "—"}</span>;
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const category = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0 cursor-pointer">
                <span className="sr-only">Abrir menú</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Acciones</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => handleEditClick(category)} className="cursor-pointer">
                Editar Categoría
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => handleDelete(category.id)}
                className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
              >
                Eliminar Categoría
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 py-4">
      {/* HEADER SECTION */}
      <div className="px-6 py-4 bg-muted/40 border border-border rounded-xl flex items-center justify-between shadow-sm backdrop-blur-sm">
        <div>
          <h1 className="font-bold text-xl text-foreground flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-primary" />
            Categorías
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Organiza tus productos en categorías jerárquicas
          </p>
        </div>
        <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
          <SheetTrigger asChild>
            <Button onClick={handleCreateClick} className="cursor-pointer flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              Agregar Categoría
            </Button>
          </SheetTrigger>
          <AddCategory
            onSuccess={fetchCategories}
            categoryToEdit={categoryToEdit}
            setOpen={setIsSheetOpen}
          />
        </Sheet>
      </div>

      {/* TABLE SECTION */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground font-medium">Cargando categorías...</p>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={categories}
          onDeleteSelected={handleBulkDelete}
          deleteLabel="Eliminar categorías seleccionadas"
        />
      )}
    </div>
  );
}
