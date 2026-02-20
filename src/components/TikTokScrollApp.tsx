import { useEffect, useRef, useState } from "react";
import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

const FEED_DATA = [
    { id: 1, title: '@tech_guru', desc: 'POV: When AI writes all your code for you 🤖💻', bg: 'bg-gradient-to-br from-indigo-500 to-purple-600' },
    { id: 2, title: '@nature_daily', desc: 'Relaxing view 🌿 #nature', bg: 'bg-gradient-to-tr from-emerald-400 to-cyan-500' },
    { id: 3, title: '@gamer_life', desc: 'That one boss fight... 🎮', bg: 'bg-gradient-to-bl from-rose-500 to-orange-500' },
    { id: 4, title: '@space_nerd', desc: 'Mars looking beautiful today 🪐', bg: 'bg-gradient-to-tr from-slate-800 to-black' },
    { id: 5, title: '@foodie', desc: 'Best ramen in town 🍜', bg: 'bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-yellow-400 to-orange-500' },
];

const TikTokScrollApp = () => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isModelLoaded, setIsModelLoaded] = useState(false);
    const handLandmarkerRef = useRef<HandLandmarker | null>(null);
    const requestRef = useRef<number>(0);

    // Feed State
    const [currentIndex, setCurrentIndex] = useState(0);
    const currentIndexRef = useRef(0);

    // Gesture Tracking State
    const handHistoryRef = useRef<number[]>([]);
    const canScrollRef = useRef<boolean>(true);
    const [swipeIndicator, setSwipeIndicator] = useState<'UP' | 'DOWN' | null>(null);

    // Global OS Control Toggle
    const [useGlobalControl, setUseGlobalControl] = useState(false);

    // Sync state with ref for animation loop access
    useEffect(() => {
        currentIndexRef.current = currentIndex;
    }, [currentIndex]);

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
                    numHands: 1,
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
                    video: { width: 640, height: 480, facingMode: "user" },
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


    const triggerSwipeUi = async (dir: 'UP' | 'DOWN') => {
        if (dir === 'UP') {
            setCurrentIndex(prev => Math.min(prev + 1, FEED_DATA.length - 1));
            // Swipe Up in real life -> Means Next TikTok (Arrow Down)
            if (useGlobalControl) {
                try {
                    await fetch('http://localhost:3001/scroll-down');
                } catch (e) {
                    console.error("Failed to reach local server. Is server.js running?");
                }
            }
        } else {
            setCurrentIndex(prev => Math.max(prev - 1, 0));
            // Swipe Down in real life -> Means Previous TikTok (Arrow Up)
            if (useGlobalControl) {
                try {
                    await fetch('http://localhost:3001/scroll-up');
                } catch (e) {
                    console.error("Failed to reach local server. Is server.js running?");
                }
            }
        }

        setSwipeIndicator(dir);
        setTimeout(() => setSwipeIndicator(null), 800);
    };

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
            const landmarks = results.landmarks[0];

            // Draw Hand (For mini preview)
            ctx.fillStyle = "#00ffcc";
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 2;

            // Connect joints simply
            const drawBone = (idx1: number, idx2: number) => {
                ctx.beginPath();
                ctx.moveTo((1 - landmarks[idx1].x) * canvas.width, landmarks[idx1].y * canvas.height);
                ctx.lineTo((1 - landmarks[idx2].x) * canvas.width, landmarks[idx2].y * canvas.height);
                ctx.stroke();
            };
            drawBone(0, 5); drawBone(5, 9); drawBone(9, 13); drawBone(13, 17); drawBone(0, 17);

            landmarks.forEach((lz: any) => {
                ctx.beginPath();
                ctx.arc((1 - lz.x) * canvas.width, lz.y * canvas.height, 3, 0, 2 * Math.PI);
                ctx.fill();
            });

            // SWIPE TRACKING LOGIC
            // We track the Y coordinate of the middle knuckle (landmark 9)
            // Note: Y = 0 is top of screen, Y = 1 is bottom.
            const currentY = landmarks[9].y;
            const history = handHistoryRef.current;

            history.push(currentY);
            if (history.length > 10) {
                history.shift(); // keep only last 10 frames (~150ms-300ms)
            }

            if (history.length === 10 && canScrollRef.current) {
                const startY = history[0];
                const endY = history[9];
                const swipeDistance = endY - startY;

                // Threshold: hand moved more than 25% of the screen height in the last 10 frames
                // Swipe Up = hand moves UP towards the top of camera = endY is smaller than startY (Negative Distance)
                if (swipeDistance < -0.25) {
                    // user scrolled down (swiped up real life) > Next Video
                    canScrollRef.current = false;
                    triggerSwipeUi('UP');
                    handHistoryRef.current = []; // clear history
                    setTimeout(() => { canScrollRef.current = true; }, 1200); // 1.2s cooldown
                }
                // Swipe Down = hand moves DOWN = endY is larger than startY (Positive Distance)
                else if (swipeDistance > 0.25) {
                    canScrollRef.current = false;
                    triggerSwipeUi('DOWN');
                    handHistoryRef.current = [];
                    setTimeout(() => { canScrollRef.current = true; }, 1200);
                }
            }
        } else {
            // Hand lost, clear history
            handHistoryRef.current = [];
        }

        requestRef.current = requestAnimationFrame(predictWebcam);
    };

    return (
        <div className="relative w-[360px] md:w-[400px] h-[80vh] border-4 border-slate-900 rounded-[2.5rem] overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.8)] bg-black font-sans flex flex-col ring-8 ring-slate-800">
            {/* Loading Indicator */}
            {!isModelLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center z-50 bg-black/95 text-white gap-4 backdrop-blur-md">
                    <div className="w-8 h-8 border-2 border-white/20 border-t-pink-500 rounded-full animate-spin"></div>
                    <p className="text-sm font-semibold text-pink-500 animate-pulse tracking-wide">CONNECTING TO CAMERA...</p>
                </div>
            )}

            {/* Visual Action Indicator Overlay */}
            {swipeIndicator && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-40">
                    <div className="bg-black/50 backdrop-blur text-white px-8 py-4 rounded-full text-3xl font-bold animate-pulse shadow-lg">
                        {swipeIndicator === 'UP' ? '⬆ SWIPE UP' : '⬇ SWIPE DOWN'}
                    </div>
                </div>
            )}

            {/* Mock feed container */}
            <div
                className="w-full h-full transition-transform duration-700 ease-[cubic-bezier(0.25,1,0.5,1)]"
                style={{ transform: `translateY(-${currentIndex * 100}%)` }}
            >
                {FEED_DATA.map((item) => (
                    <div key={item.id} className={`w-full h-full relative ${item.bg}`}>
                        {/* Mock Video UI Elements */}
                        <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                            <h3 className="text-white font-bold text-lg mb-2">{item.title}</h3>
                            <p className="text-white/90 text-sm mb-4 leading-snug">{item.desc}</p>

                            <div className="flex items-center gap-3 text-white">
                                <span className="bg-white/20 px-3 py-1 rounded-full text-xs font-medium backdrop-blur-md">🎵 Original Sound - {item.title}</span>
                            </div>
                        </div>

                        {/* Right side buttons */}
                        <div className="absolute right-4 bottom-24 flex flex-col gap-6 items-center">
                            <div className="w-12 h-12 bg-black/40 rounded-full flex items-center justify-center border-2 border-white">
                                <div className="w-10 h-10 bg-slate-400 rounded-full"></div>
                            </div>
                            <div className="flex flex-col items-center gap-1 text-white">
                                <span className="text-3xl drop-shadow-md">❤️</span>
                                <span className="text-xs font-semibold">1.2M</span>
                            </div>
                            <div className="flex flex-col items-center gap-1 text-white">
                                <span className="text-3xl drop-shadow-md">💬</span>
                                <span className="text-xs font-semibold">4050</span>
                            </div>
                            <div className="flex flex-col items-center gap-1 text-white">
                                <span className="text-3xl drop-shadow-md">↗️</span>
                                <span className="text-xs font-semibold">Share</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Top Bar Navigation */}
            <div className="absolute top-0 inset-x-0 p-6 flex justify-between items-start pointer-events-none z-30">
                <div className="text-white font-bold text-lg drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Live</div>
                <div className="flex gap-4 font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                    <span className="text-white/60">Following</span>
                    <span className="text-white border-b-2 border-white pb-1">For You</span>
                </div>
                <div className="text-white text-xl">🔍</div>
            </div>

            {/* Camera Picture-in-Picture (Top Right corner inside feed) */}
            <div className="absolute bottom-6 right-6 w-24 h-32 bg-black rounded-xl border border-white/20 overflow-hidden shadow-2xl z-50">
                <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover transform -scale-x-100 opacity-60" autoPlay playsInline muted />
                <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
            </div>

            {/* Instructions overlay at the bottom left */}
            <div className="absolute top-24 left-4 p-2 bg-black/40 backdrop-blur-md rounded-lg text-white/90 text-xs shadow-lg max-w-[150px] pointer-events-none z-50">
                <span className="font-bold text-pink-400 block mb-1">Gesture Scroll:</span>
                Swing open hand UP quickly to go next. Swing DOWN to go back.
            </div>

            {/* Toggle Mode Button */}
            <div className="absolute top-24 right-4 z-50">
                <button
                    onClick={() => setUseGlobalControl(!useGlobalControl)}
                    className={`px-4 py-2 rounded-full text-[10px] md:text-xs font-bold border backdrop-blur-md transition-all ${useGlobalControl ? 'bg-green-500/20 text-green-400 border-green-500/50 shadow-[0_0_15px_rgba(34,197,94,0.3)]' : 'bg-white/10 text-white/50 border-white/20'}`}
                >
                    {useGlobalControl ? '🟢 GLOBAL SCROLL ON' : '⚪ GLOBAL SCROLL OFF'}
                </button>
            </div>
        </div>
    );
};

export default TikTokScrollApp;
