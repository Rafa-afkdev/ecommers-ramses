"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../ui/form";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { Button } from "../ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { createClient } from "@/utils/supabase/client";
import { Loader2, Check, ChevronsUpDown, Search } from "lucide-react";
import * as Icons from "lucide-react";

const AVAILABLE_ICONS = [
  { name: "LayoutGrid", label: "Cuadrícula general" },
  { name: "Shirt", label: "Ropa / Camisetas" },
  { name: "Footprints", label: "Zapatos / Calzado" },
  { name: "Glasses", label: "Lentes / Óptica" },
  { name: "ShoppingBag", label: "Bolsos / Carteras" },
  { name: "ShoppingBasket", label: "Canasta de compras" },
  { name: "Droplet", label: "Perfumes / Líquidos" },
  { name: "Sparkles", label: "Belleza / Cuidado" },
  { name: "Watch", label: "Relojes / Accesorios" },
  { name: "Crown", label: "Joyas / Premium" },
  { name: "Gem", label: "Gemas / Joyería" },
  { name: "Headphones", label: "Audífonos / Audio" },
  { name: "Speaker", label: "Parlantes / Sonido" },
  { name: "Music", label: "Música" },
  { name: "Smartphone", label: "Teléfonos / Celulares" },
  { name: "Laptop", label: "Computadoras / Laptops" },
  { name: "Tv", label: "Televisión / Pantallas" },
  { name: "Gift", label: "Regalos / Sets" },
  { name: "Heart", label: "Favoritos / Amor" },
  { name: "Star", label: "Estrellas / Destacados" },
];

const formSchema = z.object({
  name: z.string().min(1, { message: "El nombre es obligatorio!" }),
  icon: z.string().optional(),
  description: z.string().optional(),
});

interface AddCategoryProps {
  onSuccess?: () => void;
  categoryToEdit?: {
    id: string;
    name: string;
    icon?: string;
    description?: string;
  } | null;
  setOpen?: (open: boolean) => void;
}

const AddCategory = ({ onSuccess, categoryToEdit, setOpen }: AddCategoryProps) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const supabase = createClient();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      icon: "LayoutGrid",
      description: "",
    },
  });

  // Cargar valores para editar
  useEffect(() => {
    if (categoryToEdit) {
      form.reset({
        name: categoryToEdit.name,
        icon: categoryToEdit.icon || "LayoutGrid",
        description: categoryToEdit.description || "",
      });
    } else {
      form.reset({
        name: "",
        icon: "LayoutGrid",
        description: "",
      });
    }
  }, [categoryToEdit, form]);

  const generateSlug = (text: string) => {
    return text
      .toString()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // remover acentos
      .replace(/\s+/g, "-") // reemplazar espacios con -
      .replace(/[^\w\-]+/g, "") // remover caracteres que no sean palabras
      .replace(/\-\-+/g, "-") // eliminar guiones repetidos
      .trim();
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
      const slug = generateSlug(values.name);
      const categoryData = {
        name: values.name,
        slug,
        icon: values.icon || "LayoutGrid",
        description: values.description || null,
        is_active: true,
      };

      if (categoryToEdit) {
        const { error } = await supabase
          .from("categories")
          .update(categoryData)
          .eq("id", categoryToEdit.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("categories")
          .insert([categoryData]);

        if (error) throw error;
      }

      form.reset();
      if (onSuccess) onSuccess();
      if (setOpen) setOpen(false);
    } catch (error) {
      console.error("Error saving category in Supabase:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderIcon = (iconName?: string) => {
    const defaultIcon = <Icons.LayoutGrid className="w-4 h-4 mr-2" />;
    if (!iconName) return defaultIcon;
    const IconComponent = (Icons as any)[iconName];
    if (IconComponent) {
      return <IconComponent className="w-4 h-4 mr-2" />;
    }
    return defaultIcon;
  };

  const filteredIcons = AVAILABLE_ICONS.filter(
    (icon) =>
      icon.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      icon.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <SheetContent className="w-[400px] sm:w-[540px]">
      <SheetHeader>
        <SheetTitle className="mb-4">
          {categoryToEdit ? "Editar Categoría" : "Agregar Categoría"}
        </SheetTitle>
        <SheetDescription asChild>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nombre</FormLabel>
                    <FormControl>
                      <Input placeholder="Ej: Perfumes, Zapatos" {...field} />
                    </FormControl>
                    <FormDescription>Nombre público de la categoría.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="icon"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Icono</FormLabel>
                    <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={isPopoverOpen}
                          className="justify-between text-left font-normal cursor-pointer w-full"
                        >
                          <span className="flex items-center">
                            {renderIcon(field.value)}
                            {AVAILABLE_ICONS.find((icon) => icon.name === field.value)?.label || field.value || "Seleccionar icono..."}
                          </span>
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0" align="start">
                        {/* Barra de Búsqueda */}
                        <div className="flex items-center border-b px-3 py-2 gap-2 bg-muted/20">
                          <Search className="h-4 w-4 shrink-0 opacity-50" />
                          <input
                            placeholder="Buscar icono..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="flex h-8 w-full rounded-md bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                          />
                        </div>
                        {/* Listado con scroll */}
                        <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                          {filteredIcons.length === 0 ? (
                            <p className="text-xs text-muted-foreground text-center py-4">No se encontraron iconos.</p>
                          ) : (
                            filteredIcons.map((icon) => {
                              const isSelected = field.value === icon.name;
                              return (
                                <button
                                  type="button"
                                  key={icon.name}
                                  onClick={() => {
                                    form.setValue("icon", icon.name);
                                    setIsPopoverOpen(false);
                                    setSearchTerm("");
                                  }}
                                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs text-left transition-colors cursor-pointer select-none hover:bg-accent hover:text-accent-foreground ${
                                    isSelected ? "bg-accent/80 font-medium" : ""
                                  }`}
                                >
                                  <span className="flex items-center">
                                    {renderIcon(icon.name)}
                                    <span>{icon.label}</span>
                                    <span className="text-[10px] text-muted-foreground font-mono ml-2">({icon.name})</span>
                                  </span>
                                  {isSelected && <Check className="h-3.5 w-3.5 text-primary" />}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </PopoverContent>
                    </Popover>
                    <FormDescription>
                      Selecciona el icono que se mostrará en el catálogo de clientes.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Descripción</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Ej: Fragancias exclusivas y perfumes..." {...field} />
                    </FormControl>
                    <FormDescription>Breve descripción para fines informativos.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" className="w-full cursor-pointer" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  "Guardar Categoría"
                )}
              </Button>
            </form>
          </Form>
        </SheetDescription>
      </SheetHeader>
    </SheetContent>
  );
};

export default AddCategory;
