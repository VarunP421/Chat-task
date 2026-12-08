import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import "amazon-connect-streams";

const ConnectContext = createContext(null);

const CCP_URL =
  import.meta.env.VITE_CONNECT_CCP_URL ||
  "https://digiclarity-training-v1.my.connect.aws/ccp-v2/";

export function ConnectProvider({ children }) {
  const ccpContainerRef = useRef(null);
  const initialized = useRef(false);

  const [agentName, setAgentName] = useState("Not logged in");
  const [agentState, setAgentState] = useState("Offline");
  const [callStatus, setCallStatus] = useState("Idle");
  const [callerData, setCallerData] = useState(null);
  const [connectError, setConnectError] = useState("");

  useEffect(() => {
    if (!ccpContainerRef.current || initialized.current) return;
    initialized.current = true;

    try {
      window.connect.core.initCCP(ccpContainerRef.current, {
        ccpUrl: CCP_URL,
        loginPopup: true,
        loginPopupAutoClose: true,
        softphone: {
          allowFramedSoftphone: true,
        },
        pageOptions: {
          enableAudioDeviceSettings: true,
          enablePhoneTypeSettings: true,
        },
      });

      window.connect.agent((agent) => {
        setAgentName(agent.getName());
        setAgentState(agent.getState().name);

        agent.onStateChange((stateChange) => {
          setAgentState(stateChange.newState);
        });
      });

      window.connect.contact((contact) => {
        const updateContactInfo = () => {
          const customerConn = contact.getInitialConnection();
          const phoneNumber = customerConn?.getEndpoint()?.phoneNumber || "Not provided";
          const queue = contact.getQueue();
          const rawAttrs = contact.getAttributes();
          const attributes = {};

          for (const [key, item] of Object.entries(rawAttrs || {})) {
            attributes[key] = item?.value ?? "";
          }

          setCallerData({
            contactId: contact.getContactId(),
            phoneNumber,
            queueName: queue?.name || "Not assigned",
            channel: contact.getType?.() || "Contact",
            attributes,
          });
        };

        contact.onIncoming(() => {
          setCallStatus("Incoming");
          updateContactInfo();
        });

        contact.onConnecting(() => {
          setCallStatus("Connecting");
          updateContactInfo();
        });

        contact.onConnected(() => {
          setCallStatus("Connected");
          updateContactInfo();
        });

        contact.onEnded(() => {
          setCallStatus("After Call Work (ACW)");
        });

        contact.onDestroy(() => {
          setCallStatus("Idle");
          setCallerData(null);
        });
      });

    } catch (error) {
      setConnectError(error instanceof Error ? error.message : "Amazon Connect could not be initialized.");
    }
  }, []);

  return (
    <ConnectContext.Provider
      value={{
        ccpContainerRef,
        agentName,
        agentState,
        callStatus,
        callerData,
        connectError,
      }}
    >
      {children}
    </ConnectContext.Provider>
  );
}

export const useConnect = () => useContext(ConnectContext);
