"use client";

import AdminPlaceholder from "@/components/admin/AdminPlaceholder";
import { Boxes } from "lucide-react";

export default function InventoryPage() {
  return (
    <AdminPlaceholder
      title="Inventario y Stock"
      description="Monitorea las existencias de productos, variantes y almacenes"
      Icon={Boxes}
    />
  );
}
