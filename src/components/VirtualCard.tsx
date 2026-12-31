import type { ReactNode } from "react";
import { DustMark } from "./Logo";

export function VirtualCard({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`virtual-card ${className}`}>
      <div className="virtual-card-halftone" aria-hidden="true">
        <DustMark size={148} color="#d5e4f2" />
      </div>
      <div className="virtual-card-body">{children}</div>
    </div>
  );
}
