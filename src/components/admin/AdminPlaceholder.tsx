"use client";

import { LucideIcon } from "lucide-react";

interface PlaceholderProps {
  title: string;
  description: string;
  Icon: LucideIcon;
}

export default function AdminPlaceholder({ title, description, Icon }: PlaceholderProps) {
  return (
    <div className="space-y-6 max-w-5xl mx-auto py-4">
      {/* CABECERA */}
      <div className="px-6 py-5 bg-card border border-border rounded-xl flex items-center justify-between shadow-sm backdrop-blur-sm">
        <div>
          <h1 className="font-bold text-xl text-card-foreground flex items-center gap-2.5">
            <Icon className="w-5 h-5 text-primary" />
            {title}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
        </div>
      </div>
      
      {/* CUERPO CENTRAL */}
      <div className="border border-dashed border-border rounded-2xl p-16 flex flex-col items-center justify-center text-center bg-card/30">
        <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-5 border border-primary/20">
          <Icon className="w-7 h-7 text-primary animate-pulse" />
        </div>
        <h3 className="font-bold text-lg text-foreground">Módulo en Desarrollo</h3>
        <p className="text-sm text-muted-foreground max-w-md mt-2">
          El esquema de base de datos en Supabase ya está configurado y listo para almacenar estos registros. La interfaz administrativa se conectará próximamente.
        </p>
      </div>
    </div>
  );
}
