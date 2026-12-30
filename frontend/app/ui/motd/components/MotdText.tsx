import type { CSSProperties } from "react";
import { cn } from "@/core/lib/utils";
import { isIdeograph, splitByFont, type GlyphFont } from "../glyphs";
import { getShadowColor, parseArgb } from "../utils";
import { ObfuscatedText } from "./ObfuscatedText";

export interface MotdTextStyle {
    color?: string;
    font?: string;
    shadowColor?: number;
    bold: boolean;
    italic: boolean;
    underlined: boolean;
    strikethrough: boolean;
    obfuscated: boolean;
}

/** Fonts are drawn so that one Minecraft pixel is a twelfth of the font size. */
const px = (pixels: number) => `${pixels / 12}em`;

/** Offsets from the top of the line, which is 9 pixels above the baseline. */
const STRIKETHROUGH_TOP = 5.5;
const UNDERLINE_TOP = 10;
const LINE_THICKNESS = 1;

function getRunStyle(run: { text: string; font: GlyphFont }, style: MotdTextStyle): CSSProperties {
    // Unifont pixels are half the size of the others, and so are its shadow and bold.
    const offset = run.font === "game" ? 1 : 0.5;
    const shadow = style.shadowColor === 0
        ? null
        : style.shadowColor === undefined ? getShadowColor(style.color) : parseArgb(style.shadowColor);
    const css: CSSProperties = { color: style.color };

    const textShadows: string[] = [];
    if (run.font !== "game" && style.bold) {
        textShadows.push(`${px(offset)} 0 0 currentColor`);
        css.letterSpacing = px(offset);
    }
    if (shadow) {
        textShadows.push(`${px(offset)} ${px(offset)} 0 ${shadow}`);
        if (run.font !== "game" && style.bold) textShadows.push(`${px(offset * 2)} ${px(offset)} 0 ${shadow}`);
    }
    if (textShadows.length > 0) css.textShadow = textShadows.join(", ");

    // Lines are painted by hand: browsers place them elsewhere and cut them around letters.
    const lines = [
        ...(style.strikethrough ? [STRIKETHROUGH_TOP] : []),
        ...(style.underlined ? [UNDERLINE_TOP] : []),
    ].flatMap((top) => [
        { color: "currentColor", left: 0, top },
        ...(shadow ? [{ color: shadow, left: offset, top: top + offset }] : []),
    ]);
    if (lines.length > 0) {
        css.backgroundImage = lines.map(({ color }) => `linear-gradient(${color}, ${color})`).join(", ");
        css.backgroundPosition = lines.map(({ left, top }) => `${px(left)} ${px(top)}`).join(", ");
        css.backgroundSize = `100% ${px(LINE_THICKNESS)}`;
        css.backgroundRepeat = "no-repeat";
    }

    // Not in our fonts: the system's ideographs fill their square, 8 pixels wide in the game.
    if (run.font === "system" && isIdeograph(run.text)) {
        css.fontSize = px(8);
        css.letterSpacing = `${(style.bold ? 1.5 : 1) / 8}em`;
    }
    return css;
}

export function MotdText({ text, style }: { text: string; style: MotdTextStyle }) {
    return splitByFont(text).map((run, i) => (
        <span
            key={i}
            style={getRunStyle(run, style)}
            className={cn(
                style.bold && run.font === "game" && "font-bold",
                style.italic && "italic",
                style.font === "minecraft:illageralt" && "font-illager",
                style.font === "minecraft:alt" && "font-enchanting",
            )}
        >
            {style.obfuscated ? <ObfuscatedText text={run.text} isBold={style.bold} /> : run.text}
        </span>
    ));
}
