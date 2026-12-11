import { useMemo } from "react";
import { useLanguage } from "../../context/LanguageContext.jsx";
import { Elements } from "@stripe/react-stripe-js";
import { getStripePublishableKey } from "./paymentHelpers.js";
import { getStripePromise } from "./stripeClient.js";

const stripePublishableKey = getStripePublishableKey();

export default function StripeElementsProvider({ clientSecret, children }) {
  const { t } = useLanguage();
  const options = useMemo(
    () => ({
      clientSecret,
      appearance: {
        theme: "stripe",
      },
    }),
    [clientSecret]
  );

  if (!stripePublishableKey || !clientSecret) {
    return null;
  }

  return (
    <Elements stripe={getStripePromise(stripePublishableKey)} options={options}>
      {children}
    </Elements>
  );
}
