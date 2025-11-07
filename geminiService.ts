
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

export const getAI = () => {
  if (!process.env.API_KEY) {
    throw new Error("API key is not configured.");
  }
  // Fix: Cast API_KEY to string to satisfy GoogleGenAI constructor requirements.
  return new GoogleGenAI({ apiKey: process.env.API_KEY as string });
};


export const askWithMaps = async (
  prompt: string,
  location?: { latitude: number; longitude: number }
): Promise<GenerateContentResponse> => {
  try {
    const aiInstance = getAI();
    const response = await aiInstance.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        tools: [{ googleMaps: {} }],
        ...(location && {
          toolConfig: {
            retrievalConfig: {
              latLng: location,
            },
          },
        }),
      },
    });
    return response;
  } catch (error) {
    console.error("Error with Maps Grounding query:", error);
    throw error;
  }
};
