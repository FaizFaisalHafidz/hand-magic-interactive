
import React, { useEffect, useRef, useState } from "react";
import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { RecognizeShape } from "../utils/ShapeRecognizer";

interface HandDrawingCanvasProps {
    color: string;
    lineWidth: number;
    onClear: (clearFn: () => void) => void;
}

const HandDrawingCanvas: React.FC<HandDrawingCanvasProps> = ({ color, lineWidth, onClear }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const cursorCanvasRef = useRef<HTMLCanvasElement>(null);

    const [isModelLoaded, setIsModelLoaded] = useState(false);
    const handLandmarkerRef = useRef<HandLandmarker | null>(null);
    const requestRef = useRef<number>(0);
    const isDrawingRef = useRef(false);
    const lastPointRef = useRef<{ x: number; y: number } | null>(null);

    // Shape Recognition
    const strokePointsRef = useRef<{ x: number; y: number }[]>([]);
    const [recognizedShape, setRecognizedShape] = useState<{ shape: string, x: number, y: number } | null>(null);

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

    // Initialize Webcam & Start Loop
    useEffect(() => {
        if (!isModelLoaded || !videoRef.current) return;

        const startWebcam = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        width: 1280,
                        height: 720,
                        facingMode: "user"
                    },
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

    // Expose clear function
    useEffect(() => {
        if (onClear) {
            onClear(() => {
                const canvas = canvasRef.current;
                if (canvas) {
                    const ctx = canvas.getContext("2d");
                    ctx?.clearRect(0, 0, canvas.width, canvas.height);
                }
            });
        }
    }, [onClear]);

    // Clear recognized shape after a delay
    useEffect(() => {
        if (recognizedShape) {
            const timer = setTimeout(() => {
                setRecognizedShape(null);
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [recognizedShape]);

    // Smoothing Helper
    const lerp = (start: number, end: number, factor: number) => start + (end - start) * factor;

    // StateRef for Smoothing and Pinch Hysteresis
    const smoothedPointRef = useRef<{ x: number, y: number } | null>(null);
    const wasPinchingRef = useRef(false);
    const prevPinchStateRef = useRef(false);

    // Refs for props to access fresh values inside the animation loop
    const colorRef = useRef(color);
    const lineWidthRef = useRef(lineWidth);

    useEffect(() => {
        colorRef.current = color;
        lineWidthRef.current = lineWidth;
    }, [color, lineWidth]);

    const predictWebcam = () => {
        if (!handLandmarkerRef.current || !videoRef.current || !canvasRef.current || !cursorCanvasRef.current) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        const cursorCanvas = cursorCanvasRef.current;

        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            cursorCanvas.width = video.videoWidth;
            cursorCanvas.height = video.videoHeight;
        }

        const ctx = canvas.getContext("2d");
        const cursorCtx = cursorCanvas.getContext("2d");

        if (!ctx || !cursorCtx) return;

        cursorCtx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);

        let startTimeMs = performance.now();
        const results = handLandmarkerRef.current.detectForVideo(video, startTimeMs);

        // Get latest style values
        const currentColor = colorRef.current;
        const currentLineWidth = lineWidthRef.current;

        if (results.landmarks && results.landmarks.length > 0) {
            const landmarks = results.landmarks[0];

            // Index Tip (8)
            const indexTip = landmarks[8];


            // Mirror X coordinate for drawing logic
            const targetX = (1 - indexTip.x) * canvas.width;
            const targetY = indexTip.y * canvas.height;

            // Apply Smoothing
            const smoothFactor = 0.25;
            let x = targetX;
            let y = targetY;

            if (smoothedPointRef.current) {
                x = lerp(smoothedPointRef.current.x, targetX, smoothFactor);
                y = lerp(smoothedPointRef.current.y, targetY, smoothFactor);
            }
            smoothedPointRef.current = { x, y };

            // Determine Finger States (Open/Closed) based on distance to Wrist (0)
            const wrist = landmarks[0];
            const getDist = (p1: any, p2: any) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));

            // Helper: Finger is "open" if Tip is further from wrist than PIP joint
            // Helper: Finger is "closed" if Tip is closer to wrist than PIP joint

            // Index (Tip 8, PIP 6)
            const isIndexOpen = getDist(landmarks[8], wrist) > getDist(landmarks[6], wrist);
            // Middle (Tip 12, PIP 10)
            const isMiddleClosed = getDist(landmarks[12], wrist) < getDist(landmarks[10], wrist);
            // Ring (Tip 16, PIP 14)
            const isRingClosed = getDist(landmarks[16], wrist) < getDist(landmarks[14], wrist);
            // Pinky (Tip 20, PIP 18)
            const isPinkyClosed = getDist(landmarks[20], wrist) < getDist(landmarks[18], wrist);

            // Gesture: "Pointing" -> Index Open + Others Closed
            const isPointing = isIndexOpen && isMiddleClosed && isRingClosed && isPinkyClosed;

            // DRAW HAND SKELETON VISUALIZATION
            const connections = [
                [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
                [0, 5], [5, 6], [6, 7], [7, 8], // Index
                [0, 9], [9, 10], [10, 11], [11, 12], // Middle
                [0, 13], [13, 14], [14, 15], [15, 16], // Ring
                [0, 17], [17, 18], [18, 19], [19, 20]  // Pinky
            ];

            cursorCtx.lineWidth = 2;
            cursorCtx.lineCap = "round";

            // Draw Connections
            connections.forEach(([i, j]) => {
                const p1 = landmarks[i];
                const p2 = landmarks[j];
                const x1 = (1 - p1.x) * canvas.width;
                const y1 = p1.y * canvas.height;
                const x2 = (1 - p2.x) * canvas.width;
                const y2 = p2.y * canvas.height;

                cursorCtx.beginPath();
                cursorCtx.moveTo(x1, y1);
                cursorCtx.lineTo(x2, y2);

                // Color code specific fingers based on state
                if ([5, 6, 7, 8].includes(j)) { // Index
                    cursorCtx.strokeStyle = isIndexOpen ? "#00ff00" : "#ff0000"; // Green if open (ready), Red if closed
                } else if ([9, 10, 11, 12].includes(j) || [13, 14, 15, 16].includes(j) || [17, 18, 19, 20].includes(j)) {
                    // Other fingers should be closed for drawing mode
                    // If Middle/Ring/Pinky are CLOSED, show as Gray (Good). If OPEN, warn with Orange.
                    let isFingerClosed = true;
                    if ([9, 10, 11, 12].includes(j)) isFingerClosed = isMiddleClosed;
                    else if ([13, 14, 15, 16].includes(j)) isFingerClosed = isRingClosed;
                    else if ([17, 18, 19, 20].includes(j)) isFingerClosed = isPinkyClosed;

                    cursorCtx.strokeStyle = isFingerClosed ? "rgba(255,255,255,0.3)" : "rgba(255,165,0,0.8)";
                } else {
                    cursorCtx.strokeStyle = "rgba(255,255,255,0.3)";
                }

                cursorCtx.stroke();
            });

            // Draw Landmarks (Joints)
            landmarks.forEach((landmark: any, index: number) => {
                const lx = (1 - landmark.x) * canvas.width;
                const ly = landmark.y * canvas.height;

                cursorCtx.beginPath();
                cursorCtx.arc(lx, ly, 3, 0, 2 * Math.PI);
                cursorCtx.fillStyle = "white";

                // Highlight logic
                if (index === 8) { // Index Tip
                    cursorCtx.fillStyle = isPointing ? currentColor : (isIndexOpen ? "#00ff00" : "white");
                    cursorCtx.arc(lx, ly, isPointing ? 6 : 4, 0, 2 * Math.PI); // Larger if pointing
                }

                cursorCtx.fill();
            });

            // Use isPointing as the drawing trigger
            let isPinching = wasPinchingRef.current;
            isPinching = isPointing;
            wasPinchingRef.current = isPinching;

            // Detect Pinch State Change
            if (isPinching !== prevPinchStateRef.current) {
                if (isPinching) {
                    // START PINCHING: Reset stroke
                    strokePointsRef.current = [];
                } else {
                    // STOP PINCHING: Analyze Stroke
                    const stroke = strokePointsRef.current;
                    if (stroke.length > 20) {
                        const shape = RecognizeShape(stroke);
                        if (shape) {
                            // Calculate center
                            const centroidX = stroke.reduce((sum, p) => sum + p.x, 0) / stroke.length;
                            const centroidY = stroke.reduce((sum, p) => sum + p.y, 0) / stroke.length;
                            setRecognizedShape({ shape, x: centroidX, y: centroidY });
                            ctx.clearRect(0, 0, canvas.width, canvas.height);
                        }
                    }
                }
                prevPinchStateRef.current = isPinching;
            }

            // Draw Cursor on Overlay Layer
            cursorCtx.beginPath();
            cursorCtx.arc(x, y, isPinching ? 8 : 12, 0, 2 * Math.PI);
            cursorCtx.fillStyle = isPinching ? currentColor : "rgba(255, 255, 255, 0.5)";
            cursorCtx.strokeStyle = "rgba(255, 255, 255, 0.8)";
            cursorCtx.lineWidth = 2;
            cursorCtx.fill();
            cursorCtx.stroke();

            // Draw Line if Pinching
            if (isPinching) {
                if (!isDrawingRef.current) {
                    isDrawingRef.current = true;
                } else {
                    if (lastPointRef.current) {
                        ctx.beginPath();
                        ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
                        ctx.lineTo(x, y);

                        ctx.strokeStyle = currentColor;
                        ctx.lineWidth = currentLineWidth;
                        ctx.lineCap = "round";
                        ctx.lineJoin = "round";
                        ctx.shadowBlur = 10;
                        ctx.shadowColor = currentColor;

                        ctx.stroke();
                        ctx.closePath();

                        // Collect Points
                        strokePointsRef.current.push({ x, y });
                    }
                }
                lastPointRef.current = { x, y };
            } else {
                isDrawingRef.current = false;
                lastPointRef.current = null;
            }
        } else {
            // Hand Lost
            if (wasPinchingRef.current) {
                wasPinchingRef.current = false;
                prevPinchStateRef.current = false;
            }
            isDrawingRef.current = false;
            lastPointRef.current = null;
            smoothedPointRef.current = null;
        }

        requestRef.current = requestAnimationFrame(predictWebcam);
    };

    return (
        <div className="relative w-full h-full bg-black rounded-lg overflow-hidden">
            {/* Loading Indicator */}
            {!isModelLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center z-50 bg-black text-white/80 gap-4">
                    <div className="w-8 h-8 border-2 border-white/20 border-t-[#00ffcc] rounded-full animate-spin"></div>
                    <p className="font-mono text-sm tracking-widest animate-pulse">
                        LOADING AI MODEL...
                    </p>
                </div>
            )}

            {/* Video Layer (Mirrored via CSS) */}
            <video
                ref={videoRef}
                className="absolute inset-0 w-full h-full object-cover transform -scale-x-100"
                autoPlay
                playsInline
                muted
            />

            {/* Drawing Layer (Persistent) */}
            <canvas
                ref={canvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {/* UI/Cursor Layer (Ephemeral) */}
            <canvas
                ref={cursorCanvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {/* Recognized Shape Popup */}
            {recognizedShape && (
                <div
                    className="absolute pointer-events-none z-50 animate-[bounce_1s_infinite]"
                    style={{
                        left: `${(recognizedShape.x / canvasRef.current!.width) * 100}%`,
                        top: `${(recognizedShape.y / canvasRef.current!.height) * 100}%`,
                        transform: 'translate(-50%, -50%)'
                    }}
                >
                    <span className="text-9xl drop-shadow-[0_0_20px_rgba(255,0,0,0.8)]">
                        {recognizedShape.shape === 'heart' ? '❤️' : recognizedShape.shape === 'square' ? '🟩' : '⭕'}
                    </span>
                </div>
            )}

            {/* Debug Info */}
            <div className="absolute bottom-4 left-4 text-xs font-mono text-white/50 pointer-events-none">
                AI Status: {isModelLoaded ? "Ready" : "Loading..."}
            </div>
        </div>
    );
};

export default HandDrawingCanvas;
