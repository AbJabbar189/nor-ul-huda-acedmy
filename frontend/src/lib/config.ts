export const siteConfig = {
  // Configurable contact details with official academy defaults
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "923422754339",
  whatsappDisplay: process.env.NEXT_PUBLIC_WHATSAPP_DISPLAY || "+92 342 2754339",
  whatsappChannelUrl:
    process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL ||
    "https://whatsapp.com/channel/0029VaeYiRpKbYMH9M5Eop1N",
  officialEmail: process.env.NEXT_PUBLIC_OFFICIAL_EMAIL || "info@noorulhuda.academy",
  facebookUrl:
    process.env.NEXT_PUBLIC_FACEBOOK_URL ||
    "https://www.facebook.com/profile.php?id=61564019543121",
  youtubeUrl:
    process.env.NEXT_PUBLIC_YOUTUBE_URL || "https://www.youtube.com/@NoorulhudaAcademy1",
  tiktokUrl:
    process.env.NEXT_PUBLIC_TIKTOK_URL || "https://www.tiktok.com/@jihad_naeem_alhadi",
  officeHours: process.env.NEXT_PUBLIC_OFFICE_HOURS || "",
  responseCommitment: process.env.NEXT_PUBLIC_RESPONSE_COMMITMENT || "",
  apiBaseUrl: process.env.NEXT_PUBLIC_API_URL || "",
};
