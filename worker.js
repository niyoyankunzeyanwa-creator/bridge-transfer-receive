import { TatumWalletsSdk, WalletChain } from "@tatumio/wallet-sdk";

export default {
  async fetch(request, env) {
    const allowedOrigin = "https://bridge-transfer-receive.vercel.app";
    const origin = request.headers.get("Origin");

    const corsHeaders = {
      "Access-Control-Allow-Origin": allowedOrigin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Content-Type": "application/json",
    };

    const respond = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: corsHeaders,
      });

    if (origin && origin !== allowedOrigin) {
      return respond({ error: "Origin not allowed" }, 403);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      return respond({
        status: "BRIDGE Worker is running",
      });
    }

    if (url.pathname === "/methods-check" && request.method === "GET") {
      return respond({
        methodsReady: true,
        allowedMethods: ["GET", "POST", "OPTIONS"],
        message: "BRIDGE POST method is enabled",
      });
    }

    if (url.pathname === "/tatum-check" && request.method === "GET") {
      if (!env.TATUM_API_KEY) {
        return respond({ error: "Tatum API key is missing" }, 500);
      }

      try {
        const result = await fetch(
          "https://api.tatum.io/v3/tatum/version",
          {
            headers: {
              "x-api-key": env.TATUM_API_KEY,
              accept: "application/json",
            },
          }
        );

        const data = await result.json();

        return respond({
          connected: result.ok,
          status: result.status,
          result: data,
        }, result.ok ? 200 : 502);
      } catch {
        return respond({ error: "Tatum connection failed" }, 502);
      }
    }

    if (url.pathname === "/sdk-check" && request.method === "GET") {
      if (!env.TATUM_API_KEY || !env.BRIDGE_ENCRYPTION_KEY) {
        return respond({
          sdkReady: false,
          error: "Required secrets are missing",
        }, 500);
      }

      try {
        new TatumWalletsSdk({
          apiKey: env.TATUM_API_KEY,
        });

        return respond({
          sdkReady: true,
          message: "BRIDGE Tatum Wallet SDK loaded successfully",
          testNetworks: {
            tron: WalletChain.TRON_NILE,
            ethereum: WalletChain.ETHEREUM_SEPOLIA,
            bsc: WalletChain.BSC_TESTNET,
          },
        });
      } catch {
        return respond({
          sdkReady: false,
          error: "Tatum Wallet SDK initialization failed",
        }, 500);
      }
    }

    if (url.pathname === "/supabase-check" && request.method === "GET") {
      if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
        return respond({
          connected: false,
          error: "Supabase secrets are missing",
        }, 500);
      }

      try {
        const supabaseUrl = env.SUPABASE_URL.replace(/\/+$/, "")
          .replace(/\/rest\/v1$/, "");

        const result = await fetch(`${supabaseUrl}/rest/v1/`, {
          method: "GET",
          headers: {
            apikey: env.SUPABASE_SECRET_KEY,
            accept: "application/openapi+json",
          },
        });

        return respond({
          connected: result.ok,
          status: result.status,
          message: result.ok
            ? "BRIDGE connected to Supabase successfully"
            : "Supabase connection needs checking",
        }, result.ok ? 200 : 502);
      } catch {
        return respond({
          connected: false,
          error: "Supabase connection failed",
        }, 502);
      }
    }
if (url.pathname === "/auth-check" && request.method === "POST") {
      const authorization = request.headers.get("Authorization");

      if (!authorization || !authorization.startsWith("Bearer ")) {
        return respond({
          authenticated: false,
          error: "Authorization token is required",
        }, 401);
      }

      if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
        return respond({
          authenticated: false,
          error: "Supabase configuration is missing",
        }, 500);
      }

      try {
        const supabaseUrl = env.SUPABASE_URL
          .replace(/\/+$/, "")
          .replace(/\/rest\/v1$/, "");

        const result = await fetch(
          `${supabaseUrl}/auth/v1/user`,
          {
            method: "GET",
            headers: {
              apikey: env.SUPABASE_PUBLISHABLE_KEY,
              Authorization: authorization,
              accept: "application/json",
            },
          }
        );

        if (!result.ok) {
          return respond({
            authenticated: false,
            error: "Invalid or expired session",
          }, 401);
        }

        const user = await result.json();

        return respond({
          authenticated: true,
          userId: user.id,
          message: "BRIDGE user verified successfully",
        });
      } catch {
        return respond({
          authenticated: false,
          error: "Authentication verification failed",
        }, 502);
      }
    }
    return respond({
      error: "Route not found",
    }, 404);
  },
};