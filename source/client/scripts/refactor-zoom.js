import fs from 'fs'

const filepath = 'src/components/templates/BillPreviewModal.tsx'
let content = fs.readFileSync(filepath, 'utf8')

// 1. Imports
content = content.replace(
  /import \{ generateWhatsAppLink \} from "@\/lib\/whatsapp"/,
  `import { generateWhatsAppLink } from "@/lib/whatsapp"\nimport { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch"`
)

// 2. Remove ScaleWrapper
const scaleWrapperRegex = /function ScaleWrapper\(\{[\s\S]*?\}\) \{\r?\n(?:[\s\S]*?)return \([\s\S]*?<\/div>\r?\n  \)\r?\n\}\r?\n/m;
content = content.replace(scaleWrapperRegex, '')

// 3. Remove userScale and useEffect for touch
const useScaleRegex = /  const \[userScale, setUserScale\] = useState\(1\)\r?\n(?:[\s\S]*?)return \(\) => \{\r?\n[\s\S]*?\}\r?\n  \}, \[\]\)\r?\n/m;
content = content.replace(useScaleRegex, `  // Zoom handled by react-zoom-pan-pinch\n`)

// 4. Fix withUnscaledWrapper
const withUnscaledRegex = /  const withUnscaledWrapper = async \(\(callback: \(\) => Promise<void> \| void\)\) => \{[\s\S]*?  \}/m;
content = content.replace(withUnscaledRegex, `  const withUnscaledWrapper = async (callback: () => Promise<void> | void) => {
    const wrapper = document.querySelector('.react-transform-component') as HTMLElement
    const originalTransform = wrapper?.style.transform || ''
    if (wrapper) {
      wrapper.style.transform = 'scale(1) translate(0px, 0px)'
      await new Promise(resolve => setTimeout(resolve, 50))
    }
    
    try {
      await callback()
    } finally {
      if (wrapper) {
        wrapper.style.transform = originalTransform
      }
    }
  }`)


// 5. Replace DialogContent body to use TransformWrapper
const renderStartRegex = /        <div \r?\n          ref=\{scrollContainerRef\}[\s\S]*?<ScaleWrapper templateType=\{templateType\} userScale=\{userScale\}>\r?\n/m;
content = content.replace(renderStartRegex, `        <TransformWrapper
          initialScale={1}
          minScale={0.5}
          maxScale={4}
          centerOnInit={true}
          wheel={{ step: 0.1 }}
        >
          {({ zoomIn, zoomOut, resetTransform, state }) => (
            <>
            <div className="flex-1 overflow-hidden bg-gray-100 print:bg-white w-full relative">
              <TransformComponent wrapperClass="!w-full !h-full" contentClass="!w-full !h-full flex items-center justify-center py-4">
                `)

const renderEndRegex = /          <\/ScaleWrapper>\r?\n        <\/div>\r?\n\r?\n        <div className="p-2 bg-white/m;
content = content.replace(renderEndRegex, `              </TransformComponent>
            </div>

        <div className="p-2 bg-white`)


// 6. Replace Zoom buttons
const zoomButtonsRegex = /<div className="flex items-center justify-center bg-surface border border-border rounded-lg overflow-hidden shrink-0 h-8">\r?\n              <Button variant="ghost" size="icon" onClick=\{[^}]+\} className="h-8 w-10 rounded-none hover:bg-black\/5">\r?\n                <ZoomOut className="w-4 h-4" \/>\r?\n              <\/Button>\r?\n              <div className="text-xs font-semibold px-1 w-12 text-center">\{Math\.round\(userScale \* 100\)\}%<\/div>\r?\n              <Button variant="ghost" size="icon" onClick=\{[^}]+\} className="h-8 w-10 rounded-none hover:bg-black\/5">\r?\n                <ZoomIn className="w-4 h-4" \/>\r?\n              <\/Button>\r?\n            <\/div>/m;

content = content.replace(zoomButtonsRegex, `<div className="flex items-center justify-center bg-surface border border-border rounded-lg overflow-hidden shrink-0 h-8">
              <Button variant="ghost" size="icon" onClick={() => zoomOut(0.2)} className="h-8 w-10 rounded-none hover:bg-black/5">
                <ZoomOut className="w-4 h-4" />
              </Button>
              <div className="text-xs font-semibold px-1 w-12 text-center">{Math.round(state.scale * 100)}%</div>
              <Button variant="ghost" size="icon" onClick={() => zoomIn(0.2)} className="h-8 w-10 rounded-none hover:bg-black/5">
                <ZoomIn className="w-4 h-4" />
              </Button>
            </div>`)

// 7. Add closing tags for TransformWrapper render prop
const dialogEndRegex = /        <\/div>\r?\n      <\/DialogContent>\r?\n    <\/Dialog>\r?\n  \)\r?\n\}/m;
content = content.replace(dialogEndRegex, `        </div>
            </>
          )}
        </TransformWrapper>
      </DialogContent>
    </Dialog>
  )
}`)

fs.writeFileSync(filepath, content)
console.log('Refactored BillPreviewModal')
