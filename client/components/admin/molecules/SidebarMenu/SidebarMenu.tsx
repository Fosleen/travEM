"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { SignOut } from "@phosphor-icons/react";
import SidebarMenuItem from "../../atoms/SidebarMenuItem";
import "./SidebarMenu.scss";
import { useDashboardUser } from "@/context/DashboardUserContext";

const SidebarMenu = () => {
  const { isAdmin } = useDashboardUser();
  const getExpirationTime = () => {
    if (typeof window === "undefined") {
      return "";
    }

    const jwtExpiration = localStorage.getItem("jwtExpiration");

    if (!jwtExpiration) {
      return "";
    }

    const expirationDate = new Date(Number(jwtExpiration) * 1000);
    return expirationDate.toLocaleString("en-GB", { hour12: false });
  };

  const [expirationTime] = useState(getExpirationTime);
  const router = useRouter();

  const handleLogout = useCallback(() => {
    localStorage.clear();
    document.cookie = "jwt=; path=/; max-age=0";
    router.push("/login");
  }, [router]);

  useEffect(() => {
    const interval = setInterval(() => {
      const currentTime = Math.floor(Date.now() / 1000);
      const storedExpiration = localStorage.getItem("jwtExpiration");

      if (storedExpiration && currentTime > Number(storedExpiration)) {
        handleLogout();
      }
    }, 900000); // Check every 15 minutes

    return () => clearInterval(interval);
  }, [handleLogout]);

  return (
    <div className="sidebar-menu-container">
      <div>
        <Link
          href={isAdmin ? "/admin" : "/admin/clanci"}
          className="sidebar-menu-logo"
        >
          <Image
            src="/images/travem-logo-grey.webp"
            alt="travem-logo-grey"
            width={80}
            height={50}
            priority
          />
        </Link>
        <div className="sidebar-menu-items">
          {isAdmin && (
            <SidebarMenuItem text="Deal Finder" href="/admin/deal-finder" />
          )}
          <SidebarMenuItem text={"Članci"} />
          {isAdmin && (
            <>
              <SidebarMenuItem text={"Države"} />
              <SidebarMenuItem text={"Mjesta"} />
              <SidebarMenuItem text={"Sadržaj"} />
              <SidebarMenuItem text={"Newsletter"} />
              <SidebarMenuItem text={"Komentari"} />
              <SidebarMenuItem text={"BookMe"} />
            </>
          )}
        </div>
      </div>
      <div className="sidebar-menu-items">
        {isAdmin && (
          <SidebarMenuItem text="Korisnici" href="/admin/korisnici" />
        )}
        <div style={{ padding: "16px" }}>
          Token ističe u: <br /> {expirationTime}
        </div>
        <div
          className="sidebar-menu-item-container"
          onClick={handleLogout}
          style={{ cursor: "pointer" }}
        >
          <SignOut size={32} /> Odjava
        </div>
      </div>
    </div>
  );
};

export default SidebarMenu;
