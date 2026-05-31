"use client";

import AdminPlaceholder from "@/components/admin/AdminPlaceholder";
import { Image as ImageIcon } from "lucide-react";

export default function BannersPage() {
  return (
    <AdminPlaceholder
      title="Banners y Promociones"
      description="Gestiona los carruseles visuales de la tienda y anuncios promocionales"
      Icon={ImageIcon}
    />
  );
}
