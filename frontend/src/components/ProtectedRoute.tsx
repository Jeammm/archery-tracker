import React, { ReactNode, useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { tokenSecondsLeft } from "@/utils/auth";

const REFRESH_WHEN_LESS_THAN = 3 * 24 * 3600;

const ProtectedRoute: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, refreshUser } = useAuth();
  const location = useLocation();
  const secondsLeft = user?.token ? tokenSecondsLeft(user.token) : -1;

  useEffect(() => {
    if (secondsLeft > 0 && secondsLeft < REFRESH_WHEN_LESS_THAN) refreshUser();
  }, [secondsLeft, refreshUser]);

  if (!user || secondsLeft <= 0) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} state={{ tokenExpired: Boolean(user) }} replace />;
  }
  return <>{children}</>;
};

export default ProtectedRoute;
