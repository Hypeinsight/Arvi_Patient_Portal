"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CalendarDays,
  Loader2,
  RotateCw,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";
import ProgressSteps from "@/components/ProgressSteps";
import AppointmentSummary, {
  longDate,
  stepGridClass,
} from "@/components/patients/AppointmentSummary";
import StepButtons from "@/components/patients/StepButtons";
import useIntakeStore from "@/lib/intakeStore";
import { getClinics, getDoctors, selectDoctor } from "@/lib/api/clinics";
import DatePicker from "@/components/ui/date-picker";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

// Always open below the field; shrink to the space left (keeping a gap above
// the bottom of the window) rather than flipping up
const dropdownProps = {
  scrollable: true,
  side: "bottom",
  avoidCollisions: false,
  className:
    "max-h-[min(13rem,calc(var(--radix-select-content-available-height)-2rem))]",
};

// Appointments can be booked from today onwards
const todayISO = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

// "Dr Thomas Alwa" -> "TA"
const initials = (name = "") =>
  name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

// Tall fields with an icon, a main line and a smaller second line
// [&>svg] is the dropdown arrow on the right, made darker so it's noticed
const fieldClass =
  "w-full h-auto min-h-[3.75rem] short:min-h-[3rem] px-4 py-2.5 short:py-1.5 [&>svg]:w-5 [&>svg]:h-5 [&>svg]:opacity-100 [&>svg]:text-gray-600 [&>svg]:shrink-0 rounded-xl border border-gray-300 bg-white text-left font-poppins cursor-pointer transition-colors hover:border-gray-400 focus:outline-none focus:ring-4 focus:ring-offset-0 focus:ring-[#0575E61F] focus:border-[#0575E6] data-[state=open]:border-[#0575E6] disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-50";

const labelClass =
  "block text-sm font-semibold text-[#032B4A] mb-2 short:mb-1 short:text-[0.8125rem] font-poppins";

function FieldIcon({ children }) {
  return (
    <span className="flex items-center justify-center w-9 h-9 short:w-8 short:h-8 rounded-lg bg-[#0575E614] text-[#0575E6] shrink-0">
      {children}
    </span>
  );
}

// Icon, main text (grey while it is a placeholder) and an optional second line
function FieldContent({ icon, main, sub, placeholder = false }) {
  return (
    <span className="flex items-center gap-3 min-w-0">
      {icon}
      <span className="flex flex-col min-w-0">
        <span
          className={`text-sm md:text-[0.9375rem] truncate ${
            placeholder ? "text-gray-500" : "text-gray-900"
          }`}
        >
          {main}
        </span>
        {sub && (
          <span className="text-xs text-gray-500 truncate">{sub}</span>
        )}
      </span>
    </span>
  );
}

// Shown in place of a dropdown when its list can't be loaded
function LoadError({ message, onRetry }) {
  return (
    <div className="flex items-center justify-between gap-3 min-h-[3.75rem] short:min-h-[3.25rem] px-4 border border-red-200 bg-red-50 rounded-xl text-sm font-poppins text-red-700">
      <span>{message}</span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1 shrink-0 font-medium cursor-pointer hover:underline"
      >
        <RotateCw className="w-3.5 h-3.5" />
        Try again
      </button>
    </div>
  );
}

function LoadingField({ text }) {
  return (
    <div className="flex items-center gap-2 min-h-[3.75rem] short:min-h-[3.25rem] px-4 border border-gray-200 rounded-xl text-sm font-poppins text-gray-400">
      <Loader2 className="w-4 h-4 animate-spin" />
      {text}
    </div>
  );
}

export default function ClinicDoctor({ onNext, onBack }) {
  const { sessionId, formData } = useIntakeStore();

  // Returning patients start with the clinic and doctor from their last intake
  const [organizationId, setOrganizationId] = useState(
    formData.doctor?.organization_id ?? "",
  );
  const [doctorId, setDoctorId] = useState(formData.doctor?.doctor_id ?? "");
  // Starts as today; a date chosen earlier is kept when coming Back to this
  // step, unless it has since passed
  const [appointmentDate, setAppointmentDate] = useState(() => {
    const saved = formData.doctor?.appointment_date ?? "";
    return saved && saved >= todayISO() ? saved : todayISO();
  });

  const [clinics, setClinics] = useState([]);
  const [clinicsStatus, setClinicsStatus] = useState("loading");
  const [doctors, setDoctors] = useState([]);
  const [doctorsStatus, setDoctorsStatus] = useState("idle");
  const [saving, setSaving] = useState(false);

  const loadClinics = useCallback(async () => {
    setClinicsStatus("loading");
    try {
      const data = await getClinics();
      if (!data.success) throw new Error(data.message);
      const list = data.clinics ?? [];
      setClinics(list);
      setClinicsStatus("ready");
      // Drop a remembered clinic that is no longer offered
      setOrganizationId((current) =>
        list.some((clinic) => String(clinic.id) === current) ? current : "",
      );
    } catch {
      setClinicsStatus("error");
    }
  }, []);

  const loadDoctors = useCallback(async (orgId) => {
    if (!orgId) {
      setDoctors([]);
      setDoctorsStatus("idle");
      return;
    }
    setDoctorsStatus("loading");
    try {
      const data = await getDoctors(orgId);
      if (!data.success) throw new Error(data.message);
      const list = data.doctors ?? [];
      setDoctors(list);
      setDoctorsStatus("ready");
      setDoctorId((current) =>
        list.some((doctor) => String(doctor.id) === current) ? current : "",
      );
    } catch {
      setDoctorsStatus("error");
    }
  }, []);

  useEffect(() => {
    loadClinics();
  }, [loadClinics]);

  useEffect(() => {
    loadDoctors(organizationId);
  }, [organizationId, loadDoctors]);

  const handleClinicChange = (value) => {
    setOrganizationId(value);
    setDoctorId("");
  };

  const selectedClinic = clinics.find((c) => String(c.id) === organizationId);
  const selectedDoctor = doctors.find((d) => String(d.id) === doctorId);
  const canContinue = !!selectedClinic && !!selectedDoctor && !!appointmentDate;

  const handleNext = async () => {
    if (!canContinue) return;

    const payload = {
      organization_id: organizationId,
      organization_name: selectedClinic.name,
      doctor_id: doctorId,
      doctor_name: selectedDoctor.name,
      appointment_date: appointmentDate,
    };

    setSaving(true);
    try {
      const data = await selectDoctor(sessionId, payload);
      if (!data.success) {
        toast.error(data.message || "Could not save your clinic and doctor");
        return;
      }
      onNext(payload, "doctor");
    } catch {
      toast.error("Could not save your clinic and doctor. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col px-4 md:px-8 lg:px-16 font-poppins">
      <div className="flex-1 flex flex-col pb-8 short:pb-2">
        <div className="flex flex-col w-full max-w-8xl mx-auto">
          <ProgressSteps />

          <div className={stepGridClass}>
            {/* Form card */}
            <div className="flex flex-col bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-8 xl:p-10 short:sm:px-7 short:sm:py-5">
              <h1 className="text-xl sm:text-2xl xl:text-[1.75rem] short:sm:text-[1.375rem] font-semibold text-[#032B4A] tracking-tight">
                Choose your clinic and doctor
              </h1>

              <div className="mt-9 short:mt-6 space-y-5 short:space-y-2.5">
                {/* Clinic */}
                <div>
                  <label className={labelClass}>
                    Clinic <span className="text-red-500">*</span>
                  </label>
                  {clinicsStatus === "loading" ? (
                    <LoadingField text="Loading clinics..." />
                  ) : clinicsStatus === "error" ? (
                    <LoadError
                      message="Couldn't load clinics."
                      onRetry={loadClinics}
                    />
                  ) : (
                    <Select
                      value={organizationId}
                      onValueChange={handleClinicChange}
                      disabled={saving}
                    >
                      <SelectTrigger className={fieldClass}>
                        <FieldContent
                          icon={
                            <FieldIcon>
                              <Building2 className="w-[1.125rem] h-[1.125rem]" />
                            </FieldIcon>
                          }
                          main={
                            <SelectValue placeholder="Select a clinic">
                              {selectedClinic?.name}
                            </SelectValue>
                          }
                          sub={selectedClinic?.address}
                          placeholder={!selectedClinic}
                        />
                      </SelectTrigger>
                      <SelectContent {...dropdownProps}>
                        {clinics.map((clinic) => (
                          <SelectItem key={clinic.id} value={String(clinic.id)}>
                            {clinic.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                {/* Doctor */}
                <div>
                  <label className={labelClass}>
                    Doctor <span className="text-red-500">*</span>
                  </label>
                  {doctorsStatus === "loading" ? (
                    <LoadingField text="Loading doctors..." />
                  ) : doctorsStatus === "error" ? (
                    <LoadError
                      message="Couldn't load doctors."
                      onRetry={() => loadDoctors(organizationId)}
                    />
                  ) : (
                    <Select
                      value={doctorId}
                      onValueChange={setDoctorId}
                      disabled={!organizationId || saving}
                    >
                      <SelectTrigger className={fieldClass}>
                        <FieldContent
                          icon={
                            selectedDoctor ? (
                              <span className="flex items-center justify-center w-9 h-9 rounded-full bg-[#032B4A] text-white text-xs font-semibold shrink-0">
                                {initials(selectedDoctor.name)}
                              </span>
                            ) : (
                              <FieldIcon>
                                <Stethoscope className="w-[1.125rem] h-[1.125rem]" />
                              </FieldIcon>
                            )
                          }
                          main={
                            <SelectValue
                              placeholder={
                                organizationId
                                  ? "Select a doctor"
                                  : "Choose a clinic first"
                              }
                            >
                              {selectedDoctor?.name}
                            </SelectValue>
                          }
                          sub={selectedDoctor?.specialty}
                          placeholder={!selectedDoctor}
                        />
                      </SelectTrigger>
                      <SelectContent {...dropdownProps}>
                        {doctors.map((doctor) => (
                          <SelectItem key={doctor.id} value={String(doctor.id)}>
                            {doctor.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {doctorsStatus === "ready" && doctors.length === 0 && (
                    <p className="mt-1 text-xs text-gray-500">
                      No doctors are available at this clinic yet.
                    </p>
                  )}
                </div>

                {/* Appointment date */}
                <div>
                  <label className={labelClass}>
                    Appointment date <span className="text-red-500">*</span>
                  </label>
                  <DatePicker
                    value={appointmentDate}
                    onChange={setAppointmentDate}
                    min={todayISO()}
                    className={`${fieldClass} flex items-center justify-between gap-3`}
                    renderValue={(display) => (
                      <FieldContent
                        icon={
                          <FieldIcon>
                            <CalendarDays className="w-[1.125rem] h-[1.125rem]" />
                          </FieldIcon>
                        }
                        main={
                          display || (
                            <span className="text-gray-400">DD/MM/YYYY</span>
                          )
                        }
                        sub={longDate(appointmentDate)}
                      />
                    )}
                  />
                </div>
              </div>

              <StepButtons
                onBack={onBack}
                onNext={handleNext}
                disabled={!canContinue}
                loading={saving}
              />
            </div>

            <AppointmentSummary
              clinic={selectedClinic?.name}
              doctor={selectedDoctor?.name}
              date={appointmentDate}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
