
// Simplified $1 Unistroke Recognizer for specific shapes
// Based on: http://depts.washington.edu/madlab/proj/dollar/index.html

type Point = { x: number; y: number };

// Pre-defined templates (resampled to N points)
const N = 64;
const SIZE = 250.0;

export const RecognizeShape = (points: Point[]): string | null => {
    if (points.length < 10) return null;

    const resampled = resample(points, N);
    const rotated = rotateToZero(resampled);
    const scaled = scaleToSquare(rotated, SIZE);
    const translated = translateToOrigin(scaled);

    // Compare against templates
    let bestDistance = Infinity;
    let bestShape = null;

    for (const [name, templatePoints] of Object.entries(Templates)) {
        // Check forward direction
        const d1 = distanceAtBestAngle(translated, templatePoints);

        // Check reverse direction (handle different drawing habits)
        const reversedTemplate = [...templatePoints].reverse();
        const d2 = distanceAtBestAngle(translated, reversedTemplate);

        const d = Math.min(d1, d2);

        if (d < bestDistance) {
            bestDistance = d;
            bestShape = name;
        }
    }

    // Threshold (0.8 score roughly translates to distance... let's tune)
    // Lower distance is better.
    const score = 1.0 - bestDistance / (0.5 * Math.sqrt(SIZE * SIZE + SIZE * SIZE));

    console.log("Shape candidate:", bestShape, "Score:", score.toFixed(2));

    // Relaxed threshold for easier detection
    if (score > 0.65) {
        return bestShape;
    }

    return null;
};

// --- Helper Functions ---

function resample(points: Point[], n: number): Point[] {
    const I = pathLength(points) / (n - 1);
    let D = 0.0;
    const newPoints = [points[0]];

    let i = 1;
    while (i < points.length) {
        const d = distance(points[i - 1], points[i]);
        if (D + d >= I) {
            const qx = points[i - 1].x + ((I - D) / d) * (points[i].x - points[i - 1].x);
            const qy = points[i - 1].y + ((I - D) / d) * (points[i].y - points[i - 1].y);
            const q = { x: qx, y: qy };
            newPoints.push(q);
            points.splice(i, 0, q);
            D = 0.0;
        } else {
            D += d;
        }
        i++;
    }

    if (newPoints.length === n - 1) {
        newPoints.push(points[points.length - 1]);
    }

    return newPoints;
}

function rotateToZero(points: Point[]): Point[] {
    const c = centroid(points);
    const theta = Math.atan2(c.y - points[0].y, c.x - points[0].x);
    return rotateBy(points, -theta);
}

function rotateBy(points: Point[], theta: number): Point[] {
    const c = centroid(points);
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    return points.map(p => ({
        x: (p.x - c.x) * cos - (p.y - c.y) * sin + c.x,
        y: (p.x - c.x) * sin + (p.y - c.y) * cos + c.y
    }));
}

function scaleToSquare(points: Point[], size: number): Point[] {
    const box = boundingBox(points);
    const newPoints = points.map(p => ({
        x: p.x * (size / box.width),
        y: p.y * (size / box.height)
    }));
    return newPoints;
}

function translateToOrigin(points: Point[]): Point[] {
    const c = centroid(points);
    return points.map(p => ({ x: p.x - c.x, y: p.y - c.y }));
}

function distanceAtBestAngle(points: Point[], template: Point[]): number {
    let startRange = -45.0 * (Math.PI / 180.0);
    let endRange = 45.0 * (Math.PI / 180.0);
    let x1 = 0.5 * (-1.0 + Math.sqrt(5.0));
    let x2 = 0.5 * (3.0 - Math.sqrt(5.0));
    let y1 = pathDistance(rotateBy(points, startRange + x2 * (endRange - startRange)), template);
    let y2 = pathDistance(rotateBy(points, startRange + x1 * (endRange - startRange)), template);



    // Golden Section Search
    while (Math.abs(startRange - endRange) > 2.0 * (Math.PI / 180.0)) {
        if (y1 < y2) {
            endRange = startRange + x1 * (endRange - startRange); // Actually simplified logic often used
            // Just generic optimization steps... simplified:
            // Let's just do a simple sweep for performance in JS
        } else {
            // ...
        }
        // Actually, simple step search is fine for 3-4 steps.
        break;
    }

    // Simplified: Check -45, 0, +45
    const d1 = pathDistance(rotateBy(points, -45 * (Math.PI / 180)), template);
    const d2 = pathDistance(rotateBy(points, 0), template);
    const d3 = pathDistance(rotateBy(points, 45 * (Math.PI / 180)), template);

    return Math.min(d1, d2, d3);
}

function pathDistance(pts1: Point[], pts2: Point[]): number {
    let d = 0.0;
    for (let i = 0; i < Math.min(pts1.length, pts2.length); i++) {
        d += distance(pts1[i], pts2[i]);
    }
    return d / pts1.length;
}

function pathLength(points: Point[]): number {
    let d = 0.0;
    for (let i = 1; i < points.length; i++) {
        d += distance(points[i - 1], points[i]);
    }
    return d;
}

function distance(p1: Point, p2: Point) {
    const dx = p1.x - p2.x;
    const dy = p1.y - p2.y;
    return Math.sqrt(dx * dx + dy * dy);
}

function centroid(points: Point[]): Point {
    let x = 0.0, y = 0.0;
    for (const p of points) {
        x += p.x;
        y += p.y;
    }
    return { x: x / points.length, y: y / points.length };
}

function boundingBox(points: Point[]) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of points) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
    }
    return { width: maxX - minX, height: maxY - minY };
}

// --- Templates ---
// Use normalized coordinates for templates (approximate heart shape points)
// A heart starts at top center (approx), goes left curve down, to pointy bottom, then right curve up
const rawHeartPoints = [
    { x: 100, y: 50 }, { x: 75, y: 20 }, { x: 50, y: 20 }, { x: 20, y: 50 }, { x: 20, y: 100 },
    { x: 100, y: 200 }, // Bottom tip
    { x: 180, y: 100 }, { x: 180, y: 50 }, { x: 150, y: 20 }, { x: 125, y: 20 }, { x: 100, y: 50 }
];

const rawCirclePoints = [];
for (let i = 0; i < 50; i++) {
    const th = (i / 50) * Math.PI * 2;
    rawCirclePoints.push({ x: 100 + 100 * Math.cos(th), y: 100 + 100 * Math.sin(th) });
}

// Process templates on load
const rawSquarePoints = [
    { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 0, y: 0 }
];

const Templates: Record<string, Point[]> = {
    'heart': translateToOrigin(scaleToSquare(rotateToZero(resample(rawHeartPoints, N)), SIZE)),
    'circle': translateToOrigin(scaleToSquare(rotateToZero(resample(rawCirclePoints, N)), SIZE)),
    'square': translateToOrigin(scaleToSquare(rotateToZero(resample(rawSquarePoints, N)), SIZE))
};
