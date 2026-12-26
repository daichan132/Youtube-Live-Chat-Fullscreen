import { MIN_CHAT_HEIGHT_PX, MIN_CHAT_WIDTH_PX, type PixelChatGeometry } from '@/shared/settings/chatGeometry'

type ResizeDelta = {
  width: number
  height: number
}

export type ResizeDirection = 'top' | 'left' | 'topLeft' | 'bottomLeft' | 'topRight' | 'right' | 'bottom' | 'bottomRight'

const ensurePositiveCoordinate = (value: number): number => Math.max(0, value)

export const shiftsLeftEdge = (direction: ResizeDirection) => direction === 'left' || direction === 'topLeft' || direction === 'bottomLeft'
export const shiftsTopEdge = (direction: ResizeDirection) => direction === 'top' || direction === 'topLeft' || direction === 'topRight'

export const deriveResizedLayout = ({
  startCoordinates,
  currentSize,
  direction,
  delta,
  maxSize,
}: {
  startCoordinates: PixelChatGeometry['coordinates']
  currentSize: PixelChatGeometry['size']
  direction: ResizeDirection
  delta: ResizeDelta
  maxSize?: PixelChatGeometry['size']
}): PixelChatGeometry => {
  const movesLeftEdge = shiftsLeftEdge(direction)
  const movesTopEdge = shiftsTopEdge(direction)
  const fixedRight = startCoordinates.x + currentSize.width
  const fixedBottom = startCoordinates.y + currentSize.height
  const widthDelta = direction === 'top' || direction === 'bottom' ? 0 : delta.width
  const heightDelta = direction === 'left' || direction === 'right' ? 0 : delta.height
  const requestedWidth = movesLeftEdge ? currentSize.width - widthDelta : currentSize.width + widthDelta
  const requestedHeight = movesTopEdge ? currentSize.height - heightDelta : currentSize.height + heightDelta
  const width = Math.max(MIN_CHAT_WIDTH_PX, Math.min(requestedWidth, maxSize?.width ?? Number.POSITIVE_INFINITY))
  const height = Math.max(MIN_CHAT_HEIGHT_PX, Math.min(requestedHeight, maxSize?.height ?? Number.POSITIVE_INFINITY))
  const x = movesLeftEdge ? ensurePositiveCoordinate(fixedRight - width) : startCoordinates.x
  const y = movesTopEdge ? ensurePositiveCoordinate(fixedBottom - height) : startCoordinates.y

  return {
    coordinates: { x, y },
    size: {
      width: movesLeftEdge ? fixedRight - x : width,
      height: movesTopEdge ? fixedBottom - y : height,
    },
  }
}
