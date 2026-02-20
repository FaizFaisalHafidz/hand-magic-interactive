
export class SoundSynth {
    private ctx: AudioContext | null = null;
    private drawOsc: OscillatorNode | null = null;
    private drawGain: GainNode | null = null;
    private isDrawing: boolean = false;

    constructor() {
        try {
            this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        } catch (e) {
            console.error("AudioContext not supported", e);
        }
    }

    private initContext() {
        if (this.ctx?.state === 'suspended') {
            this.ctx.resume();
        }
    }

    playPinch() {
        if (!this.ctx) return;
        this.initContext();

        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, t);
        osc.frequency.exponentialRampToValueAtTime(1000, t + 0.1);

        gain.gain.setValueAtTime(0.3, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);

        osc.start(t);
        osc.stop(t + 0.1);
    }

    playRelease() {
        if (!this.ctx) return;
        this.initContext();

        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, t);
        osc.frequency.exponentialRampToValueAtTime(400, t + 0.15);

        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);

        osc.start(t);
        osc.stop(t + 0.15);
    }

    startDrawingSound() {
        if (!this.ctx || this.isDrawing) return;
        this.initContext();
        this.isDrawing = true;

        const t = this.ctx.currentTime;

        this.drawOsc = this.ctx.createOscillator();
        this.drawGain = this.ctx.createGain();

        // Filter for a smoother "hum"
        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 800;

        this.drawOsc.type = 'sawtooth';
        this.drawOsc.frequency.setValueAtTime(120, t); // Low hum base

        this.drawOsc.connect(filter);
        filter.connect(this.drawGain);
        this.drawGain.connect(this.ctx.destination);

        // Fade in
        this.drawGain.gain.setValueAtTime(0, t);
        this.drawGain.gain.linearRampToValueAtTime(0.15, t + 0.1);

        this.drawOsc.start(t);
    }

    updateDrawingFrequency() {
        // Optional: Modulate pitch based on speed
        // if (this.ctx && this.drawOsc) {
        //     const baseFreq = 120;
        //     this.drawOsc.frequency.setTargetAtTime(baseFreq + velocity * 2, this.ctx.currentTime, 0.1);
        // }
    }

    stopDrawingSound() {
        if (!this.ctx || !this.isDrawing || !this.drawGain || !this.drawOsc) return;
        this.isDrawing = false;

        const t = this.ctx.currentTime;
        const gain = this.drawGain;
        const osc = this.drawOsc;

        // Reset references immediately
        this.drawGain = null;
        this.drawOsc = null;

        // Fade out
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(gain.gain.value, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

        osc.stop(t + 0.1);

        // Cleanup
        setTimeout(() => {
            osc.disconnect();
            gain.disconnect();
        }, 150);
    }
}
