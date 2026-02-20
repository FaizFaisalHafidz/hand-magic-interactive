import { useEffect, useRef, useState } from "react";
import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { RecognizeSign } from "../utils/SignRecognizer";

// @ts-ignore
import jokowiSound from "../assets/sounds/hidup-jokowi.mp3";
// @ts-ignore
import haloCantikSound from "../assets/sounds/halo-cantik.mp3";
// @ts-ignore
import iloveyouSound from "../assets/sounds/iloveyou.mp3";

const SignLanguageApp = () => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isModelLoaded, setIsModelLoaded] = useState(false);
    const handLandmarkerRef = useRef<HandLandmarker | null>(null);
    const requestRef = useRef<number>(0);

    const [detectedSign, setDetectedSign] = useState<string | null>(null);
    const currentSignRef = useRef<string | null>(null);

    // Stabilization Refs
    const stabilizationFramesRef = useRef<number>(0);
    const lastDetectedSignRef = useRef<string | null>(null);

    const [isAudioEnabled, setIsAudioEnabled] = useState(false);
    const isAudioEnabledRef = useRef(false);
    const customAudioRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        isAudioEnabledRef.current = isAudioEnabled;
    }, [isAudioEnabled]);

    // Initialize MediaPipe
    useEffect(() => {
        const initMediaPipe = async () => {
            try {
                const vision = await FilesetResolver.forVisionTasks(
                    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
                );

                handLandmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
                        delegate: "GPU"
                    },
                    runningMode: "VIDEO",
                    numHands: 1, // Focus on 1 hand for clearer sign detection initially
                    minHandDetectionConfidence: 0.5,
                    minHandPresenceConfidence: 0.5,
                    minTrackingConfidence: 0.5
                });
                setIsModelLoaded(true);
            } catch (error) {
                console.error("Error initializing MediaPipe:", error);
            }
        };
        initMediaPipe();
    }, []);

    // Initialize Webcam
    useEffect(() => {
        if (!isModelLoaded || !videoRef.current) return;

        const startWebcam = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { width: 1280, height: 720, facingMode: "user" },
                    audio: false,
                });

                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.addEventListener("loadeddata", predictWebcam);
                }
            } catch (err) {
                console.error("Error accessing webcam:", err);
            }
        };

        startWebcam();

        return () => {
            if (videoRef.current && videoRef.current.srcObject) {
                const stream = videoRef.current.srcObject as MediaStream;
                stream.getTracks().forEach(track => track.stop());
            }
            if (requestRef.current) {
                cancelAnimationFrame(requestRef.current);
            }
        };
    }, [isModelLoaded]);


    const predictWebcam = () => {
        if (!handLandmarkerRef.current || !videoRef.current || !canvasRef.current) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
        }

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        let startTimeMs = performance.now();
        const results = handLandmarkerRef.current.detectForVideo(video, startTimeMs);

        if (results.landmarks && results.landmarks.length > 0) {
            const landmarks = results.landmarks[0]; // Process main hand

            // Analyze the Sign
            const signObj = RecognizeSign(landmarks);
            const signText = signObj ? signObj.text : null;
            const signLang = signObj?.lang || 'id-ID';
            const signAudio = signObj?.audio;

            // Stabilization (Debounce) Logic
            if (signText === lastDetectedSignRef.current) {
                stabilizationFramesRef.current++;
            } else {
                stabilizationFramesRef.current = 0;
                lastDetectedSignRef.current = signText;
            }

            // Only act if the sign holds steady for 5 frames
            if (stabilizationFramesRef.current === 5) {
                if (signText !== currentSignRef.current) {
                    currentSignRef.current = signText;
                    setDetectedSign(signText);

                    // --- AUDIO & TTS ---
                    if (signText && isAudioEnabledRef.current) {
                        // Stop any existing TTS or custom audio safely
                        if (window.speechSynthesis.speaking) {
                            window.speechSynthesis.cancel();
                        }
                        if (customAudioRef.current) {
                            customAudioRef.current.pause();
                            customAudioRef.current.currentTime = 0;
                        }

                        if (signAudio === 'hidup-jokowi') {
                            // Play the special audio file
                            const audio = new Audio(jokowiSound);
                            audio.volume = 1.0;
                            audio.play().catch(e => console.error("Audio play blocked", e));
                            customAudioRef.current = audio;
                        } else if (signAudio === 'halo-cantik') {
                            const audio = new Audio(haloCantikSound);
                            audio.volume = 1.0;
                            audio.play().catch(e => console.error("Audio play blocked", e));
                            customAudioRef.current = audio;
                        } else if (signAudio === 'iloveyou') {
                            const audio = new Audio(iloveyouSound);
                            audio.volume = 1.0;
                            audio.play().catch(e => console.error("Audio play blocked", e));
                            customAudioRef.current = audio;
                        } else {
                            // Play TTS - Add slight delay to prevent Chrome's SpeechSynthesis crash bug after cancel
                            setTimeout(() => {
                                // Double check if another speech was initiated in the last 50ms
                                const cleanText = signText.replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '');
                                const utterance = new SpeechSynthesisUtterance(cleanText.trim());
                                utterance.lang = signLang;
                                utterance.rate = 1.0;
                                utterance.pitch = 1.1;

                                window.speechSynthesis.speak(utterance);
                            }, 50);
                        }
                    }
                }
            }

            // Draw Simple Skeleton
            const connections = [
                [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
                [0, 5], [5, 6], [6, 7], [7, 8], // Index
                [0, 9], [9, 10], [10, 11], [11, 12], // Middle
                [0, 13], [13, 14], [14, 15], [15, 16], // Ring
                [0, 17], [17, 18], [18, 19], [19, 20]  // Pinky
            ];

            ctx.lineWidth = 3;
            ctx.lineCap = "round";

            connections.forEach(([i, j]) => {
                const p1 = landmarks[i];
                const p2 = landmarks[j];
                ctx.beginPath();
                ctx.moveTo((1 - p1.x) * canvas.width, p1.y * canvas.height);
                ctx.lineTo((1 - p2.x) * canvas.width, p2.y * canvas.height);
                // Vibrant color for skeleton
                ctx.strokeStyle = "rgba(34, 211, 238, 0.6)";
                ctx.stroke();
            });

            landmarks.forEach((landmark) => {
                ctx.beginPath();
                ctx.arc((1 - landmark.x) * canvas.width, landmark.y * canvas.height, 5, 0, 2 * Math.PI);
                ctx.fillStyle = "#00ffcc";
                ctx.fill();
            });

        } else {
            // Hand lost, clear sign
            if (currentSignRef.current !== null) {
                // We keep testing stability even for null to prevent flickering
                if (lastDetectedSignRef.current === null) {
                    stabilizationFramesRef.current++;
                } else {
                    stabilizationFramesRef.current = 0;
                    lastDetectedSignRef.current = null;
                }

                if (stabilizationFramesRef.current === 5) {
                    currentSignRef.current = null;
                    setDetectedSign(null);
                }
            }
        }

        requestRef.current = requestAnimationFrame(predictWebcam);
    };

    return (
        <div className="relative w-full h-full max-w-7xl max-h-[90vh] aspect-video border-2 border-slate-800 rounded-2xl overflow-hidden shadow-[0_0_50px_rgba(34,211,238,0.1)] bg-slate-950">
            {/* Loading Indicator */}
            {!isModelLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center z-50 bg-slate-950/90 text-white/80 gap-4 backdrop-blur-md">
                    <div className="w-8 h-8 border-2 border-white/20 border-t-cyan-400 rounded-full animate-spin"></div>
                    <p className="font-mono text-sm tracking-widest animate-pulse font-medium text-cyan-400">CONNECTING TO MODEL...</p>
                </div>
            )}

            <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover transform -scale-x-100" autoPlay playsInline muted />
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

            {/* Ambient Title Overlay */}
            <div className="absolute inset-x-0 top-10 flex justify-center pointer-events-none">
                <h2 className="text-white/20 text-3xl font-bold uppercase tracking-[0.3em] leading-none text-center">
                    Sign Mode
                </h2>
            </div>

            {/* Initial Interaction Overlay for Audio Policy */}
            {!isAudioEnabled && isModelLoaded && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md transition-opacity">
                    <button
                        onClick={() => {
                            // Empty speech to unlock browser audio policy
                            const unlock = new SpeechSynthesisUtterance("Sip");
                            unlock.volume = 0.01;
                            window.speechSynthesis.speak(unlock);
                            setIsAudioEnabled(true);
                        }}
                        className="px-8 py-4 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded-full text-xl font-medium tracking-widest transition-all hover:scale-105 shadow-[0_0_30px_rgba(34,211,238,0.2)] animate-pulse"
                    >
                        START CAMERA & AUDIO
                    </button>
                </div>
            )}

            {/* Detected Sign UI Overlay */}
            {detectedSign && (
                <div className="absolute inset-x-0 bottom-12 flex justify-center pointer-events-none z-50">
                    <div className="animate-fade-in-up transition-all duration-300 transform">
                        <div className="relative group">
                            {/* Dynamic Glowing Border / Aura */}
                            <div className="absolute -inset-0.5 bg-gradient-to-r from-teal-400 via-cyan-400 to-[#00ffcc] rounded-[2.5rem] blur-md opacity-75 animate-[pulse_2s_ease-in-out_infinite]"></div>

                            {/* Glassmorphic Pill */}
                            <div className="relative bg-slate-950/40 backdrop-blur-2xl border border-white/20 px-8 py-4 md:px-12 md:py-6 rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-center justify-center">
                                {/* Top inner highlight for 3D glass feel */}
                                <div className="absolute inset-x-12 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/40 to-transparent"></div>
                                {/* Bottom inner highlight */}
                                <div className="absolute inset-x-12 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/20 to-transparent"></div>

                                <span className="text-4xl md:text-5xl lg:text-6xl font-black text-white tracking-tight drop-shadow-[0_0_15px_rgba(255,255,255,0.4)]">
                                    {detectedSign}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SignLanguageApp;
