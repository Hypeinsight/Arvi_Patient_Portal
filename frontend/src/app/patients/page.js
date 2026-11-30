"use client";

import { useEffect, useRef } from "react";

import useIntakeStore from "@/lib/intakeStore";

import MainPage from "@/components/patients/MainPage";
import RegisterForm from "@/components/patients/RegisterForm";
import ClinicDoctor from "@/components/patients/ClinicDoctor";
import AppointmentType from "@/components/patients/AppointmentType";
import PersonalDetails from "@/components/patients/PersonalDetails";
import MedicalDetails from "@/components/patients/MedicalDetails";
import ReviewAndSubmit from "@/components/patients/ReviewAndSubmit";
import Chat from "@/components/patients/Chat";
import { useRouter } from "next/navigation";

const SCREEN_MAP = {
  choose_access_method: MainPage,
  register: RegisterForm,
  choose_clinic_doctor: ClinicDoctor,
  choose_appointment_type: AppointmentType,
  // account_setup: AccountSetup,
  // upload_personal_details: UploadPersonalDetails,
  personal_details: PersonalDetails,
  // upload_medical_details: UploadMedicalDetails,
  medical_details: MedicalDetails,
  review_submit: ReviewAndSubmit,
  chat: Chat,
};

const PUBLIC_SCREENS = new Set(["choose_access_method"]);

const CENTRED_SCREENS = new Set(["choose_access_method", "register"]);

// Sit right under the logo with no extra top spacing
const FLUSH_SCREENS = new Set(["chat"]);

export default function PatientsPage() {
  const router = useRouter();
  const {
    screens,
    currentIndex,
    goNext,
    goBack,
    saveStepData,
    getProgress,
    patientType,
    sessionId,
  } = useIntakeStore();

  // return <UploadPersonalDetails onNext={() => {}} onBack={() => {}} progress={{ percent: 100 }} />;
  const currentScreen = screens[currentIndex];
  const isPublic = PUBLIC_SCREENS.has(currentScreen);

  // The whole form lives on one URL, so record each screen as a browser
  // history entry to make the browser's Back/Forward buttons move between steps.
  // Entries carry the session id: entries left by an earlier intake in this
  // tab are ignored, so Back can't jump into another intake's steps (e.g. its
  // chat).
  const changedByBrowser = useRef(false);

  useEffect(() => {
    if (!currentScreen || !sessionId) return;
    if (changedByBrowser.current) {
      changedByBrowser.current = false;
      return;
    }

    // Keep Next.js's own history state, only add our step to it
    const state = window.history.state ?? {};
    const sameSession = state.intakeSession === sessionId;
    if (sameSession && state.intakeStep === currentScreen) return;

    // Moving back inside the app (Previous, progress line): go back through
    // history instead of adding an entry, so the browser's Back never takes
    // the patient forward again
    const entryIndex = sameSession ? screens.indexOf(state.intakeStep) : -1;
    if (entryIndex > currentIndex) {
      window.history.go(currentIndex - entryIndex);
      return;
    }

    if (!sameSession) {
      // New intake: the current entry becomes its start. Drop the sign-in
      // view's marker so Back to the start doesn't reopen the login form
      const { authMode: _signInView, ...rest } = state;
      window.history.replaceState(
        { ...rest, intakeSession: sessionId, intakeStep: screens[0] },
        "",
      );
      if (currentIndex === 0) return;
    }

    window.history.pushState(
      { ...window.history.state, intakeSession: sessionId, intakeStep: currentScreen },
      "",
    );
  }, [currentScreen, currentIndex, screens, sessionId]);

  useEffect(() => {
    const handlePopState = (event) => {
      const entry = event.state ?? {};
      const { sessionId, screens, currentIndex, setCurrentIndex, reset } =
        useIntakeStore.getState();

      // Not part of this intake: from before it started or from an earlier one
      if (!sessionId || !screens.length || entry.intakeSession !== sessionId) return;

      const index = screens.indexOf(entry.intakeStep);
      if (index === -1 || index === currentIndex) return;

      // Back from the chat ends the intake and returns to the start page
      if (screens[currentIndex] === "chat") {
        const leave = window.confirm(
          "Leave the chat? Your chat answers won't be sent to your doctor.",
        );
        if (leave) {
          reset();
          router.replace("/");
        } else {
          window.history.pushState(
            { ...window.history.state, intakeSession: sessionId, intakeStep: "chat" },
            "",
          );
        }
        return;
      }

      changedByBrowser.current = true;
      setCurrentIndex(index);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [router]);

  useEffect(() => {
    if (!screens.length) return;
    if (isPublic) return;

    const needsToken =
      patientType === "followup_lt12" || patientType === "followup_gt12";

    if (needsToken) {
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("user_token")
          : null;
      if (!token) router.replace("/");
    } else {
      // guest / new - just need a valid session, no token expected
      if (!sessionId) router.replace("/");
    }
  }, [screens, currentIndex, isPublic, patientType, sessionId, router]);

  if (!screens.length) {
    console.log("No screens available, showing MainPage");
    return <MainPage onNext={() => goNext()} />;
  }

  if (!isPublic) {
    const needsToken =
      patientType === "followup_lt12" || patientType === "followup_gt12";
    if (needsToken) {
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("user_token")
          : null;
      if (!token) return null;
    } else if (!sessionId) {
      return null;
    }
  }

  const CurrentComponent = SCREEN_MAP[currentScreen];
  const progress = getProgress();

  if (!CurrentComponent) {
    console.log("Unknown screen: ", currentScreen);
    return <p>Unknown screen: {currentScreen}</p>;
  }

  const screen = (
    <CurrentComponent
      onNext={(data, section) => {
        if (data && section) saveStepData(section, data);
        goNext();
      }}
      onBack={goBack}
      progress={progress}
    />
  );

  // flex-1 fills <main>, so its centring no longer pushes the step down
  return CENTRED_SCREENS.has(currentScreen) ? (
    screen
  ) : (
    // flex-col lets a step stretch to the bottom of the screen with flex-1
    <div
      className={`flex-1 flex flex-col ${
        FLUSH_SCREENS.has(currentScreen) ? "" : "pt-4 md:pt-6 short:pt-2"
      }`}
    >
      {screen}
    </div>
  );
}
