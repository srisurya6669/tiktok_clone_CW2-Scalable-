// Comment translation with Azure AI Translator.
const key = process.env.AZURE_TRANSLATOR_KEY;
const region = process.env.AZURE_TRANSLATOR_REGION;
const endpoint = (process.env.AZURE_TRANSLATOR_ENDPOINT || "https://api.cognitive.microsofttranslator.com").replace(/\/+$/, "");

const REQUEST_TIMEOUT_MS = 5000;

exports.isConfigured = Boolean(key && region);

// Returns { text, from } or null if translation is unavailable.
exports.translate = async (text, to) => {
  if (!exports.isConfigured) return null;

  try {
    const response = await fetch(`${endpoint}/translate?api-version=3.0&to=${encodeURIComponent(to)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Ocp-Apim-Subscription-Key": key,
        "Ocp-Apim-Subscription-Region": region,
      },
      body: JSON.stringify([{ Text: text }]),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error("Translation failed with status", response.status);
      return null;
    }

    const result = (await response.json())[0];
    return result ? { text: result.translations[0].text, from: result.detectedLanguage?.language ?? null } : null;
  } catch (error) {
    console.error("Translation error:", error.message);
    return null;
  }
};

// Detects swearing with Translator's built-in profanity filter, which Content Safety does not cover.
// Translating into two languages catches more: "f*ck off" is only recognised once it becomes French.
// Returns true or false, or null if the service is unavailable (fail open, like Content Safety).
exports.detectProfanity = async (text) => {
  if (!exports.isConfigured) return null;

  try {
    const query = "api-version=3.0&to=en&to=fr&profanityAction=Marked&profanityMarker=Tag";
    const response = await fetch(`${endpoint}/translate?${query}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Ocp-Apim-Subscription-Key": key,
        "Ocp-Apim-Subscription-Region": region,
      },
      body: JSON.stringify([{ Text: text }]),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error("Profanity check failed with status", response.status);
      return null;
    }

    const translations = (await response.json())[0]?.translations ?? [];
    return translations.some((t) => t.text.includes("<profanity>"));
  } catch (error) {
    console.error("Profanity check error:", error.message);
    return null;
  }
};
