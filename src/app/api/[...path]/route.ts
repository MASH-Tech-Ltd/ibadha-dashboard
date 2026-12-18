import { NextRequest, NextResponse } from "next/server";

const SESSION_SECONDS = 3 * 24 * 60 * 60; // Strict 3-day admin session
const ACCESS_COOKIE = "_ibadah_admin_x_tkn";
const REFRESH_COOKIE = "_ibadah_admin_r_tkn";
const EXPIRY_COOKIE = "_ibadah_admin_exp";

const cleanEnv = (val?: string) => (val ? val.split("#")[0].trim() : "");

const BACKEND_BASE =
  cleanEnv(process.env.BACKEND_INTERNAL_URL).replace(/\/$/, "") ||
  "http://localhost:5000";

const BACKEND_API = `${BACKEND_BASE}/api/v1`;

const clearAuthCookies = (res: NextResponse, isProd: boolean) => {
  const clearOpts = {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
  res.cookies.set(ACCESS_COOKIE, "", clearOpts);
  res.cookies.set(REFRESH_COOKIE, "", clearOpts);
  res.cookies.set(EXPIRY_COOKIE, "", clearOpts);
};

async function handleProxy(req: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const path = req.nextUrl.pathname.replace(/^\/api\//, "");
    const targetUrl = new URL(`${BACKEND_API}/${path}${req.nextUrl.search}`);

    const headers = new Headers(req.headers);
    headers.delete("host");
    headers.delete("content-length");

    const cookieMap = new Map<string, string>();
    (req.headers.get("cookie") || "").split(/;\s*/).forEach((c) => {
      const idx = c.indexOf("=");
      if (idx <= 0) return;
      cookieMap.set(c.slice(0, idx), c.slice(idx + 1));
    });

    const accessToken = cookieMap.get(ACCESS_COOKIE);
    const refreshToken = cookieMap.get(REFRESH_COOKIE);
    const sessionExp = Number(cookieMap.get(EXPIRY_COOKIE) || 0);

    const isPublicAuth =
      path === "auth/login" ||
      path === "auth/forgot-password" ||
      path === "auth/verify-reset-otp" ||
      path.startsWith("auth/reset-password");

    // Enforce strict 3-day session deadline on protected & refresh calls
    if (!isPublicAuth && sessionExp > 0 && Date.now() > sessionExp) {
      const expiredRes = NextResponse.json(
        {
          success: false,
          message: "Admin session expired after 3 days. Please sign in again.",
          errorCode: "TOKEN_EXPIRED",
        },
        { status: 401 },
      );
      clearAuthCookies(expiredRes, isProd);
      return expiredRes;
    }

    if (accessToken && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    let bodyToSend: BodyInit | undefined;
    if (req.method !== "GET" && req.method !== "HEAD") {
      const contentType = req.headers.get("content-type") || "";
      if (path === "auth/refresh-token" && contentType.includes("application/json")) {
        const raw = await req.text();
        let json: Record<string, unknown> = {};
        try {
          json = raw ? JSON.parse(raw) : {};
        } catch {
          json = {};
        }
        if (!json.refreshToken && refreshToken) {
          json.refreshToken = refreshToken;
        }
        if (!json.refreshToken) {
          const noTokenRes = NextResponse.json(
            {
              success: false,
              message: "No active refresh session. Please sign in.",
              errorCode: "UNAUTHORIZED",
            },
            { status: 401 },
          );
          clearAuthCookies(noTokenRes, isProd);
          return noTokenRes;
        }
        bodyToSend = JSON.stringify(json);
      } else {
        bodyToSend = await req.arrayBuffer();
      }
    }

    const backendRes = await fetch(targetUrl.toString(), {
      method: req.method,
      headers,
      body: bodyToSend,
      redirect: "manual",
    });

    const responseHeaders = new Headers(backendRes.headers);
    responseHeaders.delete("content-length");
    responseHeaders.delete("content-encoding");
    responseHeaders.delete("set-cookie");

    const text = await backendRes.text();
    let parsed: Record<string, any> | null = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }

    // Enforce Admin role on login and profile checks
    const isNonAdminLogin =
      path === "auth/login" && backendRes.ok && parsed?.data?.user?.role !== "admin";
    const profileRole = parsed?.data?.user?.role ?? parsed?.data?.role;
    const isNonAdminProfile =
      path === "user/me" && backendRes.ok && profileRole !== "admin";

    if (isNonAdminLogin || isNonAdminProfile) {
      const forbiddenRes = NextResponse.json(
        {
          success: false,
          message: "Access denied. Only administrators can access this console.",
          errorCode: "FORBIDDEN",
        },
        { status: 403 },
      );
      clearAuthCookies(forbiddenRes, isProd);
      return forbiddenRes;
    }

    const nextRes = new NextResponse(text, {
      status: backendRes.status,
      statusText: backendRes.statusText,
      headers: responseHeaders,
    });

    const isLogout =
      path.startsWith("auth/logout") ||
      (backendRes.status === 403 && parsed?.errorCode === "ACCOUNT_DISABLED");

    if (isLogout) {
      clearAuthCookies(nextRes, isProd);
    }

    const newAccessToken = parsed?.data?.accessToken;
    const newRefreshToken = parsed?.data?.refreshToken;

    if (newAccessToken) {
      const remainingAccessSeconds =
        path === "auth/login" || !sessionExp
          ? SESSION_SECONDS
          : Math.max(1, Math.floor((sessionExp - Date.now()) / 1000));
      nextRes.cookies.set(ACCESS_COOKIE, newAccessToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: "/",
        maxAge: remainingAccessSeconds,
      });
    }

    if (newRefreshToken) {
      const remainingSeconds =
        path === "auth/login" || !sessionExp
          ? SESSION_SECONDS
          : Math.max(1, Math.floor((sessionExp - Date.now()) / 1000));

      nextRes.cookies.set(REFRESH_COOKIE, newRefreshToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: "/",
        maxAge: remainingSeconds,
      });

      if (path === "auth/login" || !sessionExp) {
        const expTimestamp = Date.now() + SESSION_SECONDS * 1000;
        nextRes.cookies.set(EXPIRY_COOKIE, String(expTimestamp), {
          httpOnly: true,
          secure: isProd,
          sameSite: "lax",
          path: "/",
          maxAge: SESSION_SECONDS,
        });
      }
    }

    return nextRes;
  } catch (error) {
    console.error("API proxy error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Unable to reach IBADAH backend server.",
        errorCode: "SERVICE_UNAVAILABLE",
      },
      { status: 502 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleProxy(req);
}
export async function POST(req: NextRequest) {
  return handleProxy(req);
}
export async function PUT(req: NextRequest) {
  return handleProxy(req);
}
export async function PATCH(req: NextRequest) {
  return handleProxy(req);
}
export async function DELETE(req: NextRequest) {
  return handleProxy(req);
}
