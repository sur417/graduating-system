import React from "react";

export default function Card({
  title,
  children,
  right,
}: {
  title?: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="cardPanel">
      {(title || right) && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
          {title && <h3 style={{ margin: 0, fontWeight: 600, fontSize: "1.1rem" }}>{title}</h3>}
          {right && <div>{right}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
