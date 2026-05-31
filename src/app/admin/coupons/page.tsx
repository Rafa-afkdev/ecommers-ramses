"use client";

import AdminPlaceholder from "@/components/admin/AdminPlaceholder";
import { Ticket } from "lucide-react";

export default function CouponsPage() {
  return (
    <AdminPlaceholder
      title="Cupones y Descuentos"
      description="Crea y gestiona cupones promocionales y límites de uso"
      Icon={Ticket}
    />
  );
}
