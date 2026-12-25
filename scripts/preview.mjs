// 只在本機開的預覽。只送出網站檔案，不含測試、工具和交接文件。
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), port = Number(process.argv[2] || 8036);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
createServer(async (request, response) => {
  try {
    let name = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname).slice(1);
    if (name === '' || name.endsWith('/')) name += 'index.html';
    if (!types[extname(name)] || !/^(teacher\/)?[\w-]+\.(html|css|js)$/.test(name)) throw new Error(name);
    const data = await readFile(resolve(root, name));
    response.writeHead(200, { 'Content-Type': types[extname(name)], 'Cache-Control': 'no-store' });
    response.end(data);
  } catch { response.writeHead(404); response.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`學生站 http://127.0.0.1:${port}/\n老師站 http://127.0.0.1:${port}/teacher/`));
