import { NextRequest, NextResponse } from "next/server";

const REFRESH_COOKIE = "_ibadah_admin_r_tkn";
const EXPIRY_COOKIE = "_ibadah_admin_exp";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/dashboard")) {
    const accessCookie = req.cookies.get("_ibadah_admin_x_tkn")?.value;
    const refreshCookie = req.cookies.get(REFRESH_COOKIE)?.value;
    const expiryCookie = Number(req.cookies.get(EXPIRY_COOKIE)?.value || 0);

    if (
      (!refreshCookie && !accessCookie) ||
      (expiryCookie > 0 && Date.now() > expiryCookie)
    ) {
      const loginUrl = new URL("/login", req.url);
      const res = NextResponse.redirect(loginUrl);
      res.cookies.delete("_ibadah_admin_x_tkn");
      res.cookies.delete(REFRESH_COOKIE);
      res.cookies.delete(EXPIRY_COOKIE);
      return res;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
