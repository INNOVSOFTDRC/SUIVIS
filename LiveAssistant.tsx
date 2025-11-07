
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveSession, LiveServerMessage, Modality, FunctionDeclaration, Type } from '@google/genai';
import { decode, decodeAudioData, createAudioBlob } from '../utils/helpers';
import { getAllSouls } from '../services/dbService'; // Import getAllSouls
import { BotIcon, MicIcon, StopCircleIcon } from './icons'; // Removed MapPinIcon

interface LiveAssistantProps {
  onClose: () => void;
}

interface TranscriptionEntry {
  speaker: 'user' | 'model' | 'system';
  text: string;
  sources?: any[];
}

// Define the function declaration for listing souls by address keyword
const listSoulsByAddressKeywordFunction: FunctionDeclaration = {
  name: 'listSoulsByAddressKeyword',
  description: 'Liste les âmes enregistrées dans l\'application qui correspondent à un mot-clé d\'adresse.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      keyword: {
        type: Type.STRING,
        description: 'Un mot-clé ou une partie d\'adresse pour filtrer les âmes (ex: "Paris", "Rue de la Paix").',
      },
    },
    required: ['keyword'],
  },
};

export const LiveAssistant: React.FC<LiveAssistantProps> = ({ onClose }) => {
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [transcriptions, setTranscriptions] = useState<TranscriptionEntry[]>([]
  const [status, setStatus] = useState('Prêt à discuter. Cliquez sur l\'icône du micro pour commencer.');
  
  const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const nextStartTimeRef = useRef(0);
  const audioSourcesRef = useRef(new Set<AudioBufferSourceNode>());

  const currentInputTranscriptionRef = useRef('');
  const currentOutputTranscriptionRef = useRef('');
  const isStoppingRef = useRef(false);

  // getLocation is kept but not directly used by a button anymore; AI might infer location from user's query.
  const getLocation = (): Promise<{ latitude: number, longitude: number }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("La géolocalisation n'est pas supportée par votre navigateur."));
      } else {
        navigator.geolocation.getCurrentPosition(
          (position) => resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          }),
          (error) => reject(error)
        );
      }
    });
  };
  
  const stopSession = useCallback(async () => {
    if (isStoppingRef.current || !sessionPromiseRef.current) {
        return;
    }
    isStoppingRef.current = true;

    try {
        const session = await sessionPromiseRef.current;
        session.close();
    } catch (e) {
        console.error("Error closing session:", e);
    }

    if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
    }
    if (scriptProcessorRef.current) {
        scriptProcessorRef.current.disconnect();
        scriptProcessorRef.current = null;
    }
    if (mediaStreamSourceRef.current) {
        mediaStreamSourceRef.current.disconnect();
        mediaStreamSourceRef.current = null;
    }
    if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
        await inputAudioContextRef.current.close().catch(console.error);
    }
    if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
        await outputAudioContextRef.current.close().catch(console.error);
    }

    sessionPromiseRef.current = null;
    setIsSessionActive(false);
    setStatus('Session terminée.');
    isStoppingRef.current = false;
  }, []);

  const startSession = useCallback(async () => {
    if (isSessionActive || !process.env.API_KEY) return;
    
    setTranscriptions([]);
    setStatus('Demande de permission pour le microphone...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setStatus('Initialisation de la session...');

      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string }); // Explicitly cast API_KEY to string
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
          systemInstruction: "Vous êtes 'SUIVIS PRO', un assistant vocal amical et utile pour une équipe d'évangélisation. Répondez en français. Votre connaissance se base exclusivement sur les données de l'application concernant les évangélistes, les âmes, les rapports, et les versets bibliques. N'utilisez pas d'informations extérieures à l'application ni d'outils de recherche générale. Soyez concis, direct et pertinent pour les tâches d'évangélisation. Si l'utilisateur vous demande de rechercher des âmes par adresse ou à proximité, utilisez l'outil de recherche d'âmes disponible.",
          tools: [{ functionDeclarations: [listSoulsByAddressKeywordFunction] }], // Include the new function declaration
        },
        callbacks: {
          onopen: () => {
            setStatus('Connexion établie. Vous pouvez parler maintenant.');
            setIsSessionActive(true);
            const source = inputAudioContextRef.current!.createMediaStreamSource(mediaStreamRef.current!);
            mediaStreamSourceRef.current = source;
            const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob = createAudioBlob(inputData);
              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then((session) => {
                  session.sendRealtimeInput({ media: pcmBlob });
                });
              }
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current!.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.outputTranscription) {
              const text = message.serverContent.outputTranscription.text;
              currentOutputTranscriptionRef.current += text;
            } else if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text;
              currentInputTranscriptionRef.current += text;
            }

            if(message.serverContent?.turnComplete) {
                const fullInput = currentInputTranscriptionRef.current;
                const fullOutput = currentOutputTranscriptionRef.current;
                
                if (fullInput.trim()) {
                    setTranscriptions(prev => [...prev, { speaker: 'user', text: fullInput }]);
                }
                if (fullOutput.trim()) {
                    setTranscriptions(prev => [...prev, { speaker: 'model', text: fullOutput }]);
                }

                currentInputTranscriptionRef.current = '';
                currentOutputTranscriptionRef.current = '';
            }

            // Handle function calls
            if (message.toolCall && sessionPromiseRef.current) {
                for (const fc of message.toolCall.functionCalls) {
                    if (fc.name === 'listSoulsByAddressKeyword') {
                        const keyword = fc.args.keyword as string;
                        setStatus(`Recherche d'âmes pour le mot-clé "${keyword}"...`);
                        let toolResponseResult = '';
                        try {
                            const allSouls = await getAllSouls();
                            const filteredSouls = allSouls.filter(soul =>
                                soul.address.toLowerCase().includes(keyword.toLowerCase())
                            );

                            if (filteredSouls.length > 0) {
                                toolResponseResult = `Voici les âmes trouvées pour le mot-clé "${keyword}" :\n` +
                                                     filteredSouls.map(s => `- ${s.fullName} (${s.address}) - Décision: ${s.decision}`).join('\n');
                            } else {
                                toolResponseResult = `Aucune âme trouvée pour le mot-clé "${keyword}".`;
                            }
                        } catch (error) {
                            console.error("Error fetching souls for tool call:", error);
                            toolResponseResult = `Désolé, une erreur est survenue lors de la recherche des âmes pour le mot-clé "${keyword}".`;
                        }

                        sessionPromiseRef.current.then((session) => {
                            session.sendToolResponse({
                                functionResponses: {
                                    id: fc.id,
                                    name: fc.name,
                                    response: { result: toolResponseResult },
                                }
                            });
                        });
                    }
                }
            }


            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContextRef.current.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64Audio), outputAudioContextRef.current, 24000, 1);
              const source = outputAudioContextRef.current.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputAudioContextRef.current.destination);
              source.addEventListener('ended', () => audioSourcesRef.current.delete(source));
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              audioSourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
              for (const source of audioSourcesRef.current.values()) {
                source.stop();
                audioSourcesRef.current.delete(source);
              }
              nextStartTimeRef.current = 0;
            }
          },
          onerror: (e) => {
            console.error('Session error:', e);
            setStatus('Erreur de session. Veuillez réessayer.');
            stopSession();
          },
          onclose: () => {
             stopSession();
          },
        },
      });

    } catch (error) {
      console.error('Failed to start session:', error);
      setStatus('Impossible de démarrer la session. Vérifiez les permissions du micro.');
    }
  }, [isSessionActive, stopSession]);
  
  // handleMapsQuery is removed as it's no longer needed for the 'Églises à proximité' button.
  
  useEffect(() => {
    return () => {
        stopSession();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl w-full max-w-lg h-[80vh] flex flex-col p-6" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center"><BotIcon className="mr-2"/> Assistant Vocal SUIVIS PRO</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800 dark:hover:text-white">&times;</button>
        </div>

        <div className="flex-grow bg-gray-100 dark:bg-gray-900 rounded-lg p-4 overflow-y-auto mb-4 space-y-4">
          {transcriptions.map((entry, index) => (
            <div key={index} className={`flex ${entry.speaker === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-xs md:max-w-md p-3 rounded-lg ${
                  entry.speaker === 'user'
                    ? 'bg-blue-500 text-white'
                    : entry.speaker === 'model'
                    ? 'bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
                    : 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 w-full'
                }`}>
                <p className="text-sm">{entry.text}</p>
                {/* Sources display for maps grounding is removed as the button is gone and the new tool returns plain text.
                    If the tool result was structured, this part might be re-introduced to parse it. */}
              </div>
            </div>
          ))}
        </div>

        <div className="text-center text-sm text-gray-600 dark:text-gray-400 mb-4 h-5">{status}</div>

        <div className="flex justify-center items-center space-x-4">
            <button
                onClick={isSessionActive ? stopSession : startSession}
                className={`p-4 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-gray-800 ${
                    isSessionActive
                    ? 'bg-red-500 text-white hover:bg-red-600 focus:ring-red-500'
                    : 'bg-blue-500 text-white hover:bg-blue-600 focus:ring-blue-500'
                }`}
            >
                {isSessionActive ? <StopCircleIcon className="w-8 h-8"/> : <MicIcon className="w-8 h-8"/>}
            </button>
            {/* The 'Églises à proximité' button is removed. The assistant will now handle queries conversationally. */}
        </div>
      </div>
    </div>
  );
};
