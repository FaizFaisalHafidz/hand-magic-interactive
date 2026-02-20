
import { useState } from "react";
import DrawingApp from "./components/DrawingApp";
import SignLanguageApp from "./components/SignLanguageApp";
import SpatialApp from "./components/SpatialApp";
import TikTokScrollApp from "./components/TikTokScrollApp";

type AppMode = 'menu' | 'drawing' | 'sign' | 'spatial' | 'tiktok';

function App() {
  const [mode, setMode] = useState<AppMode>('menu');

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden flex items-center justify-center font-sans selection:bg-[#00ffcc] selection:text-black">

      {/* Background Ambience */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-slate-900 via-black to-black opacity-80 z-0"></div>
      <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5 z-0 pointer-events-none"></div>

      {/* Main Content Area */}
      <div className="relative z-10 w-full h-full flex flex-col items-center justify-center">

        {mode === 'menu' && (
          <div className="flex flex-col items-center gap-12 animate-fade-in-up">
            <div className="text-center space-y-4">
              <h1 className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-[#00ffcc] drop-shadow-[0_0_20px_rgba(0,255,204,0.3)] tracking-tighter">
                HAND MAGIC
              </h1>
              <p className="text-xl text-white/50 font-light tracking-[0.5em] uppercase">
                Interactive AI Experiments
              </p>
            </div>

            <div className="flex flex-col md:flex-row flex-wrap justify-center max-w-7xl px-8 gap-8">
              {/* Card 1: Drawing */}
              <button
                onClick={() => setMode('drawing')}
                className="group relative w-80 h-96 bg-slate-900/50 backdrop-blur-md rounded-3xl border border-white/10 hover:border-[#00ffcc]/50 transition-all duration-500 hover:scale-105 hover:shadow-[0_0_50px_rgba(0,255,204,0.2)] overflow-hidden flex flex-col items-center justify-center gap-6"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-[#00ffcc]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                <div className="text-8xl group-hover:scale-110 transition-transform duration-300 drop-shadow-[0_0_15px_rgba(0,255,204,0.5)]">
                  ✨
                </div>
                <div className="text-center z-10">
                  <h2 className="text-2xl font-bold text-white mb-2">Magic Drawing</h2>
                  <p className="text-white/40 text-sm px-8">Draw shapes in the air with your index finger.</p>
                </div>
              </button>

              {/* Card 2: Sign Language */}
              <button
                onClick={() => setMode('sign')}
                className="group relative w-80 h-96 bg-slate-900/50 backdrop-blur-md rounded-3xl border border-white/10 hover:border-cyan-400/50 transition-all duration-500 hover:scale-105 hover:shadow-[0_0_50px_rgba(34,211,238,0.2)] overflow-hidden flex flex-col items-center justify-center gap-6"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-cyan-400/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                <div className="text-8xl group-hover:scale-110 transition-transform duration-300 drop-shadow-[0_0_15px_rgba(34,211,238,0.5)]">
                  👋
                </div>
                <div className="text-center z-10">
                  <h2 className="text-2xl font-bold text-white mb-2">Sign Language</h2>
                  <p className="text-white/40 text-sm px-8">Real-time hand sign detection and translation.</p>
                </div>
              </button>

              {/* Card 3: Spatial Voxel */}
              <button
                onClick={() => setMode('spatial')}
                className="group relative w-80 h-96 bg-slate-900/50 backdrop-blur-md rounded-3xl border border-white/10 hover:border-fuchsia-400/50 transition-all duration-500 hover:scale-105 hover:shadow-[0_0_50px_rgba(232,121,249,0.2)] overflow-hidden flex flex-col items-center justify-center gap-6"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-fuchsia-400/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                <div className="text-8xl group-hover:scale-110 transition-transform duration-300 drop-shadow-[0_0_15px_rgba(232,121,249,0.5)]">
                  🧊
                </div>
                <div className="text-center z-10">
                  <h2 className="text-2xl font-bold text-white mb-2">Spatial Voxel</h2>
                  <p className="text-white/40 text-sm px-8">Pinch in thin air to place 3D cubes. Minecraft style!</p>
                </div>
              </button>

              {/* Card 4: TikTok Gesture Scroll */}
              {/* <button
                onClick={() => setMode('tiktok')}
                className="group relative w-80 h-96 bg-slate-900/50 backdrop-blur-md rounded-3xl border border-white/10 hover:border-pink-500/50 transition-all duration-500 hover:scale-105 hover:shadow-[0_0_50px_rgba(236,72,153,0.2)] overflow-hidden flex flex-col items-center justify-center gap-6"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-pink-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                <div className="text-8xl group-hover:scale-110 transition-transform duration-300 drop-shadow-[0_0_15px_rgba(236,72,153,0.5)]">
                  📱
                </div>
                <div className="text-center z-10">
                  <h2 className="text-2xl font-bold text-white mb-2">Social Scroll</h2>
                  <p className="text-white/40 text-sm px-8">Swipe your hand UP or DOWN to scroll a mock video feed.</p>
                </div>
              </button> */}
            </div>
          </div>
        )}

        {mode === 'drawing' && (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 animate-fade-in">
            <DrawingApp />
          </div>
        )}

        {mode === 'sign' && (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 animate-fade-in">
            <SignLanguageApp />
          </div>
        )}

        {mode === 'spatial' && (
          <div className="w-full h-full flex flex-col items-center justify-center p-2 lg:p-4 animate-fade-in">
            <SpatialApp />
          </div>
        )}

        {mode === 'tiktok' && (
          <div className="w-full h-full flex flex-col items-center justify-center p-2 lg:p-4 animate-fade-in">
            <TikTokScrollApp />
          </div>
        )}

        {/* Global Back Button (Visible if not in menu) */}
        {mode !== 'menu' && (
          <button
            onClick={() => setMode('menu')}
            className="absolute top-8 right-8 z-50 flex items-center gap-2 px-6 py-3 bg-black/50 hover:bg-white/10 text-white/70 hover:text-white rounded-full backdrop-blur-md border border-white/10 transition-all duration-300 group"
          >
            <span className="group-hover:-translate-x-1 transition-transform">←</span>
            <span className="text-sm font-medium tracking-wider uppercase">Menu</span>
          </button>
        )}

      </div>
    </div>
  );
}

export default App;
