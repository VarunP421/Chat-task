import React from "react";
import { ConnectProvider } from "./context/ConnectContext";
import CcpSidebar from "./components/CcpSidebar";
import CallerDetailsCard from "./components/CallerDetailsCard";
import "./App.css";

export default function App() {
   return (
    <ConnectProvider>
      <div className="agent-app">
        <CcpSidebar />
        <CallerDetailsCard />
      </div>
    </ConnectProvider>
  );
}
