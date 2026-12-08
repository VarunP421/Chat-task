import { useEffect, useRef, useState } from 'react';
import 'amazon-connect-chatjs';

const API_BASE = import.meta.env.VITE_API_BASE;
const CONNECT_REGION = import.meta.env.VITE_CONNECT_REGION;

const STARTER_PILLS = [
  'Book a stay',
  'Existing reservations',
  'Check-in and check-out times',
  'Amenities & Wi-Fi',
  'Speak with front desk',
];

const PARTICIPANT_JOINED = 'application/vnd.amazonaws.connect.event.participant.joined';
const PARTICIPANT_LEFT = 'application/vnd.amazonaws.connect.event.participant.left';

function getBookingPrompt(content) {
  const text = content.toLowerCase();
  const asksForInformation =
    text.includes('?') ||
    /\b(please|select|choose|tell me|provide|enter|what|which|when|how many|how long)\b/.test(
      text
    );
  if (!asksForInformation) return null;

  if (/\b(date|check[\s-]?in|arrival)\b/.test(text)) return 'date';
  if (/\b(nights?|stay length|how long)\b/.test(text)) return 'nights';
  if (/\b(room type|type of room|which room|what room|deluxe|suite|standard)\b/.test(text)) {
    return 'room';
  }
  return null;
}

export default function HotelConcierge() {
  const sessionRef = useRef(null);
  const startingRef = useRef(false);
  const bookingFlowRef = useRef(false);
  const meetingRef = useRef(null);
  const audioRef = useRef(null);
  const endRef = useRef(null);

  const [open, setOpen] = useState(true);
  const [chatStatus, setChatStatus] = useState('connecting'); // idle | connecting | connected | ended | error
  const [callStatus, setCallStatus] = useState('idle'); // idle | calling | connected | error
  const [contactId, setContactId] = useState('');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [replyPending, setReplyPending] = useState(false);
  const [hasAssistantMessage, setHasAssistantMessage] = useState(false);
  const [starterOptionsVisible, setStarterOptionsVisible] = useState(true);
  const [visibleStarterPills, setVisibleStarterPills] = useState(STARTER_PILLS);
  const [bookingPrompt, setBookingPrompt] = useState(null);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingNights, setBookingNights] = useState('');

  function appendMessage(msg) {
    if (
      msg?.Type === 'EVENT' &&
      (msg.ContentType === PARTICIPANT_JOINED || msg.ContentType === PARTICIPANT_LEFT)
    ) {
      let participant = {};
      try {
        participant = JSON.parse(msg.Content || '{}');
      } catch (err) {
        console.warn('Unable to read chat participant event', err);
      }

      if ((participant?.ParticipantRole || msg.ParticipantRole) !== 'AGENT') return;

      const agentName = participant?.DisplayName || msg.DisplayName || 'An agent';
      const eventText =
        msg.ContentType === PARTICIPANT_JOINED
          ? `${agentName} connected to the chat.`
          : `${agentName} left the chat.`;
      setMessages((prev) =>
        prev.some((m) => m.id === msg.Id)
          ? prev
          : [...prev, { id: msg.Id, role: 'SYSTEM', text: eventText, isEvent: true }]
      );
      return;
    }

    if (!msg || msg.Type !== 'MESSAGE' || !msg.Content) return;
    if (msg.ParticipantRole !== 'CUSTOMER') {
      setReplyPending(false);
      setHasAssistantMessage(true);
      setBookingPrompt(
        bookingFlowRef.current ? getBookingPrompt(msg.Content) : null
      );
    }
    setMessages((prev) =>
      prev.some((m) => m.id === msg.Id)
        ? prev
        : [
            ...prev,
            {
              id: msg.Id,
              role: msg.ParticipantRole,
              sender:
                msg.ParticipantRole === 'AGENT'
                  ? msg.DisplayName || 'Front Desk'
                  : msg.ParticipantRole === 'CUSTOMER'
                    ? 'You'
                    : 'VP AI',
              text: msg.Content,
            },
          ]
    );
  }

  async function cleanupMeeting(meeting) {
    if (!meeting) return;
    try {
      await meeting.audioVideo.stopAudioInput();
    } catch {}
    try {
      meeting.audioVideo.stop();
    } catch {}
    if (audioRef.current) {
      audioRef.current.srcObject = null;
    }
  }

  async function ensureChatSession() {
    if (sessionRef.current) {
      return sessionRef.current;
    }

    setError('');
    setHasAssistantMessage(false);
    setChatStatus('connecting');

    const res = await fetch(`${API_BASE}/start-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Guest' }),
    });

    if (!res.ok) {
      throw new Error(`start-chat failed (${res.status})`);
    }

    const data = await res.json();
    const id = data.ContactId ?? data.contactId;
    const token = data.ParticipantToken ?? data.participantToken;
    const participantId = data.ParticipantId ?? data.participantId;

    if (!id || !token) {
      throw new Error('Missing ContactId or ParticipantToken');
    }

    const session = window.connect.ChatSession.create({
      chatDetails: {
        contactId: id,
        participantToken: token,
        ...(participantId ? { participantId } : {}),
      },
      options: {
        region: CONNECT_REGION,
      },
      type: 'CUSTOMER',
    });

    await session.connect();

    session.onMessage(({ data: msg }) => {
      appendMessage(msg);
    });

    session.onEnded(() => {
      sessionRef.current = null;
      setChatStatus('ended');
      setReplyPending(false);
    });

    const transcript = await session.getTranscript({
      scanDirection: 'BACKWARD',
      sortOrder: 'ASCENDING',
      maxResults: 15,
    });
    (transcript?.data?.Transcript || []).forEach(appendMessage);

    sessionRef.current = session;
    setContactId(id);
    setChatStatus('connected');
    return session;
  }

  useEffect(() => {
    if (!open || sessionRef.current || startingRef.current) return;
    startingRef.current = true;
    ensureChatSession()
      .catch((err) => {
        setChatStatus('error');
        setError(err.message);
      })
      .finally(() => {
        startingRef.current = false;
      });
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, replyPending]);

  useEffect(() => {
    return () => {
      const meeting = meetingRef.current;
      meetingRef.current = null;
      cleanupMeeting(meeting);
    };
  }, []);

  async function sendText(raw) {
    const text = raw.trim();
    if (!text) return;
    setInput('');
    setError('');
    setBookingPrompt(null);
    try {
      const session = await ensureChatSession();
      setReplyPending(true);
      await session.controller.sendMessage({
        message: text,
        contentType: 'text/plain',
      });
    } catch (err) {
      setReplyPending(false);
      setChatStatus('error');
      setError(err.message);
    }
  }

  function selectStarter(pill) {
    if (pill === 'Check-in and check-out times' || pill === 'Amenities & Wi-Fi') {
      setVisibleStarterPills((previous) => previous.filter((item) => item !== pill));
      bookingFlowRef.current = false;
    } else {
      setStarterOptionsVisible(false);
      bookingFlowRef.current = pill === 'Book a stay';
      setBookingDate('');
      setBookingNights('');
    }
    sendText(pill);
  }

  async function startCall() {
    if (meetingRef.current) return;
    setError('');
    setCallStatus('calling');
    try {
      const res = await fetch(`${API_BASE}/start-webrtc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'Guest',
          relatedContactId: contactId,
        }),
      });
      if (!res.ok) throw new Error(`start-webrtc failed (${res.status})`);

      const { ConnectionData } = await res.json();
      const {
        ConsoleLogger,
        DefaultDeviceController,
        DefaultMeetingSession,
        LogLevel,
        MeetingSessionConfiguration,
        MeetingSessionStatusCode,
      } = await import('amazon-chime-sdk-js');

      const logger = new ConsoleLogger('HotelCall', LogLevel.WARN);
      const config = new MeetingSessionConfiguration(
        ConnectionData.Meeting,
        ConnectionData.Attendee
      );
      const devices = new DefaultDeviceController(logger);
      const meeting = new DefaultMeetingSession(config, logger, devices);

      const mics = await meeting.audioVideo.listAudioInputDevices();
      if (mics[0]) await meeting.audioVideo.startAudioInput(mics[0].deviceId);

      await meeting.audioVideo.bindAudioElement(audioRef.current);

      meeting.audioVideo.addObserver({
        audioVideoDidStart: () => {
          setCallStatus('connected');
        },
        audioVideoDidStop: (sessionStatus) => {
          const code = sessionStatus?.statusCode?.();
          const active = meetingRef.current;
          meetingRef.current = null;
          setCallStatus('idle');
          if (active === meeting) {
            cleanupMeeting(meeting);
          }

          if (
            code &&
            code !== MeetingSessionStatusCode.OK &&
            code !== MeetingSessionStatusCode.Left &&
            code !== MeetingSessionStatusCode.MeetingEnded
          ) {
            setError(`Call ended unexpectedly (code ${code})`);
          }
        },
      });

      meetingRef.current = meeting;
      meeting.audioVideo.start();
    } catch (err) {
      const active = meetingRef.current;
      meetingRef.current = null;
      await cleanupMeeting(active);
      setCallStatus('error');
      setError(err.message);
    }
  }

  async function endCall() {
    const meeting = meetingRef.current;
    meetingRef.current = null;
    setCallStatus('idle');
    await cleanupMeeting(meeting);
  }

  if (!open) {
    return (
      <button className="launcher" onClick={() => setOpen(true)}>
        Chat with us
      </button>
    );
  }

  return (
    <section className="panel">
      <header className="header">
        <div>
          <strong>VP</strong>
          <div className="sub">Chat: {chatStatus}</div>
        </div>
        <div className="actions">
          {callStatus === 'connected' ? (
            <button className="callBtn active" onClick={endCall}>
              End call
            </button>
          ) : (
            <button
              className="callBtn"
              onClick={startCall}
              disabled={callStatus === 'calling'}
            >
              {callStatus === 'calling' ? 'Calling...' : 'Call agent'}
            </button>
          )}
          <button className="iconBtn" onClick={() => setOpen(false)}>
            —
          </button>
        </div>
      </header>

      <div className="feed">
        {messages.map((m) => (
          m.isEvent ? (
            <div key={m.id} className="chat-event" role="status">
              {m.text}
            </div>
          ) : (
            <div key={m.id} className={`msg ${m.role.toLowerCase()}`}>
              <span className="sender">{m.sender}</span>
              <div className="bubble">{m.text}</div>
            </div>
          )
        ))}

        {starterOptionsVisible &&
          chatStatus !== 'connecting' &&
          (hasAssistantMessage || chatStatus === 'error' || chatStatus === 'ended') && (
            <div className="pills">
              {visibleStarterPills.map((pill) => (
                <button key={pill} className="pill" onClick={() => selectStarter(pill)}>
                  {pill}
                </button>
              ))}
            </div>
          )}

        {bookingPrompt === 'date' && (
          <div className="booking-controls">
            <label htmlFor="booking-date">Choose your check-in date</label>
            <div className="booking-input-row">
              <input
                id="booking-date"
                className="booking-input"
                type="date"
                value={bookingDate}
                onChange={(event) => setBookingDate(event.target.value)}
              />
              <button
                className="booking-submit"
                type="button"
                disabled={!bookingDate}
                onClick={() => sendText(bookingDate)}
              >
                Send
              </button>
            </div>
          </div>
        )}

        {bookingPrompt === 'nights' && (
          <div className="booking-controls">
            <label htmlFor="booking-nights">How many nights?</label>
            <div className="booking-input-row">
              <input
                id="booking-nights"
                className="booking-input"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                placeholder="Number of nights"
                value={bookingNights}
                onChange={(event) => setBookingNights(event.target.value)}
              />
              <button
                className="booking-submit"
                type="button"
                disabled={
                  !Number.isInteger(Number(bookingNights)) ||
                  Number(bookingNights) < 1
                }
                onClick={() => sendText(bookingNights)}
              >
                Send
              </button>
            </div>
          </div>
        )}

        {bookingPrompt === 'room' && (
          <div className="pills booking-room-options">
            {['Deluxe', 'Suite', 'Standard'].map((room) => (
              <button key={room} className="pill" onClick={() => sendText(room)}>
                {room}
              </button>
            ))}
          </div>
        )}

        {(chatStatus === 'connecting' ||
          replyPending ||
          (chatStatus === 'connected' && !hasAssistantMessage)) && (
          <div className="reply-pending" role="status" aria-live="polite">
            <span className="typing-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>
              {chatStatus === 'connecting'
                ? 'Starting your chat...'
                : replyPending
                  ? 'VP is typing'
                  : "Waiting for VP's welcome..."}
            </span>
          </div>
        )}

        <p className="note">
          Messages may be recorded for reservation support.
        </p>
        {error && <p className="err">{error}</p>}
        <div ref={endRef} />
      </div>

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          sendText(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter a message"
        />
        <button type="submit">Send</button>
      </form>

      <audio ref={audioRef} autoPlay />
    </section>
  );
}
