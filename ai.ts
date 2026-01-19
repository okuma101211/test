
import { GoogleGenAI, Type } from "@google/genai";

export async function analyzeEmotion(videoContext: string, userKey?: string) {
  const apiKey = userKey || process.env.API_KEY || "";
  const ai = new GoogleGenAI({ apiKey });
  
  const model = 'gemini-3-flash-preview';
  
  const response = await ai.models.generateContent({
    model: model,
    contents: `Analyze this video context: "${videoContext}". 
    Simulate a high-precision YouTube analysis for the king AI Sovereign edition.
    Return a complex JSON object containing:
    1. timeline: 20 points of {timestamp, happy, surprise, bored} (0-100).
    2. retentionCurve: 20 points of % (0-100) based on 1000 simulated AI viewers.
    3. thumbnails: 3 time-points with reasons for high CTR.
    4. alerts: flags where excitement drops significantly (Happy -> Bored).
    5. viralScore: 0-100 overall potential.
    6. viralProbability: 0-100 probability of going viral.
    7. autoCutList: Segments that should be cut to maintain retention.
    8. globalStrategy: Title, Description, and Tags in English, Spanish, and Japanese.
    9. advice: Professional advice as a world-class director.
    10. script: A simulated script summary for translation.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          timeline: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timestamp: { type: Type.NUMBER },
                happy: { type: Type.NUMBER },
                surprise: { type: Type.NUMBER },
                bored: { type: Type.NUMBER }
              }
            }
          },
          retentionCurve: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          thumbnails: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timestamp: { type: Type.STRING },
                reason: { type: Type.STRING },
                score: { type: Type.NUMBER }
              }
            }
          },
          alerts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timestamp: { type: Type.NUMBER },
                message: { type: Type.STRING }
              }
            }
          },
          viralScore: { type: Type.NUMBER },
          viralProbability: { type: Type.NUMBER },
          autoCutList: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                start: { type: Type.STRING },
                end: { type: Type.STRING },
                reason: { type: Type.STRING }
              }
            }
          },
          globalStrategy: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                language: { type: Type.STRING },
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } }
              }
            }
          },
          advice: { type: Type.STRING },
          script: { type: Type.STRING }
        },
        required: ["timeline", "retentionCurve", "thumbnails", "alerts", "viralScore", "viralProbability", "autoCutList", "globalStrategy", "advice"]
      },
      systemInstruction: "You are king Brain V1, developed by kingProject. You are a world-class YouTube director. You detect language automatically and provide all text results in that same language. You ensure the creator achieves total algorithm dominance."
    }
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    console.error("king Brain V1 Parsing Error", e);
    return null;
  }
}
