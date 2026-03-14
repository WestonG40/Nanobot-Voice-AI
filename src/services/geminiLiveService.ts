import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";

export interface LiveSession {
  sendRealtimeInput: (data: { media: { data: string; mimeType: string } }) => void;
  close: () => void;
}

export interface GeminiLiveCallbacks {
  onAudioData: (base64Audio: string) => void;
  onInterrupted: () => void;
  onTranscription: (text: string, isModelTurn: boolean) => void;
  onError: (error: any) => void;
  onOpen: () => void;
  onClose: () => void;
}

export const connectToGeminiLive = (callbacks: GeminiLiveCallbacks): Promise<LiveSession> => {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  return ai.live.connect({
    model: "gemini-2.5-flash-native-audio-preview-09-2025",
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
      },
      systemInstruction: "You are NanoBot, a helpful and witty computer nano bot assistant. You live inside the user's computer. Keep your responses concise, friendly, and slightly robotic but charming.",
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    },
    callbacks: {
      onopen: () => {
        console.log("Gemini Live connection opened");
        callbacks.onOpen();
      },
      onmessage: async (message: LiveServerMessage) => {
        if (message.serverContent?.modelTurn?.parts) {
          for (const part of message.serverContent.modelTurn.parts) {
            if (part.inlineData?.data) {
              callbacks.onAudioData(part.inlineData.data);
            }
          }
        }

        if (message.serverContent?.interrupted) {
          callbacks.onInterrupted();
        }

        if (message.serverContent?.turnComplete) {
          // Turn finished
        }

        // Handle transcriptions
        if (message.serverContent?.modelTurn?.parts) {
           // Model transcription handled via outputAudioTranscription if needed
        }
      },
      onerror: (error) => {
        console.error("Gemini Live error:", error);
        callbacks.onError(error);
      },
      onclose: () => {
        console.log("Gemini Live connection closed");
        callbacks.onClose();
      },
    },
  }) as Promise<LiveSession>;
};
