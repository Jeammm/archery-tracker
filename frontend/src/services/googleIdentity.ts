/* Minimal loader for Google Identity Services (the "Sign in with Google" button). */
import { api } from "./api";

type CredentialResponse = { credential: string };

interface GoogleAccountsId {
  initialize: (options: {
    client_id: string;
    callback: (response: CredentialResponse) => void;
    ux_mode?: "popup" | "redirect";
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
  prompt: () => void;
  disableAutoSelect: () => void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

let scriptPromise: Promise<void> | null = null;
let clientIdPromise: Promise<string | null> | null = null;

const loadScript = () => {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Could not load Google Sign-In"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
};

/** The OAuth client id comes from the backend so the image needs no build-time config. */
export const getGoogleClientId = () => {
  clientIdPromise ??= api
    .get<{ googleClientId: string | null }>("/config")
    .then((res) => res.data.googleClientId)
    .catch(() => {
      clientIdPromise = null;
      return null;
    });
  return clientIdPromise;
};

export const renderGoogleButton = async (
  parent: HTMLElement,
  onCredential: (credential: string) => void,
  theme: "light" | "dark",
) => {
  const clientId = await getGoogleClientId();
  if (!clientId) throw new Error("Google sign-in is not configured yet.");
  await loadScript();
  const gis = window.google!.accounts.id;
  gis.initialize({
    client_id: clientId,
    callback: (response) => onCredential(response.credential),
    ux_mode: "popup",
    cancel_on_tap_outside: true,
  });
  parent.innerHTML = "";
  gis.renderButton(parent, {
    type: "standard",
    theme: theme === "dark" ? "filled_black" : "outline",
    size: "large",
    text: "continue_with",
    shape: "pill",
    logo_alignment: "left",
    width: Math.min(parent.clientWidth || 320, 400),
  });
};

export const googleSignOut = () => {
  window.google?.accounts.id.disableAutoSelect();
};
