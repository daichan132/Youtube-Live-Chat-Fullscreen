import { contrastRatio, luminance } from '@e2e/support/pixelMetrics'
import { expect, type FrameLocator, type Locator, type Page } from '@playwright/test'

/** Red, green and blue from 0 to 255, and opacity from 0 to 1. */
export type Color = [red: number, green: number, blue: number, alpha: number]

type ColorProperty = 'color' | 'background-color' | 'outline-color' | 'border-right-color'

/**
 * A color of an element or of its ::before or ::after, followed by the backgrounds that lie behind it.
 * It waits until they have stopped changing: even a transition of 0.01 ms shows the old color until the next frame.
 */
const readColors = (target: Locator, property: ColorProperty, pseudo?: '::before' | '::after') =>
  target.evaluate(
    async (element, { property, pseudo }) => {
      const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      if (!canvas) throw new Error('No canvas to read colors with')
      const read = (value: string): [number, number, number, number] => {
        const [r, g, b, a = 1] = value.startsWith('rgb') ? (value.match(/[\d.]+/g) ?? []).map(Number) : []
        if (r !== undefined && g !== undefined && b !== undefined) return [r, g, b, a]
        // A canvas understands the other notations as well, such as `oklab(…)` for a mixed color.
        canvas.clearRect(0, 0, 1, 1)
        canvas.fillStyle = value
        canvas.fillRect(0, 0, 1, 1)
        const [red = 0, green = 0, blue = 0, alpha = 0] = canvas.getImageData(0, 0, 1, 1).data
        return [red, green, blue, alpha / 255]
      }
      const layers: Element[] = []
      for (let layer: Element | null = element; layer; layer = layer.parentElement) layers.push(layer)
      const transitions = layers
        .flatMap(layer => layer.getAnimations({ subtree: layer === element }))
        .filter(animation => animation instanceof CSSTransition)
      await Promise.allSettled(transitions.map(transition => transition.finished))
      const backgrounds = layers.map(layer => read(getComputedStyle(layer).backgroundColor))
      return { own: read(getComputedStyle(element, pseudo).getPropertyValue(property)), backgrounds }
    },
    { property, pseudo },
  )

/** The color that the browser computed for an element. */
export const colorOf = async (target: Locator, property: ColorProperty = 'color'): Promise<Color> =>
  (await readColors(target, property)).own

/** The color a viewer sees where a color lies on an opaque one. */
export const over = (front: Color, back: Color): Color => {
  const mix = (index: 0 | 1 | 2) => front[index] * front[3] + back[index] * (1 - front[3])
  return [mix(0), mix(1), mix(2), 1]
}

/** The WCAG contrast of two opaque colors: 1 when they are equal, 21 for black on white. */
export const contrast = ([r1, g1, b1]: Color, [r2, g2, b2]: Color) => contrastRatio(luminance(r1, g1, b1), luminance(r2, g2, b2))

/** How well a mark inside an element, such as an icon or the thumb of a switch, stands out from what lies behind it. */
export const contrastInside = async (target: Locator, property: ColorProperty, pseudo?: '::before' | '::after') => {
  const { own, backgrounds } = await readColors(target, property, pseudo)
  const behind = backgrounds.reduceRight<Color>((below, layer) => over(layer, below), [255, 255, 255, 1])
  return contrast(over(own, behind), behind)
}

/**
 * Waits until every element that these selectors find in a document has this style.
 * A failure lists the selectors that do not, with the values they have instead.
 */
export const expectStyles = async (document: Page | FrameLocator, property: string, value: string, selectors: string[]) => {
  const different = () =>
    document.locator('html').evaluate(
      (html, wanted) =>
        wanted.selectors.flatMap(selector => {
          const found = [...html.querySelectorAll(selector)].map(element => getComputedStyle(element).getPropertyValue(wanted.property))
          if (found.length === 0) return [`${selector} is missing`]
          return found.every(style => style === wanted.value) ? [] : [`${selector} has ${found.join(', ')}`]
        }),
      { property, value, selectors },
    )
  await expect.poll(different, { message: `${property}: ${value}` }).toEqual([])
}
