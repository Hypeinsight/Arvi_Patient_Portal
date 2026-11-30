"use client";

import { useState } from "react";
import {
  CalendarCheck,
  Check,
  Clock,
  History,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import ProgressSteps from "@/components/ProgressSteps";
import AppointmentSummary, {
  stepGridClass,
} from "@/components/patients/AppointmentSummary";
import StepButtons from "@/components/patients/StepButtons";
import useIntakeStore from "@/lib/intakeStore";
import {
  createAppointmentDetails,
  updateAppointmentDetails,
} from "@/lib/api/appointment_details";

const APPOINTMENT_TYPES = [
  {
    patientType: "new",
    icon: UserPlus,
    label: "New patient",
    title: "First visit",
    description: "This is your first time visiting our clinic.",
    summary: "New patient",
  },
  {
    patientType: "followup_lt12",
    icon: CalendarCheck,
    label: "Follow-up",
    title: "Within the last 12 months",
    description:
      "You've seen this doctor in the past year and are coming back for a check-in.",
    lastVisit: "Last visit: under 12 months ago",
    summary: "Follow-up (less than 12 months)",
  },
  {
    patientType: "followup_gt12",
    icon: History,
    label: "Follow-up",
    title: "More than 12 months ago",
    description: "It's been over a year since your last visit with this doctor.",
    lastVisit: "Last visit: 12+ months ago",
    summary: "Follow-up (more than 12 months)",
  },
];

// A radio option: the whole card is clickable and arrow keys move between them
function TypeCard({ type, selected, disabled, onSelect }) {
  const Icon = type.icon;
  return (
    <label
      className={`relative flex flex-col items-start p-5 xl:p-6 short:p-4 rounded-2xl border-2 transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[#0575E61F] ${
        selected
          ? "border-[#0575E6] bg-[#F3F8FE]"
          : "border-gray-200 bg-white hover:border-[#0575E67A]"
      } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
    >
      <input
        type="radio"
        name="appointment-type"
        value={type.patientType}
        checked={selected}
        disabled={disabled}
        onChange={onSelect}
        className="sr-only"
      />

      <span
        aria-hidden="true"
        className={`absolute right-5 top-5 xl:right-6 xl:top-6 short:right-4 short:top-4 w-6 h-6 rounded-full flex items-center justify-center ${
          selected
            ? "bg-gradient-to-tr from-[#032B4A] to-[#0575E6] text-white"
            : "border-2 border-gray-300 bg-white"
        }`}
      >
        {selected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
      </span>

      <span className="flex items-center justify-center w-12 h-12 short:w-10 short:h-10 rounded-xl bg-[#0575E614] text-[#0575E6]">
        <Icon className="w-6 h-6 short:w-5 short:h-5" />
      </span>

      <span className="mt-4 short:mt-2.5 text-[0.6875rem] font-semibold tracking-[0.08em] uppercase text-[#0057B7]">
        {type.label}
      </span>
      <span className="mt-1 short:mt-0.5 text-base xl:text-lg short:text-base font-semibold text-[#032B4A]">
        {type.title}
      </span>
      <span className="mt-1.5 short:mt-1 text-sm short:text-[0.8125rem] text-gray-500 leading-relaxed">
        {type.description}
      </span>

      {/* mt-auto keeps the pills level when the descriptions wrap differently */}
      {type.lastVisit && (
        <span className="mt-auto pt-4 short:pt-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 short:py-1 rounded-full bg-[#0575E60F] text-xs font-medium text-[#032B4A]">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            {type.lastVisit}
          </span>
        </span>
      )}
    </label>
  );
}

export default function AppointmentType({ onNext, onBack }) {
  const { formData, sessionId, updatePatientFlow, isNewAccount } =
    useIntakeStore();
  const [loading, setLoading] = useState(false);

  // The backend only accepts "new" for accounts without a completed intake,
  // and only follow-ups for accounts that have one.
  const availableTypes = APPOINTMENT_TYPES.filter((type) =>
    isNewAccount ? type.patientType === "new" : type.patientType !== "new",
  );

  const [selectedType, setSelectedType] = useState(
    formData.appointment?.appointment_type ??
      formData.appointment?.type ??
      null,
  );
  const selected = availableTypes.find(
    (type) => type.patientType === selectedType,
  );

  // Clicking a card only selects it; Continue saves the choice and moves on,
  // like the other form steps
  const handleNext = async () => {
    if (!selected) return;

    const payload = {
      appointment_type: selected.patientType,
    };

    setLoading(true);
    try {
      const data = formData.appointment
        ? await updateAppointmentDetails(sessionId, payload)
        : await createAppointmentDetails(sessionId, payload);

      if (!data.success) {
        toast.error(data.message || "Error selecting type");
        return;
      }

      updatePatientFlow(data.patient_type, data.screens);
      onNext(payload, "appointment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col px-4 md:px-8 lg:px-16 font-poppins">
      <div className="flex-1 flex flex-col pb-8 short:pb-2">
        <div className="flex flex-col w-full max-w-8xl mx-auto">
          <ProgressSteps />

          {/* Same layout as the Clinic & Doctor step */}
          <div className={stepGridClass}>
            <div className="flex flex-col bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-8 xl:p-10 short:sm:px-7 short:sm:py-5">
              <h1 className="text-xl sm:text-2xl xl:text-[1.75rem] short:sm:text-[1.375rem] font-semibold text-[#032B4A] tracking-tight">
                Choose your appointment type
              </h1>
              <p className="mt-1.5 short:mt-0.5 text-sm short:text-[0.8125rem] text-gray-500">
                {isNewAccount
                  ? "Select the type of visit to continue."
                  : "When did you last see this doctor?"}
              </p>

              <div
                role="radiogroup"
                aria-label="Appointment type"
                className={`mt-6 short:mt-3 flex-1 grid grid-cols-1 gap-4 ${
                  availableTypes.length > 1 ? "md:grid-cols-2" : ""
                }`}
              >
                {availableTypes.map((type) => (
                  <TypeCard
                    key={type.patientType}
                    type={type}
                    selected={type === selected}
                    disabled={loading}
                    onSelect={() => setSelectedType(type.patientType)}
                  />
                ))}
              </div>

              <StepButtons
                onBack={onBack}
                onNext={handleNext}
                disabled={!selected}
                loading={loading}
              />
            </div>

            <AppointmentSummary
              clinic={formData.doctor?.organization_name}
              doctor={formData.doctor?.doctor_name}
              date={formData.doctor?.appointment_date}
              type={selected?.summary}
              showType
            />
          </div>
        </div>
      </div>
    </div>
  );
}
