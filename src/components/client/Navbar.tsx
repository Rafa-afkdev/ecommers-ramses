"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import SearchBar from "./SearchBar";
import { Bell, Home, LogOut, User, ShoppingBag, ShieldCheck, ChevronDown } from "lucide-react";
import ShoppingCartIcon from "./ShoppingCartIcon";
import { signOutAccount, auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
// useRouter removed to prevent navigation race conditions
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Avatar from "@radix-ui/react-avatar";

const Navbar = () => {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const localUser = localStorage.getItem("user");
        let parsedLocal: any = {};
        if (localUser) {
          try {
            parsedLocal = JSON.parse(localUser);
          } catch (e) {
            console.error("Error parsing user from localStorage", e);
          }
        }
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email || parsedLocal.email || "",
          name: parsedLocal.name || firebaseUser.displayName || "User",
          photoURL: firebaseUser.photoURL || parsedLocal.photoURL || undefined,
          role: parsedLocal.role || "client",
        });
      } else {
        setUser(null);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    try {
      await signOutAccount();
      document.cookie = "user_role=; path=/; max-age=0; SameSite=Strict";
      localStorage.removeItem("user");
      setUser(null);
      window.location.href = "/login";
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  // Obtener iniciales del usuario para el Fallback del Avatar
  const getInitials = (name: string) => {
    if (!name) return "U";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name[0].toUpperCase();
  };

  return (
    <nav className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-slate-200/80 transition-all duration-300 px-4 md:px-8 py-3.5 flex items-center justify-between">
      
      {/* SECCIÓN IZQUIERDA: LOGO */}
      <Link href="/" className="flex items-center gap-2.5 group transition-transform duration-200 hover:scale-[1.02]">
        <div className="relative w-8 h-8 md:w-9 h-9 transition-transform duration-300 group-hover:rotate-12">
          <Image
            src="/logo.png"
            alt="RacksProp"
            fill
            className="object-contain"
            priority
          />
        </div>
        <p className="hidden md:block text-lg font-bold tracking-wider text-slate-800 group-hover:text-slate-900 transition-colors">
          RACKSPROP.
        </p>
      </Link>

      {/* SECCIÓN DERECHA: NAV & USER DROPDOWN */}
      <div className="flex items-center gap-4 md:gap-6">
        
        {/* Barra de Búsqueda */}
        <div className="hidden sm:block">
          <SearchBar />
        </div>

        {/* Enlace Home */}
        <Link 
          href="/" 
          className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-all duration-200"
          title="Inicio"
        >
          <Home className="w-5 h-5" />
        </Link>

        {/* Campanita de Notificaciones */}
        <button 
          className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-all duration-200 relative"
          title="Notificaciones"
        >
          <Bell className="w-5 h-5" />
          {/* Indicador de notificaciones nuevas */}
          <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-slate-900 rounded-full border-2 border-white animate-pulse" />
        </button>

        {/* Icono del Carrito */}
        <div className="p-2 rounded-xl hover:bg-slate-50 transition-all duration-200">
          <ShoppingCartIcon />
        </div>
        
        {/* Sección de Usuario / Dropdown */}
        {user ? (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button className="flex items-center gap-1.5 p-1 rounded-full hover:bg-slate-100/80 transition-all cursor-pointer focus:outline-none group">
                <Avatar.Root className="relative flex h-9 w-9 shrink-0 overflow-hidden rounded-full border border-slate-200 shadow-sm transition-transform duration-200 group-hover:scale-105">
                  <Avatar.Image 
                    src={user.photoURL} 
                    alt={user.name} 
                    className="aspect-square h-full w-full object-cover"
                  />
                  <Avatar.Fallback className="flex h-full w-full items-center justify-center rounded-full bg-slate-100 text-slate-800 text-sm font-semibold tracking-wider">
                    {getInitials(user.name)}
                  </Avatar.Fallback>
                </Avatar.Root>
                <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 transition-colors" />
              </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
              <DropdownMenu.Content 
                align="end" 
                sideOffset={8}
                className="z-50 min-w-[220px] bg-white rounded-2xl border border-slate-200/80 p-1.5 shadow-xl shadow-slate-200/50 animate-in fade-in-50 slide-in-from-top-2 duration-200 focus:outline-none"
              >
                {/* Cabecera del Usuario */}
                <div className="px-3 py-2.5 mb-1.5 border-b border-slate-100 flex flex-col gap-0.5">
                  <p className="font-bold text-slate-800 text-sm truncate">
                    {user.name}
                  </p>
                  <p className="text-xs text-slate-400 font-medium truncate">
                    {user.email || "Usuario de RacksProp"}
                  </p>
                </div>

                {/* Enlace Perfil */}
                <DropdownMenu.Item asChild>
                  <Link 
                    href="/profile" 
                    className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-600 rounded-xl cursor-pointer hover:bg-slate-50 hover:text-slate-900 focus:bg-slate-50 focus:outline-none transition-colors"
                  >
                    <User className="w-4 h-4 text-slate-400" />
                    Mi Perfil
                  </Link>
                </DropdownMenu.Item>

                {/* Enlace Mis Pedidos */}
                <DropdownMenu.Item asChild>
                  <Link 
                    href="/orders" 
                    className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-600 rounded-xl cursor-pointer hover:bg-slate-50 hover:text-slate-900 focus:bg-slate-50 focus:outline-none transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4 text-slate-400" />
                    Mis Pedidos
                  </Link>
                </DropdownMenu.Item>

                {/* Enlace Dashboard Admin (solo si el rol es admin) */}
                {user.role === "admin" && (
                  <DropdownMenu.Item asChild>
                    <Link 
                      href="/admin" 
                      className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-900 bg-slate-100 rounded-xl cursor-pointer hover:bg-slate-200 hover:text-slate-950 focus:bg-slate-100 focus:outline-none transition-colors mt-0.5"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Panel de Administración
                    </Link>
                  </DropdownMenu.Item>
                )}

                <DropdownMenu.Separator className="h-px bg-slate-100 my-1.5" />

                {/* Cerrar Sesión */}
                <DropdownMenu.Item 
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm text-red-500 rounded-xl cursor-pointer hover:bg-red-50 hover:text-red-600 focus:bg-red-50 focus:outline-none transition-colors font-medium"
                >
                  <LogOut className="w-4 h-4" />
                  Cerrar Sesión
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        ) : (
          <Link 
            href="/login" 
            className="text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors bg-slate-50 hover:bg-slate-100 px-4 py-2 rounded-xl border border-slate-200/60"
          >
            Sign in
          </Link>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
