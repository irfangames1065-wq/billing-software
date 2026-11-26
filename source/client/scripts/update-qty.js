import fs from 'fs'
import path from 'path'

const filesToUpdate = [
  'src/modules/sales/entry.tsx',
  'src/modules/purchases/entry.tsx'
]

const searchString = `onChange={e => updateItem(index, "quantity", e.target.value)}`
const replaceString = `onChange={e => updateItem(index, "quantity", e.target.value)}\n                                  onFocus={() => { if (item.quantity === 1) updateItem(index, "quantity", "") }}\n                                  onBlur={(e) => { if (e.target.value === "") updateItem(index, "quantity", 1) }}`

for (const file of filesToUpdate) {
  const fullPath = path.resolve(file)
  if (fs.existsSync(fullPath)) {
    let content = fs.readFileSync(fullPath, 'utf8')
    content = content.split(searchString).join(replaceString)
    fs.writeFileSync(fullPath, content, 'utf8')
    console.log(`Updated ${file}`)
  } else {
    console.log(`File not found: ${fullPath}`)
  }
}
