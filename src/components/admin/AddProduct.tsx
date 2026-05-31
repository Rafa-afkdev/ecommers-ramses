"use client";

import { useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { Checkbox } from "../ui/checkbox";
import { ScrollArea } from "../ui/scroll-area";
import { addDocument, uploadBase64 } from "@/lib/firebase";
import { Loader2 } from "lucide-react";

const categories = [
  "T-shirts",
  "Shoes",
  "Accessories",
  "Bags",
  "Dresses",
  "Jackets",
  "Gloves",
] as const;

const colors = [
  "blue",
  "green",
  "red",
  "yellow",
  "purple",
  "orange",
  "pink",
  "brown",
  "gray",
  "black",
  "white",
] as const;

const sizes = [
  "xs",
  "s",
  "m",
  "l",
  "xl",
  "xxl",
  "34",
  "35",
  "36",
  "37",
  "38",
  "39",
  "40",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
] as const;

const formSchema = z.object({
  name: z.string().min(1, { message: "Product name is required!" }),
  shortDescription: z
    .string()
    .min(1, { message: "Short description is required!" })
    .max(60),
  description: z.string().min(1, { message: "Description is required!" }),
  price: z.coerce.number().min(0.1, { message: "Price must be greater than 0!" }),
  category: z.enum(categories, { errorMap: () => ({ message: "Select a valid category!" }) }),
  sizes: z.array(z.enum(sizes)).min(1, { message: "Select at least one size!" }),
  colors: z.array(z.enum(colors)).min(1, { message: "Select at least one color!" }),
  images: z.record(z.string(), z.string()),
});

interface AddProductProps {
  onSuccess?: () => void;
}

const AddProduct = ({ onSuccess }: AddProductProps) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingColor, setUploadingColor] = useState<string | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      shortDescription: "",
      description: "",
      price: 0,
      sizes: [],
      colors: [],
      images: {},
    },
  });

  const handleFileChange = async (color: string, file: File) => {
    if (!file) return;
    try {
      setUploadingColor(color);
      const reader = new FileReader();
      
      const fileUploadedUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = async (e) => {
          try {
            const base64 = e.target?.result as string;
            const uploadUrl = await uploadBase64(`products/${Date.now()}_${color}`, base64);
            resolve(uploadUrl);
          } catch (uploadErr) {
            reject(uploadErr);
          }
        };
        reader.onerror = (err) => reject(err);
        reader.readAsDataURL(file);
      });

      const currentImages = form.getValues("images") || {};
      form.setValue("images", { ...currentImages, [color]: fileUploadedUrl });
    } catch (error) {
      console.error("Error uploading image for color:", color, error);
    } finally {
      setUploadingColor(null);
    }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
      // Verify all selected colors have an image URL, otherwise use a fallback
      const finalImages = { ...values.images };
      for (const color of values.colors) {
        if (!finalImages[color]) {
          finalImages[color] = "/featured.png"; // Fallback image path
        }
      }

      const productData = {
        ...values,
        images: finalImages,
      };

      await addDocument("products", productData);
      form.reset();
      if (onSuccess) onSuccess();
    } catch (error) {
      console.error("Failed to add product to Firestore:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SheetContent className="w-[400px] sm:w-[540px]">
      <ScrollArea className="h-full pr-4">
        <SheetHeader>
          <SheetTitle className="mb-4">Add Product</SheetTitle>
          <SheetDescription asChild>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pb-12">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input placeholder="T-Shirt" {...field} />
                      </FormControl>
                      <FormDescription>
                        Enter the name of the product.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="shortDescription"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Short Description</FormLabel>
                      <FormControl>
                        <Input placeholder="A nice cotton shirt" {...field} />
                      </FormControl>
                      <FormDescription>
                        Enter a brief description (max 60 chars).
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
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Full description details..." {...field} />
                      </FormControl>
                      <FormDescription>
                        Enter the full description of the product.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Price ($)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} />
                      </FormControl>
                      <FormDescription>
                        Enter the price of the product.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <FormControl>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a category" />
                          </SelectTrigger>
                          <SelectContent>
                            {categories.map((cat) => (
                              <SelectItem key={cat} value={cat}>
                                {cat}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormDescription>
                        Select the category of the product.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="sizes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sizes</FormLabel>
                      <FormControl>
                        <div className="grid grid-cols-4 gap-2 my-2">
                          {sizes.map((size) => (
                            <div className="flex items-center gap-1.5" key={size}>
                              <Checkbox
                                id={`size-${size}`}
                                checked={field.value?.includes(size)}
                                onCheckedChange={(checked) => {
                                  const currentValues = field.value || [];
                                  if (checked) {
                                    field.onChange([...currentValues, size]);
                                  } else {
                                    field.onChange(
                                      currentValues.filter((v) => v !== size)
                                    );
                                  }
                                }}
                              />
                              <label htmlFor={`size-${size}`} className="text-xs capitalize cursor-pointer select-none">
                                {size}
                              </label>
                            </div>
                          ))}
                        </div>
                      </FormControl>
                      <FormDescription>
                        Select available sizes.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="colors"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Colors</FormLabel>
                      <FormControl>
                        <div className="space-y-4">
                          <div className="grid grid-cols-3 gap-3 my-2">
                            {colors.map((color) => (
                              <div
                                className="flex items-center gap-2"
                                key={color}
                              >
                                <Checkbox
                                  id={`color-${color}`}
                                  checked={field.value?.includes(color)}
                                  onCheckedChange={(checked) => {
                                    const currentValues = field.value || [];
                                    if (checked) {
                                      field.onChange([...currentValues, color]);
                                    } else {
                                      field.onChange(
                                        currentValues.filter((v) => v !== color)
                                      );
                                    }
                                  }}
                                />
                                <label
                                  htmlFor={`color-${color}`}
                                  className="text-xs flex items-center gap-1.5 cursor-pointer select-none"
                                >
                                  <div
                                    className="w-2.5 h-2.5 rounded-full border border-gray-300"
                                    style={{ backgroundColor: color }}
                                  />
                                  <span className="capitalize">{color}</span>
                                </label>
                              </div>
                            ))}
                          </div>
                          {field.value && field.value.length > 0 && (
                            <div className="mt-6 space-y-4 border-t border-gray-100 pt-4">
                              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                Upload images for selected colors:
                              </p>
                              {field.value.map((color) => {
                                const uploadedUrl = form.watch("images")?.[color];
                                return (
                                  <div className="flex flex-col gap-1.5 border border-slate-100 p-2.5 rounded-lg bg-slate-50/50" key={color}>
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-medium capitalize flex items-center gap-1.5">
                                        <div
                                          className="w-2 h-2 rounded-full border border-gray-300"
                                          style={{ backgroundColor: color }}
                                        />
                                        {color}
                                      </span>
                                      {uploadingColor === color ? (
                                        <span className="text-xs text-slate-500 flex items-center gap-1">
                                          <Loader2 className="h-3 w-3 animate-spin" /> Uploading...
                                        </span>
                                      ) : uploadedUrl ? (
                                        <span className="text-xs text-teal-600 font-medium">Uploaded ✓</span>
                                      ) : (
                                        <span className="text-xs text-slate-400">Needs image</span>
                                      )}
                                    </div>
                                    <Input
                                      type="file"
                                      accept="image/*"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleFileChange(color, file);
                                      }}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </FormControl>
                      <FormDescription>
                        Select available colors.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full mt-4 cursor-pointer" disabled={isSubmitting || !!uploadingColor}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Submit"
                  )}
                </Button>
              </form>
            </Form>
          </SheetDescription>
        </SheetHeader>
      </ScrollArea>
    </SheetContent>
  );
};

export default AddProduct;
