export const siteConfig = {
  // Configurable contact details from environment variables
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "",
  whatsappDisplay: process.env.NEXT_PUBLIC_WHATSAPP_DISPLAY || "",
  officialEmail: process.env.NEXT_PUBLIC_OFFICIAL_EMAIL || "",
  officeHours: process.env.NEXT_PUBLIC_OFFICE_HOURS || "",
  responseCommitment: process.env.NEXT_PUBLIC_RESPONSE_COMMITMENT || "",
  apiBaseUrl: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000",
};
