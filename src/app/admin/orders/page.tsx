"use client";

import AdminPlaceholder from "@/components/admin/AdminPlaceholder";
import { ShoppingBasket } from "lucide-react";

export default function OrdersPage() {
  return (
    <AdminPlaceholder
      title="Pedidos"
      description="Gestiona las órdenes, estados de entrega y envíos de los clientes"
      Icon={ShoppingBasket}
    />
  );
}
