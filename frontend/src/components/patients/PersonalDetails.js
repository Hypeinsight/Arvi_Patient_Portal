"use client";

import { useState, useEffect } from "react";
import ProgressSteps from "@/components/ProgressSteps";
import { ArrowUpToLine } from "lucide-react";
import useIntakeStore from "@/lib/intakeStore";
import StepButtons from "@/components/patients/StepButtons";
import InfoCard from "../InfoCard";
import FileUploader from "@/components/FileUploader";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { extractPersonalDetails } from "@/lib/utils";
import { formatPhoneInput, restorePhoneCursor } from "@/lib/phoneInput";
import {
  createPatientProfile,
  updatePatientProfile,
} from "@/lib/api/patient_profiles";
import { createReferralDetails } from "@/lib/api/referral_details";
import { createConsent, updateConsent } from "@/lib/api/consent";
import { ocrPersonalId } from "@/lib/api";
import { Checkbox } from "@/components/ui/checkbox";
import DatePicker from "@/components/ui/date-picker";

// Date of birth must be in the past, so yesterday is the latest pickable day
const yesterdayISO = () => {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const EMPTY_FORM = {
  firstName: "",
  lastName: "",
  dateOfBirth: "",
  gender: "Male",
  phoneNumber: "",
  emailAddress: "",
  homeAddress: "",
  emergencyContactName: "",
  emergencyContactNumber: "",
};

const REQUIRED_FIELDS = [
  "firstName",
  "lastName",
  "dateOfBirth",
  "gender",
  "phoneNumber",
  "emailAddress",
  "homeAddress",
];

// Guests only book this one appointment, so we ask for the minimum.
const GUEST_REQUIRED_FIELDS = [
  "firstName",
  "lastName",
  "dateOfBirth",
  "gender",
  "phoneNumber",
  "emailAddress",
];

const FIELD_LABELS = {
  firstName: "First name",
  lastName: "Last name",
  dateOfBirth: "Date of birth",
  gender: "Gender",
  phoneNumber: "Mobile number",
  emailAddress: "Email address",
  homeAddress: "Home address",
};

function Section({ title, children }) {
  return (
    <section className="py-4 short:py-1.5 mid:py-3 first:pt-0 [&+section]:border-t border-gray-100">
      <h2 className="text-base short:text-sm mid:text-[0.9375rem] font-semibold text-[#032B4A]">
        {title}
      </h2>
      <div className="mt-2.5 short:mt-1 mid:mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4 short:gap-y-2">
        {children}
      </div>
    </section>
  );
}

function Field({ label, htmlFor, required, error, className = "", children }) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className="block text-sm short:text-xs font-medium text-[#032B4A] mb-1.5 short:mb-1"
      >
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  );
}

// Phone input with the country code in front
function PhoneInput({ error, ...props }) {
  return (
    <div
      className={`flex items-center h-11 short:h-8 mid:h-9 rounded-xl border bg-white overflow-hidden transition-colors focus-within:ring-4 focus-within:ring-[#0575E61F] focus-within:border-[#0575E6] ${
        error ? "border-red-500" : "border-gray-300 hover:border-gray-400"
      }`}
    >
      <span className="h-full shrink-0 inline-flex items-center px-3 text-sm short:text-[0.8125rem] text-[#032B4A] border-r border-gray-200">
        AU +61
      </span>
      <input
        type="tel"
        placeholder="0412 345 678"
        maxLength={12}
        className="flex-1 min-w-0 h-full px-3 text-sm text-gray-900 placeholder:text-gray-400 outline-none bg-transparent"
        {...props}
      />
    </div>
  );
}

export default function PersonalDetails({ onNext, onBack, progress }) {
  const {
    formData: storeData,
    ocrPersonalText,
    uploadedPersonalFile,
    sessionId,
    setPersonalOcrResult,
    clearPersonalOcrResult,
    saveStepData,
    patientType,
  } = useIntakeStore();

  const isGuest = patientType === "guest";

  console.log("store data.personal:", storeData.personal);

  const [formData, setFormData] = useState(() => {
    const baseDefaults = {
      firstName: storeData.personal?.first_name ?? "",
      lastName: storeData.personal?.last_name ?? "",
      dateOfBirth: storeData.personal?.date_of_birth ?? "",
      gender: storeData.personal?.gender ?? "",
      phoneNumber: storeData.personal?.phone ?? "",
      emailAddress: storeData.personal?.email ?? "",
      homeAddress: storeData.personal?.address ?? "",
      emergencyContactName: storeData.personal?.emergency_contact_name ?? "",
      emergencyContactNumber:
        storeData.personal?.emergency_contact_number ?? "",
    };

    // don't reparse if store has explicit manually saved items
    if (storeData.personal && Object.values(storeData.personal).some(Boolean)) {
      return { ...EMPTY_FORM, ...baseDefaults };
    }

    if (!ocrPersonalText) {
      return { ...EMPTY_FORM, ...baseDefaults };
    }

    const { data } = extractPersonalDetails(ocrPersonalText);

    return {
      ...EMPTY_FORM,
      ...data,
      ...baseDefaults,
    };
  });

  const [errors, setErrors] = useState({});

  const [hasReferral, setHasReferral] = useState(
    storeData.referral?.has_referral ?? false,
  );

  // Asked on every intake, returning patients included
  const [acceptedConsent, setAcceptedConsent] = useState(
    !!storeData.consent?.accepted_terms_and_privacy,
  );

  const [showUploader, setShowUploader] = useState(false);

  useEffect(() => {
    // SCENARIO 1: Explicit File Removal or Viewing an empty manual form
    if (!ocrPersonalText && !uploadedPersonalFile) {
      // The initial state already contains any stored personal data. When an
      // uploaded file is removed, keep the remaining manually entered values.
      return;
    }

    // SCENARIO 2: Fresh Document Uploaded (Takes Highest Priority!)
    if (ocrPersonalText) {
      const { data: ocrData, extractionStatus: status } =
        extractPersonalDetails(ocrPersonalText);
      console.log(
        "Extracted personal details from fresh upload:",
        ocrData,
        status,
      );

      // New OCR values take priority. If the document does not contain a
      // field, retain the value currently in the form (including manual input).
      setFormData((currentFormData) => ({
        firstName: ocrData.firstName || currentFormData.firstName,
        lastName: ocrData.lastName || currentFormData.lastName,
        dateOfBirth: ocrData.dateOfBirth || currentFormData.dateOfBirth,
        gender: ocrData.gender || currentFormData.gender,
        phoneNumber: ocrData.phoneNumber || currentFormData.phoneNumber,
        emailAddress: ocrData.emailAddress || currentFormData.emailAddress,
        homeAddress: ocrData.homeAddress || currentFormData.homeAddress,
        emergencyContactName:
          ocrData.emergencyContactName || currentFormData.emergencyContactName,
        emergencyContactNumber:
          ocrData.emergencyContactNumber ||
          currentFormData.emergencyContactNumber,
      }));
      return;
    }

    // SCENARIO 3: Navigating back to the screen normally with no active OCR changes
    if (storeData.personal && Object.values(storeData.personal).some(Boolean)) {
      setFormData({
        firstName: storeData.personal.first_name ?? "",
        lastName: storeData.personal.last_name ?? "",
        dateOfBirth: storeData.personal.date_of_birth ?? "",
        gender: storeData.personal.gender ?? "Male",
        phoneNumber: storeData.personal.phone ?? "",
        emailAddress: storeData.personal.email ?? "",
        homeAddress: storeData.personal.address ?? "",
        emergencyContactName: storeData.personal.emergency_contact_name ?? "",
        emergencyContactNumber:
          storeData.personal.emergency_contact_number ?? "",
      });
    }
  }, [ocrPersonalText, uploadedPersonalFile]);

  const handlePhoneInput = (field, input) => {
    const { formatted, cursor } = formatPhoneInput(input);
    setFormData((prev) => ({ ...prev, [field]: formatted }));
    restorePhoneCursor(input, cursor);
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const handleRemovePersonalFile = () => {
    const { data: ocrData } = extractPersonalDetails(ocrPersonalText);

    setFormData((currentFormData) =>
      Object.fromEntries(
        Object.entries(currentFormData).map(([field, value]) => [
          field,
          ocrData[field] && value === ocrData[field] ? EMPTY_FORM[field] : value,
        ]),
      ),
    );
    clearPersonalOcrResult();
    setErrors({});
  };

  const validatePhone = (value) => {
    const digits = value.replace(/\D/g, "");

    const mobileRegex = /^(04|05)\d{8}$/;
    const landlineRegex = /^(02|03|07|08)\d{8}$/;
    const tollfreeRegex = /^(1300|1800)\d{6}$/;

    return (
      mobileRegex.test(digits) ||
      landlineRegex.test(digits) ||
      tollfreeRegex.test(digits)
    );
  };

  const validateEmail = (value) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const validateDateOfBirth = (value) => {
    if (!value) return { valid: false, message: "Date of birth is required." };
    const dob = new Date(value);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (dob >= today)
      return { valid: false, message: "Date of birth must be in the past." };
    return { valid: true };
  };

  const handleEmailBlur = (value) => {
    if (value && !validateEmail(value)) {
      setErrors((prev) => ({
        ...prev,
        emailAddress: "Enter a valid email address (e.g. name@example.com).",
      }));
    }
  };

  const handleDobBlur = (value) => {
    if (value) {
      const { valid, message } = validateDateOfBirth(value);
      if (!valid) setErrors((prev) => ({ ...prev, dateOfBirth: message }));
    }
  };

  const handlePhoneBlur = (field, value) => {
    if (value && !validatePhone(value)) {
      setErrors((prev) => ({
        ...prev,
        [field]: "Enter a valid Australian number (e.g. 0412 345 678).",
      }));
    }
  };

  const validate = () => {
    const newErrors = {};

    // Required fields
    for (const field of isGuest ? GUEST_REQUIRED_FIELDS : REQUIRED_FIELDS) {
      if (!formData[field]?.toString().trim()) {
        newErrors[field] = `${FIELD_LABELS[field]} is required.`;
      }
    }

    // Date of birth
    if (formData.dateOfBirth) {
      const { valid, message } = validateDateOfBirth(formData.dateOfBirth);
      if (!valid) newErrors.dateOfBirth = message;
    }

    // Email format (if filled)
    if (formData.emailAddress && !validateEmail(formData.emailAddress)) {
      newErrors.emailAddress =
        "Enter a valid email address (e.g. name@example.com).";
    }

    // Phone
    if (formData.phoneNumber && !validatePhone(formData.phoneNumber)) {
      newErrors.phoneNumber =
        "Enter a valid Australian number (e.g. 0412 345 678).";
    }

    // Emergency contact is hidden for guests (OCR may still fill it), so
    // only validate it for account holders
    if (!isGuest) {
      // Emergency contact number (optional, but validated if provided)
      if (
        formData.emergencyContactNumber &&
        !validatePhone(formData.emergencyContactNumber)
      ) {
        newErrors.emergencyContactNumber =
          "Enter a valid Australian number (e.g. 0412 345 678).";
      }
    }

    if (!acceptedConsent) {
      newErrors.consent =
        "Please accept the Terms of Use and Privacy Policy to continue.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const fieldClass = (field) =>
    `w-full h-11 short:h-8 mid:h-9 px-4 rounded-xl border bg-white text-sm font-poppins text-gray-900 placeholder:text-gray-400 transition-colors focus:outline-none focus:ring-4 focus:ring-offset-0 focus:ring-[#0575E61F] focus:border-[#0575E6] ${
      errors[field] ? "border-red-500" : "border-gray-300 hover:border-gray-400"
    }`;

  // Input props shared by the plain text fields
  const textProps = (field) => ({
    id: field,
    type: "text",
    value: formData[field],
    onChange: (e) => handleInputChange(field, e.target.value),
    className: fieldClass(field),
  });

  const phoneProps = (field) => ({
    id: field,
    value: formData[field],
    onChange: (e) => handlePhoneInput(field, e.target),
    onBlur: (e) => handlePhoneBlur(field, e.target.value),
    error: errors[field],
  });

  const handlePrevious = () => {
    console.log("Navigate to previous step");
    onBack();
  };

  const handleNext = async () => {
    console.log("Navigate to next step");
    if (!validate()) return;

    const payload = {
      first_name: formData.firstName,
      last_name: formData.lastName,
      date_of_birth: formData.dateOfBirth,
      gender: formData.gender,
      phone: formData.phoneNumber,
      email: formData.emailAddress,
      ...(!isGuest && {
        address: formData.homeAddress,
        emergency_contact_name: formData.emergencyContactName,
        emergency_contact_number: formData.emergencyContactNumber,
      }),
    };

    const data = await createPatientProfile(sessionId, payload);
    if (!data.success) return;

    const referralPayload = { has_referral: hasReferral };
    const referralData = await createReferralDetails(sessionId, referralPayload);
    if (!referralData.success) return;

    saveStepData("referral", referralPayload);

    const consentPayload = {
      accepted_terms_and_privacy: acceptedConsent,
      timestamp: new Date().toISOString(),
    };
    const consentData = storeData.consent
      ? await updateConsent(sessionId, consentPayload)
      : await createConsent(sessionId, consentPayload);
    if (!consentData.success) return;
    saveStepData("consent", consentPayload);

    onNext(payload, "personal");
  };

  return (
    <div className="px-4 md:px-8 lg:px-16 font-poppins">
      <div className="pb-8 short:pb-2">
        <div className="w-full max-w-8xl mx-auto">
          <ProgressSteps />

          <div className="mt-4 short:mt-2 bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-8 xl:px-10 xl:py-7 short:sm:px-7 short:sm:py-3 mid:sm:py-4">
            <h1 className="text-xl sm:text-2xl xl:text-[1.75rem] short:sm:text-xl mid:sm:text-[1.375rem] font-semibold text-[#032B4A] tracking-tight">
              Your personal details
            </h1>

            {/* Document upload hidden for now; uncomment to bring it back
            <InfoCard
              title={
                ocrPersonalText
                  ? "Scanned Documents Overview"
                  : "You can either fill out the form manually or upload a document."
              }
              description={
                ocrPersonalText
                  ? "Below is a list of all the details we've received. Double-check the files and update or remove any if needed."
                  : "If you upload a document, the system will automatically extract the details and fill the form for you."
              }
              buttonText={uploadedPersonalFile ? "Replace" : "Upload"}
              buttonIcon={ArrowUpToLine}
              buttonIconClassName="bg-white text-[#032B4A] hover:bg-blue-50 rounded-sm p-0.5"
              onClick={() => setShowUploader(true)}
            />
            */}

            <form
              className="mt-5 short:mt-2 mid:mt-4"
              onSubmit={(e) => e.preventDefault()}
            >
              <Section title="About you">
                <Field
                  label="First name"
                  htmlFor="firstName"
                  required
                  error={errors.firstName}
                >
                  <input {...textProps("firstName")} placeholder="e.g. Alex" />
                </Field>
                <Field
                  label="Last name"
                  htmlFor="lastName"
                  required
                  error={errors.lastName}
                >
                  <input {...textProps("lastName")} placeholder="e.g. Smith" />
                </Field>
                <Field
                  label="Date of birth"
                  required
                  error={errors.dateOfBirth}
                >
                  <DatePicker
                    value={formData.dateOfBirth}
                    onChange={(value) => {
                      handleInputChange("dateOfBirth", value);
                      handleDobBlur(value);
                    }}
                    max={yesterdayISO()}
                    className={fieldClass("dateOfBirth")}
                  />
                </Field>
                <Field
                  label="Gender"
                  htmlFor="gender"
                  required
                  error={errors.gender}
                >
                  <Select
                    value={formData.gender}
                    onValueChange={(value) => handleInputChange("gender", value)}
                  >
                    <SelectTrigger
                      id="gender"
                      className={`${fieldClass("gender")} cursor-pointer [&>svg]:w-5 [&>svg]:h-5 [&>svg]:opacity-100 [&>svg]:text-gray-600 ${
                        formData.gender ? "" : "text-gray-400"
                      }`}
                    >
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Male">Male</SelectItem>
                      <SelectItem value="Female">Female</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                      <SelectItem value="Prefer not to say">
                        Prefer not to say
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </Section>

              {/* Guests aren't asked for an address, so their two fields share
                  the row */}
              <Section title="Contact details">
                <Field
                  label="Mobile number"
                  htmlFor="phoneNumber"
                  required
                  error={errors.phoneNumber}
                  className={isGuest ? "lg:col-span-2" : ""}
                >
                  <PhoneInput {...phoneProps("phoneNumber")} />
                </Field>
                <Field
                  label="Email address"
                  htmlFor="emailAddress"
                  required
                  error={errors.emailAddress}
                  className={isGuest ? "lg:col-span-2" : ""}
                >
                  <input
                    {...textProps("emailAddress")}
                    type="email"
                    onBlur={(e) => handleEmailBlur(e.target.value)}
                    placeholder="you@example.com"
                  />
                </Field>
                {!isGuest && (
                  <Field
                    label="Home address"
                    htmlFor="homeAddress"
                    required
                    error={errors.homeAddress}
                    className="sm:col-span-2"
                  >
                    <input
                      {...textProps("homeAddress")}
                      placeholder="Street, suburb, state and postcode"
                    />
                  </Field>
                )}
              </Section>

              {/* Account holders only */}
              {!isGuest && (
                <Section title="Emergency contact">
                  <Field
                    label="Contact name"
                    htmlFor="emergencyContactName"
                    error={errors.emergencyContactName}
                    className="lg:col-span-2"
                  >
                    <input
                      {...textProps("emergencyContactName")}
                      placeholder="Full name"
                    />
                  </Field>
                  <Field
                    label="Contact number"
                    htmlFor="emergencyContactNumber"
                    error={errors.emergencyContactNumber}
                    className="lg:col-span-2"
                  >
                    <PhoneInput {...phoneProps("emergencyContactNumber")} />
                  </Field>
                </Section>
              )}

              {/* Side by side on wide screens so the page fits without scrolling */}
              <div className="mt-2.5 grid grid-cols-1 lg:grid-cols-2 gap-x-5 gap-y-4 short:gap-y-2.5">
                {/* Referral: the whole box toggles the switch */}
                <label
                  htmlFor="hasReferral"
                  className={`flex items-center justify-between gap-6 rounded-2xl border px-5 py-3 short:py-2 mid:py-2.5 cursor-pointer transition-colors ${
                    hasReferral
                      ? "border-[#0575E6] bg-[#F3F8FE]"
                      : "border-gray-300 hover:border-gray-400"
                  }`}
                >
                  <span>
                    <span className="block text-sm short:text-[0.8125rem] font-semibold text-[#032B4A]">
                      I have a referral
                    </span>
                    <span className="block mt-1 short:mt-0 text-[0.8125rem] short:text-[0.6875rem] short:leading-4 mid:text-xs text-gray-500">
                      Get our discount with a valid referral, Medicare number
                      and referral letter.
                    </span>
                  </span>
                  <button
                    id="hasReferral"
                    type="button"
                    role="switch"
                    aria-checked={hasReferral}
                    onClick={() => setHasReferral((on) => !on)}
                    className={`relative w-11 h-6 shrink-0 rounded-full cursor-pointer transition-colors outline-none focus-visible:ring-4 focus-visible:ring-[#0575E633] ${
                      hasReferral
                        ? "bg-gradient-to-tr from-[#032B4A] to-[#0575E6]"
                        : "bg-gray-300"
                    }`}
                  >
                    <span
                      className={`absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        hasReferral ? "translate-x-5" : ""
                      }`}
                    />
                  </button>
                </label>

                {/* Privacy & consent */}
                <div className="flex flex-col">
                  <label
                    htmlFor="acceptedConsent"
                    className={`flex-1 flex items-start gap-3 rounded-2xl border px-5 py-3 short:py-2 mid:py-2.5 text-[0.8125rem] short:text-[0.6875rem] short:leading-4 mid:text-xs text-gray-700 cursor-pointer transition-colors ${
                      errors.consent
                        ? "border-red-500"
                        : "border-gray-300 hover:border-gray-400"
                    }`}
                  >
                    <Checkbox
                      id="acceptedConsent"
                      checked={acceptedConsent}
                      onCheckedChange={(checked) => {
                        setAcceptedConsent(!!checked);
                        if (errors.consent)
                          setErrors((prev) => ({ ...prev, consent: "" }));
                      }}
                      className="w-4 h-4 mt-0.5 rounded-sm cursor-pointer border-2 border-[#0575E6] data-[state=checked]:bg-gradient-to-tr data-[state=checked]:from-[#032B4A] data-[state=checked]:to-[#0575E6] data-[state=checked]:text-white"
                    />
                    <span>
                      <span className="block mb-1 short:mb-0 text-sm short:text-[0.8125rem] font-semibold text-[#032B4A]">
                        Privacy &amp; consent
                        <span className="text-red-500"> *</span>
                      </span>
                      I accept the Terms of Use and have read and understand the
                      Privacy Policy.
                    </span>
                  </label>
                  {errors.consent && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.consent}
                    </p>
                  )}
                </div>
              </div>
            </form>

            <StepButtons onBack={handlePrevious} onNext={handleNext} compact />
          </div>
        </div>
      </div>

      {/* Document upload hidden for now; uncomment to bring it back
      {showUploader && (
        <FileUploader
          isOpen={showUploader}
          initialFile={uploadedPersonalFile}
          subTitle="Upload any relevant personal documents."
          uploadText="Identity Document"
          uploadSubtext="Passport, National ID, or Driver's License"
          onCancel={() => setShowUploader(false)}
          onRemove={handleRemovePersonalFile}
          onImport={async (file) => {
            const data = await ocrPersonalId(sessionId, file);

            if (!data.success) {
              throw new Error(
                data.message || "Could not extract details from this document.",
              );
            }

            const extractedText = data.layout_text ?? data.text;
            if (!extractedText) {
              throw new Error("No personal details were found in this document.");
            }

            setPersonalOcrResult(file, extractedText);
            setShowUploader(false);
          }}
        />
      )}
      */}
    </div>
  );
}
