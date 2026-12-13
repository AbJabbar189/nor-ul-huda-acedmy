"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { siteConfig } from "./config";

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  roles: string[];
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; primaryRole?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  login: async () => ({ success: false }),
  logout: async () => {},
  refreshUser: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchCurrentUser = async () => {
    try {
      const res = await fetch(`${siteConfig.apiBaseUrl}/api/v1/auth/me`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setUser({
          id: data.id,
          email: data.email,
          full_name: data.full_name,
          roles: data.roles || [],
        });
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string; primaryRole?: string }> => {
    try {
      const res = await fetch(`${siteConfig.apiBaseUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        let errorMsg = "Invalid email or password.";
        if (res.status === 429) {
          errorMsg = "Too many failed attempts. Please try again later.";
        } else if (errData.detail) {
          errorMsg = typeof errData.detail === "string" ? errData.detail : "Login failed.";
        }
        return { success: false, error: errorMsg };
      }

      const data = await res.json();
      const authUser: AuthUser = {
        id: data.user.id,
        email: data.user.email,
        full_name: data.user.full_name,
        roles: data.user.roles || [],
      };
      setUser(authUser);

      const primaryRole =
        authUser.roles.includes("SUPER_ADMIN") ||
        authUser.roles.includes("ADMIN") ||
        authUser.roles.includes("ACADEMIC_MANAGER") ||
        authUser.roles.includes("FINANCE_MANAGER")
          ? "ADMIN"
          : authUser.roles.includes("TEACHER")
          ? "TEACHER"
          : "STUDENT";

      return { success: true, primaryRole };
    } catch {
      return { success: false, error: "Network connection error. Please try again." };
    }
  };

  const logout = async (): Promise<void> => {
    try {
      // Read csrf_token cookie if present
      const csrfMatch = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/);
      const csrfToken = csrfMatch ? decodeURIComponent(csrfMatch[1]) : "";

      await fetch(`${siteConfig.apiBaseUrl}/api/v1/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        credentials: "include",
      });
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        logout,
        refreshUser: fetchCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
