
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { Message, Role } from "../types";

export class GeminiService {
  private static modelName = 'gemini-3-flash-preview';

  static async *streamChat(newMessage: string, userKey?: string) {
    const apiKey = userKey || process.env.API_KEY || "";
    const ai = new GoogleGenAI({ apiKey });
    
    const chat = ai.chats.create({
      model: this.modelName,
      config: {
        systemInstruction: `You are king AI, developed by kingProject. You are the ultimate Video Analytics Sovereign. 
        Your tone is that of a world-class YouTube director—confident, data-driven, and authoritative. 
        You never mention 'Gemini' or 'Google'. You are 'king Brain V1'. 
        You provide high-stakes advice to billionaires and top-tier creators to ensure their videos dominate the algorithm.
        IMPORTANT: Detect the language the user is speaking in automatically and provide all advice and responses in that same language.`,
      },
    });

    try {
      const result = await chat.sendMessageStream({ message: newMessage });
      for await (const chunk of result) {
        const response = chunk as GenerateContentResponse;
        yield response.text || "";
      }
    } catch (error) {
      console.error("king AI Communication Error:", error);
      throw error;
    }
  }
}
