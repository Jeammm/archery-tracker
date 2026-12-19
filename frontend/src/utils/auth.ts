import { jwtDecode } from "jwt-decode";

/** Seconds until the JWT expires (negative when expired or unreadable). */
export const tokenSecondsLeft = (token: string): number => {
  try {
    const { exp } = jwtDecode<{ exp: number }>(token);
    return exp - Math.floor(Date.now() / 1000);
  } catch {
    return -1;
  }
};
