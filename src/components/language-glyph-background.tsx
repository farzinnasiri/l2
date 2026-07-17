"use client";

type MarginGlyph = {
    character: string;
    side: "left" | "right";
    x: number;
    y: number;
    size: number;
    rotation: number;
    weight?: number;
};

const GLYPHS: MarginGlyph[] = [
    // Italian
    { character: "à", side: "left", x: 18, y: 8, size: 34, rotation: -8 },
    { character: "è", side: "right", x: 25, y: 14, size: 22, rotation: 7 },
    { character: "ì", side: "left", x: 48, y: 29, size: 19, rotation: 5 },
    { character: "ò", side: "right", x: 57, y: 37, size: 40, rotation: -5 },
    { character: "ù", side: "left", x: 12, y: 63, size: 26, rotation: -4 },

    // German
    { character: "Ä", side: "right", x: 12, y: 6, size: 28, rotation: 6, weight: 600 },
    { character: "ö", side: "left", x: 64, y: 17, size: 43, rotation: 4 },
    { character: "ü", side: "right", x: 46, y: 55, size: 25, rotation: -7 },
    { character: "ß", side: "left", x: 31, y: 81, size: 38, rotation: 8 },

    // French
    { character: "ç", side: "left", x: 8, y: 39, size: 29, rotation: -6 },
    { character: "é", side: "right", x: 68, y: 26, size: 31, rotation: 5 },
    { character: "ê", side: "left", x: 58, y: 51, size: 23, rotation: 8 },
    { character: "œ", side: "right", x: 14, y: 72, size: 44, rotation: -4 },
    { character: "ï", side: "left", x: 73, y: 93, size: 20, rotation: -7 },

    // Spanish
    { character: "¿", side: "right", x: 66, y: 5, size: 38, rotation: 8, weight: 500 },
    { character: "ñ", side: "left", x: 24, y: 24, size: 31, rotation: -5 },
    { character: "á", side: "right", x: 7, y: 45, size: 21, rotation: -8 },
    { character: "í", side: "left", x: 78, y: 68, size: 18, rotation: 6 },
    { character: "¡", side: "right", x: 51, y: 87, size: 34, rotation: -5, weight: 500 },

    // English typography and shared Latin punctuation
    { character: "&", side: "left", x: 65, y: 4, size: 26, rotation: 5 },
    { character: "’", side: "right", x: 34, y: 32, size: 45, rotation: -6 },
    { character: "W", side: "left", x: 4, y: 73, size: 24, rotation: -7, weight: 600 },
    { character: "R", side: "right", x: 76, y: 65, size: 20, rotation: 8, weight: 600 },
    { character: "th", side: "right", x: 22, y: 95, size: 18, rotation: 4 },
];

function MarginColumn({ side }: { side: "left" | "right" }) {
    return (
        <div
            className={`fixed inset-y-0 ${side}-0 hidden w-[max(4rem,calc((100vw-48rem)/2))] overflow-hidden lg:block`}
        >
            <div
                className="absolute inset-0"
                style={{
                    maskImage: side === "left"
                        ? "linear-gradient(90deg, black 0%, black 55%, transparent 100%)"
                        : "linear-gradient(90deg, transparent 0%, black 45%, black 100%)",
                    WebkitMaskImage: side === "left"
                        ? "linear-gradient(90deg, black 0%, black 55%, transparent 100%)"
                        : "linear-gradient(90deg, transparent 0%, black 45%, black 100%)",
                }}
            >
                {GLYPHS.filter((glyph) => glyph.side === side).map((glyph, index) => (
                    <span
                        key={`${side}-${glyph.character}-${index}`}
                        className="absolute select-none text-foreground opacity-[0.09] dark:opacity-[0.07]"
                        style={{
                            left: `${glyph.x}%`,
                            top: `${glyph.y}%`,
                            fontFamily: "Iowan Old Style, Baskerville, Times New Roman, serif",
                            fontSize: `${glyph.size}px`,
                            fontWeight: glyph.weight ?? 400,
                            lineHeight: 1,
                            transform: `rotate(${glyph.rotation}deg)`,
                        }}
                    >
                        {glyph.character}
                    </span>
                ))}
            </div>
        </div>
    );
}

export function LanguageGlyphBackground() {
    return (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
            <MarginColumn side="left" />
            <MarginColumn side="right" />
        </div>
    );
}
