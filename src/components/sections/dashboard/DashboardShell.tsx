"use client";
import { ResizablePanelGroup } from "@/components/ui/resizable";
import { UseMediaQuery } from "@/hooks/useMediaQuery";
import React from "react";
import ChatSidebar from "./ChatSidebar";

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const isMobile = UseMediaQuery("(max-width: 768px)");
  return (
    <div className="h-[calc(100dvh-3.5rem)]">
      <ResizablePanelGroup direction={isMobile ? "vertical" : "horizontal"}>
        <ChatSidebar />
        {children}
      </ResizablePanelGroup>
    </div>
  );
}
