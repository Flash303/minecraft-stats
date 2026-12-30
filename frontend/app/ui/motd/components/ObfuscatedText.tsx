import React from "react";
import { getCharWidth } from "../glyphs";
import { getObfuscationChars } from "../utils";

export function ObfuscatedText({ text, isBold }: { text: string, isBold: boolean }) {
    const [scrambled, setScrambled] = React.useState(() => Array.from(text));

    React.useEffect(() => {
        const chars = Array.from(text);
        const interval = setInterval(() => {
            setScrambled(chars.map((char) => {
                if (char === "\n" || char === " ") return char;
                const options = getObfuscationChars(char);
                return options[Math.floor(Math.random() * options.length)] ?? char;
            }));
        }, 50);

        return () => clearInterval(interval);
    }, [text]);

    return (
        <>
            {scrambled.map((char, i) => {
                if (char === "\n" || char === " ") {
                    return <span key={i}>{char}</span>;
                }
                return (
                    <span
                        key={i}
                        style={{
                            display: "inline-block",
                            // One Minecraft pixel is a twelfth of the font size.
                            width: `${getCharWidth(char, isBold) / 12}em`,
                            textAlign: "left",
                        }}
                    >
                        {char}
                    </span>
                );
            })}
        </>
    );
}
