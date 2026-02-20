export interface SignResult {
    text: string;
    lang?: 'id-ID' | 'en-US';
    audio?: string;
}

export const RecognizeSign = (landmarks: any[]): SignResult | null => {
    if (!landmarks || landmarks.length < 21) return null;

    const wrist = landmarks[0];
    const getDist = (p1: any, p2: any) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));

    // Base open/close state relative to wrist
    const isIndexOpen = getDist(landmarks[8], wrist) > getDist(landmarks[6], wrist);
    const isMiddleOpen = getDist(landmarks[12], wrist) > getDist(landmarks[10], wrist);
    const isRingOpen = getDist(landmarks[16], wrist) > getDist(landmarks[14], wrist);
    const isPinkyOpen = getDist(landmarks[20], wrist) > getDist(landmarks[18], wrist);

    // Thumb logic
    const thumbSpread = getDist(landmarks[4], landmarks[17]);
    const isThumbOpen = thumbSpread > 0.15; // Threshold might need tuning

    // Finger Heart (🫰)
    // Thumb tip (4) and Index tip (8) are very close to each other
    const isThumbIndexClose = getDist(landmarks[4], landmarks[8]) < 0.08;
    if (isThumbIndexClose && !isMiddleOpen && !isRingOpen && !isPinkyOpen) {
        return { text: "🫰 I Love You!", lang: 'en-US', audio: 'iloveyou' };
    }

    // Thumbs Up / Down: 
    const isThumbUp = landmarks[4].y < landmarks[3].y && landmarks[4].y < landmarks[5].y && !isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen;
    const isThumbDown = landmarks[4].y > landmarks[3].y && landmarks[4].y > landmarks[5].y && !isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen;

    if (isThumbUp) return { text: "👍 Mantap!", lang: 'id-ID' };
    if (isThumbDown) return { text: "👎 Huuu", lang: 'id-ID' };

    // 🖐️ Open Hand / Paper / Number 5
    if (isThumbOpen && isIndexOpen && isMiddleOpen && isRingOpen && isPinkyOpen) return { text: "🖐️ Hai Cantik!", lang: 'id-ID', audio: 'halo-cantik' };
    if (!isThumbOpen && isIndexOpen && isMiddleOpen && isRingOpen && isPinkyOpen) return { text: "✋ Stop Dulu", lang: 'id-ID' };

    // ✊ Fist / Rock / Letter A or S
    if (!isThumbOpen && !isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen) return { text: "✊ Semangat!", lang: 'id-ID' };

    // ✌️ Peace / V / Number 2
    if (!isThumbOpen && isIndexOpen && isMiddleOpen && !isRingOpen && !isPinkyOpen) return { text: "✌️ Peace", lang: 'en-US' };

    // 👆 Pointer / Letter D / Number 1
    if (!isThumbOpen && isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen) return { text: "☝️ Tunggu Sebentar", lang: 'id-ID' };

    // 🤘 Rock on (Adding Custom Audio here)
    if (!isThumbOpen && isIndexOpen && !isMiddleOpen && !isRingOpen && isPinkyOpen) {
        return {
            text: "🤘 Jokowi!",
            audio: 'hidup-jokowi'
        };
    }

    // 🤙 Call me / Letter Y
    if (isThumbOpen && !isIndexOpen && !isMiddleOpen && !isRingOpen && isPinkyOpen) return { text: "🤙 Call Me Nanti Ya", lang: 'id-ID' };

    // Loser / Letter L
    if (isThumbOpen && isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen) return { text: "👆 Letter L", lang: 'en-US' };

    // Number 3 / W
    if (!isThumbOpen && isIndexOpen && isMiddleOpen && isRingOpen && !isPinkyOpen) return { text: "🖖 Perfect", lang: 'en-US' };

    // Letter I (Pinky only)
    if (!isThumbOpen && !isIndexOpen && !isMiddleOpen && !isRingOpen && isPinkyOpen) return { text: "🤞 Janji", lang: 'id-ID' };

    return null; // Unknown sign
};
