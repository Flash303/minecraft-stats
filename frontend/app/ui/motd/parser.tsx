import React from "react";
import { CODE_TO_COLOR, FORMATTING_CODES } from "./constants";
import { getShadowColor, parseArgb } from "./utils";
import { MotdText } from "./components/MotdText";
import { SpriteImage } from "./components/SpriteImage";
import { PlayerHead } from "./components/PlayerHead";

/** `baseColor` is the color of the text before any code, and after a reset. */
export function parseLegacyText(text: string, baseColor?: string): React.ReactNode[] {
    const parts = text.split(FORMATTING_CODES);
    const elements: React.ReactNode[] = [];
    
    let currentColor: string | undefined = baseColor;
    let currentFont: string | undefined = undefined;
    let currentShadowColor: number | undefined = undefined;
    let currentBold = false;
    let currentItalic = false;
    let currentUnderlined = false;
    let currentStrikethrough = false;
    let currentObfuscated = false;

    parts.forEach((part, i) => {
        if (!part) return;
        if (part.startsWith("§") || part.startsWith("&#") || part.startsWith("&f{") || part.startsWith("&s{") || part.startsWith("&head{") || part.startsWith("&h{")) {
            const code = part.toLowerCase();
            if (code.startsWith('&s{')) {
                const inner = part.substring(3, part.length - 2);
                let atlas = 'minecraft:gui';
                let realSpriteId = inner;
                if (inner.includes('|')) {
                    const split = inner.split('|');
                    atlas = split[0];
                    realSpriteId = split[1];
                }
                
                const [namespace, path] = realSpriteId.includes(':') ? realSpriteId.split(':') : ['minecraft', realSpriteId];
                
                let texturePrefix = 'textures/gui/sprites';
                if (atlas === 'minecraft:blocks' || path.startsWith('item/') || path.startsWith('block/')) {
                    texturePrefix = 'textures';
                }

                const spriteUrl = `https://raw.githubusercontent.com/InventivetalentDev/minecraft-assets/26.2/assets/${namespace}/${texturePrefix}/${path}.png`;

                const hasShadow = currentShadowColor !== 0;
                const shadowStr = hasShadow 
                    ? (currentShadowColor !== undefined ? parseArgb(currentShadowColor) : getShadowColor(currentColor))
                    : null;
                    
                const colorToPass = currentColor || CODE_TO_COLOR["7"];

                elements.push(
                    <SpriteImage key={`sprite-${i}`} src={spriteUrl} alt={realSpriteId} shadow={shadowStr} colorHex={colorToPass} />
                );
            } else if (code.startsWith('&head{')) {
                const inner = part.substring(6, part.length - 2);
                const split = inner.split('|');
                const base64OrName = split[0];
                const hat = split[1] === 'true';

                let base64 = undefined;
                let playerName = undefined;
                if (base64OrName.startsWith('name:')) {
                    playerName = base64OrName.substring(5);
                } else {
                    base64 = base64OrName;
                }

                elements.push(
                    <PlayerHead key={`head-${i}`} base64={base64} playerName={playerName} hat={hat} />
                );
            } else if (code.startsWith('&f{')) {
                currentFont = part.substring(3, part.length - 2);
            } else if (code.startsWith('&h{')) {
                const val = part.substring(3, part.length - 2);
                if (val === '') {
                    currentShadowColor = undefined;
                } else {
                    currentShadowColor = parseInt(val, 10);
                }
            } else if (code.startsWith('&#')) {
                currentColor = part.substring(1, 8); // e.g. #FF0000
                currentBold = false;
                currentItalic = false;
                currentUnderlined = false;
                currentStrikethrough = false;
                currentObfuscated = false;
            } else if (code.startsWith('§x§')) {
                let hex = '#';
                for (let j = 2; j < code.length; j += 2) {
                    hex += code[j+1];
                }
                currentColor = hex;
                currentBold = false;
                currentItalic = false;
                currentUnderlined = false;
                currentStrikethrough = false;
                currentObfuscated = false;
            } else {
                const char = code.charAt(1);
                if (CODE_TO_COLOR[char]) {
                    currentColor = CODE_TO_COLOR[char];
                    currentBold = false;
                    currentItalic = false;
                    currentUnderlined = false;
                    currentStrikethrough = false;
                    currentObfuscated = false;
                }
                else switch (char) {
                    case "l": currentBold = true; break;
                    case "m": currentStrikethrough = true; break;
                    case "n": currentUnderlined = true; break;
                    case "o": currentItalic = true; break;
                    case "k": currentObfuscated = true; break;
                    case "r":
                        currentColor = baseColor ?? CODE_TO_COLOR["7"]; // gray
                        currentBold = false;
                        currentItalic = false;
                        currentUnderlined = false;
                        currentStrikethrough = false;
                        currentObfuscated = false;
                        currentShadowColor = undefined;
                        break;
                }
            }
        } else {
            if (part === '\n') {
                elements.push('\n');
                return;
            }

            elements.push(
                <MotdText
                    key={i}
                    text={part}
                    style={{
                        color: currentColor,
                        font: currentFont,
                        shadowColor: currentShadowColor,
                        bold: currentBold,
                        italic: currentItalic,
                        underlined: currentUnderlined,
                        strikethrough: currentStrikethrough,
                        obfuscated: currentObfuscated,
                    }}
                />
            );
        }
    });
    
    return elements;
}
