import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const role = request.cookies.get("user_role")?.value;
  const { pathname } = request.nextUrl;

  // Protect admin routes
  if (pathname.startsWith("/admin")) {
    if (role !== "admin") {
      // Redirect unauthorized users to login page
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  // Redirect authenticated users trying to access login page
  if (pathname === "/login") {
    if (role === "admin") {
      return NextResponse.redirect(new URL("/admin", request.url));
    } else if (role === "client") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  // Run middleware on admin routes and login route
  matcher: ["/admin", "/admin/:path*", "/login"],
};
