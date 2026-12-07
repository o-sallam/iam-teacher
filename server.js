import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const dataFile = join(root, 'data', 'schedule.json')
const port = Number(process.env.PORT || 8787)
const contentTypes = { '.css': 'text/css', '.js': 'text/javascript', '.pdf': 'application/pdf', '.svg': 'image/svg+xml', '.png': 'image/png' }

const send = (response, status, body = '') => {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(body && JSON.stringify(body))
}

const server = createServer(async (request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*')
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return }
  if (request.url === '/api/schedule' && request.method === 'GET') {
    const schedule = JSON.parse(await readFile(dataFile, 'utf8'))
    send(response, 200, schedule)
    return
  }
  if (request.url === '/api/schedule' && request.method === 'PUT') {
    let body = ''
    for await (const chunk of request) body += chunk
    const payload = JSON.parse(body)
    if (!Array.isArray(payload.items)) { send(response, 400, { error: 'Invalid schedule' }); return }
    await mkdir(dirname(dataFile), { recursive: true })
    await writeFile(dataFile, JSON.stringify({ items: payload.items, updatedAt: new Date().toISOString() }, null, 2) + '\n')
    response.writeHead(204); response.end(); return
  }
  if (request.url === '/' || request.url === '/index.html') {
    try {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      response.end(await readFile(join(root, 'dist', 'index.html'))); return
    } catch { /* build first */ }
  }
  if (request.method === 'GET' && (request.url?.startsWith('/assets/') || request.url?.endsWith('.pdf'))) {
    try {
      const file = await readFile(join(root, 'dist', request.url))
      response.writeHead(200, { 'Content-Type': contentTypes[extname(request.url)] || 'application/octet-stream' })
      response.end(file); return
    } catch { /* continue to 404 */ }
  }
  response.writeHead(404); response.end('Not found')
})

server.listen(port, () => console.log(`Teacher timetable server listening on http://localhost:${port}`))
