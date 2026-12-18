import { NextRequest, NextResponse } from "next/server";

const SESSION_SECONDS = 3 * 24 * 60 * 60; // Strict 3-day admin session
const ACCESS_COOKIE = "_ibadah_admin_x_tkn";
const REFRESH_COOKIE = "_ibadah_admin_r_tkn";
const EXPIRY_COOKIE = "_ibadah_admin_exp";

const cleanEnv = (val?: string) => (val ? val.split("#")[0].trim() : "");

const BACKEND_BASE =
  cleanEnv(process.env.BACKEND_INTERNAL_URL).replace(/\/$/, "") ||
  "http://127.0.0.1:5000";

const BACKEND_API = `${BACKEND_BASE}/api/v1`;

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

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

const decodeOp = (rawOp: string): { method: string; pathAndQuery: string } | null => {
  try {
    const normalized = rawOp.replace(/-/g, "+").replace(/_/g, "/");
    const jsonStr = Buffer.from(normalized, "base64").toString("utf8");
    const parsed = JSON.parse(jsonStr) as { m?: string; p?: string };
    const method = String(parsed.m || "GET").toUpperCase();
    const pathAndQuery = String(parsed.p || "").trim();

    if (!ALLOWED_METHODS.has(method) || !pathAndQuery.startsWith("/")) {
      return null;
    }
    if (pathAndQuery.startsWith("//") || pathAndQuery.includes("://")) {
      return null;
    }
    return { method, pathAndQuery };
  } catch {
    return null;
  }
};

export async function POST(req: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";

  try {
    const contentType = req.headers.get("content-type") || "";
    const isMultipart = contentType.includes("multipart/form-data");

    let opToken = req.headers.get("x-ibadah-op") || "";
    let jsonPayload: unknown = undefined;
    let rawBody: ArrayBuffer | undefined = undefined;

    if (isMultipart) {
      rawBody = await req.arrayBuffer();
    } else {
      const rawText = await req.text();
      if (rawText) {
        try {
          const parsedBody = JSON.parse(rawText) as {
            op?: string;
            payload?: unknown;
          };
          if (!opToken && typeof parsedBody.op === "string") {
            opToken = parsedBody.op;
          }
          jsonPayload = parsedBody.payload;
        } catch {
          return NextResponse.json(
            { success: false, message: "Invalid gateway request", errorCode: "BAD_REQUEST" },
            { status: 400 },
          );
        }
      }
    }

    const decoded = decodeOp(opToken);
    if (!decoded) {
      return NextResponse.json(
        { success: false, message: "Invalid operation", errorCode: "BAD_REQUEST" },
        { status: 400 },
      );
    }

    const { method, pathAndQuery } = decoded;
    const pathOnly = pathAndQuery.split("?")[0].replace(/^\/+/, "");
    const targetUrl = new URL(`${BACKEND_API}${pathAndQuery}`);

    const headers = new Headers();
    if (isMultipart && contentType) {
      headers.set("Content-Type", contentType);
    } else if (method !== "GET" && method !== "HEAD") {
      headers.set("Content-Type", "application/json");
    }

    const userAgent = req.headers.get("user-agent");
    if (userAgent) headers.set("user-agent", userAgent);
    const forwardedFor = req.headers.get("x-forwarded-for");
    if (forwardedFor) headers.set("x-forwarded-for", forwardedFor);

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
      pathOnly === "auth/login" ||
      pathOnly === "auth/forgot-password" ||
      pathOnly === "auth/verify-reset-otp" ||
      pathOnly.startsWith("auth/reset-password");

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

    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    let bodyToSend: BodyInit | undefined;
    if (method !== "GET" && method !== "HEAD") {
      if (isMultipart) {
        bodyToSend = rawBody;
      } else if (pathOnly === "auth/refresh-token") {
        const payloadObj =
          typeof jsonPayload === "object" && jsonPayload !== null
            ? { ...(jsonPayload as Record<string, unknown>) }
            : {};
        if (!payloadObj.refreshToken && refreshToken) {
          payloadObj.refreshToken = refreshToken;
        }
        if (!payloadObj.refreshToken) {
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
        bodyToSend = JSON.stringify(payloadObj);
      } else if (jsonPayload !== undefined) {
        bodyToSend = JSON.stringify(jsonPayload);
      }
    }

    const backendRes = await fetch(targetUrl.toString(), {
      method,
      headers,
      body: bodyToSend,
      redirect: "manual",
    });

    const responseHeaders = new Headers();
    const resContentType = backendRes.headers.get("content-type");
    if (resContentType) {
      responseHeaders.set("content-type", resContentType);
    }

    const text = await backendRes.text();
    let parsed: Record<string, any> | null = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }

    // Enforce Admin role on login and profile checks
    const isNonAdminLogin =
      pathOnly === "auth/login" && backendRes.ok && parsed?.data?.user?.role !== "admin";
    const profileRole = parsed?.data?.user?.role ?? parsed?.data?.role;
    const isNonAdminProfile =
      pathOnly === "user/me" && backendRes.ok && profileRole !== "admin";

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

    const newAccessToken = parsed?.data?.accessToken as string | undefined;
    const newRefreshToken = parsed?.data?.refreshToken as string | undefined;

    // Strip raw JWT tokens from JSON response so they never appear in browser Network tab
    let responseBody = text;
    if (parsed?.data && (newAccessToken || newRefreshToken)) {
      const sanitizedData = { ...parsed.data };
      delete sanitizedData.accessToken;
      delete sanitizedData.refreshToken;
      responseBody = JSON.stringify({ ...parsed, data: sanitizedData });
    }

    const nextRes = new NextResponse(responseBody, {
      status: backendRes.status,
      statusText: backendRes.statusText,
      headers: responseHeaders,
    });

    const isLogout =
      pathOnly.startsWith("auth/logout") ||
      (backendRes.status === 403 && parsed?.errorCode === "ACCOUNT_DISABLED");

    if (isLogout) {
      clearAuthCookies(nextRes, isProd);
    }

    if (newAccessToken) {
      const remainingAccessSeconds =
        pathOnly === "auth/login" || !sessionExp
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
        pathOnly === "auth/login" || !sessionExp
          ? SESSION_SECONDS
          : Math.max(1, Math.floor((sessionExp - Date.now()) / 1000));

      nextRes.cookies.set(REFRESH_COOKIE, newRefreshToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: "/",
        maxAge: remainingSeconds,
      });

      if (pathOnly === "auth/login" || !sessionExp) {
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
    console.error("Gateway proxy error:", error);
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
