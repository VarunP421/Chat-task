import React from "react";
import { useConnect } from "../context/ConnectContext";

export default function CcpSidebar() {
  const { ccpContainerRef, agentName, connectError } = useConnect();

  return (
    <aside className="ccp-sidebar">
      <div className="ccp-heading">
        <span className="eyebrow">AGENT CONSOLE</span>
        <strong>{agentName === "Not logged in" ? "Sign in to Connect" : agentName}</strong>
        <span className="ccp-hint">
          {agentName === "Not logged in"
            ? "The Amazon Connect sign-in will open here."
            : "Your contact panel is ready."}
        </span>
      </div>
      {connectError && <p className="connect-error">{connectError}</p>}
      <div ref={ccpContainerRef} className="ccp-container" />
    </aside>
  );
}
