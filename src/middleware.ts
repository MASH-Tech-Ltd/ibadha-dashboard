import { NextRequest, NextResponse } from "next/server";

const REFRESH_COOKIE = "_ibadah_admin_r_tkn";
const EXPIRY_COOKIE = "_ibadah_admin_exp";
const CANONICAL_HOST = "www.ibadahapp.org";

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  const rawHost =
    req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const hostname = rawHost.split(":")[0]?.toLowerCase() || "";
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase() ||
    req.nextUrl.protocol.replace(":", "");

  // Always enforce https://www.ibadahapp.org in production (apex -> www, http -> https)
  if (
    hostname === "ibadahapp.org" ||
    (hostname === CANONICAL_HOST && proto !== "https")
  ) {
    const redirectUrl = new URL(
      `https://${CANONICAL_HOST}${pathname}${search}`,
    );
    return NextResponse.redirect(redirectUrl, 308);
  }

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
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/).*)"],
};
