import { describe, it, expect } from "vitest"
import { isValidElement } from "react"
import { parseLegacyText } from "./parser"

const texts = (legacy: string) =>
    parseLegacyText(legacy).map((node) => (isValidElement<{ text: string }>(node) ? node.props.text : node))

describe("parseLegacyText", () => {
    it("hides the codes the game does not know", () => {
        expect(texts("End § Beyond!").join("")).toBe("End Beyond!")
        expect(texts("a§zb§xc§").join("")).toBe("abc")
    })

    it("keeps known codes and hex colors working", () => {
        const [node] = parseLegacyText("§x§f§f§0§0§0§0§lW")
        expect(isValidElement<{ style: object }>(node) && node.props.style).toMatchObject({ color: "#ff0000", bold: true })
    })
})
