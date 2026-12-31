export const MINECRAFT_COLORS: Record<string, string> = {
    black: "0", dark_blue: "1", dark_green: "2", dark_aqua: "3", dark_red: "4", dark_purple: "5", gold: "6", gray: "7", dark_gray: "8", blue: "9", green: "a", aqua: "b", red: "c", light_purple: "d", yellow: "e", white: "f"
}

export const CODE_TO_COLOR: Record<string, string> = {
    "0": "#000000", "1": "#0000AA", "2": "#00AA00", "3": "#00AAAA", "4": "#AA0000", "5": "#AA00AA", "6": "#FFAA00", "7": "#AAAAAA", "8": "#555555", "9": "#5555FF", "a": "#55FF55", "b": "#55FFFF", "c": "#FF5555", "d": "#FF55FF", "e": "#FFFF55", "f": "#FFFFFF"
}

export const OBFUSCATION_CHARS = "ÀÁÂÈÊËÍÓÔÕÚßãõğİıŒœŞşŴŵŽž       !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αβΓπΣσμτΦΘΩδ∞∅∈∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■";

export const ENABLE_CUSTOM_HEADS = true;

export const THIN_OBFUSCATION_CHARS = "╷╵╎┆┊";

/**
 * Everything that is not text in a flattened MOTD: legacy codes and our own markers.
 * The game also hides the codes it does not know, with the character after the §.
 */
export const FORMATTING_CODES = /(§x(?:§[0-9a-fA-F]){6}|§[^\n]?|&#[0-9a-fA-F]{6}|&f{[^}]+};|&s{[^}]+};|&head{[^}]+};|&h{[^}]*};|\n)/i;

/** Width of an image or a player head in a text, in Minecraft pixels. */
export const SPRITE_WIDTH = 8;
