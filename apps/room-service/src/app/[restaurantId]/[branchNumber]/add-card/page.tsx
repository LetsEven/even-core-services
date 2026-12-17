"use client";

// NOTE: This page is maintained for users who want to manage payment methods separately
// Main payment flows now use EcartPay SDK directly in payment/page.tsx and add-tip/page.tsx

import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useRoom } from "@/context/RoomContext";
import { useRoomNavigation } from "@/hooks/useRoomNavigation";
import { useGuest, useIsGuest } from "@/context/GuestContext";
import { usePayment } from "@/context/PaymentContext";
import { useRestaurant } from "@/context/RestaurantContext";
import { useEffect, useState } from "react";
import { paymentService } from "@/services/payment.service";
import MenuHeaderBack from "@/components/headers/MenuHeaderBack";
import CardScanner from "@/components/CardScanner";
import Loader from "@/components/UI/Loader";
import { useAuth } from "@/context/AuthContext";
import { getCardExpiryYears, isBanorteDebitCard } from "@even/payments";

const MONTHS = [
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
  "09",
  "10",
  "11",
  "12",
];
const YEARS = getCardExpiryYears();

function AddCardContent() {
  const t = useTranslations("AddCardPage");
  const params = useParams();
  const { setRestaurantId, setBranchNumber } = useRestaurant();
  const restaurantId = params?.restaurantId as string;
  const branchNumber = params?.branchNumber as string;

  useEffect(() => {
    if (restaurantId && !isNaN(parseInt(restaurantId))) {
      setRestaurantId(parseInt(restaurantId));
    }
    if (branchNumber && !isNaN(parseInt(branchNumber))) {
      setBranchNumber(parseInt(branchNumber));
    }
  }, [restaurantId, branchNumber, setRestaurantId, setBranchNumber]);

  const { state } = useRoom();
  const { navigateWithRoom } = useRoomNavigation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isGuest = useIsGuest();
  const { guestId, roomNumber } = useGuest();
  const { addPaymentMethod, refreshPaymentMethods, paymentMethods } =
    usePayment();
  const { user, isAuthenticated } = useAuth();

  // Refresh payment methods on mount to ensure we have the latest data
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    refreshPaymentMethods();
  }, []);

  const [fullName, setFullName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expMonthIdx, setExpMonthIdx] = useState(0);
  const [expYearIdx, setExpYearIdx] = useState(0);
  const [cvv, setCvv] = useState("");
  const [showScanner, setShowScanner] = useState(false);
  const [isLoadingParams, setIsLoadingParams] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{
    fullName?: string;
    cardNumber?: string;
    cvv?: string;
    general?: string;
  }>({});

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.currentTarget.blur();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleFullNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const textOnlyRegex = /^[a-zA-ZÀ-ÿñÑ\s'-]*$/;

    if (textOnlyRegex.test(value)) {
      setFullName(value);
      if (errors.fullName)
        setErrors((prev) => ({ ...prev, fullName: undefined }));
    }
  };

  const fillTestCard = () => {
    setFullName("Test User");
    setCardNumber("4242 4242 4242 4242");
    setExpMonthIdx(11); // December
    setExpYearIdx(2);
    setCvv("123");
    setErrors({});
  };

  const handleBack = () => {
    if (searchParams.get("returnTo") === "cards") {
      navigateWithRoom("/menu?dashboard=cards");
    } else {
      router.back();
    }
  };

  const cardNumberError = isBanorteDebitCard(cardNumber)
    ? t("unsupportedCard")
    : errors.cardNumber;
  const canSave = Boolean(
    fullName.trim() && cardNumber.trim() && cvv.trim() && !cardNumberError,
  );

  const handleSave = async () => {
    const newErrors: typeof errors = {};

    if (!fullName.trim()) newErrors.fullName = t("errorFullNameRequired");
    if (!cardNumber.trim())
      newErrors.cardNumber = t("errorCardNumberRequired");
    if (!cvv.trim()) newErrors.cvv = t("errorCvvRequired");

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    if (cardNumberError) return;

    const lastFourDigits = cardNumber.replace(/\s+/g, "").slice(-4);
    const isDuplicate = paymentMethods.some(
      (method) => method.lastFourDigits === lastFourDigits,
    );

    if (isDuplicate) {
      setErrors({
        cardNumber: t("duplicateCard", { digits: lastFourDigits }),
      });
      return;
    }

    setErrors({});
    setIsLoading(true);

    const expDate = `${MONTHS[expMonthIdx]}/${YEARS[expYearIdx]}`;

    try {
      if (user) {
        console.log("💳 Adding card for registered user:", user.id);
      } else if (isGuest && guestId && roomNumber) {
        console.log("💳 Adding card for guest:", guestId);
      }

      const result = await paymentService.addPaymentMethod({
        fullName,
        cardNumber,
        expDate,
        cvv,
      });

      if (result.success) {
        if (result.data?.paymentMethod) {
          addPaymentMethod(result.data.paymentMethod);
        } else {
          await refreshPaymentMethods();
        }

        await refreshPaymentMethods();

        if (searchParams.get("returnTo") === "cards") {
          navigateWithRoom("/menu?dashboard=cards");
        } else {
          const fromSavedCards = document.referrer.includes("/saved-cards");
          if (fromSavedCards) {
            navigateWithRoom("/saved-cards");
          } else {
            router.back();
          }
        }
      } else {
        const rawError =
          typeof result.error === "string"
            ? result.error
            : (result.error as unknown as { message?: string })?.message ||
              t("errorAddCardGeneric");
        const ERROR_TRANSLATIONS: Record<string, string> = {
          "Invalid expiry date": t("errorInvalidExpiry"),
        };
        const errorMsg = ERROR_TRANSLATIONS[rawError] ?? rawError;
        setErrors({ general: errorMsg });
      }
    } catch (error) {
      console.error("Error saving card:", error);
      setErrors({
        general: t("errorAddCardNetwork"),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const formatCardNumber = (value: string) => {
    const v = value.replace(/\s+/g, "").replace(/[^0-9]/gi, "");
    const matches = v.match(/\d{4,16}/g);
    const match = (matches && matches[0]) || "";
    const parts = [];

    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }

    if (parts.length) {
      return parts.join(" ");
    } else {
      return v;
    }
  };

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const numbersOnlyRegex = /^[0-9\s]*$/;

    if (numbersOnlyRegex.test(value)) {
      const formatted = formatCardNumber(value);
      setCardNumber(formatted);
      if (errors.cardNumber)
        setErrors((prev) => ({ ...prev, cardNumber: undefined }));
    }
  };

  const handleCvvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const numbersOnlyRegex = /^[0-9]*$/;

    if (numbersOnlyRegex.test(value)) {
      setCvv(value.substring(0, 4));
      if (errors.cvv) setErrors((prev) => ({ ...prev, cvv: undefined }));
    }
  };

  const handleScanSuccess = (result: {
    cardNumber: string;
    expiryDate: string;
    cardholderName: string;
  }) => {
    setCardNumber(formatCardNumber(result.cardNumber));
    setFullName(result.cardholderName);
    setErrors({});
    setShowScanner(false);

    const parts = result.expiryDate.split("/");
    if (parts.length === 2) {
      const mm = parts[0].padStart(2, "0");
      const yy = parts[1].slice(-2);
      const mIdx = MONTHS.indexOf(mm);
      const yIdx = YEARS.indexOf(yy);
      if (mIdx >= 0) setExpMonthIdx(mIdx);
      if (yIdx >= 0) setExpYearIdx(yIdx);
    }
  };

  // Auto-abrir scanner si viene el parámetro scan=true
  useEffect(() => {
    const shouldAutoScan = searchParams.get("scan") === "true";
    if (shouldAutoScan) {
      setShowScanner(true);
    }
    setIsLoadingParams(false);
  }, [searchParams]);

  if (isLoadingParams) {
    return <Loader />;
  }

  return (
    <>
      {showScanner && (
        <CardScanner
          onScanSuccess={handleScanSuccess}
          onClose={() => setShowScanner(false)}
        />
      )}

      <div className="min-h-screen brand-evergreen flex flex-col">
        <MenuHeaderBack onBack={handleBack} />

        <div className="px-4 md:px-6 lg:px-8 w-full flex-1 flex flex-col justify-end">
          <div className="left-4 right-4 bg-even-evergreen rounded-t-4xl translate-y-7 z-0">
            <div className="pt-6 md:pt-7 lg:pt-8 pb-12 md:pb-14 lg:pb-16 px-8 md:px-10 lg:px-12 flex flex-col justify-center">
              <h2 className="font-medium text-white text-3xl md:text-4xl lg:text-5xl leading-7 mt-2 md:mt-3 lg:mt-4 mb-2 md:mb-3 lg:mb-4">
                {t("title")}
              </h2>
              <p className="text-white/80 text-sm md:text-base lg:text-lg">
                {t("subtitle")}
              </p>
            </div>
          </div>

          <div className="flex-1 h-full flex flex-col">
            <div className="min-h-full bg-white rounded-t-4xl flex-1 z-5 flex flex-col px-6 md:px-8 lg:px-10 py-6 md:py-8 lg:py-10">
              {/* Test Card Helper */}
              {process.env.NODE_ENV === "development" && (
                <div className="bg-info-50 border border-info-200 rounded-lg p-4 mb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-info-800 font-medium text-sm">
                        Development Mode
                      </p>
                      <p className="text-info-600 text-xs">
                        Use eCartpay test card data
                      </p>
                    </div>
                    <button
                      onClick={fillTestCard}
                      className="px-3 py-2 bg-info-600 text-white text-xs rounded-md hover:bg-info-700 transition-colors"
                    >
                      Fill Test Card
                    </button>
                  </div>
                </div>
              )}

              {/* Add Card Form */}
              <div className="space-y-4 md:space-y-5 text-sm md:text-base lg:text-lg">
                <div>
                  <label className="block text-tone-700 mb-2">
                    {t("fullNameLabel")}
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={handleFullNameChange}
                    onKeyDown={handleKeyDown}
                    autoComplete="cc-name"
                    placeholder="John Doe"
                    className={`w-full px-4 md:px-5 lg:px-6 py-3 md:py-4 lg:py-5 border text-black rounded-lg focus:outline-none focus:ring focus:ring-even-evergreen focus:border-transparent ${errors.fullName ? "border-danger-500 bg-danger-50" : "border-tone-300"}`}
                  />
                  {errors.fullName && (
                    <p className="text-danger-500 text-xs mt-1">
                      {errors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-tone-700 mb-2">
                    {t("cardNumberLabel")}
                  </label>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={handleCardNumberChange}
                    onKeyDown={handleKeyDown}
                    autoComplete="cc-number"
                    inputMode="numeric"
                    placeholder="**** 2098"
                    maxLength={19}
                    className={`w-full px-4 md:px-5 lg:px-6 py-3 md:py-4 lg:py-5 text-black rounded-lg focus:outline-none focus:ring focus:ring-even-evergreen focus:border-transparent ${cardNumberError ? "border border-danger-500 bg-danger-50" : "bg-tone-100 border border-tone-200"}`}
                  />
                  {cardNumberError && (
                    <p className="text-danger-500 text-xs mt-1">
                      {cardNumberError}
                    </p>
                  )}
                </div>

                {/* Expiration Date */}
                <div>
                  <label className="block text-tone-700 mb-2">
                    {t("expiryLabel")}
                  </label>
                  <div className="flex gap-3">
                    <select
                      value={MONTHS[expMonthIdx]}
                      onChange={(e) =>
                        setExpMonthIdx(MONTHS.indexOf(e.target.value))
                      }
                      autoComplete="cc-exp-month"
                      className="flex-1 px-4 md:px-5 lg:px-6 py-3 md:py-4 lg:py-5 rounded-lg text-black focus:outline-none focus:ring focus:ring-even-evergreen focus:border-transparent bg-tone-100 border border-tone-200"
                    >
                      {MONTHS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <select
                      value={YEARS[expYearIdx]}
                      onChange={(e) =>
                        setExpYearIdx(YEARS.indexOf(e.target.value))
                      }
                      autoComplete="cc-exp-year"
                      className="flex-1 px-4 md:px-5 lg:px-6 py-3 md:py-4 lg:py-5 rounded-lg text-black focus:outline-none focus:ring focus:ring-even-evergreen focus:border-transparent bg-tone-100 border border-tone-200"
                    >
                      {YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* CVV Field */}
                <div>
                  <label className="block text-tone-700 mb-2">CVV</label>
                  <input
                    type="text"
                    value={cvv}
                    onChange={handleCvvChange}
                    onKeyDown={handleKeyDown}
                    autoComplete="cc-csc"
                    inputMode="numeric"
                    placeholder="123"
                    maxLength={4}
                    className={`w-full px-4 md:px-5 lg:px-6 py-3 md:py-4 lg:py-5 text-black rounded-lg focus:outline-none focus:ring focus:ring-even-evergreen focus:border-transparent ${errors.cvv ? "border border-danger-500 bg-danger-50" : "border border-tone-300"}`}
                  />
                  {errors.cvv && (
                    <p className="text-danger-500 text-xs mt-1">{errors.cvv}</p>
                  )}
                </div>
              </div>

              {/* Save Button */}
              <button
                onClick={handleSave}
                disabled={isLoading}
                // aria-disabled: se ve apagado pero el clic muestra qué falta
                aria-disabled={isLoading || !canSave}
                className="bg-even-grass text-even-evergreen hover:opacity-90 text-base md:text-lg lg:text-xl w-full py-3 md:py-4 lg:py-5 rounded-full cursor-pointer transition-opacity mt-8 disabled:bg-even-grass/30 disabled:text-even-evergreen/40 disabled:cursor-not-allowed aria-disabled:bg-even-grass/30 aria-disabled:text-even-evergreen/40 aria-disabled:cursor-not-allowed"
              >
                {isLoading ? t("savingCta") : t("saveCta")}
              </button>
              {errors.general && (
                <p className="text-danger-500 text-sm text-center mt-3">
                  {errors.general}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default function AddCardPage() {
  return (
    <Suspense fallback={<Loader />}>
      <AddCardContent />
    </Suspense>
  );
}
