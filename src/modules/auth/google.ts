/**
 * Google sign-in for the app (F4).
 *
 * The backend runs the Google flow in the system browser and hands the app a
 * one-time code on `faaps://auth/callback`. The code is bound to a PKCE-style
 * challenge, so only this app instance (which holds the verifier) can trade
 * it for a session through `POST /api/auth/mobile/exchange`.
 */
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";

import { config } from "@/config/api";

/** Where the backend sends the browser back to (`FAAPS_MOBILE_REDIRECT_URI`). */
export const GOOGLE_REDIRECT_URI = "faaps://auth/callback";

export type GoogleBrowserResult =
  | { kind: "code"; code: string; verifier: string }
  | { kind: "error"; error: string }
  | { kind: "cancelled" };

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** 43 characters from `A-Z a-z 0-9 - _`, fresh for every attempt. */
function createVerifier(): string {
  return base64Url(Crypto.getRandomBytes(32));
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: Crypto.CryptoEncoding.BASE64,
  });
  return digest.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Reads `code` / `error` from `faaps://auth/callback?...`. */
export function parseGoogleCallback(url: string): { code?: string; error?: string } {
  const query = url.split("?")[1]?.split("#")[0] ?? "";
  const params = new URLSearchParams(query);
  return {
    code: params.get("code") ?? undefined,
    error: params.get("error") ?? undefined,
  };
}

/** Opens the system browser on the backend's Google sign-in and waits for it to return. */
export async function openGoogleSignIn(): Promise<GoogleBrowserResult> {
  const verifier = createVerifier();
  const challenge = await challengeFor(verifier);
  const url =
    `${config.apiBaseUrl}/oauth2/authorization/google` +
    `?client=mobile&challenge=${encodeURIComponent(challenge)}`;

  const result = await WebBrowser.openAuthSessionAsync(url, GOOGLE_REDIRECT_URI);
  if (result.type !== "success") return { kind: "cancelled" };

  const { code, error } = parseGoogleCallback(result.url);
  if (code) return { kind: "code", code, verifier };
  return { kind: "error", error: error ?? "google-sign-in-failed" };
}
