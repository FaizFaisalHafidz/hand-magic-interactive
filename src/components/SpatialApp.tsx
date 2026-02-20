import { useEffect, useRef, useState } from "react";
import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import * as THREE from "three";

const SpatialApp = () => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const threeContainerRef = useRef<HTMLDivElement>(null);

    const [isModelLoaded, setIsModelLoaded] = useState(false);
    const handLandmarkerRef = useRef<HandLandmarker | null>(null);
    const requestRef = useRef<number>(0);

    // Three.js Refs
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);

    // Smoothing Cursor Ref
    const smoothedCursorRef = useRef({ x: 0, y: 0 });
    const createVoxelRef = useRef<((isGhost: boolean) => THREE.Mesh) | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster());
    const ghostCubeRef = useRef<THREE.Mesh | null>(null);
    const groupBlocksRef = useRef<THREE.Group | null>(null);
    const planeRef = useRef<THREE.Mesh | null>(null);

    // Pinch State
    const isPinchingRef = useRef<boolean>(false);
    const lastPinchTimeRef = useRef<number>(0);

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

    // Initialize Three.js
    useEffect(() => {
        if (!threeContainerRef.current) return;

        const w = threeContainerRef.current.clientWidth;
        const h = threeContainerRef.current.clientHeight;

        const scene = new THREE.Scene();
        sceneRef.current = scene;

        const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
        camera.position.set(0, 5, 12);
        camera.lookAt(0, 0, 0);
        cameraRef.current = camera;

        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        renderer.setSize(w, h);
        renderer.setPixelRatio(window.devicePixelRatio);
        threeContainerRef.current.appendChild(renderer.domElement);
        rendererRef.current = renderer;

        // Lighting
        const ambient = new THREE.AmbientLight(0xffffff, 0.6);
        scene.add(ambient);
        const directional = new THREE.DirectionalLight(0xffffff, 0.8);
        directional.position.set(5, 10, 5);
        scene.add(directional);

        // Ground Plane (Invisible intersection target)
        const planeGeo = new THREE.PlaneGeometry(100, 100);
        planeGeo.rotateX(-Math.PI / 2);
        const planeMat = new THREE.MeshBasicMaterial({ visible: false });
        const plane = new THREE.Mesh(planeGeo, planeMat);
        scene.add(plane);
        planeRef.current = plane;

        // Grid Helper
        const grid = new THREE.GridHelper(20, 20, 0x00ffcc, 0x444444);
        grid.position.y = 0.01;
        scene.add(grid);

        // Group for solid blocks
        const blocksGroup = new THREE.Group();
        scene.add(blocksGroup);
        groupBlocksRef.current = blocksGroup;

        // Helper Voxel Factory to match Reference Style (Blue transparent + Edges)
        createVoxelRef.current = (isGhost: boolean) => {
            const geo = new THREE.BoxGeometry(1, 1, 1);

            // Translucent core
            const innerMat = new THREE.MeshBasicMaterial({
                color: 0x1155ff,
                transparent: true,
                opacity: isGhost ? 0.2 : 0.6,
                depthWrite: false,
            });
            const mesh = new THREE.Mesh(geo, innerMat);

            // Glowing Outer Edges
            const edgesGeo = new THREE.EdgesGeometry(geo);
            const edgesMat = new THREE.LineBasicMaterial({
                color: isGhost ? 0x66aaff : 0x88ccff,
                linewidth: 2,
            });
            const edges = new THREE.LineSegments(edgesGeo, edgesMat);
            mesh.add(edges);

            return mesh;
        };

        // Ghost Cube
        const ghost = createVoxelRef.current(true);
        ghost.visible = false;
        scene.add(ghost);
        ghostCubeRef.current = ghost;

        const animate = () => {
            requestAnimationFrame(animate);
            renderer.render(scene, camera);
        };
        animate();

        const handleResize = () => {
            if (!threeContainerRef.current || !cameraRef.current || !rendererRef.current) return;
            const width = threeContainerRef.current.clientWidth;
            const height = threeContainerRef.current.clientHeight;
            cameraRef.current.aspect = width / height;
            cameraRef.current.updateProjectionMatrix();
            rendererRef.current.setSize(width, height);
        };
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            if (rendererRef.current?.domElement?.parentNode) {
                rendererRef.current.domElement.parentNode.removeChild(rendererRef.current.domElement);
            }
            rendererRef.current?.dispose();
        };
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
        if (!handLandmarkerRef.current || !videoRef.current || !canvasRef.current || !sceneRef.current || !cameraRef.current || !ghostCubeRef.current || !planeRef.current || !groupBlocksRef.current) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        const camera = cameraRef.current;
        const ghost = ghostCubeRef.current;
        const blocksGroup = groupBlocksRef.current;
        const raycaster = raycasterRef.current;

        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
        }

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        let startTimeMs = performance.now();
        const results = handLandmarkerRef.current.detectForVideo(video, startTimeMs);

        let didFindHand = false;

        if (results.landmarks && results.landmarks.length > 0) {
            didFindHand = true;
            const landmarks = results.landmarks[0];
            const indexTip = landmarks[8];
            const thumbTip = landmarks[4];

            // 1. Raycast to 3D Scene
            // MediaPipe yields normalized coords (x=0 left, x=1 right). Since we mirror the video (transform scaleX(-1)),
            // we invert X. User's physical right is screen left.
            // Fix Jitter: Smooth the index tip coordinates before raycasting using an Exponential Moving Average
            const rawNdcX = -((indexTip.x * 2) - 1); // Flipped X 
            const rawNdcY = -((indexTip.y * 2) - 1);

            const smoothing = 0.15; // The lower the smoother
            smoothedCursorRef.current.x += (rawNdcX - smoothedCursorRef.current.x) * smoothing;
            smoothedCursorRef.current.y += (rawNdcY - smoothedCursorRef.current.y) * smoothing;

            raycaster.setFromCamera(new THREE.Vector2(smoothedCursorRef.current.x, smoothedCursorRef.current.y), camera);

            // Intersect against blocks and the ground plane
            const targets = [...blocksGroup.children, planeRef.current];
            const intersects = raycaster.intersectObjects(targets);

            if (intersects.length > 0) {
                const hit = intersects[0];
                const hitNormal = hit.face?.normal || new THREE.Vector3(0, 1, 0);

                // Position ghost block slightly offset by normal to snap
                const pos = hit.point.clone().add(hitNormal.clone().multiplyScalar(0.5));

                // Snap to 1x1x1 Grid
                pos.x = Math.floor(pos.x) + 0.5;
                pos.y = Math.floor(pos.y) + 0.5;
                pos.z = Math.floor(pos.z) + 0.5;

                // Keep above ground
                if (pos.y < 0.5) pos.y = 0.5;

                ghost.position.copy(pos);
                ghost.visible = true;

                // 2. Pinch Detection
                const getDist = (p1: NormalizedLandmark, p2: NormalizedLandmark) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
                const pinchDist = getDist(indexTip, thumbTip);
                const isPinching = pinchDist < 0.05;

                if (isPinching && !isPinchingRef.current) {
                    // Debounce placing blocks (min 300ms between places)
                    if (Date.now() - lastPinchTimeRef.current > 300) {
                        lastPinchTimeRef.current = Date.now();

                        if (createVoxelRef.current) {
                            // Create a Real Block with reference aesthetics
                            const block = createVoxelRef.current(false);
                            block.position.copy(ghost.position);
                            blocksGroup.add(block);

                            // Add a subtle pop animation (scale from 0 to 1)
                            block.scale.set(0, 0, 0);
                            let scale = 0;
                            const popAnim = setInterval(() => {
                                scale += 0.2;
                                if (scale >= 1) {
                                    block.scale.set(1, 1, 1);
                                    clearInterval(popAnim);
                                } else {
                                    block.scale.set(scale, scale, scale);
                                }
                            }, 16);
                        }
                    }
                }
                isPinchingRef.current = isPinching;

            } else {
                ghost.visible = false;
            }

            // 3. Draw MediaPipe Skeleton (for feedback)
            const connections = [
                [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
                [0, 5], [5, 6], [6, 7], [7, 8], // Index
            ];
            ctx.lineWidth = 3;
            ctx.lineCap = "round";
            ctx.strokeStyle = isPinchingRef.current ? "#ff00dd" : "rgba(34, 211, 238, 0.8)";

            connections.forEach(([i, j]) => {
                const p1 = landmarks[i];
                const p2 = landmarks[j];
                ctx.beginPath();
                ctx.moveTo((1 - p1.x) * canvas.width, p1.y * canvas.height);
                ctx.lineTo((1 - p2.x) * canvas.width, p2.y * canvas.height);
                ctx.stroke();
            });
            landmarks.slice(0, 9).forEach((landmark: any) => {
                ctx.beginPath();
                ctx.arc((1 - landmark.x) * canvas.width, landmark.y * canvas.height, 4, 0, 2 * Math.PI);
                ctx.fillStyle = "#fff";
                ctx.fill();
            });
        }

        if (!didFindHand && ghostCubeRef.current) {
            ghostCubeRef.current.visible = false;
        }

        requestRef.current = requestAnimationFrame(predictWebcam);
    };

    return (
        <div className="relative w-full h-full max-w-7xl max-h-[90vh] aspect-video border-2 border-slate-800 rounded-2xl overflow-hidden shadow-[0_0_50px_rgba(0,100,255,0.1)] bg-slate-950">
            {/* Loading */}
            {!isModelLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center z-50 bg-slate-950/90 text-white/80 gap-4 backdrop-blur-md">
                    <div className="w-8 h-8 border-2 border-white/20 border-t-cyan-400 rounded-full animate-spin"></div>
                    <p className="font-mono text-sm tracking-widest animate-pulse font-medium text-cyan-400">VISION SENSOR INITIATING...</p>
                </div>
            )}

            {/* Layers */}
            <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover transform -scale-x-100" autoPlay playsInline muted />
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-10" />

            {/* Three.js 3D Layer */}
            <div ref={threeContainerRef} className="absolute inset-0 w-full h-full pointer-events-none z-20" />

            {/* UI */}
            <div className="absolute inset-x-0 top-10 flex justify-center pointer-events-none z-30">
                <h2 className="text-white/30 text-3xl font-bold uppercase tracking-[0.3em] leading-none text-center drop-shadow-md">
                    Spatial Voxel
                </h2>
            </div>

            <div className="absolute inset-x-0 bottom-10 flex justify-center pointer-events-none z-30">
                <div className="bg-slate-900/60 backdrop-blur-xl border border-white/10 px-8 py-4 rounded-full shadow-2xl animate-fade-in-up">
                    <p className="text-white text-lg font-medium tracking-wide">
                        Pinch (Thumb + Index) to place a cube!
                    </p>
                </div>
            </div>
        </div>
    );
};

export default SpatialApp;
