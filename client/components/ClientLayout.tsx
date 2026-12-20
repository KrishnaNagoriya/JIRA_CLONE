"use client";
import React, { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";

const ClientLayout = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (isLoading) return;

    const publicPages = ["/login", "/setup-project"];
    const isPublicPage = publicPages.includes(pathname);

    if (!isAuthenticated && !isPublicPage) {
      router.push("/login");
    }
    if (isAuthenticated && pathname === "/login") {
      router.push("/");
    }
    setIsReady(true);
  }, [isAuthenticated, isLoading, pathname, router]);

  if (!isReady || isLoading) {
    return <div className="h-screen w-screen bg-white" />;
  }
  const isAuthPage = pathname === "/login" || pathname === "/setup-project";
  return isAuthPage ? (
    children
  ) : (
    <div className="flex min-h-screen bg-white">
      <Sidebar />
      <main className="flex-1 overflow-x-hidden">{children}</main>
    </div>
  );
};

export default ClientLayout;
