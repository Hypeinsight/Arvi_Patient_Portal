import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";

// Back / Continue row at the bottom of a step's card. compact: less height on
// the shortest laptop screens, for steps with many fields
export default function StepButtons({
  onBack,
  onNext,
  disabled,
  loading,
  compact = false,
}) {
  const height = compact ? "h-11 short:h-9 mid:h-10" : "h-11 short:h-10";
  return (
    // The outer div pins the row to the bottom of the card
    <div
      className={`mt-auto pt-7 ${compact ? "short:pt-2.5 mid:pt-4" : "short:pt-4"}`}
    >
      <div
        className={`pt-6 ${compact ? "short:pt-2 mid:pt-3" : "short:pt-3"} border-t border-gray-100 flex flex-col-reverse xs:flex-row xs:justify-between gap-3 font-poppins`}
      >
        <button
          type="button"
          onClick={onBack}
          disabled={loading}
          className={`inline-flex items-center justify-center gap-2 ${height} px-5 rounded-xl border border-gray-300 bg-white text-sm font-semibold text-[#032B4A] cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={disabled || loading}
          className={`inline-flex items-center justify-center gap-2 ${height} px-7 xs:min-w-[9.5rem] rounded-xl bg-gradient-to-tr from-[#032B4A] to-[#0575E6] text-sm font-semibold text-white shadow-md cursor-pointer hover:opacity-95 transition-opacity disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed`}
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              Continue
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
