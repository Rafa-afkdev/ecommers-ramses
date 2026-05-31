"use client";

import AdminPlaceholder from "@/components/admin/AdminPlaceholder";
import { Award } from "lucide-react";

export default function BrandsPage() {
  return (
    <AdminPlaceholder
      title="Marcas"
      description="Gestiona las marcas y fabricantes de tus productos"
      Icon={Award}
    />
  );
}
