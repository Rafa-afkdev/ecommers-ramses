"use client";

import AdminPlaceholder from "@/components/admin/AdminPlaceholder";
import { MessageSquare } from "lucide-react";

export default function ReviewsPage() {
  return (
    <AdminPlaceholder
      title="Reseñas y Valoraciones"
      description="Modera las opiniones y puntuaciones recibidas de los clientes"
      Icon={MessageSquare}
    />
  );
}
