import { GLYPH_TABLE } from "./glyphTable";

/** Minecraft's characters come from its own font, else from Unifont at half size. */
export type GlyphFont = "game" | "unifont" | "system";

const FIRST_CODE_POINT = 0x20;
const DEFAULT_ADVANCE = 6;
const IDEOGRAPH_ADVANCE = 9;
const ZERO_WIDTH = /[\u200b-\u200f\u2028-\u202e\u2060]|[\ufe00-\ufe0f]/;
const IDEOGRAPH = /[\u3400-\u9fff\uf900-\ufaff]/;

const glyphs = new Map<number, { advance: number; font: GlyphFont }>();

let codePoint = FIRST_CODE_POINT;
for (const [, letter, length] of GLYPH_TABLE.matchAll(/([a-zA-Z-])(\d*)/g)) {
    const end = codePoint + (Number(length) || 1);
    if (letter === "-") {
        codePoint = end;
        continue;
    }
    const isUnifont = letter < "a";
    const glyph = {
        advance: letter.charCodeAt(0) - (isUnifont ? 65 : 97),
        font: isUnifont ? "unifont" : "game",
    } as const;
    for (; codePoint < end; codePoint++) glyphs.set(codePoint, glyph);
}

export function getGlyphFont(char: string): GlyphFont {
    return glyphs.get(char.codePointAt(0)!)?.font ?? "system";
}

/** Width taken by a character, in Minecraft pixels. Bold draws it twice, one pixel of its font apart. */
export function getCharWidth(char: string, bold: boolean): number {
    if (char === "\n" || char === "\r" || ZERO_WIDTH.test(char)) return 0;
    const glyph = glyphs.get(char.codePointAt(0)!);
    if (!glyph) return (IDEOGRAPH.test(char) ? IDEOGRAPH_ADVANCE : DEFAULT_ADVANCE) + (bold ? 0.5 : 0);
    if (!bold) return glyph.advance;
    return glyph.advance + (glyph.font === "unifont" ? 0.5 : 1);
}

export function isIdeograph(char: string): boolean {
    return IDEOGRAPH.test(char);
}

/** Splits a text each time its font changes. */
export function splitByFont(text: string): { text: string; font: GlyphFont }[] {
    const runs: { text: string; font: GlyphFont }[] = [];
    for (const char of text) {
        const last = runs.at(-1);
        // Invisible characters stay with their neighbours.
        const font = last && ZERO_WIDTH.test(char) ? last.font : getGlyphFont(char);
        if (last?.font === font) last.text += char;
        else runs.push({ text: char, font });
    }
    return runs;
}
