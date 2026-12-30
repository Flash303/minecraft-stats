import { SPRITE_WIDTH } from "../constants";

export function PlayerHead({ base64, playerName, hat }: { base64?: string, playerName?: string, hat: boolean }) {
    let url = "";
    if (playerName) {
        url = `https://minotar.net/skin/${playerName}`;
    } else if (base64) {
        try {
            const decoded = atob(base64);
            const parsed = JSON.parse(decoded);
            url = parsed.textures.SKIN.url;
        } catch {
            return null;
        }
    }

    if (!url) return null;

    return (
        <span style={{ 
            display: 'inline-block',
            position: 'relative',
            verticalAlign: 'baseline',
            lineHeight: 0,
            height: `${SPRITE_WIDTH / 12}em`,
            width: `${SPRITE_WIDTH / 12}em`,
        }}>
            {/* Base head (x: 8, y: 8, w: 8, h: 8) */}
            <span style={{
                display: 'block',
                position: 'absolute',
                top: 0, left: 0, right: 0, bottom: 0,
                backgroundImage: `url(${url})`,
                backgroundSize: '800% 800%',
                backgroundPosition: '14.2857% 14.2857%',
                imageRendering: 'pixelated'
            }} />
            {/* Hat layer (x: 40, y: 8, w: 8, h: 8) */}
            {hat && (
                <span style={{
                    display: 'block',
                    position: 'absolute',
                    top: 0, left: 0, right: 0, bottom: 0,
                    backgroundImage: `url(${url})`,
                    backgroundSize: '800% 800%',
                    backgroundPosition: '71.4285% 14.2857%',
                    imageRendering: 'pixelated'
                }} />
            )}
        </span>
    );
}
