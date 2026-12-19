import React, { createContext, useCallback, useContext, useState, ReactNode } from "react";
import { User, AuthContextType } from "@/types/auth";
import { api, apiErrorMessage, USER_STORAGE_KEY } from "@/services/api";
import { googleSignOut } from "@/services/googleIdentity";
import { toast } from "@/hooks/use-toast";

const AuthContext = createContext<AuthContextType | null>(null);
const TUTORIAL_KEY = "doNotShowTutorialModal";

const readStoredUser = (): User | null => {
  try {
    const stored = localStorage.getItem(USER_STORAGE_KEY);
    return stored ? (JSON.parse(stored) as User) : null;
  } catch {
    return null;
  }
};

const readTutorialFlag = () => {
  try {
    return Boolean(JSON.parse(localStorage.getItem(TUTORIAL_KEY) || "{}").doNotShow);
  } catch {
    return false;
  }
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Read synchronously so protected routes don't bounce to /login on reload.
  const [user, setUserState] = useState<User | null>(readStoredUser);
  const [doNotShowTutorialModal, setDoNotShowTutorialModal] = useState<boolean>(readTutorialFlag);

  const setUser = useCallback((next: User | null) => {
    setUserState(next);
    if (next) localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(USER_STORAGE_KEY);
  }, []);

  const onClickDoNotShowTutorialModal = (doNotShow: boolean) => {
    setDoNotShowTutorialModal(doNotShow);
    localStorage.setItem(TUTORIAL_KEY, JSON.stringify({ doNotShow }));
  };

  const loginWithGoogle = async (credential: string) => {
    try {
      const { data } = await api.post<User>("/auth/google", { credential });
      setUser(data);
      toast({ title: `Welcome, ${data.name.split(" ")[0]}!`, description: "Ready for some arrows?", variant: "success" });
      return true;
    } catch (error) {
      toast({ title: "Sign-in failed", description: apiErrorMessage(error), variant: "destructive" });
      return false;
    }
  };

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.post<User>("/auth/refresh");
      setUser(data);
    } catch {
      /* 401 is handled by the api interceptor */
    }
  }, [setUser]);

  const logout = () => {
    googleSignOut();
    setUser(null);
    localStorage.removeItem(TUTORIAL_KEY);
  };

  return (
    <AuthContext.Provider
      value={{ user, setUser, loginWithGoogle, logout, refreshUser, doNotShowTutorialModal, onClickDoNotShowTutorialModal }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
