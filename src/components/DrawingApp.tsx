
import { useRef, useState } from "react";
import HandDrawingCanvas from "./HandDrawingCanvas";

const DrawingApp = () => {
    const [color, setColor] = useState("#00ffcc");
    const [lineWidth, setLineWidth] = useState(5);
    const clearCanvasRef = useRef<() => void>(null);

    return (
        <div className="relative w-full h-full max-w-7xl max-h-[90vh] aspect-video border-2 border-slate-800 rounded-2xl overflow-hidden shadow-[0_0_50px_rgba(0,255,204,0.1)]">

            {/* The Core Component */}
            <HandDrawingCanvas
                color={color}
                lineWidth={lineWidth}
                onClear={(clearFn) => {
                    // Store the clear function in the ref
                    // This is a bit of a hack to expose the child method to parent
                    // Better pattern would be forwardRef but this works for simple case
                    (clearCanvasRef as any).current = clearFn;
                }}
            />

            {/* UI Overlay */}
            <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/60 backdrop-blur-md p-3 rounded-full border border-white/10 shadow-2xl z-50 transition-all hover:bg-black/80">

                <div className="flex items-center gap-2 px-3 border-r border-white/20">
                    <span className="text-white/70 text-sm font-light tracking-wider uppercase">Ink</span>
                    <input
                        type="color"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        className="w-8 h-8 rounded-full border-none cursor-pointer bg-transparent"
                    />
                </div>

                <div className="flex items-center gap-2 px-3 border-r border-white/20">
                    <span className="text-white/70 text-sm font-light tracking-wider uppercase">Size</span>
                    <input
                        type="range"
                        min="2"
                        max="20"
                        value={lineWidth}
                        onChange={(e) => setLineWidth(Number(e.target.value))}
                        className="w-24 accent-[#00ffcc] cursor-pointer"
                    />
                </div>

                <button
                    onClick={() => (clearCanvasRef as any).current?.()}
                    className="px-4 py-1.5 bg-red-500/20 hover:bg-red-500/40 text-red-200 rounded-full text-sm font-medium transition-colors border border-red-500/30 backdrop-blur-sm"
                >
                    Clear
                </button>
            </div>

            {/* Instructions Overlay */}
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-center pointer-events-none">
                <p className="text-white/50 text-sm font-light tracking-[0.2em] uppercase mb-1">Gesture Control</p>
                <div className="flex items-center gap-6 justify-center bg-black/40 backdrop-blur-sm px-6 py-2 rounded-full border border-white/5">
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#00ffcc] shadow-[0_0_10px_#00ffcc]"></span>
                        <span className="text-white/80 text-xs">Point Index Finger to Draw</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full border border-white/40"></span>
                        <span className="text-white/80 text-xs">Open Hand to Stop</span>
                    </div>
                </div>
            </div>

        </div>
    );
}

export default DrawingApp;
