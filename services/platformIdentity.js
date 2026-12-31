// Existing platform identity from the commercial contract. Shared with checkout;
// these are platform data, never another set of per-partner settings.
export const PLATFORM_LEGAL_IDENTITY = Object.freeze({
  legalName: "VOLTA PIZZA, S.L.U.",
  taxId: "B88818414",
  address: "CALLE IRMANS VILLAR, NUM 1, PLANTA 1, PUERTA B, 32005 OURENSE (OURENSE), Espana",
});

export const getPlatformContactEmail = () =>
  process.env.ONBOARDING_REPLY_TO?.trim() || "voltapizza@gmail.com";

export const getPaymentCollector = () => ({
  ...PLATFORM_LEGAL_IDENTITY,
  displayName: process.env.STRIPE_CHECKOUT_DISPLAY_NAME?.trim() || "Volta Pizza",
  contactEmail: getPlatformContactEmail(),
});
