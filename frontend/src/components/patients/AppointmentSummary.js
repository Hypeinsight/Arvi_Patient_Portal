import {
  Building2,
  CalendarDays,
  ClipboardList,
  Stethoscope,
} from "lucide-react";

// Main card beside the summary panel. The shared minimum height (just above
// the Clinic & Doctor form's own height) keeps both cards the same size on
// every step that uses it
export const stepGridClass =
  "grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem] gap-5 xl:gap-6 mt-7 short:mt-5 items-start lg:items-stretch lg:min-h-[36.5rem] short:lg:min-h-[26rem]";

// "2026-11-27" -> "Friday, 27 November 2026"
export const longDate = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  if (!match) return "";
  const date = new Date(+match[1], +match[2] - 1, +match[3]);
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long" });
  const rest = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `${weekday}, ${rest}`;
};

function SummaryRow({ icon: Icon, label, value, last }) {
  return (
    <div
      className={`flex items-start lg:items-center lg:flex-1 gap-3 py-3.5 short:py-2 ${
        last ? "" : "border-b border-[#0575E61F]"
      }`}
    >
      <Icon className="w-5 h-5 mt-0.5 lg:mt-0 text-[#0575E6] shrink-0" />
      <div className="min-w-0">
        <p className="text-xs text-gray-500">{label}</p>
        <p
          className={`text-sm xl:text-[0.9375rem] font-semibold break-words ${
            value ? "text-[#032B4A]" : "text-gray-400"
          }`}
        >
          {value || "Not selected"}
        </p>
      </div>
    </div>
  );
}

// "Your appointment" side panel: as tall as the card beside it, with the rows
// sharing the space. The type row only shows when showType is set
export default function AppointmentSummary({
  clinic,
  doctor,
  date,
  type,
  showType = false,
}) {
  return (
    <aside className="flex flex-col font-poppins">
      <div className="flex-1 flex flex-col rounded-3xl bg-[#F3F8FE] border border-[#0575E629] p-6 short:px-5 short:py-4 shadow-sm">
        <p className="text-[0.6875rem] font-semibold tracking-[0.12em] text-[#0057B7]">
          YOUR APPOINTMENT
        </p>
        <div className="mt-2 flex-1 flex flex-col">
          <SummaryRow icon={Building2} label="Clinic" value={clinic} />
          <SummaryRow icon={Stethoscope} label="Doctor" value={doctor} />
          <SummaryRow
            icon={CalendarDays}
            label="Date"
            value={longDate(date)}
            last={!showType}
          />
          {showType ? (
            <SummaryRow
              icon={ClipboardList}
              label="Appointment type"
              value={type}
              last
            />
          ) : (
            // Empty row, so the others are spaced the same on every step
            <div aria-hidden="true" className="hidden lg:block lg:flex-1 py-3.5 short:py-2" />
          )}
        </div>
        <p className="mt-3 text-xs xl:text-[0.8125rem] leading-relaxed text-gray-600">
          You can change any of these on the Review step before you submit.
        </p>
      </div>
    </aside>
  );
}
