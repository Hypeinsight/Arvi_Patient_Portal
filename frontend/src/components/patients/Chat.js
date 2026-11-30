"use client";

import React, { useEffect, useState, useRef } from "react";
import {
  SendHorizontal,
  ArrowLeft,
  Check,
  Loader2,
  ArrowUp,
  TriangleAlert,
  RotateCw,
} from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";
import useIntakeStore from "@/lib/intakeStore";
import {
  fetchChatHistory,
  sendChatMessage,
  submit as submitChat,
} from "@/lib/api/chat";
import { retryDelivery } from "@/lib/api/clinics";
import InfoCard from "@/components/InfoCard";
import AllSet from "@/components/patients/AllSet";

// Starters for the patient's first reply. Clicking one fills the input so the
// patient can finish it in their own words; nothing is sent automatically.
const SUGGESTIONS = [
  "The main reason for my visit today is...",
  "I've noticed a new symptom recently...",
  "Why do you need to know this?",
];

export default function Chat({ onBack }) {
  const { sessionId, formData } = useIntakeStore();
  const [messages, setMessages] = useState([]);
  // The intake is saved but didn't reach the clinic; offer a retry
  const [deliveryFailed, setDeliveryFailed] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [chatEnded, setChatEnded] = useState(false);
  const [showAllSet, setShowAllSet] = useState(false);
  const [showBackConfirm, setShowBackConfirm] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  // Fetch chat history from Redis if the page refreshes
  useEffect(() => {
    const loadHistory = async () => {
      if (!sessionId) {
        setInitializing(false);
        return;
      }
      const data = await fetchChatHistory(sessionId);
      if (data.success && data.chat_messages.length > 0) {
        setMessages(data.chat_messages);
      }
      setInitializing(false);
    };
    loadHistory();
  }, [sessionId]);

  // Auto scroll to bottom on new messages. Scroll only the conversation box;
  // scrollIntoView would also shift the card and the page.
  useEffect(() => {
    const el = scrollRef.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  // Restore focus after the chat API finishes and the input is re-enabled.
  useEffect(() => {
    if (!loading && !chatEnded) {
      inputRef.current?.focus();
    }
  }, [loading, chatEnded]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;

    el.style.height = "auto";

    const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
    const maxHeight = lineHeight * 3; // cap at 3 rows

    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [input]);

  const sendMessage = async (userMessage) => {
    if (!userMessage || loading) return; // Prevent sending empty messages or sending while loading

    // Optimistically add user message to display
    const pending = { role: "user", content: userMessage };
    setMessages((prev) => [...prev, pending]);
    setLoading(true);

    // The message wasn't sent (e.g. it couldn't be masked securely): take it
    // back out of the chat and put it back in the input to resend
    const unsend = (error) => {
      setMessages((prev) => prev.filter((msg) => msg !== pending));
      setInput((current) => current || userMessage);
      toast.error(error || "Your message wasn't sent. Please try again.");
    };

    try {
      const data = await sendChatMessage(sessionId, userMessage);

      if (data.success) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.message },
        ]);
        if (data.chat_ended) {
          setChatEnded(true);
        }
      } else {
        unsend(data.message);
      }
    } catch {
      unsend();
    } finally {
      setLoading(false);
    }
  };

  const handleSend = () => {
    const userMessage = input.trim();
    if (!userMessage || loading) return;
    setInput("");
    sendMessage(userMessage);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSubmit = async () => {
    if (loading || submitting) return;

    setSubmitting(true);
    try {
      const data = await submitChat(sessionId);

      if (!data.success) {
        toast.error(data.message || "Could not send your details. Please try again.");
        return;
      }
      if (data.delivered) {
        setShowAllSet(true);
      } else {
        setDeliveryFailed(true);
      }
    } catch {
      toast.error("Could not send your details. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Resends the saved intake; arvi ignores a duplicate if an earlier try got through
  const handleRetryDelivery = async () => {
    if (submitting) return;

    setSubmitting(true);
    try {
      const data = await retryDelivery(sessionId);
      if (data.success) {
        setDeliveryFailed(false);
        setShowAllSet(true);
      } else {
        toast.error("We still couldn't reach your clinic. Please try again shortly.");
      }
    } catch {
      toast.error("We still couldn't reach your clinic. Please try again shortly.");
    } finally {
      setSubmitting(false);
    }
  };

  const hasMessages = messages.length > 0;
  const hasReplied = messages.some((msg) => msg.role === "user");
  // Only offer suggestions until the patient answers the first question
  const showSuggestions =
    hasMessages &&
    !hasReplied &&
    !chatEnded &&
    !loading &&
    !submitting;

  // Continuing from Review starts the chat afresh, so warn before losing
  // answers; before any reply there's nothing to lose
  const handleBack = () => {
    if (hasReplied) setShowBackConfirm(true);
    else onBack();
  };

  // Escape closes the confirm popup
  useEffect(() => {
    if (!showBackConfirm) return;
    const handleKey = (event) => {
      if (event.key === "Escape") setShowBackConfirm(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [showBackConfirm]);

  const handleSuggestion = (suggestion) => {
    setInput(suggestion);
    inputRef.current?.focus();
  };

  return (
    <div className="px-4 pb-4 md:px-8 lg:px-16 font-poppins">
      {/* Narrower than the form steps so it reads like a chat window */}
      <div className="max-w-4xl xl:max-w-5xl mx-auto flex flex-col w-full flex-1 min-h-0">
        {/* Chat card. Its height fills the screen below the logo: the
            subtracted amount is the layout's padding, the logo bar and gaps */}
        <div className="relative bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden flex flex-col h-[calc(100dvh-8rem)] md:h-[calc(100dvh-9.5rem)] short:h-[calc(100dvh-6rem)] min-h-[26rem]">
          {/* Header, on the same background as the conversation so they read
              as one box; messages fade out as they scroll under it. Icon and
              title centred; Back sits on the left and Submit on the right. Side
              padding keeps the title clear of them on narrow screens */}
          <div className="relative z-10 shrink-0 flex flex-col items-center text-center px-28 sm:px-32 pt-2.5 pb-1 bg-[#F8FAFC] after:absolute after:inset-x-0 after:top-full after:h-4 after:bg-gradient-to-b after:from-[#F8FAFC] after:to-transparent after:pointer-events-none">
            <Image
              src="/arvi-icon.png"
              alt=""
              width={24}
              height={24}
              priority
              className="w-6 h-6"
            />
            <h1 className="text-sm sm:text-[0.9375rem] font-semibold text-[#032B4A] leading-tight">
              Welcome arvi Chat
            </h1>
            <p className="text-[0.6875rem] text-[#4f7ca8] leading-tight">
              Your pre-visit chat with arvi
            </p>

            {/* Hidden once the intake has been saved as submitted */}
            {!deliveryFailed && (
              <button
                type="button"
                onClick={handleBack}
                disabled={loading || submitting}
                className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 h-9 px-4 shrink-0 rounded-xl border border-gray-300 bg-white text-sm font-medium text-[#032B4A] inline-flex items-center justify-center gap-2 cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            )}

            {/* Ends the chat and sends what's been shared so far; offered
                once the patient has replied */}
            {hasReplied && !chatEnded && !deliveryFailed && (
              <button
                type="button"
                onClick={() => handleSubmit()}
                disabled={loading || submitting}
                className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 h-9 px-4 shrink-0 rounded-xl border border-[#0575E6] bg-[#0575E60F] text-sm font-medium text-[#0575E6] inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-[#0575E61F] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Submit
                    <SendHorizontal className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>

          {/* Conversation, on a flat light grey */}
          <div
            ref={scrollRef}
            className="relative flex-1 min-h-0 overflow-y-auto no-scrollbar bg-[#F8FAFC] px-4 sm:px-10 pt-5 pb-4"
          >
            {initializing && (
              <div className="flex justify-center text-[#0575E6]/60">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            )}

            {/* Message list */}
            {/* Full width of the card, so wide screens don't leave empty
                margins; the bubbles themselves are capped instead */}
            <div className="flex flex-col gap-4 w-full">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] sm:max-w-[75%] lg:max-w-[65%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-gradient-to-tr from-[#032B4A] to-[#0575E6] text-white rounded-br-none"
                        : "bg-white border border-gray-200 shadow-sm text-[#032B4A] rounded-bl-none"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {/* Loading indicator */}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-gray-200 shadow-sm text-[#4f7ca8] px-4 py-3 rounded-2xl rounded-bl-none text-sm">
                    Typing...
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Composer */}
          <div className="relative px-4 sm:px-10 pt-3 pb-4 shrink-0 bg-white border-t border-gray-200">
            <div className="w-full">
              {deliveryFailed ? (
                <div
                  role="alert"
                  className="flex flex-col sm:flex-row sm:items-center gap-3 bg-white/90 backdrop-blur-sm border border-red-200 rounded-2xl shadow-sm px-4 py-3"
                >
                  <TriangleAlert className="w-6 h-6 shrink-0 text-red-500" strokeWidth={1.75} />
                  <div className="flex-1 text-sm">
                    <p className="font-medium text-[#032B4A]">
                      Your details are saved, but we couldn&apos;t reach{" "}
                      {formData.doctor?.organization_name || "your clinic"}.
                    </p>
                    <p className="text-[#4f7ca8]">
                      Please try again so your doctor receives them before your
                      appointment.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetryDelivery}
                    disabled={submitting}
                    className="h-10 px-5 shrink-0 rounded-xl bg-gradient-to-tr from-[#032B4A] to-[#0575E6] text-sm font-medium text-white inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <RotateCw className="w-4 h-4" />
                        Try again
                      </>
                    )}
                  </button>
                </div>
              ) : chatEnded ? (
                <InfoCard
                  title="You're Almost Done"
                  description="Thank you for completing your intake. Tap Send your details to securely share your information with your healthcare team."
                  className="mb-0"
                  icon={Check}
                  buttonIconClassName="text-white"
                  buttonText="Send your details"
                  buttonIcon={SendHorizontal}
                  buttonClassName="flex-row-reverse !px-5"
                  buttonDisabled={loading || submitting}
                  onClick={() => handleSubmit()}
                  loading={submitting}
                />
              ) : (
                <>
                  {/* Suggestions for the first reply */}
                  {showSuggestions && (
                    <div className="mb-3">
                      <p className="text-xs text-[#4f7ca8] mb-2">
                        Suggestions on what to tell arvi
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {SUGGESTIONS.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => handleSuggestion(suggestion)}
                            className="text-left px-3 py-2 rounded-xl bg-white/70 backdrop-blur-sm border border-[#0575E61F] shadow-sm text-xs sm:text-sm text-[#032B4A] cursor-pointer hover:bg-white hover:border-[#0575E6]/40 transition-colors"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Input */}
                  <div className="flex items-end gap-2 bg-white/90 backdrop-blur-sm border border-[#0575E63D] rounded-xl shadow-sm pl-4 pr-2 py-2 focus-within:border-[#0575E6] transition-colors">
                    <textarea
                      ref={inputRef}
                      rows={1}
                      className="flex-1 bg-transparent no-scrollbar leading-5 outline-none resize-none text-sm text-[#032B4A] placeholder:text-[#4f7ca8]/70 py-2.5"
                      placeholder="Type your answer here..."
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      disabled={loading || submitting}
                    />
                    <button
                      onClick={handleSend}
                      disabled={loading || submitting || !input.trim()}
                      aria-label="Send message"
                      className="shrink-0 w-10 h-10 rounded-xl bg-gradient-to-tr from-[#032B4A] to-[#0575E6] text-white inline-flex items-center justify-center shadow-md shadow-[#0575E6]/20 cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-30 disabled:shadow-none disabled:cursor-not-allowed"
                    >
                      <ArrowUp size={20} strokeWidth={2.25} />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {showBackConfirm && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="chat-back-title"
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#032B4A]/40 p-4"
            >
              <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
                <h2
                  id="chat-back-title"
                  className="text-base font-semibold text-[#032B4A]"
                >
                  Go back to review?
                </h2>
                <p className="mt-2 text-sm text-gray-600 leading-relaxed">
                  Your chat answers won&apos;t be kept. The chat will start
                  again when you continue.
                </p>
                <div className="mt-5 flex flex-col-reverse xs:flex-row xs:justify-end gap-3">
                  <button
                    type="button"
                    onClick={onBack}
                    className="h-10 px-5 rounded-xl border border-gray-300 bg-white text-sm font-medium text-[#032B4A] cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-colors"
                  >
                    Go back
                  </button>
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setShowBackConfirm(false)}
                    className="h-10 px-5 rounded-xl bg-gradient-to-tr from-[#032B4A] to-[#0575E6] text-sm font-medium text-white cursor-pointer hover:opacity-95 transition-opacity"
                  >
                    Stay in chat
                  </button>
                </div>
              </div>
            </div>
          )}

          {showAllSet && (
            <AllSet
              doctorName={formData.doctor?.doctor_name}
              clinicName={formData.doctor?.organization_name}
            />
          )}
        </div>
      </div>
    </div>
  );
}
