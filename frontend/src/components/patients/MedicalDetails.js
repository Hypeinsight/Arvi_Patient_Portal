"use client";

import { useState, useEffect } from "react";
import ProgressSteps from "@/components/ProgressSteps";
import StepButtons from "@/components/patients/StepButtons";
import useIntakeStore from "@/lib/intakeStore";
import { extractMedicalDetails } from "@/lib/utils";
import InfoCard from "@/components/InfoCard";
import FileUploader from "@/components/FileUploader";
import { ArrowUpToLine } from "lucide-react";
import { ocrPersonalId } from "@/lib/api";
import {
  createMedicalDetails,
  updateMedicalDetails,
} from "@/lib/api/medical_details";

// All required, in the order they're shown
const FIELDS = [
  {
    name: "currentConditions",
    label: "Current medical conditions",
    placeholder: "List any current medical conditions you have",
  },
  {
    name: "currentMedications",
    label: "Current medications",
    placeholder: "List all medications you are currently taking",
  },
  {
    name: "allergies",
    label: "Allergies",
    placeholder: "List any known allergies (medications, food, environment)",
  },
  {
    name: "previousSurgeries",
    label: "Previous surgeries",
    placeholder: "List any previous surgeries with dates",
  },
  {
    name: "familyMedicalHistory",
    label: "Family medical history",
    placeholder:
      "Relevant family medical history (heart disease, diabetes, etc.)",
    wide: true,
  },
];

const EMPTY_FORM = {
  currentConditions: "",
  currentMedications: "",
  allergies: "",
  previousSurgeries: "",
  familyMedicalHistory: "",
};

export default function MedicalDetails({ onNext, onBack }) {
  const {
    formData: storeData,
    ocrMedicalText,
    uploadedMedicalFile,
    sessionId,
    setMedicalOcrResult,
  } = useIntakeStore();

  const [formData, setFormData] = useState(() => {
    const baseDefaults = {
      currentConditions: storeData.medical?.conditions?.join(", ") ?? "",
      currentMedications: storeData.medical?.medications?.join(", ") ?? "",
      allergies: storeData.medical?.allergies?.join(", ") ?? "",
      previousSurgeries: storeData.medical?.previous_surgeries ?? "",
      familyMedicalHistory: storeData.medical?.family_history ?? "",
    };

    // don't reparse if store has explicit manually saved items
    if (storeData.medical && Object.values(storeData.medical).some(Boolean)) {
      return { ...EMPTY_FORM, ...baseDefaults };
    }

    if (!ocrMedicalText) {
      return { ...EMPTY_FORM, ...baseDefaults };
    }

    const { data } = extractMedicalDetails(ocrMedicalText);
    return { ...EMPTY_FORM, ...data, ...baseDefaults };
  });

  const [errors, setErrors] = useState({});
  const [showUploader, setShowUploader] = useState(false);

  useEffect(() => {
    // SCENARIO 1: Explicit File Removal or Viewing an empty manual form
    if (!ocrMedicalText && !uploadedMedicalFile) {
      const hasStoreData =
        storeData.medical && Object.values(storeData.medical).some(Boolean);

      if (hasStoreData) {
        setFormData({
          currentConditions: storeData.medical.conditions?.join(", ") ?? "",
          currentMedications: storeData.medical.medications?.join(", ") ?? "",
          allergies: storeData.medical.allergies?.join(", ") ?? "",
          previousSurgeries: storeData.medical.previous_surgeries ?? "",
          familyMedicalHistory: storeData.medical.family_history ?? "",
        });
      } else {
        setFormData(EMPTY_FORM);
      }
      return;
    }

    // SCENARIO 2: Fresh Document Uploaded (Takes Highest Priority!)
    if (ocrMedicalText) {
      const { data: ocrData, extractionStatus: status } =
        extractMedicalDetails(ocrMedicalText);
      console.log(
        "Extracted medical details from fresh upload:",
        ocrData,
        status,
      );

      // Merge: OCR data takes priority, but preserve manual store fields if OCR missed them
      setFormData({
        currentConditions:
          ocrData.currentConditions ||
          storeData.medical?.conditions?.join(", ") ||
          "",
        currentMedications:
          ocrData.currentMedications ||
          storeData.medical?.medications?.join(", ") ||
          "",
        allergies:
          ocrData.allergies || storeData.medical?.allergies?.join(", ") || "",
        // If your OCR rarely picks up heavy historical contexts like surgeries or family history,
        // safely preserve the user's manual store entries below:
        previousSurgeries:
          ocrData.previousSurgeries ||
          storeData.medical?.previous_surgeries ||
          "",
        familyMedicalHistory:
          ocrData.familyMedicalHistory ||
          storeData.medical?.family_history ||
          "",
      });
      return;
    }

    // SCENARIO 3: Navigating back to the screen normally with no active OCR changes
    if (storeData.medical && Object.values(storeData.medical).some(Boolean)) {
      setFormData({
        currentConditions: storeData.medical.conditions?.join(", ") ?? "",
        currentMedications: storeData.medical.medications?.join(", ") ?? "",
        allergies: storeData.medical.allergies?.join(", ") ?? "",
        previousSurgeries: storeData.medical.previous_surgeries ?? "",
        familyMedicalHistory: storeData.medical.family_history ?? "",
      });
    }
  }, [ocrMedicalText, uploadedMedicalFile]); // Listens strictly to document attachment changes

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const validate = () => {
    const newErrors = {};
    for (const { name, label } of FIELDS) {
      if (!formData[name]?.trim()) {
        newErrors[name] = `${label} is required.`;
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePrevious = () => {
    console.log("Navigate to previous step");
    onBack();
  };

  const handleNext = async () => {
    if (!validate()) {
      console.log("Validation failed");
      return;
    }
    console.log("Navigate to next step");

    const payload = {
      conditions: formData.currentConditions
        ? formData.currentConditions.split(",").map((s) => s.trim())
        : [],
      medications: formData.currentMedications
        ? formData.currentMedications.split(",").map((s) => s.trim())
        : [],
      allergies: formData.allergies
        ? formData.allergies.split(",").map((s) => s.trim())
        : [],
      previous_surgeries: formData.previousSurgeries,
      family_history: formData.familyMedicalHistory,
    };

    const data = await createMedicalDetails(sessionId, payload);

    if (data.success) {
      onNext(payload, "medical");
    }
  };

  return (
    <div className="px-4 md:px-8 lg:px-16 font-poppins">
      <div className="pb-8 short:pb-2">
        <div className="w-full max-w-8xl mx-auto">
          <ProgressSteps />

          {/* Same minimum height as the Clinic & Doctor card */}
          <div className="flex flex-col mt-7 short:mt-5 lg:min-h-[36.5rem] short:lg:min-h-[26rem] bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-8 xl:px-10 xl:py-7 short:sm:px-7 short:sm:py-3 mid:sm:py-4">
            <h1 className="text-xl sm:text-2xl xl:text-[1.75rem] short:sm:text-xl mid:sm:text-[1.375rem] font-semibold text-[#032B4A] tracking-tight">
              Your medical details
            </h1>

            {/* Document upload hidden for now; uncomment to bring it back
            <InfoCard
              title={
                ocrMedicalText
                  ? "Scanned Documents Overview"
                  : "You can either fill out the form manually or upload a document."
              }
              description={
                ocrMedicalText
                  ? "Below is a list of all the details we've received. Double-check the files and update or remove any if needed."
                  : "If you upload a document, the system will automatically extract the details and fill the form for you."
              }
              buttonText={uploadedMedicalFile ? "Replace" : "Upload"}
              buttonIcon={ArrowUpToLine}
              buttonIconClassName="bg-white text-[#032B4A] hover:bg-blue-50 rounded-sm p-0.5"
              onClick={() => setShowUploader(true)}
            />
            */}

            <form className="mt-6 short:mt-3 mid:mt-4 grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-5 short:gap-y-3">
              {FIELDS.map(({ name, label, placeholder, wide }) => (
                <div key={name} className={wide ? "md:col-span-2" : ""}>
                  <label
                    htmlFor={name}
                    className="block text-sm short:text-xs font-medium text-[#032B4A] mb-1.5 short:mb-1"
                  >
                    {label}
                    <span className="text-red-500"> *</span>
                  </label>
                  <textarea
                    id={name}
                    value={formData[name]}
                    onChange={(e) => handleInputChange(name, e.target.value)}
                    placeholder={placeholder}
                    className={`block w-full h-24 short:h-16 mid:h-20 px-4 py-2.5 short:py-2 rounded-xl border bg-white text-sm text-gray-900 placeholder:text-gray-400 no-scrollbar resize-none transition-colors focus:outline-none focus:ring-4 focus:ring-[#0575E61F] focus:border-[#0575E6] ${
                      errors[name]
                        ? "border-red-500"
                        : "border-gray-300 hover:border-gray-400"
                    }`}
                  />
                  {errors[name] && (
                    <p className="text-red-500 text-xs mt-1">{errors[name]}</p>
                  )}
                </div>
              ))}
            </form>

            <StepButtons onBack={handlePrevious} onNext={handleNext} compact />
          </div>
        </div>
      </div>

      {/* Document upload hidden for now; uncomment to bring it back
      {showUploader && (
        <FileUploader
          isOpen={showUploader}
          initialFile={uploadedMedicalFile}
          title="Import Medical Details"
          subTitle="Upload any relevant medical documents."
          uploadText="Medical Report"
          uploadSubtext="Lab results, diagnosis reports, discharge summaries, or prescriptions"
          onCancel={() => setShowUploader(false)}
          onImport={async (file) => {
            const data = await ocrPersonalId(sessionId, file);

            if (!data.success) {
              throw new Error(
                data.message || "Could not extract details from this document.",
              );
            }

            const extractedText = data.text ?? data.layout_text;
            if (!extractedText) {
              throw new Error("No medical details were found in this document.");
            }

            setMedicalOcrResult(file, extractedText);
            setShowUploader(false);
          }}
        />
      )}
      */}
    </div>
  );
}
