import React, { useRef, useCallback, useImperativeHandle, forwardRef, useEffect } from "react"
import { TransformWrapper, TransformComponent, ReactZoomPanPinchRef } from "react-zoom-pan-pinch"

export interface DocumentViewerRef {
  zoomIn: () => void;
  zoomOut: () => void;
  resetAndRun: (callback: () => Promise<void> | void) => Promise<void>;
  getCurrentScale: () => number;
}

interface DocumentViewerProps {
  children: React.ReactNode;
  onZoomChange?: (scale: number) => void;
  minScale?: number;
  maxScale?: number;
  initialScale?: number;
}

export const DocumentViewer = forwardRef<DocumentViewerRef, DocumentViewerProps>(({
  children,
  onZoomChange,
  minScale = 0.2,
  maxScale = 3,
  initialScale = 1
}, ref) => {
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  // Provide methods to the parent
  useImperativeHandle(ref, () => ({
    zoomIn: () => {
      transformRef.current?.zoomIn(0.2, 200)
    },
    zoomOut: () => {
      transformRef.current?.zoomOut(0.2, 200)
    },
    getCurrentScale: () => {
      // @ts-ignore
      const scale = transformRef.current?.instance?.transformState?.scale
      return (typeof scale === "number" && !isNaN(scale) && isFinite(scale) && scale > 0) ? scale : 1
    },
    resetAndRun: async (callback: () => Promise<void> | void) => {
      const refInst = transformRef.current
      let originalState: { positionX: number; positionY: number; scale: number } | null = null

      // @ts-ignore
      if (refInst && refInst.instance && refInst.instance.transformState) {
        // @ts-ignore
        const ts = refInst.instance.transformState
        if (typeof ts.scale === "number" && !isNaN(ts.scale) && isFinite(ts.scale) && ts.scale > 0) {
          originalState = {
            positionX: (typeof ts.positionX === "number" && !isNaN(ts.positionX)) ? ts.positionX : 0,
            positionY: (typeof ts.positionY === "number" && !isNaN(ts.positionY)) ? ts.positionY : 0,
            scale: ts.scale
          }
        }
        refInst.resetTransform(0)
        // Wait for the DOM to update and re-render without scale
        await new Promise(resolve => setTimeout(resolve, 150))
      }

      try {
        await callback()
      } finally {
        if (refInst) {
          if (originalState && typeof originalState.scale === "number" && !isNaN(originalState.scale) && isFinite(originalState.scale)) {
            refInst.setTransform(originalState.positionX, originalState.positionY, originalState.scale, 0)
          } else {
            refInst.resetTransform(0)
          }
        }
      }
    }
  }))

  // Native wheel handler to prevent browser zoom
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const handleNativeWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault() // Must be in a non-passive listener to prevent browser zoom
        e.stopPropagation()
        
        const refInst = transformRef.current
        if (!refInst) return
        
        const zoomStep = 0.08
        if (e.deltaY < 0) {
          refInst.zoomIn(zoomStep, 0)
        } else {
          refInst.zoomOut(zoomStep, 0)
        }
      }
    }

    el.addEventListener('wheel', handleNativeWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', handleNativeWheel)
    }
  }, [])

  // Keyboard zoom handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+' || e.key === '-')) {
        e.preventDefault()
        const refInst = transformRef.current
        if (!refInst) return
        
        if (e.key === '=' || e.key === '+') {
          refInst.zoomIn(0.2, 200)
        } else if (e.key === '-') {
          refInst.zoomOut(0.2, 200)
        }
      }
    }
    
    // Attach to window so it works as long as the modal is open
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <TransformWrapper
      ref={transformRef}
      initialScale={initialScale}
      minScale={minScale}
      maxScale={maxScale}
      centerOnInit={true}
      limitToBounds={false} // Allows panning everywhere so nothing is cut off
      wheel={{ disabled: true }} // Disabled so custom onWheel (or browser default scroll) takes over
      panning={{ velocityDisabled: true, disabled: false }} // Allows drag to pan
      pinch={{ disabled: false, step: 2 }} // Smooth pinch to zoom on touch devices
      doubleClick={{ disabled: true }}
      onTransform={(_refInst: any, state: any) => {
        if (onZoomChange) {
          const s = state?.scale
          const validScale = (typeof s === "number" && !isNaN(s) && isFinite(s) && s > 0) ? s : 1
          onZoomChange(validScale)
        }
      }}
    >
      <div 
        ref={containerRef}
        className="flex-1 overflow-auto bg-gray-100 print:bg-white w-full h-full relative outline-none"
        tabIndex={-1}
      >
        <TransformComponent wrapperStyle={{ width: '100%', minHeight: '100%' }} contentStyle={{ width: '100%', minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          {children}
        </TransformComponent>
      </div>
    </TransformWrapper>
  )
})

DocumentViewer.displayName = "DocumentViewer"
