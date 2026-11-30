"use client";

import { Check } from "lucide-react";
import useIntakeStore from "@/lib/intakeStore";

const SCREEN_LABELS = {
  choose_clinic_doctor: "Clinic & Doctor",
  choose_appointment_type: "Appointment Type",
  account_setup: "Account Setup",
  upload_personal_details: "Upload Personal Details",
  personal_details: "Personal Details",
  upload_medical_details: "Upload Medical Details",
  medical_details: "Medical Details",
  review_submit: "Review & Submit",
};

const NON_PROGRESS_SCREENS = new Set([
  "choose_access_method",
  "register",
  "chat",
  "all_set",
]);

const formatScreenLabel = (screen) =>
  SCREEN_LABELS[screen] ??
  screen
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export default function ProgressSteps() {
  const { screens, currentIndex, goTo } = useIntakeStore();
  const currentScreen = screens[currentIndex];
  const currentScreenIndex = screens.indexOf(currentScreen);
  const progressScreens = screens.filter(
    (screen) => !NON_PROGRESS_SCREENS.has(screen),
  );

  if (!progressScreens.length) return null;

  // One slim row: each label sits beside its number, with a line to the next
  return (
    <nav aria-label="Intake progress" className="font-poppins py-1">
      <ol className="flex items-center">
        {progressScreens.map((screen, index) => {
          const screenIndex = screens.indexOf(screen);
          const isCurrent = screen === currentScreen;
          const isCompleted = screenIndex < currentScreenIndex;
          const isLast = index === progressScreens.length - 1;

          return (
            <li
              key={screen}
              className={`flex items-center ${isLast ? "" : "flex-auto"}`}
              aria-current={isCurrent ? "step" : undefined}
            >
              {/* Completed steps are links back to that screen */}
              <button
                type="button"
                onClick={() => goTo(screenIndex)}
                disabled={!isCompleted}
                aria-label={
                  isCompleted
                    ? `Go back to ${formatScreenLabel(screen)}`
                    : undefined
                }
                className={`group flex items-center gap-2 xl:gap-2.5 ${
                  isCompleted ? "cursor-pointer" : "cursor-default"
                }`}
              >
                {/* Step marker */}
                <span
                  className={`w-8 h-8 short:w-7 short:h-7 shrink-0 rounded-full flex items-center justify-center text-sm short:text-[0.8125rem] font-semibold transition-all duration-300 ${
                    isCurrent
                      ? "bg-gradient-to-tr from-[#032B4A] to-[#0575E6] text-white ring-4 ring-[#0575E624]"
                      : isCompleted
                        ? "bg-gradient-to-tr from-[#032B4A] to-[#0575E6] text-white group-hover:ring-4 group-hover:ring-[#0575E624]"
                        : "bg-white border-2 border-gray-300 text-gray-600"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="w-4 h-4" strokeWidth={3} />
                  ) : (
                    index + 1
                  )}
                </span>

                {/* Step label; small screens only show the current one */}
                <span
                  className={`whitespace-nowrap text-[0.8125rem] xl:text-[0.9375rem] leading-tight ${
                    isCurrent
                      ? "font-semibold text-[#032B4A]"
                      : isCompleted
                        ? "hidden lg:inline font-medium text-[#032B4A] group-hover:underline"
                        : "hidden lg:inline text-gray-500"
                  }`}
                >
                  {formatScreenLabel(screen)}
                </span>
              </button>

              {/* Connector to the next step */}
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`flex-1 min-w-1 h-px mx-1.5 sm:mx-2 xl:mx-3 transition-colors duration-300 ${
                    isCompleted ? "bg-gradient-to-r from-[#032B4A] to-[#0575E6]" : "bg-gray-300"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
