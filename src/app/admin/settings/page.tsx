"use client";

import AdminPlaceholder from "@/components/admin/AdminPlaceholder";
import { Settings2 } from "lucide-react";

export default function SettingsPage() {
  return (
    <AdminPlaceholder
      title="Ajustes de Tienda"
      description="Configura los datos base, impuestos, moneda y enlaces sociales de tu tienda"
      Icon={Settings2}
    />
  );
}
