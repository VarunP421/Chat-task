import React from "react";
import { useConnect } from "../context/ConnectContext";

export default function CallerDetailsCard() {
  const { agentName, agentState, callStatus, callerData } = useConnect();

  return (
    <main className="agent-main">
      <header className="agent-header">
        <div>
          <span className="eyebrow">GUEST SERVICES</span>
          <h1>Agent workspace</h1>
          <p>Customer details and booking context appear here when a contact arrives.</p>
        </div>
        <span className="status-pill"><i /> {agentState}</span>
      </header>

      <section className="contact-status">
        <div><span className="eyebrow">CONTACT STATUS</span><strong>{callStatus}</strong></div>
        <span>{callerData?.channel || "No active contact"}</span>
      </section>

      {!callerData ? (
        <section className="empty-contact">
          <div className="empty-icon">✦</div>
          <h2>Ready for your next guest</h2>
          <p>Incoming voice and chat contacts will show their contact details and flow attributes here.</p>
        </section>
      ) : (
        <div className="caller-card">
          <span className="eyebrow">ACTIVE CONTACT</span>
          <h2>{callerData.attributes.CustomerName || "Guest"}</h2>
          <div className="contact-facts">
            <div><span>Contact ID</span><strong>{callerData.contactId}</strong></div>
            <div><span>Phone</span><strong>{callerData.phoneNumber}</strong></div>
            <div><span>Queue</span><strong>{callerData.queueName}</strong></div>
          </div>
          <div className="attributes-heading">
            <h3>Guest & booking details</h3>
            <span>{Object.keys(callerData.attributes).length} attributes</span>
          </div>
          {Object.keys(callerData.attributes).length === 0 ? (
            <p className="muted-copy">No contact attributes were provided.</p>
          ) : (
            <dl className="attribute-list">
              {Object.entries(callerData.attributes).map(([key, value]) => (
                <div key={key}><dt>{key}</dt><dd>{value || "—"}</dd></div>
              ))}
            </dl>
          )}
        </div>
      )}
    </main>
  );
}
