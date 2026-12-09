import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";

const authURL = (import.meta as ImportMeta & { env: { VITE_NEON_AUTH_URL: string } }).env.VITE_NEON_AUTH_URL;
if (!authURL) throw new Error("VITE_NEON_AUTH_URL is not configured");

export const authClient = createAuthClient(authURL, { adapter: BetterAuthReactAdapter() });

function authError(error: unknown, fallback: string): Error {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return new Error(error.message);
  return new Error(fallback);
}

export const auth = {
  async signUp(email: string, password: string) {
    const { data, error } = await authClient.signUp.email({ email, password, name: email.split("@")[0] || "DropVault user" });
    if (error) throw authError(error, "Could not create your account.");
    return data;
  },
  async signIn(email: string, password: string) {
    const { data, error } = await authClient.signIn.email({ email, password });
    if (error) throw authError(error, "Email or password is incorrect.");
    return data;
  },
  async signOut() {
    const { error } = await authClient.signOut();
    if (error) throw authError(error, "Could not sign out.");
  },
  async bearerToken(): Promise<string> {
    const { data, error } = await authClient.token();
    if (error || !data?.token) throw authError(error, "Please sign in again.");
    return data.token;
  },
};
