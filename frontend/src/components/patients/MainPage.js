"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ChevronRight,
  Loader2,
  Lock,
  LogIn,
  UserPlus,
  UserRound,
} from "lucide-react";
import useIntakeStore from "@/lib/intakeStore";
import { createSession } from "@/lib/api/session";
import AuthForm from "@/components/patients/AuthForm";
import ForgotPasswordForm from "@/components/patients/ForgotPasswordForm";
import { prefillSession } from "@/lib/api/session";

const AUTH_COPY = {
  login: {
    title: "Welcome back!",
    prompt: "Don't have an account?",
    switchLabel: "Create a new account now",
    switchNote: "it's free and takes less than a minute.",
  },
  register: {
    title: "Create your account",
    prompt: "Already have an account?",
    switchLabel: "Log in instead",
    switchNote: "your saved details will be filled in for you.",
  },
  forgot: {
    title: "Forgot your password?",
    prompt: "Enter the email you signed up with and we'll send you a link to choose a new one. Remembered it?",
    switchLabel: "Back to log in",
    switchNote: "",
  },
};

// Shown in the brand panel; the first is where the patient is now
const CHECK_IN_STEPS = [
  "Choose how to continue",
  "Fill in your details",
  "Review and submit",
];

// Left half of the start, log in and create account screens. Same
// background, fallback colours and rounded corner as the ARVI app's login
// page, so the two look like one product
function BrandPanel() {
  return (
    <aside
      className="relative overflow-hidden bg-[#0B1035] rounded-b-[40px] md:rounded-b-none md:rounded-br-[120px] text-white px-6 py-8 sm:px-10 md:px-12 lg:px-16 md:py-12 short:md:py-8 flex flex-col"
      // Shown while the image loads: colours sampled from the image's
      // corners, so a refresh doesn't flash a brighter colour first
      style={{
        backgroundImage:
          "radial-gradient(at 100% 100%, #341d58, transparent 60%), radial-gradient(at 0% 100%, #152b67, transparent 60%), radial-gradient(at 0% 0%, #1d0e37, transparent 55%)",
      }}
    >
      <Image
        src="/login-bg.jpg"
        alt=""
        fill
        priority
        sizes="(min-width: 768px) 45vw, 100vw"
        className="object-cover"
      />

      {/* Top padding shifts the centred text a little below the middle */}
      <div className="relative flex-1 flex flex-col w-full max-w-md xl:max-w-lg md:mx-auto md:justify-center md:pt-20 xl:pt-28 short:md:pt-12">
        <div>
          <p className="text-[0.6875rem] xl:text-xs font-semibold tracking-[0.12em] uppercase text-[#7DB9F5]">
            Patient check-in
          </p>
          <h1 className="mt-3 text-2xl lg:text-3xl xl:text-[2.25rem] font-bold leading-tight">
            Welcome to arvi Health
          </h1>
          <p className="mt-3 xl:mt-4 text-sm xl:text-[0.9375rem] text-white/75 leading-relaxed">
            Let&apos;s get you ready for your appointment. It only takes a few
            minutes.
          </p>

          {/* What the check-in involves: plain outlined numbers joined by a
              line, so they read as steps and not as buttons. Hidden on phones
              to keep the options near the top of the screen */}
          <ol className="hidden md:block mt-7 xl:mt-8 short:mt-5 cursor-default">
            {CHECK_IN_STEPS.map((step, index) => {
              const isLast = index === CHECK_IN_STEPS.length - 1;
              return (
                <li key={step} className="flex gap-3 text-[0.8125rem] xl:text-sm">
                  <span className="flex flex-col items-center" aria-hidden="true">
                    <span className="w-7 h-7 xl:w-8 xl:h-8 shrink-0 rounded-full border border-white/40 flex items-center justify-center text-xs font-semibold text-white/90">
                      {index + 1}
                    </span>
                    {!isLast && (
                      <span className="w-px h-4 short:h-3 bg-white/30" />
                    )}
                  </span>
                  <span className="h-7 xl:h-8 flex items-center text-white/90">
                    {step}
                  </span>
                </li>
              );
            })}
          </ol>

          {/* translate lowers it without moving the centred text above. One
              line once the panel is wide enough for it */}
          <p className="hidden md:flex mt-8 xl:mt-10 short:mt-5 translate-y-6 short:translate-y-4 items-start gap-2 text-[0.6875rem] min-[1160px]:whitespace-nowrap text-white/70 leading-relaxed">
            <Lock className="w-3 h-3 mt-[0.1875rem] shrink-0" />
            Your medical information is stored securely and kept confidential.
          </p>
        </div>
      </div>
    </aside>
  );
}

export default function MainPage({ onNext }) {
  const {
    initSession,
    patientType,
    clearFormData,
    sessionId,
    setPrefillData,
    saveStepData,
  } = useIntakeStore();

  const [selectedMethod, setSelectedMethod] = useState(
    patientType === "guest" ? "guest" : patientType === "new" ? "create" : null,
  );
  const [loading, setLoading] = useState(false);
  const [authMode, setAuthModeState] = useState(null);

  // Opening the log in / create account view adds a browser history entry,
  // so the browser's Back button returns to the options instead of leaving
  // the site. Switching between log in, create account and forgot password
  // replaces that entry rather than stacking more
  const setAuthMode = (mode) => {
    const state = window.history.state ?? {};
    if (mode) {
      setAuthModeState(mode);
      if (state.authMode) {
        window.history.replaceState({ ...state, authMode: mode }, "");
      } else {
        window.history.pushState({ ...state, authMode: mode }, "");
      }
    } else if (state.authMode) {
      // Closing goes back through history; the popstate handler below hides it
      window.history.back();
    } else {
      setAuthModeState(null);
    }
  };

  // Browser Back / Forward: show whichever view that history entry was
  useEffect(() => {
    const handlePopState = (event) => {
      setAuthModeState(event.state?.authMode ?? null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const handleLogin = () => {
    setSelectedMethod("login");
    setAuthMode("login");
  };

  const handleCreateAccount = () => {
    setSelectedMethod("create");
    setAuthMode("register");
  };

  const handleClose = () => {
    setAuthMode(null);
  };

  // Escape returns from the sign-in view to the access options
  useEffect(() => {
    if (!authMode) return;
    const handleKey = (event) => {
      if (event.key === "Escape") setAuthMode(null);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [authMode]);

  const handleAuthSuccess = async (userId) => {
    const data = await createSession("pending", userId);

    if (data.success) {
      // Stay on the sign-in view until the next step shows, so the access
      // options don't flash up while the prefill loads
      initSession(data.session_id, data.patient_type, data.screens, data.is_new_account);

      // New accounts are booked as new patients by the backend, with no
      // appointment type screen; keep the store in step for the review
      if (data.patient_type === "new") {
        saveStepData("appointment", { appointment_type: "new" });
      }

      // Fill the form from the account's last intake (or its sign-up email)
      const prefillData = await prefillSession(data.session_id);
      if (prefillData.success && prefillData.prefill) {
        setPrefillData(prefillData.prefill);
      }

      onNext();
    }
  };

  const handleSelect = async (method) => {
    setSelectedMethod(method);
    setLoading(true);

    const newPatientType = method === "guest" ? "guest" : "new";

    // Clear form data only if the patient type has changed
    if (newPatientType !== patientType) {
      clearFormData();
    }

    if (newPatientType !== patientType || !sessionId) {
      const data = await createSession(newPatientType, null);
      if (data.success) {
        initSession(data.session_id, data.patient_type, data.screens, data.is_new_account);
      } else {
        setLoading(false);
        return;
      }
    }

    onNext();
    setLoading(false);
  };

  const accessOptions = [
    {
      id: "login",
      icon: LogIn,
      title: "Log in",
      badge: "Returning patients",
      description: "Continue with your saved details.",
      onClick: handleLogin,
    },
    {
      id: "create",
      icon: UserPlus,
      title: "Create account",
      description:
        "Save your information, track appointments and access your records anytime.",
      onClick: handleCreateAccount,
    },
    {
      id: "guest",
      icon: UserRound,
      title: "Continue as guest",
      description:
        "Quick entry for this appointment only. Nothing is saved for next time.",
      onClick: () => handleSelect("guest"),
    },
  ];

  // The patient's earlier choice, otherwise Log in as the suggested option
  const highlightedOption = selectedMethod ?? "login";

  if (authMode) {
    const copy = AUTH_COPY[authMode];

    const switchMode = () => {
      const next = authMode === "login" ? "register" : "login";
      setAuthMode(next);
      setSelectedMethod(next === "register" ? "create" : "login");
    };

    // Same full-screen split as the options screen, with the form in a
    // centred light-blue card like the ARVI app's login page
    return (
      <div className="fixed inset-0 z-30 overflow-y-auto bg-white font-poppins">
        <div className="min-h-full grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <BrandPanel />

          <section
            aria-labelledby="auth-heading"
            className="px-5 py-6 sm:px-10 md:px-12 lg:px-16 md:py-8 short:md:py-5 flex flex-col"
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4f7ca8] cursor-pointer hover:text-[#032B4A] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            </div>

            <div className="flex-1 flex items-center justify-center py-6 short:py-3">
              <div className="w-full max-w-[25rem] bg-[#EEF5FD] rounded-2xl px-6 py-8 sm:px-10 sm:py-10 short:py-6 short:sm:py-7">
                {/* Header */}
                <div className="flex flex-col items-center text-center">
                  <Image
                    src="/main_logo.png"
                    alt="Arvi Health"
                    width={120}
                    height={70}
                    priority
                    className="w-24 sm:w-28 short:w-20 h-auto"
                  />
                  <h2
                    id="auth-heading"
                    className="mt-4 short:mt-3 text-lg sm:text-xl font-semibold text-[#032B4A]"
                  >
                    {copy.title}
                  </h2>
                  {/* The reset form needs its instructions before the field */}
                  {authMode === "forgot" && (
                    <p className="mt-2 text-[0.8125rem] text-[#4f7ca8] leading-relaxed">
                      Enter the email you signed up with and we&apos;ll send you
                      a link to choose a new one.
                    </p>
                  )}
                </div>

                <div className="mt-6 short:mt-4">
                  {authMode === "forgot" ? (
                    <ForgotPasswordForm onBackToLogin={() => setAuthMode("login")} />
                  ) : (
                    <AuthForm
                      variant="plain"
                      isRegister={authMode === "register"}
                      onSuccess={handleAuthSuccess}
                      onForgotPassword={() => setAuthMode("forgot")}
                    />
                  )}
                </div>

                {/* Switch between log in and create account, under the button
                    as on ARVI's login page */}
                <p className="mt-4 text-center text-[0.8125rem] text-[#032B4A]">
                  {authMode === "forgot" ? "Remembered it?" : copy.prompt}{" "}
                  <button
                    type="button"
                    onClick={authMode === "forgot" ? () => setAuthMode("login") : switchMode}
                    className="font-medium text-[#0575E6] cursor-pointer hover:underline"
                  >
                    {authMode === "forgot"
                      ? "Back to log in"
                      : authMode === "login"
                        ? "Create an account"
                        : "Log in"}
                  </button>
                </p>

                {authMode !== "forgot" && (
                  <>
                    <div className="mt-5 short:mt-4 flex items-center gap-3 text-xs text-[#4f7ca8]/70">
                      <span className="flex-1 h-px bg-[#0575E61F]" />
                      or
                      <span className="flex-1 h-px bg-[#0575E61F]" />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelect("guest")}
                      disabled={loading}
                      className="mt-4 short:mt-3 w-full h-10 short:h-9 rounded-xl border border-[#0575E63D] bg-white text-[0.8125rem] font-medium text-[#032B4A] inline-flex items-center justify-center gap-2 cursor-pointer hover:border-[#0575E6] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <UserRound className="w-4 h-4" />
                          Continue as guest
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>

          </section>
        </div>
      </div>
    );
  }

  // Full-screen split layout: covers the shared page frame (logo bar and
  // padding) so the navy panel runs edge to edge. Scrolls itself on phones
  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-white font-poppins">
      <div className="min-h-full grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <BrandPanel />

        {/* Options */}
        <section
          aria-labelledby="access-heading"
          className="px-5 py-6 sm:px-10 md:px-12 lg:px-16 md:py-8 short:md:py-5 flex flex-col"
        >
          <Image
            src="/main_logo.png"
            alt="arvi Health"
            width={96}
            height={56}
            priority
            className="w-20 md:w-24 xl:w-28 h-auto"
          />

          <div className="flex-1 flex flex-col justify-center w-full max-w-xl xl:max-w-[40rem] mx-auto py-8 short:py-4">
            <h2
              id="access-heading"
              className="text-lg sm:text-xl xl:text-[1.375rem] font-semibold text-[#032B4A]"
            >
              How would you like to continue?
            </h2>

            <div className="mt-6 xl:mt-7 short:mt-4 space-y-3">
              {accessOptions.map((option) => {
                const Icon = option.icon;
                const isHighlighted = highlightedOption === option.id;
                const isBusy = loading && selectedMethod === option.id;

                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={option.onClick}
                    disabled={loading}
                    className={`group w-full text-left flex items-center gap-4 rounded-2xl border p-4 sm:p-5 xl:px-6 short:sm:py-4 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                      isHighlighted
                        ? "border-[#0575E6] bg-[#F5F9FF]"
                        : "border-[#0575E63D] bg-white hover:border-[#0575E6] hover:bg-[#F5F9FF]"
                    }`}
                  >
                    <span
                      className={`w-12 h-12 xl:w-13 xl:h-13 shrink-0 rounded-xl flex items-center justify-center ${
                        isHighlighted
                          ? "bg-gradient-to-tr from-[#032B4A] to-[#0575E6] text-white"
                          : "bg-[#0575E614] text-[#0575E6]"
                      }`}
                    >
                      <Icon className="w-5 h-5 xl:w-6 xl:h-6" strokeWidth={1.75} />
                    </span>

                    <span className="flex-1 min-w-0">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-base xl:text-[1.0625rem] font-semibold text-[#032B4A]">
                          {option.title}
                        </span>
                        {option.badge && (
                          <span className="px-2 py-0.5 rounded-full bg-[#0575E61F] text-xs font-medium text-[#0575E6]">
                            {option.badge}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs xl:text-[0.8125rem] text-[#4f7ca8] leading-snug">
                        {option.description}
                      </span>
                    </span>

                    {isBusy ? (
                      <Loader2 className="w-5 h-5 xl:w-6 xl:h-6 shrink-0 animate-spin text-[#0575E6]" />
                    ) : (
                      <ChevronRight className="w-5 h-5 xl:w-6 xl:h-6 shrink-0 text-[#4f7ca8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0575E6]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* On phones the brand panel hides this, so show it here */}
            <p className="md:hidden mt-4 flex items-start gap-2 text-xs text-[#4f7ca8]">
              <Lock className="w-4 h-4 shrink-0" />
              Your medical information is stored securely and kept confidential.
            </p>
          </div>

        </section>
      </div>
    </div>
  );
}
